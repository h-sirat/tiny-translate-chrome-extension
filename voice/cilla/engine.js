/*
 * Cilla Mini (mehdi-hf/cilla-mini) — Persian neural TTS for the offscreen document.
 *
 * Wraps the bundled Phonon runtime (voice/cilla/vendor, phonon-tts 0.7.1, MIT OR
 * Apache-2.0) and the Persian text front-end (persian.js, from the Cilla Mini
 * demo). Model files are downloaded on demand by the options page into Cache
 * Storage under TT.CILLA_CACHE and read from there, so read-aloud stays offline.
 */
import { PhononTTS } from './vendor/index.js';
import * as P from './persian.js';
import { ensureEnglishLexicon, transliterateLatinWords } from './translit.js';

export const CILLA_SAMPLE_RATE = 24000;

export { cleanStart, trimSilence, joinPieces } from './persian.js';
export { concatPcm } from './vendor/wav.js';

const fileUrl = (key) => {
  const file = TT.CILLA_MODEL_FILES.find((f) => f.key === key);
  if (!file) throw new Error('فایل مدل صوتی Cilla Mini پیدا نشد: ' + key);
  return file.url;
};

function modelSpec() {
  return {
    weights: { f32: fileUrl('weights') },
    tokenizer: fileUrl('tokenizer'),
    config: fileUrl('config'),
    voices: {
      parisa: fileUrl('voice_parisa'),
      voice1: fileUrl('voice_voice1'),
      voice2: fileUrl('voice_voice2'),
    },
    defaultVoice: 'parisa',
  };
}

let tts = null;
let loadPromise = null;
let counterPromise = null;
let disposeToken = 0;

export function loadCilla() {
  if (tts) return Promise.resolve(tts);
  if (loadPromise) return loadPromise;
  const token = disposeToken;
  loadPromise = (async () => {
    if (!(await TT.cillaModelReady())) {
      throw new Error('مدل صوتی Cilla Mini دانلود نشده است. آن را از صفحه تنظیمات دانلود کنید.');
    }
    const workerUrl = new URL('./vendor/worker.js', import.meta.url).href;
    const model = await PhononTTS.load({
      lang: 'none',
      quant: 'f32',
      device: 'cpu',
      threads: 1,
      cache: true,
      model: modelSpec(),
      workerUrl,
    });
    if (token !== disposeToken) {
      try {
        model.dispose();
      } catch (err) {
        /* ignore */
      }
      throw new Error('بارگذاری مدل صوتی Cilla Mini لغو شد.');
    }
    tts = model;
    return model;
  })().catch((err) => {
    loadPromise = null;
    throw err;
  });
  return loadPromise;
}

function getTokenCounter() {
  if (counterPromise) return counterPromise;
  counterPromise = (async () => {
    const store = await caches.open(TT.CILLA_CACHE);
    const hit = await store.match(fileUrl('tokenizer'));
    if (!hit) throw new Error('توکنایزر مدل صوتی Cilla Mini پیدا نشد؛ مدل را دوباره دانلود کنید.');
    const tokenizerJson = await hit.json();
    return P.makeTokenCounter(tokenizerJson);
  })().catch((err) => {
    counterPromise = null;
    throw err;
  });
  return counterPromise;
}

/** Normalise Persian text and split it into model-sized sentence pieces. */
export async function cillaTextToPieces(text) {
  const count = await getTokenCounter();
  await ensureEnglishLexicon();
  // Cilla Mini only reads Persian letters: transliterate Latin/English words
  // (e.g. Google → گوگل) so they are spoken instead of being dropped.
  const prepared = transliterateLatinWords(text);
  return P.textToPieces(prepared, count);
}

/** RMS of the loudest 20 ms window of a chunk (used to trim leading/trailing silence). */
export function loudestWindow(chunk, sampleRate) {
  const win = Math.floor(0.02 * sampleRate);
  let max = 0;
  for (let i = 0; i < chunk.length; i += win) {
    let sum = 0;
    const end = Math.min(i + win, chunk.length);
    for (let j = i; j < end; j++) sum += chunk[j] * chunk[j];
    max = Math.max(max, Math.sqrt(sum / (end - i)));
  }
  return max;
}

/** Trim a piece's leading/trailing silence and mute its first 70 ms (demo pipeline). */
export function preparePiece(pcm, sampleRate) {
  return P.cleanStart(P.trimSilence(pcm, sampleRate), sampleRate);
}

/**
 * Pitch-preserving time-scale modification (WSOLA / overlap-add).
 * `rate` is the speaking speed: 2 plays twice as fast, 0.5 half as fast, while
 * the voice pitch stays the same (unlike AudioBufferSourceNode.playbackRate).
 */
export function timeStretchPcm(input, sampleRate, rate) {
  rate = Math.min(3, Math.max(0.5, Number(rate) || 1));
  if (!input || !input.length || Math.abs(rate - 1) < 0.001) return input;
  let W = Math.round(sampleRate * 0.026);
  if (W % 2) W++;
  const Hs = W / 2;
  const Ha = Math.max(1, Math.round(Hs * rate));
  const delta = Math.max(1, Math.round(sampleRate * 0.006));
  if (input.length < W * 2) return input;
  const frames = Math.max(1, Math.ceil(input.length / Ha));
  const out = new Float32Array((frames + 1) * Hs);
  const win = new Float32Array(W);
  for (let n = 0; n < W; n++) {
    win[n] = 0.5 * (1 - Math.cos((2 * Math.PI * n) / W));
  }
  const maxQ = input.length - Hs;
  if (maxQ <= 0) return input;
  let prevPos = 0;
  for (let m = 0; m < frames; m++) {
    const outPos = m * Hs;
    let q;
    if (m === 0) {
      q = 0;
    } else {
      // Anchor the ideal analysis position to the frame index: the correlation
      // search may shift a frame by ±delta, but that shift must not accumulate
      // (otherwise voiced speech repeats its pitch period and the tail is lost).
      const ideal = m * Ha;
      const lo = Math.max(0, ideal - delta);
      const hi = Math.min(maxQ, ideal + delta);
      if (lo > hi) {
        q = Math.max(0, Math.min(ideal, maxQ));
      } else {
        const refStart = prevPos + Hs;
        const refLen = Math.min(Hs, input.length - refStart);
        if (refLen <= 0) {
          q = lo;
        } else {
          let bestScore = -Infinity;
          q = lo;
          for (let c = lo; c <= hi; c++) {
            let score = 0;
            for (let n = 0; n < refLen; n++) score += input[refStart + n] * input[c + n];
            if (score > bestScore) {
              bestScore = score;
              q = c;
            }
          }
        }
      }
    }
    prevPos = q;
    for (let n = 0; n < W; n++) {
      const idx = q + n;
      if (idx >= input.length) break;
      out[outPos + n] += input[idx] * win[n];
    }
  }
  // Keep the full final window so its Hann fade reaches zero cleanly.
  const end = Math.min(out.length, (frames + 1) * Hs);
  return out.slice(0, end);
}

export function disposeCilla() {
  disposeToken++;
  if (tts) {
    try {
      tts.dispose();
    } catch (err) {
      /* ignore */
    }
  }
  tts = null;
  loadPromise = null;
  counterPromise = null;
}
