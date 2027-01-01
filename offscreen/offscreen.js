/*
 * Offscreen document: owns a small pool of long-lived translation Workers so
 * the service worker can stay lightweight and be suspended at any time without
 * losing the loaded models.  Translation requests are spread across the pool
 * (each worker is single-threaded), which makes page translation run several
 * sections in parallel.  All translation data stays inside the extension
 * process.
 */
'use strict';

const POOL_SIZE =
  globalThis.TT && typeof TT.enginePoolSize === 'function' ? TT.enginePoolSize() : 2;

const pool = TT.createEnginePool({
  workerUrl: chrome.runtime.getURL('engine/worker.js'),
  size: POOL_SIZE,
});

// ---------------------------------------------------------------------------
// Neural read-aloud: tiny-ava v2 (Worker + ONNX Runtime Web) and Cilla Mini
// (Phonon WebAssembly + own Worker), streamed through Web Audio here.
// ---------------------------------------------------------------------------
let avaWorker = null;
let cillaModulePromise = null;
let ttsSeq = 0;
let ttsReq = null;
let audioCtx = null;

function ensureAvaWorker() {
  if (avaWorker) return avaWorker;
  const worker = new Worker(chrome.runtime.getURL('voice/ava-worker.js'));
  worker.onmessage = (ev) => {
    const m = ev.data || {};
    const r = ttsReq;
    if (!r || r.engine !== 'ava' || m.id !== r.id) return;
    if (m.type === 'chunk') {
      if (r.cancelled) return;
      playNeuralChunk(r, m.audio, m.sampleRate || 24000);
    } else if (m.type === 'done' || m.type === 'error') {
      r.done = true;
      if (m.type === 'error') r.error = m.message || 'خواندن با مدل صوتی ممکن نشد.';
      if (!r.firstResolved) {
        r.firstResolved = true;
        r.resolveFirst({ type: 'error', message: r.error || 'متن قابل خواندن پیدا نشد.' });
        if (ttsReq === r) ttsReq = null;
      }
    }
  };
  worker.onerror = (ev) => {
    const message = (ev && ev.message) || 'خطای بارگذاری مدل صوتی';
    const r = ttsReq;
    if (r && r.engine === 'ava') failNeuralReq(r, message);
    try {
      worker.terminate();
    } catch (e) {
      /* ignore */
    }
    avaWorker = null;
  };
  avaWorker = worker;
  return worker;
}

function ensureCillaModule() {
  if (!cillaModulePromise) {
    cillaModulePromise = import(chrome.runtime.getURL('voice/cilla/engine.js')).catch((err) => {
      cillaModulePromise = null;
      throw err;
    });
  }
  return cillaModulePromise;
}

function createNeuralReq(engine, id, opts) {
  const o = opts || {};
  return {
    engine,
    id,
    sampleRate: 24000,
    playbackRate: o.playbackRate || 1,
    leadSec: o.leadSec != null ? o.leadSec : 0.05,
    gapSec: o.gapSec || 0,
    resetGapAfterChunk: !!o.resetGapAfterChunk,
    chunks: 0,
    totalSamples: 0,
    nextTime: 0,
    firstTime: 0,
    wallStart: 0,
    started: false,
    done: false,
    error: null,
    sources: new Set(),
    firstResolved: false,
    resolveFirst: null,
    cancelled: false,
    abortController: null,
  };
}

function failNeuralReq(r, message) {
  if (!r) return;
  r.error = message || 'خواندن با مدل صوتی ممکن نشد.';
  r.done = true;
  if (!r.firstResolved) {
    r.firstResolved = true;
    r.resolveFirst({ type: 'error', message: r.error });
    if (ttsReq === r) ttsReq = null;
  }
}

function stopNeuralSources(req) {
  if (!req || !req.sources) return;
  for (const source of Array.from(req.sources)) {
    try {
      source.onended = null;
      source.stop();
      source.disconnect();
    } catch (e) {
      /* ignore */
    }
  }
  req.sources.clear();
}

function stopNeuralAudio() {
  const r = ttsReq;
  ttsReq = null;
  if (r) {
    r.cancelled = true;
    stopNeuralSources(r);
    if (r.abortController) {
      try {
        r.abortController.abort();
      } catch (e) {
        /* ignore */
      }
    }
    if (!r.firstResolved) {
      r.firstResolved = true;
      r.resolveFirst({ type: 'error', message: 'cancelled' });
    }
  }
  if (avaWorker) {
    ttsSeq++;
    try {
      avaWorker.postMessage({ type: 'cancel', id: ttsSeq });
    } catch (e) {
      /* ignore */
    }
  }
}

function getAudioCtx() {
  if (!audioCtx) {
    const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Ctx) throw new Error('پخش صدا در این مرورگر پشتیبانی نمی‌شود.');
    audioCtx = new Ctx();
  }
  return audioCtx;
}

function playNeuralChunk(r, audio, sampleRate) {
  if (!r || r.cancelled || !audio || !audio.length) return;
  let ctx;
  try {
    ctx = getAudioCtx();
  } catch (e) {
    failNeuralReq(r, String((e && e.message) || e));
    return;
  }
  try {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  } catch (e) {
    /* ignore */
  }
  const sr = Number(sampleRate) || 24000;
  r.sampleRate = sr;
  const playbackRate = r.playbackRate || 1;
  const duration = audio.length / sr / playbackRate;
  let startAt;
  if (r.chunks === 0) {
    startAt = ctx.currentTime + r.leadSec;
  } else {
    startAt = r.nextTime + r.gapSec;
    if (startAt < ctx.currentTime + 0.01) startAt = ctx.currentTime + 0.01;
  }
  if (r.resetGapAfterChunk) r.gapSec = 0;
  const buffer = ctx.createBuffer(1, audio.length, sr);
  buffer.getChannelData(0).set(audio);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  if (playbackRate !== 1) source.playbackRate.value = playbackRate;
  source.connect(ctx.destination);
  source.onended = () => {
    r.sources.delete(source);
    try {
      source.disconnect();
    } catch (e) {
      /* ignore */
    }
  };
  source.start(startAt);
  r.sources.add(source);
  r.nextTime = startAt + duration;
  if (r.chunks === 0) {
    r.firstTime = startAt;
    r.wallStart = performance.now() + (startAt - ctx.currentTime) * 1000;
    r.started = true;
  }
  r.chunks++;
  r.totalSamples += audio.length;
  if (!r.firstResolved) {
    r.firstResolved = true;
    r.resolveFirst({ type: 'started', sampleRate: sr, durationMs: duration * 1000 });
  }
}

function neuralStatus() {
  const r = ttsReq;
  if (!r) return { playing: false, started: false, ended: true, elapsedMs: 0, durationMs: 0 };
  const sampleRate = r.sampleRate || 24000;
  const playbackRate = r.playbackRate || 1;
  const synthesizedMs = ((r.totalSamples / sampleRate) * 1000) / playbackRate;
  // Use the AudioContext clock, not wall time: it freezes while the context is
  // suspended (e.g. while resume() is pending) and includes underflow gaps in
  // the scheduled timeline, so the highlight/end never runs ahead of the audio.
  const nowCtx = audioCtx ? audioCtx.currentTime : 0;
  const elapsedMs = r.started && audioCtx ? Math.max(0, (nowCtx - r.firstTime) * 1000) : 0;
  const timelineMs = r.started ? Math.max(synthesizedMs, (r.nextTime - r.firstTime) * 1000) : synthesizedMs;
  const ended = !!(r.done && r.started && nowCtx >= r.nextTime - 0.025);
  if (ended) {
    stopNeuralSources(r);
    if (ttsReq === r) ttsReq = null;
  }
  return {
    playing: !!r.started && !ended,
    started: !!r.started,
    ended,
    elapsedMs,
    durationMs: r.done ? timelineMs : 0,
    synthesizedMs,
    error: r.error || null,
  };
}

async function speakAva(msg) {
  const text = typeof msg.text === 'string' ? msg.text : '';
  if (!text.trim()) throw new Error('متنی برای خواندن وجود ندارد.');
  if (text.length > 20000) throw new Error('متن برای خواندن صوتی بیش از حد طولانی است.');
  const voice = TT.AVA_VOICES[msg.voice] ? msg.voice : 'parisa';
  const faVoice = typeof msg.faVoice === 'string' && TT.AVA_VOICES[msg.faVoice] && TT.AVA_VOICES[msg.faVoice].lang === 'fa' ? msg.faVoice : '';
  const enVoice = typeof msg.enVoice === 'string' && TT.AVA_VOICES[msg.enVoice] && TT.AVA_VOICES[msg.enVoice].lang === 'en' ? msg.enVoice : '';
  const rate = Math.min(TT.MAX_SPEECH_RATE, Math.max(TT.MIN_SPEECH_RATE, Number(msg.rate) || 1));
  const worker = ensureAvaWorker();
  stopNeuralAudio();
  const id = ++ttsSeq;
  const req = createNeuralReq('ava', id, {
    playbackRate: 1,
    leadSec: 0.05,
    gapSec: 0.08,
    resetGapAfterChunk: false,
  });
  ttsReq = req;
  const first = new Promise((resolve) => {
    req.resolveFirst = resolve;
  });
  worker.postMessage({ type: 'speak', id, text, voice, faVoice, enVoice, speed: rate });
  const res = await first;
  if (!res || res.type === 'error') {
    if (ttsReq === req) ttsReq = null;
    const message = (res && res.message) || 'خواندن با مدل صوتی ممکن نشد.';
    throw new Error(message);
  }
  return { streaming: true, sampleRate: res.sampleRate || 24000, firstChunkMs: res.durationMs || 0 };
}

async function speakCilla(msg) {
  const text = typeof msg.text === 'string' ? msg.text : '';
  if (!text.trim()) throw new Error('متنی برای خواندن وجود ندارد.');
  if (text.length > 20000) throw new Error('متن برای خواندن صوتی بیش از حد طولانی است.');
  const voice = TT.CILLA_VOICES[msg.voice] ? msg.voice : 'parisa';
  const rate = Math.min(TT.MAX_SPEECH_RATE, Math.max(TT.MIN_SPEECH_RATE, Number(msg.rate) || 1));
  if (!(await TT.cillaModelReady())) {
    throw new Error('مدل صوتی Cilla Mini دانلود نشده است. آن را از صفحه تنظیمات دانلود کنید.');
  }
  const mod = await ensureCillaModule();
  const pieces = await mod.cillaTextToPieces(text);
  if (!pieces || !pieces.length) {
    throw new Error('متن فارسی قابل خواندن پیدا نشد؛ مدل Cilla Mini فقط فارسی می‌خواند.');
  }
  stopNeuralAudio();
  const id = ++ttsSeq;
  const req = createNeuralReq('cilla', id, {
    playbackRate: 1,
    leadSec: 0.06,
    gapSec: 0,
    resetGapAfterChunk: true,
  });
  req.abortController = new AbortController();
  ttsReq = req;
  const first = new Promise((resolve) => {
    req.resolveFirst = resolve;
  });
  const SR = mod.CILLA_SAMPLE_RATE || 24000;
  const KEEP = Math.floor(0.12 * SR);
  const isActive = () => !req.cancelled && ttsReq === req && !req.abortController.signal.aborted;

  (async () => {
    try {
      const tts = await mod.loadCilla();
      if (!isActive()) return;
      if (Math.abs(rate - 1) > 0.001) {
        // Non-default speed: stretch each sentence's PCM with WSOLA (pitch stays
        // the same) instead of changing AudioBufferSourceNode.playbackRate.
        for (let i = 0; i < pieces.length; i++) {
          if (!isActive()) return;
          const raw = await tts.synth(pieces[i], {
            voice,
            temperature: 0.3,
            seed: 1 + i,
            signal: req.abortController.signal,
          });
          if (!isActive()) return;
          const clean = mod.preparePiece(raw, SR);
          if (!clean || !clean.length) continue;
          const stretched = mod.timeStretchPcm(clean, SR, rate);
          if (!stretched || !stretched.length) continue;
          req.gapSec = i > 0 && req.chunks > 0 ? 0.15 : 0;
          playNeuralChunk(req, stretched, SR);
        }
      } else {
      for (let i = 0; i < pieces.length; i++) {
        if (!isActive()) return;
        // A short pause before each sentence after the first (demo uses 150 ms).
        req.gapSec = i > 0 ? 0.15 : 0;
        const stream = tts.stream(pieces[i], {
          voice,
          temperature: 0.3,
          seed: 1 + i,
          signal: req.abortController.signal,
        });
        let started = false;
        let lead = new Float32Array(0);
        let held = [];
        let sumsq = 0;
        let n = 0;
        for await (const chunk of stream) {
          if (!isActive()) {
            try {
              stream.cancel();
            } catch (e) {
              /* ignore */
            }
            return;
          }
          for (let j = 0; j < chunk.length; j++) sumsq += chunk[j] * chunk[j];
          n += chunk.length;
          const speech =
            mod.loudestWindow(chunk, SR) > Math.max(0.001, 0.04 * Math.sqrt(sumsq / Math.max(1, n)));
          if (!started) {
            if (!speech) {
              lead = mod.concatPcm([lead, chunk]);
              if (lead.length > KEEP) lead = lead.slice(lead.length - KEEP);
              continue;
            }
            started = true;
            req.gapSec = i > 0 && req.chunks > 0 ? 0.15 : 0;
            playNeuralChunk(req, mod.cleanStart(mod.concatPcm([lead, chunk]), SR), SR);
          } else if (speech) {
            for (const h of held) {
              req.gapSec = 0;
              playNeuralChunk(req, h, SR);
            }
            held = [];
            req.gapSec = 0;
            playNeuralChunk(req, chunk, SR);
          } else {
            held.push(chunk);
          }
        }
        if (started && held.length) {
          const tail = mod.concatPcm(held).slice(0, KEEP);
          req.gapSec = 0;
          playNeuralChunk(req, tail, SR);
        }
      }
      }
      if (!isActive()) return;
      req.done = true;
      if (!req.firstResolved) {
        req.firstResolved = true;
        req.resolveFirst({ type: 'error', message: 'متن قابل خواندن پیدا نشد.' });
        if (ttsReq === req) ttsReq = null;
      }
    } catch (err) {
      if (!isActive()) return;
      failNeuralReq(req, String((err && err.message) || err));
    }
  })();

  const res = await first;
  if (!res || res.type === 'error') {
    if (ttsReq === req) ttsReq = null;
    const message = (res && res.message) || 'خواندن با مدل صوتی ممکن نشد.';
    throw new Error(message);
  }
  return { streaming: true, sampleRate: res.sampleRate || SR, firstChunkMs: res.durationMs || 0 };
}

async function handle(msg) {
  switch (msg.type) {
    case 'tts-speak':
      return msg.engine === 'cilla' ? speakCilla(msg) : speakAva(msg);
    case 'tts-status':
      return neuralStatus();
    case 'tts-stop':
      stopNeuralAudio();
      return {};
    case 'tts-clear':
      if (msg.engine === 'cilla') {
        if (ttsReq && ttsReq.engine === 'cilla') stopNeuralAudio();
        try {
          const mod = await ensureCillaModule();
          mod.disposeCilla();
        } catch (e) {
          /* ignore */
        }
      } else {
        if (ttsReq && ttsReq.engine === 'ava') stopNeuralAudio();
        if (avaWorker) {
          try {
            avaWorker.postMessage({ type: 'clear_cache' });
            avaWorker.terminate();
          } catch (e) {
            /* ignore */
          }
          avaWorker = null;
        }
      }
      return {};
    case 'tts-warmup': {
      if (msg.engine === 'cilla') {
        if (!(await TT.cillaModelReady())) return { started: false };
        const mod = await ensureCillaModule();
        mod.loadCilla().catch(() => {});
        return { started: true };
      }
      const worker = ensureAvaWorker();
      worker.postMessage({ type: 'load' });
      return { started: true };
    }
    case 'warmup':
      return pool.schedule({ type: 'warmup' });
    case 'translate': {
      const text = typeof msg.text === 'string' ? msg.text : '';
      if (!text.trim()) throw new Error('متنی برای ترجمه وجود ندارد.');
      if (text.length > 20000) throw new Error('متن برای ترجمه بیش از حد طولانی است.');
      const src = msg.src === 'fa' ? 'fa' : msg.src === 'en' ? 'en' : '';
      const tgt = msg.tgt === 'fa' ? 'fa' : msg.tgt === 'en' ? 'en' : '';
      if (!src || !tgt || src === tgt) {
        throw new Error('فقط ترجمه فارسی ↔ انگلیسی پشتیبانی می‌شود.');
      }
      return pool.schedule({
        type: 'translate',
        text,
        src,
        tgt,
        opts: msg.opts || {},
      });
    }
    case 'status':
      return pool.stats();
    default:
      throw new Error('درخواست نامعتبر برای موتور ترجمه.');
  }
}

// Exposed so browsers without the offscreen API (Firefox, Safari) can host the
// engine directly in the background page and call handle() without messaging.
globalThis.TTEngineHost = { handle };

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || msg.target !== 'offscreen') return undefined;
  handle(msg)
    .then((res) => {
      const out = Object.assign({}, res);
      delete out.type;
      delete out.id;
      sendResponse(Object.assign({ ok: true }, out));
    })
    .catch((err) => {
      sendResponse({ ok: false, error: String((err && err.message) || err || 'خطای موتور ترجمه') });
    });
  return true;
});
