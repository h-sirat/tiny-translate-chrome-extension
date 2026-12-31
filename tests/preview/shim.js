/*
 * TinyTranslate — preview shim (DEV ONLY, not part of the extension).
 *
 * Lets the real popup/options/content scripts run inside a normal browser tab
 * served from the project root, so the UI can be reviewed and annotated:
 *   - emulates the small slice of chrome.* used by the extension scripts
 *     (storage.sync/local, runtime messaging, tabs.query);
 *   - routes background "translate"/"warmup" messages straight to the real
 *     bundled engine worker (engine/worker.js + models/*.ttpack), so the
 *     preview produces real offline translations;
 *   - keeps settings and history in localStorage, shared between preview tabs.
 *
 * It is never referenced by manifest.json; only preview-*.html loads it.
 */
(function () {
  'use strict';

  const ROOT = new URL('./', location.href).href;
  const SYNC_KEY = 'tt_preview_sync_v1';
  const LOCAL_KEY = 'tt_preview_local_v1';
  const HISTORY_KEY = 'tt_history_v1';

  const clone = (v) => {
    if (v === undefined) return undefined;
    try {
      return JSON.parse(JSON.stringify(v));
    } catch (err) {
      return v;
    }
  };
  const readJson = (key, fallback) => {
    try {
      const raw = localStorage.getItem(key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch (err) {
      return fallback;
    }
  };
  const writeJson = (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      /* ignore quota / privacy errors */
    }
  };

  // ---- Storage (shared between preview tabs through localStorage) ----------
  let syncData = readJson(SYNC_KEY, {});
  let localData = readJson(LOCAL_KEY, null);
  if (!localData || typeof localData !== 'object') {
    const now = Date.now();
    localData = {
      [HISTORY_KEY]: [
        {
          id: 'preview-seed-1',
          source:
            'من از React و Next.js برای ساخت برنامه‌های وب استفاده می‌کنم و به TypeScript علاقه زیادی دارم. این ابزار برای پروژه‌های کوچک و بزرگ مناسب است.',
          translation:
            'I use React and Next.js to build web applications, and I am very interested in TypeScript. This tool is suitable for small and large projects.',
          from: 'fa',
          to: 'en',
          ts: now - 14 * 60 * 1000,
        },
        {
          id: 'preview-seed-2',
          source: 'Building the future with artificial intelligence',
          translation: 'ساختن آینده با هوش مصنوعی',
          from: 'en',
          to: 'fa',
          ts: now - 52 * 60 * 1000,
        },
      ],
    };
    writeJson(LOCAL_KEY, localData);
  }

  const storageListeners = [];
  const emitStorage = (changes, areaName) => {
    for (const fn of storageListeners.slice()) {
      try {
        fn(clone(changes), areaName);
      } catch (err) {
        console.warn('[preview shim] storage listener failed:', err);
      }
    }
  };
  const diff = (prev, next) => {
    const changes = {};
    const keys = new Set([...Object.keys(prev || {}), ...Object.keys(next || {})]);
    for (const k of keys) {
      if (JSON.stringify(prev ? prev[k] : undefined) !== JSON.stringify(next ? next[k] : undefined)) {
        changes[k] = {
          oldValue: clone(prev ? prev[k] : undefined),
          newValue: clone(next ? next[k] : undefined),
        };
      }
    }
    return changes;
  };

  // Updates made in other preview tabs arrive as `storage` events.
  window.addEventListener('storage', (ev) => {
    if (ev.key === SYNC_KEY) {
      const prev = syncData;
      syncData = readJson(SYNC_KEY, {});
      const changes = diff(prev, syncData);
      if (Object.keys(changes).length) emitStorage(changes, 'sync');
    } else if (ev.key === LOCAL_KEY) {
      const prev = localData;
      localData = readJson(LOCAL_KEY, {});
      const changes = diff(prev, localData);
      if (Object.keys(changes).length) emitStorage(changes, 'local');
    }
  });

  function makeArea(areaName) {
    const getData = () => (areaName === 'sync' ? syncData : localData);
    const setData = (next) => {
      if (areaName === 'sync') syncData = next;
      else localData = next;
    };
    const storeKey = areaName === 'sync' ? SYNC_KEY : LOCAL_KEY;
    const commit = (prev, next) => {
      setData(next);
      writeJson(storeKey, next);
      const changes = diff(prev, next);
      if (Object.keys(changes).length) emitStorage(changes, areaName);
    };
    return {
      async get(keys) {
        const src = getData();
        if (keys == null) return clone(src);
        if (typeof keys === 'string') keys = [keys];
        const out = {};
        if (Array.isArray(keys)) {
          for (const k of keys) if (src[k] !== undefined) out[k] = clone(src[k]);
          return out;
        }
        for (const k of Object.keys(keys)) {
          out[k] = src[k] !== undefined ? clone(src[k]) : clone(keys[k]);
        }
        return out;
      },
      async set(obj) {
        const prev = clone(getData());
        const next = Object.assign({}, getData());
        for (const k of Object.keys(obj || {})) next[k] = clone(obj[k]);
        commit(prev, next);
      },
      async remove(keys) {
        const list = Array.isArray(keys) ? keys : [keys];
        const prev = clone(getData());
        const next = Object.assign({}, getData());
        for (const k of list) delete next[k];
        commit(prev, next);
      },
      async clear() {
        commit(clone(getData()), {});
      },
    };
  }

  // ---- Real engine worker bridge --------------------------------------------
  // Uses the same worker pool as the offscreen document so previews translate
  // page sections in parallel too.
  let enginePool = null;

  function engineCall(message) {
    if (!enginePool) {
      const size = globalThis.TT && typeof TT.enginePoolSize === 'function' ? TT.enginePoolSize() : 2;
      enginePool = TT.createEnginePool({ workerUrl: ROOT + 'engine/worker.js', size });
    }
    return enginePool.schedule(message);
  }

  function ensurePageStyle() {
    if (document.getElementById('tt-preview-page-style')) return;
    const link = document.createElement('link');
    link.id = 'tt-preview-page-style';
    link.rel = 'stylesheet';
    link.href = ROOT + 'tests/preview/page-style.css';
    (document.head || document.documentElement).appendChild(link);
  }

  // ---- tiny-ava v2 neural TTS (preview equivalent of offscreen.js) ----------
  let previewAvaWorker = null;
  let previewAvaSeq = 0;
  let previewAvaWaiters = new Map();
  let previewAvaChunks = new Map();
  let previewAudioCtx = null;
  let previewAudioSource = null;
  let previewPlayStart = 0;
  let previewPlayDuration = 0;
  let previewCillaModule = null;
  let previewCillaRun = 0;

  function previewEnsureAvaWorker() {
    if (previewAvaWorker) return previewAvaWorker;
    const worker = new Worker(ROOT + 'voice/ava-worker.js');
    worker.onmessage = (ev) => {
      const m = ev.data || {};
      if (m.type === 'chunk') {
        const list = previewAvaChunks.get(m.id) || [];
        list.push(m.audio);
        previewAvaChunks.set(m.id, list);
        return;
      }
      if (m.type === 'done' || m.type === 'error') {
        const resolve = previewAvaWaiters.get(m.id);
        if (resolve) {
          previewAvaWaiters.delete(m.id);
          const chunks = previewAvaChunks.get(m.id) || [];
          previewAvaChunks.delete(m.id);
          if (m.type === 'done') {
            let total = 0;
            chunks.forEach((c, i) => { total += c.length + (i < chunks.length - 1 ? 2400 : 0); });
            const full = new Float32Array(total);
            let off = 0;
            chunks.forEach((c, i) => {
              full.set(c, off);
              off += c.length + (i < chunks.length - 1 ? 2400 : 0);
            });
            resolve({ type: 'done', id: m.id, audio: full, sampleRate: 24000 });
          } else {
            resolve(m);
          }
        }
      }
    };
    worker.onerror = (ev) => {
      const err = { type: 'error', message: (ev && ev.message) || 'خطای بارگذاری مدل صوتی' };
      for (const [id, resolve] of previewAvaWaiters) {
        previewAvaWaiters.delete(id);
        resolve(Object.assign({ id }, err));
      }
      try {
        worker.terminate();
      } catch (e) {
        /* ignore */
      }
      previewAvaWorker = null;
    };
    previewAvaWorker = worker;
    return worker;
  }

  function previewTtsStop() {
    previewCillaRun++;
    previewPlayStart = 0;
    previewPlayDuration = 0;
    for (const [id, resolve] of previewAvaWaiters) {
      previewAvaWaiters.delete(id);
      resolve({ type: 'error', id, message: 'cancelled' });
    }
    previewAvaChunks.clear();
    if (previewAudioSource) {
      try {
        previewAudioSource.onended = null;
        previewAudioSource.stop();
        previewAudioSource.disconnect();
      } catch (err) {
        /* ignore */
      }
      previewAudioSource = null;
    }
    if (previewAvaWorker) {
      previewAvaSeq++;
      try {
        previewAvaWorker.postMessage({ type: 'cancel', id: previewAvaSeq });
      } catch (err) {
        /* ignore */
      }
    }
  }

  async function previewPlayPcm(audio, sampleRate, rate) {
    const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Ctx) return { ok: false, error: 'پخش صدا در این مرورگر پشتیبانی نمی‌شود.' };
    if (!previewAudioCtx) previewAudioCtx = new Ctx();
    try {
      if (previewAudioCtx.state === 'suspended') await previewAudioCtx.resume();
    } catch (err) {
      /* ignore */
    }
    if (previewAudioSource) {
      try {
        previewAudioSource.onended = null;
        previewAudioSource.stop();
        previewAudioSource.disconnect();
      } catch (err) {
        /* ignore */
      }
      previewAudioSource = null;
    }
    const buffer = previewAudioCtx.createBuffer(1, audio.length, sampleRate);
    buffer.getChannelData(0).set(audio);
    const source = previewAudioCtx.createBufferSource();
    source.buffer = buffer;
    const playbackRate = rate || 1;
    if (playbackRate !== 1) source.playbackRate.value = playbackRate;
    source.connect(previewAudioCtx.destination);
    previewAudioSource = source;
    source.onended = () => {
      if (previewAudioSource === source) previewAudioSource = null;
    };
    source.start();
    previewPlayDuration = ((audio.length / sampleRate) * 1000) / playbackRate;
    previewPlayStart = performance.now();
    return { ok: true, durationMs: previewPlayDuration, sampleRate };
  }

  async function previewTtsSpeakCilla(msg) {
    const text = String(msg.text || '');
    if (!text.trim()) return { ok: false, error: 'متنی برای خواندن وجود ندارد.' };
    if (!(await TT.cillaModelReady())) {
      return { ok: false, error: 'مدل صوتی Cilla Mini دانلود نشده است. آن را از صفحه تنظیمات دانلود کنید.' };
    }
    const voice = TT.CILLA_VOICES[msg.voice] ? msg.voice : 'parisa';
    const rate = Math.min(TT.MAX_SPEECH_RATE, Math.max(TT.MIN_SPEECH_RATE, Number(msg.rate) || 1));
    if (!previewCillaModule) previewCillaModule = await import(ROOT + 'voice/cilla/engine.js');
    const mod = previewCillaModule;
    const pieces = await mod.cillaTextToPieces(text);
    if (!pieces.length) {
      return { ok: false, error: 'متن فارسی قابل خواندن پیدا نشد؛ مدل Cilla Mini فقط فارسی می‌خواند.' };
    }
    previewTtsStop();
    const run = ++previewCillaRun;
    const tts = await mod.loadCilla();
    if (run !== previewCillaRun) return { ok: false, error: 'cancelled' };
    const SR = mod.CILLA_SAMPLE_RATE || 24000;
    const parts = [];
    for (let i = 0; i < pieces.length; i++) {
      if (run !== previewCillaRun) return { ok: false, error: 'cancelled' };
      const pcm = await tts.synth(pieces[i], { voice, temperature: 0.3, seed: 1 + i });
      parts.push(mod.preparePiece(pcm, SR));
    }
    const all = mod.joinPieces(parts, SR);
    const output = Math.abs(rate - 1) > 0.001 ? mod.timeStretchPcm(all, SR, rate) : all;
    const r = await previewPlayPcm(output, SR, 1);
    if (!r.ok) return r;
    return Object.assign(r, { voice });
  }

  async function previewTtsSpeak(msg) {
    if (msg.engine === 'cilla') return previewTtsSpeakCilla(msg);
    const text = String(msg.text || '');
    if (!text.trim()) return { ok: false, error: 'متنی برای خواندن وجود ندارد.' };
    const voice = TT.AVA_VOICES[msg.voice] ? msg.voice : 'parisa';
    const faVoice = typeof msg.faVoice === 'string' && TT.AVA_VOICES[msg.faVoice] && TT.AVA_VOICES[msg.faVoice].lang === 'fa' ? msg.faVoice : '';
    const enVoice = typeof msg.enVoice === 'string' && TT.AVA_VOICES[msg.enVoice] && TT.AVA_VOICES[msg.enVoice].lang === 'en' ? msg.enVoice : '';
    const rate = Math.min(TT.MAX_SPEECH_RATE, Math.max(TT.MIN_SPEECH_RATE, Number(msg.rate) || 1));
    previewTtsStop();
    const worker = previewEnsureAvaWorker();
    const id = ++previewAvaSeq;
    const res = await new Promise((resolve) => {
      previewAvaWaiters.set(id, resolve);
      worker.postMessage({ type: 'speak', id, text, voice, faVoice, enVoice, speed: rate });
    });
    if (!res || res.type !== 'done') {
      return { ok: false, error: (res && res.message) || 'خواندن با مدل صوتی ممکن نشد.' };
    }
    const audio = res.audio;
    const sampleRate = Number(res.sampleRate) || 24000;
    const r = await previewPlayPcm(audio, sampleRate, 1);
    if (!r.ok) return r;
    return Object.assign(r, { voice });
  }

  // ---- Background message handling (same contract as service-worker.js) -----
  async function handleBgMessage(msg) {
    try {
      switch (msg.type) {
        case 'warmup': {
          const r = await engineCall({ type: 'warmup' });
          return { ok: true, ms: r.ms, wasm: r.wasm };
        }
        case 'translate': {
          const src = msg.src === 'fa' ? 'fa' : msg.src === 'en' ? 'en' : '';
          const tgt = msg.tgt === 'fa' ? 'fa' : msg.tgt === 'en' ? 'en' : '';
          if (!src || !tgt || src === tgt) {
            return { ok: false, error: 'فقط ترجمه فارسی ↔ انگلیسی پشتیبانی می‌شود.' };
          }
          const text = typeof msg.text === 'string' ? msg.text : '';
          if (!text.trim()) return { ok: false, error: 'متنی برای ترجمه وجود ندارد.' };
          const opts = msg.opts || {};
          const r = await engineCall({
            type: 'translate',
            text,
            src,
            tgt,
            opts: {
              isHtml: !!opts.isHtml,
              beam: Number(opts.beam) || 1,
              ctrl: Number(opts.ctrl) || 0,
            },
          });
          return { ok: true, text: r.text, ms: r.ms, loadMs: r.loadMs, wasm: r.wasm, beam: r.beam };
        }
        case 'ensure-page-style':
          ensurePageStyle();
          return { ok: true };
        case 'translate-page-in-tab':
          return {
            ok: false,
            error:
              'در این پیش‌نمایش، این دکمه صفحه را ترجمه نمی‌کند؛ صفحه‌های نمونه را در تب‌های «پیش‌نمایش صفحه» باز کنید و از نوار بالای آن‌ها ترجمه را اجرا کنید.',
          };
        case 'restore-page-in-tab':
          return { ok: false, error: 'در پیش‌نمایش قابل اجرا نیست.' };
        case 'tts-speak':
          return previewTtsSpeak(msg);
        case 'tts-status': {
          const elapsed = previewPlayStart ? performance.now() - previewPlayStart : 0;
          const ended = !previewPlayStart || elapsed >= previewPlayDuration;
          return {
            ok: true,
            playing: !ended,
            started: !!previewPlayStart,
            ended,
            elapsedMs: Math.max(0, elapsed),
            durationMs: previewPlayDuration,
          };
        }
        case 'tts-warmup': {
          if (msg.engine === 'cilla') {
            if (!(await TT.cillaModelReady())) return { ok: true, started: false };
            if (!previewCillaModule) previewCillaModule = await import(ROOT + 'voice/cilla/engine.js');
            previewCillaModule.loadCilla().catch(() => {});
            return { ok: true, started: true };
          }
          const worker = previewEnsureAvaWorker();
          worker.postMessage({ type: 'load' });
          return { ok: true, started: true };
        }
        case 'tts-stop':
          previewTtsStop();
          return { ok: true };
        case 'tts-clear':
          previewTtsStop();
          if (msg.engine === 'cilla') {
            if (previewCillaModule) {
              try {
                previewCillaModule.disposeCilla();
              } catch (err) {
                /* ignore */
              }
            }
            return { ok: true };
          }
          if (previewAvaWorker) {
            try {
              previewAvaWorker.terminate();
            } catch (err) {
              /* ignore */
            }
            previewAvaWorker = null;
          }
          return { ok: true };
        default:
          return { ok: false, error: 'درخواست نامعتبر است.' };
      }
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err || 'خطای موتور ترجمه') };
    }
  }

  // ---- Minimal runtime.onMessage bus (used by content.js) -------------------
  const runtimeMessageListeners = [];

  function dispatchRuntimeMessage(message, sender) {
    return new Promise((resolve) => {
      let settled = false;
      const done = (resp) => {
        if (!settled) {
          settled = true;
          resolve(resp);
        }
      };
      let asyncWanted = false;
      for (const fn of runtimeMessageListeners.slice()) {
        try {
          const ret = fn(message, sender || {}, done);
          if (ret === true) asyncWanted = true;
        } catch (err) {
          console.warn('[preview shim] content listener failed:', err);
        }
      }
      if (!asyncWanted) setTimeout(() => done(undefined), 0);
    });
  }

  const runtimeApi = {
    lastError: undefined,
    getURL(p) {
      const rel = String(p == null ? '' : p);
      if (!rel) return ROOT;
      return new URL(rel, ROOT).href;
    },
    async sendMessage(message) {
      if (!message || typeof message !== 'object') return undefined;
      if (message.target === 'bg') return handleBgMessage(message);
      if (message.target === 'content') return dispatchRuntimeMessage(message, { id: 'preview' });
      return undefined;
    },
    onMessage: {
      addListener(fn) {
        if (typeof fn === 'function' && !runtimeMessageListeners.includes(fn)) runtimeMessageListeners.push(fn);
      },
      removeListener(fn) {
        const i = runtimeMessageListeners.indexOf(fn);
        if (i >= 0) runtimeMessageListeners.splice(i, 1);
      },
    },
    openOptionsPage() {
      location.href = ROOT + 'preview-options.html';
    },
    onInstalled: { addListener() {} },
    onStartup: { addListener() {} },
  };

  const tabsApi = {
    async query() {
      return [{ id: 1, active: true, windowId: 1, url: location.href, title: document.title }];
    },
    async sendMessage(tabId, message) {
      if (!message || typeof message !== 'object') return undefined;
      if (message.target === 'content') return dispatchRuntimeMessage(message, { id: 'preview' });
      if (message.target === 'bg') return handleBgMessage(message);
      return undefined;
    },
    onMessage: { addListener() {}, removeListener() {} },
  };

  const chromeShim = {
    runtime: runtimeApi,
    storage: {
      sync: makeArea('sync'),
      local: makeArea('local'),
      onChanged: {
        addListener(fn) {
          if (typeof fn === 'function' && !storageListeners.includes(fn)) storageListeners.push(fn);
        },
        removeListener(fn) {
          const i = storageListeners.indexOf(fn);
          if (i >= 0) storageListeners.splice(i, 1);
        },
      },
    },
    tabs: tabsApi,
  };

  try {
    globalThis.chrome = chromeShim;
  } catch (err) {
    /* fall through to defineProperty */
  }
  if (globalThis.chrome !== chromeShim) {
    try {
      Object.defineProperty(globalThis, 'chrome', { value: chromeShim, configurable: true, writable: true });
    } catch (err) {
      /* ignore */
    }
  }

  console.info('[TinyTranslate preview] shim active — real engine at ' + ROOT + 'engine/worker.js');
})();
