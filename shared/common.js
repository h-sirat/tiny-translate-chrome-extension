/*
 * Browser API namespace shim.
 * Chrome (and Edge/Opera) expose `chrome.*`, Safari only exposes the
 * promise-based `browser.*`, and Firefox exposes both.  When `chrome` is
 * missing, alias `browser` onto it so the rest of the code can keep calling
 * `chrome.*` with promises everywhere.  In Chrome `chrome` already exists, so
 * this does nothing there.
 */
(function (global) {
  if (typeof global.chrome === 'undefined' && typeof global.browser !== 'undefined') {
    global.chrome = global.browser;
  }
})(typeof globalThis !== 'undefined' ? globalThis : self);

/*
 * TinyTranslate — shared constants and small browser helpers.
 * Loaded by the popup, options page, content script and service worker.
 */
(function (global) {
  'use strict';

  const TT = global.TT || (global.TT = {});

  // Safari serves extension pages from safari-web-extension:// (Chrome uses
  // chrome-extension://, Firefox moz-extension://).
  TT.isSafari = function () {
    try {
      return (
        typeof chrome !== 'undefined' &&
        chrome.runtime &&
        typeof chrome.runtime.getURL === 'function' &&
        String(chrome.runtime.getURL('')).startsWith('safari-web-extension://')
      );
    } catch (err) {
      return false;
    }
  };

  TT.LANGS = {
    fa: { code: 'fa', name: 'فارسی', english: 'Persian', dir: 'rtl', speech: 'fa-IR' },
    en: { code: 'en', name: 'انگلیسی', english: 'English', dir: 'ltr', speech: 'en-US' },
  };
  TT.ORDER = ['fa', 'en'];
  TT.opposite = (lang) => (lang === 'fa' ? 'en' : lang === 'en' ? 'fa' : null);
  TT.langName = (lang) => (TT.LANGS[lang] ? TT.LANGS[lang].name : lang);
  TT.langDir = (lang) => (lang === 'fa' ? 'rtl' : 'ltr');
  TT.langSpeech = (lang) => (lang === 'fa' ? 'fa-IR' : 'en-US');

  TT.POPUP_LIMIT = 5000;
  TT.SELECTION_LIMIT = 6000;

  /**
   * How many engine workers may translate concurrently.  The WASM engine is
   * single-threaded, so page translation speeds up by spreading sections over
   * several workers (each keeps its own loaded model).  Keep one core free for
   * the UI and scale down on low-memory machines so we never exhaust RAM.
   */
  TT.enginePoolSize = function () {
    const nav = global.navigator || {};
    const cores = Math.max(1, Math.min(16, Math.floor(Number(nav.hardwareConcurrency)) || 4));
    const mem = Number(nav.deviceMemory) || 8;
    let n = Math.min(4, Math.max(2, cores - 1));
    if (mem <= 2) n = 1;
    else if (mem <= 4) n = Math.min(n, 2);
    return Math.max(1, n);
  };

  // Model control bitmask values (see tinytranslate.h).
  TT.TONE_VALUES = { auto: 0, formal: 4, informal: 2, plural: 8 };
  TT.SPEAKER_VALUES = { auto: 0, female: 1, male: 32 };
  TT.LISTENER_VALUES = { auto: 0, female: 16, male: 64 };
  TT.TONE_LABELS = { auto: 'خودکار', formal: 'رسمی', informal: 'خودمانی', plural: 'خطاب جمع' };
  TT.SPEAKER_LABELS = { auto: 'خودکار', female: 'زن', male: 'مرد' };
  TT.LISTENER_LABELS = { auto: 'خودکار', female: 'زن', male: 'مرد' };

  // ---- Neural read-aloud voice: tiny-ava v2 (downloaded on demand) ----
  // Code: Apache-2.0 (mallahyari/tiny-ava), model weights: CC BY 4.0.
  TT.AVA_CACHE = 'tiny-ava-v2-v1';
  TT.AVA_BASE_URL = 'https://raw.githubusercontent.com/mallahyari/tiny-ava/main/';
  TT.AVA_MODEL_FILES = [
    { key: 'model', path: 'demo/assets/tiny-ava-v2.onnx', bytes: 36034045 },
    { key: 'g2p_encoder', path: 'demo/assets/g2p/g2p_encoder.onnx', bytes: 3459754 },
    { key: 'g2p_decoder', path: 'demo/assets/g2p/g2p_decoder.onnx', bytes: 5305604 },
    { key: 'lexicon_en', path: 'demo/assets/lexicon_en.tsv', bytes: 3454357 },
  ].map((f) => Object.assign(f, { url: TT.AVA_BASE_URL + f.path }));
  TT.AVA_TOTAL_BYTES = TT.AVA_MODEL_FILES.reduce((sum, f) => sum + f.bytes, 0);
  // Voice ids match the model's `voice` input (0 = Parisa, 2 = Mana, 3 = Maya).
  TT.AVA_VOICES = {
    parisa: { id: 'parisa', lang: 'fa', label: 'پریسا', desc: 'فارسی زنانه — صدای مدل هوش مصنوعی' },
    mana: { id: 'mana', lang: 'fa', label: 'مانا', desc: 'فارسی زنانه — صدای ضبط‌شدهٔ انسانی' },
    en_f2: { id: 'en_f2', lang: 'en', label: 'مایا (Maya)', desc: 'انگلیسی آمریکایی زنانه' },
  };

  // ---- Neural read-aloud voice: Cilla Mini (Persian, downloaded on demand) ----
  // Model: mehdi-hf/cilla-mini (CC BY-NC 4.0, non-commercial), runtime: Phonon / phonon-tts
  // (MIT OR Apache-2.0). The model repo is gated, so files come from its public demo Space,
  // pinned to that Space's revision so a cached download stays valid.
  // phonon-tts keeps its files in Cache Storage under the cache name below, keyed by URL.
  TT.CILLA_CACHE = 'phonon-tts-v1';
  TT.CILLA_BASE_URL =
    'https://huggingface.co/spaces/mehdi-hf/cilla-mini-demo/resolve/4e521dd7adb9538dfdfeee989b002dc769441510/';
  TT.CILLA_MODEL_FILES = [
    { key: 'weights', path: 'model/model.safetensors', bytes: 111736656 },
    { key: 'tokenizer', path: 'model/tokenizer.json', bytes: 742883 },
    { key: 'config', path: 'model/config.json', bytes: 2032 },
    { key: 'voice_parisa', path: 'model/voices/parisa.safetensors', bytes: 133208 },
    { key: 'voice_voice1', path: 'model/voices/voice1.safetensors', bytes: 110680 },
    { key: 'voice_voice2', path: 'model/voices/voice2.safetensors', bytes: 118872 },
  ].map((f) => Object.assign(f, { url: TT.CILLA_BASE_URL + f.path }));
  TT.CILLA_TOTAL_BYTES = TT.CILLA_MODEL_FILES.reduce((sum, f) => sum + f.bytes, 0);
  // Cilla Mini is Persian-only; English text keeps using tiny-ava Maya or system voices.
  TT.CILLA_VOICES = {
    parisa: { id: 'parisa', lang: 'fa', label: 'پریسا', desc: 'فارسی زنانه — Cilla Mini' },
    voice1: { id: 'voice1', lang: 'fa', label: 'زنانه ۱', desc: 'فارسی زنانه — Cilla Mini' },
    voice2: { id: 'voice2', lang: 'fa', label: 'مردانه ۲', desc: 'فارسی مردانه — Cilla Mini' },
  };

  // Speaking rate for read-aloud (speechSynthesis); applies to audio only.
  TT.MIN_SPEECH_RATE = 0.5;
  TT.MAX_SPEECH_RATE = 3;
  TT.DEFAULT_SPEECH_RATE = 1;

  TT.DEFAULT_SETTINGS = {
    instantSelection: false,
    showTrigger: true,
    saveHistory: true,
    tone: 'auto',
    speaker: 'auto',
    listener: 'auto',
    faSpeechRate: TT.DEFAULT_SPEECH_RATE, // Persian read-aloud speed
    enSpeechRate: TT.DEFAULT_SPEECH_RATE, // English read-aloud speed
    autoRead: false, // read translation aloud automatically once it appears
    faVoice: 'auto', // 'auto' | 'sys:<voiceURI>' | 'ava:<voiceId>' | 'cilla:<voiceId>'
    enVoice: 'auto',
  };

  TT.normalizeSettings = function (raw) {
    const input = raw && typeof raw === 'object' ? raw : {};
    const s = Object.assign({}, TT.DEFAULT_SETTINGS, input);
    // Migrate the old source/translation speech rates to per-language rates.
    // Persian was usually the translation, English usually the source.
    if (input.faSpeechRate == null && input.speechRate != null) s.faSpeechRate = input.speechRate;
    if (input.enSpeechRate == null && input.sourceSpeechRate != null) s.enSpeechRate = input.sourceSpeechRate;
    delete s.speechRate;
    delete s.sourceSpeechRate;
    if (!(s.tone in TT.TONE_VALUES)) s.tone = 'auto';
    if (!(s.speaker in TT.SPEAKER_VALUES)) s.speaker = 'auto';
    if (!(s.listener in TT.LISTENER_VALUES)) s.listener = 'auto';
    if (!TT.isValidVoiceValue(s.faVoice, 'fa')) s.faVoice = 'auto';
    if (!TT.isValidVoiceValue(s.enVoice, 'en')) s.enVoice = 'auto';
    for (const key of ['faSpeechRate', 'enSpeechRate']) {
      let rate = Number(s[key]);
      if (!Number.isFinite(rate)) rate = TT.DEFAULT_SPEECH_RATE;
      s[key] = Math.min(TT.MAX_SPEECH_RATE, Math.max(TT.MIN_SPEECH_RATE, Math.round(rate * 10) / 10));
    }
    s.instantSelection = !!s.instantSelection;
    s.showTrigger = s.showTrigger !== false;
    s.saveHistory = s.saveHistory !== false;
    s.autoRead = !!s.autoRead;
    return s;
  };

  TT.speechRateForLang = function (settings, lang) {
    const key = lang === 'fa' ? 'faSpeechRate' : 'enSpeechRate';
    const rate = Number(settings && settings[key]);
    if (!Number.isFinite(rate)) return TT.DEFAULT_SPEECH_RATE;
    return Math.min(TT.MAX_SPEECH_RATE, Math.max(TT.MIN_SPEECH_RATE, Math.round(rate * 10) / 10));
  };

  TT.getSettings = async function () {
    try {
      const stored = await chrome.storage.sync.get(null);
      return TT.normalizeSettings(stored);
    } catch (err) {
      return TT.normalizeSettings({});
    }
  };

  TT.saveSettings = async function (patch) {
    await chrome.storage.sync.set(patch);
  };

  TT.ctrlMaskFromSettings = function (s) {
    const src = s || {};
    return (
      (TT.TONE_VALUES[src.tone] || 0) |
      (TT.SPEAKER_VALUES[src.speaker] || 0) |
      (TT.LISTENER_VALUES[src.listener] || 0)
    );
  };

  // ---- Recent translations (stored locally, never uploaded) ----
  const HISTORY_KEY = 'tt_history_v1';

  TT.getHistory = async function () {
    try {
      const stored = await chrome.storage.local.get({ [HISTORY_KEY]: [] });
      return Array.isArray(stored[HISTORY_KEY]) ? stored[HISTORY_KEY] : [];
    } catch (err) {
      return [];
    }
  };

  TT.addHistory = async function (entry) {
    try {
      const settings = await TT.getSettings();
      if (!settings.saveHistory) return;
      const src = String(entry.source || '').trim();
      if (!src || !entry.translation) return;
      const list = await TT.getHistory();
      const item = {
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
        source: src,
        translation: String(entry.translation),
        from: entry.from,
        to: entry.to,
        ts: Date.now(),
      };
      const filtered = list.filter(
        (x) => !(x.source === item.source && x.from === item.from && x.to === item.to)
      );
      filtered.unshift(item);
      await chrome.storage.local.set({ [HISTORY_KEY]: filtered.slice(0, 30) });
    } catch (err) {
      // History is a convenience; never break translation because of it.
    }
  };

  TT.clearHistory = async function () {
    try {
      await chrome.storage.local.set({ [HISTORY_KEY]: [] });
    } catch (err) {
      /* ignore */
    }
  };

  // ---- Messaging to the service worker ----
  TT.friendlyError = function (err) {
    const raw = String((err && err.message) || err || 'خطای ناشناخته');
    if (/Receiving end does not exist|Could not establish connection/i.test(raw)) {
      return 'ارتباط با موتور ترجمه برقرار نشد. لطفاً دوباره تلاش کنید.';
    }
    if (/No SW|back\/forward cache|Extension context invalidated/i.test(raw)) {
      return 'اکستنشن به‌روزرسانی شده است؛ لطفاً این صفحه را دوباره بارگذاری کنید.';
    }
    if (/Failed to fetch|NetworkError/i.test(raw)) {
      return 'بارگذاری مدل ترجمه ناموفق بود. فایل‌های اکستنشن را بررسی کنید.';
    }
    if (
      /Cannot access (contents of )?(url|a )|Cannot access a chrome|chrome:\/\/|moz-extension:\/\/|about:|safari-web-extension:\/\/|safari-extension:\/\/|extensions gallery|cannot be scripted|Missing host permission|must request permission/i.test(
        raw
      )
    ) {
      return 'ترجمه این صفحه ممکن نیست؛ صفحات داخلی مرورگر، فروشگاه افزونه‌ها و برخی صفحات محافظت‌شده قابل ترجمه نیستند.';
    }
    return raw;
  };

  TT.sendBg = async function (type, payload) {
    try {
      const res = await chrome.runtime.sendMessage(Object.assign({ target: 'bg', type }, payload || {}));
      if (!res || typeof res !== 'object') {
        return { ok: false, error: 'پاسخی از موتور ترجمه دریافت نشد.' };
      }
      if (!res.ok && res.error) res.error = TT.friendlyError(res.error);
      return res;
    } catch (err) {
      return { ok: false, error: TT.friendlyError(err) };
    }
  };

  // ---- Clipboard ----
  TT.copyText = async function (text) {
    const value = String(text == null ? '' : text);
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch (err) {
      // Fallback for pages that deny the async clipboard API.
      try {
        const ta = document.createElement('textarea');
        ta.value = value;
        ta.setAttribute('readonly', '');
        ta.style.cssText =
          'position:fixed;top:-9999px;left:-9999px;opacity:0;pointer-events:none;font-size:16px;';
        (document.body || document.documentElement).appendChild(ta);
        ta.select();
        ta.setSelectionRange(0, value.length);
        const ok = document.execCommand('copy');
        ta.remove();
        return ok;
      } catch (e2) {
        return false;
      }
    }
  };

  // ---- Read-aloud voice selection (system voices + neural models) ----
  TT.isValidVoiceValue = function (value, lang) {
    const v = String(value || '');
    if (v === 'auto') return true;
    if (v.startsWith('sys:')) return v.length > 4;
    for (const kind of ['ava', 'cilla']) {
      if (!v.startsWith(kind + ':')) continue;
      // Safari suspends the background page AudioContext (autoplay policy), so
      // the neural voices cannot play there; treat them as unavailable and fall
      // back to the system voices.
      if (TT.isSafari()) return false;
      const set = kind === 'ava' ? TT.AVA_VOICES : TT.CILLA_VOICES;
      const id = v.slice(kind.length + 1);
      return !!(set[id] && (!lang || set[id].lang === lang));
    }
    return false;
  };

  TT.voiceForLang = function (settings, lang) {
    const s = settings || TT.DEFAULT_SETTINGS;
    return lang === 'fa' ? s.faVoice || 'auto' : s.enVoice || 'auto';
  };

  TT.parseVoiceValue = function (value) {
    const v = String(value || 'auto');
    if (v.startsWith('ava:')) return { kind: 'ava', voice: v.slice(4) };
    if (v.startsWith('cilla:')) return { kind: 'cilla', voice: v.slice(6) };
    if (v.startsWith('sys:')) return { kind: 'system', voiceURI: v.slice(4) };
    return { kind: 'auto' };
  };

  TT.listSystemVoices = function (lang) {
    const base = String(lang || '').toLowerCase().split('-')[0];
    let voices = [];
    try {
      voices = global.speechSynthesis ? global.speechSynthesis.getVoices() || [] : [];
    } catch (err) {
      voices = [];
    }
    const out = [];
    const seen = new Set();
    for (const v of voices) {
      if (!v) continue;
      const vlang = String(v.lang || '').toLowerCase().replace(/_/g, '-');
      if (vlang !== base && !vlang.startsWith(base + '-')) continue;
      const key = v.voiceURI || v.name;
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push(v);
    }
    return out;
  };

  async function neuralModelReady(cacheName, files) {
    try {
      if (!global.caches) return false;
      const store = await global.caches.open(cacheName);
      for (const f of files) {
        if (!(await store.match(f.url))) return false;
      }
      return true;
    } catch (err) {
      return false;
    }
  }

  TT.avaModelReady = function () {
    return neuralModelReady(TT.AVA_CACHE, TT.AVA_MODEL_FILES);
  };

  TT.cillaModelReady = function () {
    return neuralModelReady(TT.CILLA_CACHE, TT.CILLA_MODEL_FILES);
  };

  // Preload downloaded neural models that the current voice selection uses, so the
  // first read-aloud click is fast. Missing (not downloaded) models are left alone.
  TT.warmNeuralModels = async function (settings) {
    if (TT.isSafari()) return;
    const s = settings || TT.DEFAULT_SETTINGS;
    const wants = (prefix) =>
      String(s.faVoice || '').startsWith(prefix) || String(s.enVoice || '').startsWith(prefix);
    if (wants('ava:') && (await TT.avaModelReady())) {
      TT.sendBg('tts-warmup', { engine: 'ava' });
    }
    if (wants('cilla:') && (await TT.cillaModelReady())) {
      TT.sendBg('tts-warmup', { engine: 'cilla' });
    }
  };

  /**
   * Fill a <select> with voice choices for a language:
   *  - خودکار (best system voice)
   *  - tiny-ava v2 neural voices (only usable once the model is downloaded)
   *  - Cilla Mini Persian neural voices (only usable once the model is downloaded)
   *  - installed system voices
   * Values: 'auto' | 'sys:<voiceURI>' | 'ava:<voiceId>' | 'cilla:<voiceId>'
   */
  TT.populateVoiceSelect = function (select, lang, currentValue, hasAva, hasCilla) {
    if (!select || !global.document) return;
    const doc = select.ownerDocument;
    const value = TT.isValidVoiceValue(currentValue, lang) ? currentValue : 'auto';
    const frag = doc.createDocumentFragment();
    const addOption = (parent, val, label, disabled) => {
      const opt = doc.createElement('option');
      opt.value = val;
      opt.textContent = label;
      if (disabled) opt.disabled = true;
      parent.appendChild(opt);
      return opt;
    };
    addOption(frag, 'auto', 'خودکار (بهترین صدای سیستم)');

    const avaVoices = Object.values(TT.AVA_VOICES).filter((v) => v.lang === lang);
    if (!TT.isSafari() && hasAva && avaVoices.length) {
      const group = doc.createElement('optgroup');
      group.label = 'مدل tiny-ava v2 (آفلاین)';
      for (const v of avaVoices) addOption(group, 'ava:' + v.id, `${v.label} — ${v.desc}`);
      frag.appendChild(group);
    }

    const cillaVoices = Object.values(TT.CILLA_VOICES).filter((v) => v.lang === lang);
    if (!TT.isSafari() && hasCilla && cillaVoices.length) {
      const group = doc.createElement('optgroup');
      group.label = 'مدل Cilla Mini (آفلاین)';
      for (const v of cillaVoices) addOption(group, 'cilla:' + v.id, `${v.label} — ${v.desc}`);
      frag.appendChild(group);
    }

    const sysGroup = doc.createElement('optgroup');
    sysGroup.label = 'صداهای سیستم';
    const sysVoices = TT.listSystemVoices(lang);
    let hasCurrentSys = false;
    if (!sysVoices.length) {
      // Safari does not list the installed Persian voices via getVoices(), yet
      // reading with "auto" works (Safari picks the system voice for the
      // utterance language), so don't claim that no voice was found there.
      addOption(
        sysGroup,
        'sys:none',
        TT.isSafari()
          ? '— صداهای سیستم در سافاری خودکار انتخاب می‌شوند —'
          : '— صدای سیستمی برای این زبان پیدا نشد —',
        true
      );
    }
    for (const v of sysVoices) {
      const uri = v.voiceURI || v.name;
      const val = 'sys:' + uri;
      if (val === value) hasCurrentSys = true;
      const name = v.name || uri;
      const langLabel = v.lang ? ` (${v.lang})` : '';
      addOption(sysGroup, val, `${name}${langLabel}`);
    }
    if (value.startsWith('sys:') && !hasCurrentSys) {
      addOption(sysGroup, value, `صدای سیستمی: ${value.slice(4)}`);
    }
    frag.appendChild(sysGroup);
    select.replaceChildren(frag);
    select.value = value;
    if (select.value !== value) select.value = 'auto';
  };

  // ---- Speech synthesis (system voices or neural models) ----
  let speechToken = 0;
  let neuralBusy = false;

  // Names of the operating system's regular speaking voices (macOS/iOS,
  // Windows and Chrome OS). They are preferred over novelty/effect voices so
  // English uses a natural system voice just like Persian does.
  const PREFERRED_VOICES = [
    'samantha', 'alex', 'daniel', 'karen', 'moira', 'rishi', 'tessa', 'serena',
    'ava', 'allison', 'susan', 'tom', 'zoe', 'evan', 'nathan', 'joelle', 'noelle',
    'kate', 'oliver', 'sonia', 'libby', 'ryan', 'aria', 'jenny', 'guy', 'david',
    'zira', 'mark', 'hazel', 'george', 'sara', 'linda', 'heather', 'catherine',
    'james', 'richard', 'dariush', 'laila', 'sara', 'yuna', 'milena', 'paulina',
  ];
  const NOVELTY_VOICES = [
    'albert', 'bad news', 'bahh', 'bells', 'boing', 'bubbles', 'cellos',
    'good news', 'jester', 'organ', 'superstar', 'trinoids', 'whisper',
    'wobble', 'zarvox', 'fred', 'junior', 'ralph', 'grandma', 'grandpa',
    'rocko', 'shelley', 'flo', 'eddy', 'reed', 'kathy', 'sandy',
  ];

  /**
   * Pick the best installed voice for a language. Local/system voices are
   * strongly preferred, then regular voices over novelty/effect ones, then
   * the exact locale, then the system default voice.
   */
  TT.pickVoice = function (voices, lang, preferredURI) {
    const list = Array.isArray(voices) ? voices : [];
    if (!list.length) return null;
    if (preferredURI) {
      const chosen = list.find((v) => v && (v.voiceURI === preferredURI || v.name === preferredURI));
      if (chosen) return chosen;
    }
    const code = String(TT.langSpeech(lang) || '').toLowerCase();
    const base = code.split('-')[0];
    let best = null;
    let bestScore = -Infinity;
    for (const voice of list) {
      if (!voice) continue;
      const vlang = String(voice.lang || '').toLowerCase().replace(/_/g, '-');
      if (!vlang) continue;
      let score = 0;
      if (vlang === code) score += 30;
      else if (vlang.startsWith(base + '-')) score += 12;
      else if (vlang === base) score += 8;
      else if (vlang.startsWith(base)) score += 4;
      else continue;
      const name = String(voice.name || '').toLowerCase();
      const baseName = name.replace(/\s*\(.*$/, '').trim();
      if (voice.localService === true) score += 40;
      else if (voice.localService === false) score -= 60;
      if (voice.default === true) score += 25;
      if (/^google\b/.test(name)) score -= 45;
      if (PREFERRED_VOICES.some((n) => baseName === n || name.startsWith(n + ' ') || name.startsWith(n + '('))) {
        score += 35;
      }
      if (/\b(enhanced|premium|natural)\b/.test(name)) score += 8;
      if (NOVELTY_VOICES.some((n) => baseName === n || name.startsWith(n + ' ') || name.startsWith(n + '('))) {
        score -= 80;
      }
      if (score > bestScore) {
        bestScore = score;
        best = voice;
      }
    }
    return best;
  };

  // options: { rate?: number, onWord?: (startIndex, endIndex) => void }
  // Uses a neural model (tiny-ava v2 or Cilla Mini) when the selected voice for
  // the language belongs to one and that model is downloaded; otherwise (or on
  // failure) falls back to the operating system's speechSynthesis voices.
  TT.speak = function (text, lang, onState, options) {
    const opts = options || {};
    // Replace non-breaking spaces 1:1 and keep surrounding whitespace so the
    // indices in the spoken string still match the text shown in the UI (and in
    // the source textarea mirror used for word highlighting).
    const clean = String(text || '').replace(/\u00a0/g, ' ');
    if (!clean.trim()) return false;
    const rate = Math.min(TT.MAX_SPEECH_RATE, Math.max(TT.MIN_SPEECH_RATE, Number(opts.rate) || 1));
    const onWord = typeof opts.onWord === 'function' ? opts.onWord : null;
    const baseLang = String(TT.langSpeech(lang) || 'en').toLowerCase().startsWith('fa') ? 'fa' : 'en';
    let words = [];
    if (onWord) {
      const re = /\S+/g;
      let m;
      while ((m = re.exec(clean))) words.push({ start: m.index, end: m.index + m[0].length });
    }
    const myToken = ++speechToken;

    // Cancel a previous neural utterance (system speech is cancelled inside
    // startSystem via speechSynthesis.cancel()).
    if (neuralBusy) {
      neuralBusy = false;
      TT.sendBg('tts-stop');
    }

    let ended = false;
    let boundarySeen = false;
    let lastBoundary = 0;
    let lastBoundaryIndex = -1;
    let currentWord = -1;
    let ticker = null;
    let endTimer = null;
    let pollTimer = null;
    let startedAt = 0;
    const clearTimers = () => {
      if (ticker) {
        clearInterval(ticker);
        ticker = null;
      }
      if (endTimer) {
        clearTimeout(endTimer);
        endTimer = null;
      }
      if (pollTimer) {
        clearTimeout(pollTimer);
        pollTimer = null;
      }
    };
    const finish = (state) => {
      if (ended) return;
      ended = true;
      clearTimers();
      if (onState) onState(state);
    };
    const emit = (start, end) => {
      if (ended || !onWord) return;
      try {
        onWord(start, end);
      } catch (err) {
        /* highlighting must never break speech */
      }
    };
    const emitWord = (idx) => {
      if (idx < 0 || idx >= words.length || idx === currentWord) return;
      currentWord = idx;
      emit(words[idx].start, words[idx].end);
    };

    // ---- System speechSynthesis path ----
    // Fallback schedule for voices that do not emit word boundary events:
    // approximate each word's start from its length at the speaking rate.
    const schedule = [];
    let totalMs = 0;
    if (onWord && words.length) {
      const msPerChar = 1000 / (12.5 * rate);
      let acc = 0;
      for (const w of words) {
        schedule.push(acc);
        acc += (w.end - w.start + 1) * msPerChar;
      }
      totalMs = acc;
    }
    const startTicker = (resetStart) => {
      if (!onWord || !words.length || ended) return;
      if (resetStart || !ticker) startedAt = Date.now();
      if (ticker) return;
      ticker = setInterval(() => {
        if (ended) {
          clearTimers();
          return;
        }
        const now = Date.now();
        // Real word-boundary events are authoritative while they keep advancing;
        // otherwise simulate from elapsed time (voices that emit no boundary
        // events, only sentence events, or repeated/stuck charIndex values).
        if (boundarySeen && now - lastBoundary < 1300) return;
        const elapsed = now - startedAt;
        if (elapsed > totalMs + 2500) return;
        let idx = 0;
        for (let i = 0; i < schedule.length; i++) {
          if (schedule[i] <= elapsed) idx = i;
          else break;
        }
        emitWord(idx);
      }, 70);
    };

    const startSystem = (preferredURI) => {
      const synth = global.speechSynthesis;
      const Utterance = global.SpeechSynthesisUtterance;
      if (!synth || !Utterance) {
        finish('unsupported');
        return;
      }
      try {
        synth.cancel();
        const utter = new Utterance(clean);
        const code = TT.langSpeech(lang);
        utter.lang = code;
        utter.rate = rate;
        utter.pitch = 1;
        const speakNow = () => {
          if (ended) return;
          if (myToken !== speechToken) {
            finish('end');
            return;
          }
          try {
            let voices = [];
            try {
              voices = synth.getVoices() || [];
            } catch (err) {
              voices = [];
            }
            const voice = TT.pickVoice(voices, lang, preferredURI);
            if (voice) utter.voice = voice;
            synth.speak(utter);
            // Start the highlight clock right away: some system voices never fire
            // `start` or word boundary events (notably certain English voices).
            startTicker(true);
          } catch (err) {
            finish('end');
          }
        };
        utter.onstart = () => {
          if (myToken !== speechToken) return;
          lastBoundary = Date.now();
          startTicker(true);
          if (onState) onState('start');
        };
        utter.onboundary = (ev) => {
          if (!onWord || ended || myToken !== speechToken) return;
          if (ev && ev.name && ev.name !== 'word') return;
          const idx = ev && Number(ev.charIndex);
          if (!Number.isFinite(idx)) return;
          // Ignore repeated events for the same position (stuck charIndex).
          if (idx === lastBoundaryIndex) return;
          lastBoundaryIndex = idx;
          boundarySeen = true;
          lastBoundary = Date.now();
          startTicker(false);
          let wi = words.findIndex((w) => idx >= w.start && idx < w.end);
          if (wi < 0) wi = words.findIndex((w) => w.start >= idx);
          if (wi >= 0) emitWord(wi);
        };
        utter.onend = () => finish('end');
        utter.onerror = () => finish('end');
        // Cancel + speak synchronously can be ignored by some Chrome builds; a tiny
        // delay makes repeated clicks reliable. If the voice list has not loaded
        // yet (first click after page load), wait briefly for `voiceschanged`.
        let initialVoices = [];
        try {
          initialVoices = synth.getVoices() || [];
        } catch (err) {
          initialVoices = [];
        }
        if (initialVoices.length || typeof synth.addEventListener !== 'function') {
          setTimeout(speakNow, 30);
        } else {
          let started = false;
          const onVoices = () => {
            if (started) return;
            started = true;
            try {
              synth.removeEventListener('voiceschanged', onVoices);
            } catch (err) {
              /* ignore */
            }
            speakNow();
          };
          try {
            synth.addEventListener('voiceschanged', onVoices);
          } catch (err) {
            /* ignore */
          }
          setTimeout(onVoices, 220);
        }
      } catch (err) {
        finish('end');
      }
    };

    // ---- neural model path (rendered + streamed + played in the offscreen doc) ----
    const wordSchedule = [];
    let totalChars = 0;
    for (const w of words) {
      wordSchedule.push(totalChars);
      totalChars += w.end - w.start + 1;
    }
    const startNeural = (engine, voiceId, faVoice, enVoice) => {
      neuralBusy = true;
      // Rough duration estimate used only for word highlighting until the real duration is known.
      const estimateMs = Math.max(400, (clean.length / (13 * rate)) * 1000);
      let actualMs = 0;
      let elapsedMs = 0;
      let pollAt = 0;
      TT.sendBg('tts-speak', {
        engine,
        text: clean,
        voice: voiceId,
        rate,
        faVoice: faVoice || '',
        enVoice: enVoice || '',
      }).then((res) => {
        if (ended) return;
        if (myToken !== speechToken) {
          finish('end');
          return;
        }
        if (!res || !res.ok) {
          // Model missing or failed: fall back to the best system voice.
          if (res && res.error) console.warn('[TinyTranslate] neural read-aloud failed:', res.error);
          neuralBusy = false;
          startSystem(null);
          return;
        }
        if (onState) onState('start');
        pollAt = Date.now();
        if (onWord && words.length) {
          ticker = setInterval(() => {
            if (ended || myToken !== speechToken) return;
            const elapsed = elapsedMs + (pollAt ? Date.now() - pollAt : 0);
            const total = actualMs > 0 ? actualMs : estimateMs;
            const p = Math.max(0, Math.min(0.985, elapsed / Math.max(200, total)));
            const target = p * totalChars;
            let idx = 0;
            for (let i = 0; i < wordSchedule.length; i++) {
              if (wordSchedule[i] <= target) idx = i;
              else break;
            }
            emitWord(idx);
          }, 70);
        }
        const poll = () => {
          if (ended) return;
          TT.sendBg('tts-status').then((st) => {
            if (ended) return;
            if (myToken !== speechToken) {
              finish('end');
              return;
            }
            if (!st || !st.ok) {
              neuralBusy = false;
              finish('end');
              return;
            }
            elapsedMs = Number(st.elapsedMs) || 0;
            pollAt = Date.now();
            if (st.durationMs) actualMs = Math.max(120, Number(st.durationMs) || 0);
            if (st.error || st.ended) {
              neuralBusy = false;
              finish('end');
              return;
            }
            pollTimer = setTimeout(poll, 220);
          });
        };
        poll();
      });
    };

    const run = (settings) => {
      if (myToken !== speechToken) return;
      const s = settings || TT.DEFAULT_SETTINGS;
      const value = TT.voiceForLang(s, baseLang);
      const parsed = TT.parseVoiceValue(value);
      const voices = parsed.kind === 'ava' ? TT.AVA_VOICES : parsed.kind === 'cilla' ? TT.CILLA_VOICES : null;
      // Safari cannot play the neural audio prepared in the background page, so
      // always use the system voice there.
      if (!TT.isSafari() && voices && voices[parsed.voice]) {
        const faSel = TT.parseVoiceValue(s.faVoice);
        const enSel = TT.parseVoiceValue(s.enVoice);
        const pick = (sel) => (sel.kind === parsed.kind && voices[sel.voice] ? sel.voice : '');
        startNeural(parsed.kind, parsed.voice, pick(faSel), pick(enSel));
      } else if (parsed.kind === 'system') {
        startSystem(parsed.voiceURI);
      } else {
        startSystem(null);
      }
    };

    try {
      if (global.chrome && chrome.storage && chrome.storage.sync && typeof TT.getSettings === 'function') {
        TT.getSettings().then(run).catch(() => run(null));
      } else {
        run(null);
      }
      return true;
    } catch (err) {
      finish('end');
      return false;
    }
  };

  TT.stopSpeak = function () {
    speechToken++;
    if (neuralBusy) {
      neuralBusy = false;
      TT.sendBg('tts-stop');
    }
    try {
      if (global.speechSynthesis) global.speechSynthesis.cancel();
    } catch (err) {
      /* ignore */
    }
  };

  TT.debounce = function (fn, ms) {
    let timer = null;
    const wrapped = function (...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), ms);
    };
    wrapped.cancel = () => clearTimeout(timer);
    return wrapped;
  };

  global.TT = TT;
  if (typeof module !== 'undefined' && module.exports) module.exports = TT;
})(typeof globalThis !== 'undefined' ? globalThis : self);
