/*
 * TinyTranslate engine worker.
 *
 * Runs the upstream tinytranslate WASM build (single-threaded) completely
 * inside the extension.  All model packs are bundled under /models and are
 * loaded from disk — there are no network requests anywhere in this file.
 *
 * Three upstream builds of the same engine are bundled and tried in order:
 *   relaxed (Relaxed SIMD, ~2-3x faster where supported)
 *   simd    (SIMD128)
 *   scalar  (no SIMD, last-resort fallback)
 *
 * Packs used for the Persian <-> English pair:
 *   core.ttpack
 *   fa.ttpack, fa_in.ttpack, fa_out.ttpack
 *   en.ttpack, en_in.ttpack, en_out.ttpack
 */
'use strict';

const MODELS_BASE = new URL('../models/', self.location.href).href;
const WASM_URLS = [
  { url: new URL('./tinytranslate-relaxed.wasm', self.location.href).href, kind: 'relaxed' },
  { url: new URL('./tinytranslate.wasm', self.location.href).href, kind: 'simd' },
  { url: new URL('./tinytranslate-scalar.wasm', self.location.href).href, kind: 'scalar' },
];

const SUPPORTED = new Set(['fa', 'en']);
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8');

let ex = null;
let wasmKind = '';
let errPtr = 0;
let corePtr = 0;
let trPtr = 0;
let activePair = '';
const packs = new Map();

function memU8() {
  return new Uint8Array(ex.memory.buffer);
}

function readCStr(ptr) {
  if (!ptr) return '';
  const m = memU8();
  let end = ptr;
  while (m[end]) end++;
  return decoder.decode(m.slice(ptr, end));
}

function put(bytes) {
  const ptr = ex.tinytranslate_alloc(bytes.length);
  if (!ptr) throw new Error('حافظه موتور ترجمه کافی نیست.');
  memU8().set(bytes, ptr);
  return { ptr, len: bytes.length };
}

function free(block) {
  if (block && block.ptr) {
    try {
      ex.tinytranslate_dealloc(block.ptr, block.len);
    } catch (err) {
      /* ignore double free during teardown */
    }
  }
}

async function instantiateWasm() {
  let lastErr = null;
  for (const candidate of WASM_URLS) {
    try {
      const res = await fetch(candidate.url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const bytes = await res.arrayBuffer();
      if (!WebAssembly.validate(bytes)) throw new Error('unsupported WebAssembly build');
      const instance = new WebAssembly.Instance(new WebAssembly.Module(bytes), {});
      ex = instance.exports;
      wasmKind = candidate.kind;
      return;
    } catch (err) {
      lastErr = err;
    }
  }
  throw new Error('اجرای موتور WebAssembly ممکن نشد: ' + String((lastErr && lastErr.message) || lastErr));
}

async function initEngine() {
  if (ex) return;
  await instantiateWasm();
  errPtr = ex.tinytranslate_alloc(256);
  if (!errPtr) throw new Error('حافظه موتور ترجمه کافی نیست.');
  memU8()[errPtr] = 0;
}

async function getPack(name) {
  if (packs.has(name)) return packs.get(name);
  const res = await fetch(MODELS_BASE + name + '.ttpack');
  if (!res.ok) throw new Error(`مدل ${name}.ttpack پیدا نشد (${res.status}).`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  packs.set(name, bytes);
  return bytes;
}

async function ensureCore() {
  if (corePtr) return 0;
  const t0 = performance.now();
  const bytes = await getPack('core');
  const block = put(bytes);
  memU8()[errPtr] = 0;
  const ptr = ex.tinytranslate_core_load(block.ptr, block.len, errPtr, 256);
  const message = ptr ? '' : readCStr(errPtr);
  free(block);
  if (!ptr) throw new Error(message || 'بارگذاری هسته مدل ناموفق بود.');
  corePtr = ptr;
  return performance.now() - t0;
}

async function ensurePair(src, tgt) {
  const key = src + '>' + tgt;
  if (trPtr && activePair === key) return 0;
  await ensureCore();
  const t0 = performance.now();
  const [srcLang, srcIn, tgtLang, tgtOut] = await Promise.all([
    getPack(src),
    getPack(src + '_in'),
    getPack(tgt),
    getPack(tgt + '_out'),
  ]);
  if (trPtr) {
    ex.tinytranslate_free(trPtr);
    trPtr = 0;
    activePair = '';
  }
  const a = put(srcLang);
  const b = put(srcIn);
  const c = put(tgtLang);
  const d = put(tgtOut);
  memU8()[errPtr] = 0;
  let ptr = 0;
  let message = '';
  try {
    ptr = ex.tinytranslate_load(
      corePtr,
      a.ptr, a.len,
      b.ptr, b.len,
      c.ptr, c.len,
      d.ptr, d.len,
      errPtr, 256
    );
    if (!ptr) message = readCStr(errPtr);
  } finally {
    free(a);
    free(b);
    free(c);
    free(d);
  }
  if (!ptr) throw new Error(message || `بارگذاری مدل ${key} ناموفق بود.`);
  trPtr = ptr;
  activePair = key;
  return performance.now() - t0;
}

function runTranslation(text, isHtml, beam, ctrl) {
  const utf8 = encoder.encode(text);
  const inp = put(utf8);
  let outPtr = 0;
  try {
    outPtr = ex.tinytranslate_translate(
      trPtr,
      inp.ptr,
      inp.len,
      isHtml ? 1 : 0,
      beam,
      ctrl,
      0
    );
    if (!outPtr) throw new Error('ترجمه ناموفق بود.');
    return readCStr(outPtr);
  } finally {
    if (outPtr) {
      try {
        ex.tinytranslate_string_free(outPtr);
      } catch (err) {
        /* ignore */
      }
    }
    free(inp);
  }
}

function normalizeOptions(opts) {
  const o = opts || {};
  const isHtml = !!o.isHtml;
  let beam = Number(o.beam);
  if (!Number.isFinite(beam) || beam < 1) beam = 1;
  if (beam > 4) beam = 4;
  let ctrl = Number(o.ctrl);
  if (!Number.isFinite(ctrl) || ctrl < 0) ctrl = 0;
  ctrl = Math.floor(ctrl) & 0x3ff;
  return { isHtml, beam: Math.floor(beam), ctrl };
}

async function translate(m) {
  const text = typeof m.text === 'string' ? m.text : '';
  if (!text.trim()) throw new Error('متنی برای ترجمه وجود ندارد.');
  if (!SUPPORTED.has(m.src) || !SUPPORTED.has(m.tgt) || m.src === m.tgt) {
    throw new Error('فقط ترجمه فارسی ↔ انگلیسی پشتیبانی می‌شود.');
  }
  if (!ex) await initEngine();
  const loadMs = await ensurePair(m.src, m.tgt);
  const opts = normalizeOptions(m.opts);
  const t0 = performance.now();
  const out = runTranslation(text, opts.isHtml, opts.beam, opts.ctrl);
  return {
    text: out,
    ms: performance.now() - t0,
    loadMs,
    wasm: wasmKind,
    beam: opts.beam,
  };
}

// One engine instance runs one translation at a time.  Serialize incoming
// messages so two concurrent callers can never interleave during model loading
// (`ensurePair` awaits) or share the WASM state mid-call.
let chain = Promise.resolve();

self.onmessage = (ev) => {
  const m = ev.data || {};
  chain = chain.then(() => handleMessage(m));
};

async function handleMessage(m) {
  const id = m.id;
  try {
    let payload;
    switch (m.type) {
      case 'init': {
        await initEngine();
        payload = { wasm: wasmKind };
        break;
      }
      case 'warmup': {
        await initEngine();
        const ms = await ensureCore();
        payload = { ms, wasm: wasmKind };
        break;
      }
      case 'translate': {
        payload = await translate(m);
        break;
      }
      case 'status': {
        payload = { ready: !!ex, wasm: wasmKind, core: !!corePtr, pair: activePair };
        break;
      }
      default:
        throw new Error('درخواست نامعتبر برای موتور ترجمه.');
    }
    self.postMessage(Object.assign({ type: 'result', id }, payload));
  } catch (err) {
    const message = String((err && err.message) || err || 'خطای موتور ترجمه');
    self.postMessage({ type: 'error', id, message });
  }
}
