// tiny-ava v2 Web Worker: Unified Bilingual (FA + EN) in-browser TTS.
// Adapted from mallahyari/tiny-ava (Apache-2.0 code, CC BY 4.0 model weights).
// Models are cached locally by the options page (Cache Storage):
// tiny-ava-v2.onnx + persian-g2p-tiny (encoder/decoder) + English lexicon.
// ONNX Runtime Web is bundled inside the extension (voice/ort) so TTS stays offline.

importScripts("../shared/common.js");
importScripts("ort/ort.wasm.min.js");

const CACHE_NAME = TT.AVA_CACHE;
const CACHE_URLS = TT.AVA_MODEL_FILES.map((f) => f.url);
const SAMPLE_RATE = 24000;
const PEAK = 0.99;
const AVA_VOICE_IDS = { parisa: 0, voa_man: 1, mana: 2, en_f2: 3 };

// Exact 84-symbol unified FA + EN table (matches results/v2_bilingual/tiny-ava-v2.json)
const SYMBOLS = [
  "<pad>", "<bos>", "<eos>", "<sp>", "<unk>",
  ",", ".", "?", "!", ";", ":", '"', "'", "(", ")", "—", "…",
  "p", "b", "t", "d", "k", "ɡ", "f", "v", "θ", "ð", "s", "z", "ʃ", "ʒ", "h",
  "m", "n", "ŋ", "l", "ɹ", "j", "w", "tʃ", "dʒ", "ɾ", "ʔ", "q", "x", "r",
  "ə", "ɐ", "ɚ", "ᵻ", "ɪ", "i", "iː", "ɛ", "æ", "ʌ", "ɑː", "ɔ", "ɔː", "ʊ", "uː", "ɜː",
  "eɪ", "aɪ", "ɔɪ", "oʊ", "aʊ", "iə", "oː",
  "ɑːɹ", "ɔːɹ", "oːɹ", "ɪɹ", "ɛɹ", "ʊɹ", "aɪɚ", "aɪə", "əl", "n̩",
  "a", "e", "o", "u", "ɑ",
];
const BOS = "<bos>", EOS = "<eos>", SP = "<sp>", UNK = "<unk>";
const PUNCTUATION = new Set([",", ".", "?", "!", ";", ":", '"', "'", "(", ")", "—", "…"]);
const SYMBOL_TO_ID = Object.fromEntries(SYMBOLS.map((s, i) => [s, i]));
const PHONE_SET = new Set(SYMBOLS.slice(17));
const VOWELS = new Set(SYMBOLS.slice(46));

const VOICES = ["parisa", "voa_man", "mana", "en_f2"];

const REPR1_TO_IPA = {
  a: "a", A: "ɑ", e: "e", o: "o", i: "i", u: "u",
  p: "p", b: "b", t: "t", d: "d", k: "k", g: "ɡ", q: "q", "?": "ʔ",
  f: "f", v: "v", s: "s", z: "z", S: "ʃ", Z: "ʒ", ";": "ʒ", x: "x", h: "h",
  C: "tʃ", j: "dʒ", m: "m", n: "n", l: "l", r: "r", y: "j",
};

const CHAR_MAP = {
  "\u064a": "\u06cc", "\u0649": "\u06cc", "\u0643": "\u06a9", "\u0629": "\u0647",
  "\u06c0": "\u0647", "\u0623": "\u0627", "\u0625": "\u0627", "\u0671": "\u0627",
  "\u0640": "", "\u200b": "", "\u200d": "", "\ufeff": "", "\u00a0": " ",
  "،": ",", "؟": "?", "؛": ";", "«": '"', "»": '"',
  "‘": "'", "’": "'", "“": '"', "”": '"', "–": "—", "―": "—",
};

const EN_LETTERS = {
  a: "ˈeɪ", b: "b ˈiː", c: "s ˈiː", d: "d ˈiː", e: "ˈiː", f: "ˈɛ f", g: "dʒ ˈiː", h: "ˈeɪ tʃ",
  i: "ˈaɪ", j: "dʒ ˈeɪ", k: "k ˈeɪ", l: "ˈɛ l", m: "ˈɛ m", n: "ˈɛ n", o: "ˈoʊ", p: "p ˈiː",
  q: "k j ˈuː", r: "ˈɑːɹ", s: "ˈɛ s", t: "t ˈiː", u: "j ˈuː", v: "v ˈiː", w: "d ˈʌ b əl j uː",
  x: "ˈɛ k s", y: "w ˈaɪ", z: "z ˈiː",
};

const utf8Enc = new TextEncoder();
const utf8Dec = new TextDecoder("utf-8", { fatal: false });

let g2pEncSess = null, g2pDecSess = null, ttsSess = null, enLex = null;
let cancelledId = -1;

function sendStatus(text, progress = null) {
  postMessage({ type: "status", text, progress });
}

async function isCached() {
  try {
    const store = await caches.open(CACHE_NAME);
    const hits = await Promise.all(CACHE_URLS.map((u) => store.match(u)));
    return hits.every(Boolean);
  } catch (_) { return false; }
}

async function readCached(url) {
  const store = await caches.open(CACHE_NAME);
  const hit = await store.match(url);
  if (!hit) return null;
  return new Uint8Array(await hit.arrayBuffer());
}

let loadPromise = null;

async function loadAll() {
  if (ttsSess && g2pEncSess && g2pDecSess && enLex) {
    postMessage({ type: "ready" });
    return;
  }
  if (loadPromise) {
    await loadPromise;
    return;
  }
  loadPromise = (async () => {
  ort.env.wasm.wasmPaths = new URL("./ort/", self.location.href).href;
  ort.env.wasm.numThreads = 1;
  const urls = TT.AVA_MODEL_FILES.map((f) => f.url);
  const encBytes = await readCached(urls[1]);
  const decBytes = await readCached(urls[2]);
  const lexBytes = await readCached(urls[3]);
  const ttsBytes = await readCached(urls[0]);
  if (!encBytes || !decBytes || !lexBytes || !ttsBytes) {
    throw new Error("مدل صوتی tiny-ava v2 دانلود نشده است. آن را از صفحه تنظیمات دانلود کنید.");
  }

  sendStatus("Initializing ONNX Runtime Web...", 0.94);
  enLex = new Map();
  for (const line of utf8Dec.decode(lexBytes).split("\n")) {
    const t = line.indexOf("\t");
    if (t > 0) enLex.set(line.slice(0, t), line.slice(t + 1).trim());
  }
  g2pEncSess = await ort.InferenceSession.create(encBytes, { executionProviders: ["wasm"] });
  g2pDecSess = await ort.InferenceSession.create(decBytes, { executionProviders: ["wasm"] });
  ttsSess = await ort.InferenceSession.create(ttsBytes, { executionProviders: ["wasm"] });

  sendStatus("Ready", 1.0);
  postMessage({ type: "ready" });
  })().catch((err) => {
    loadPromise = null;
    throw err;
  });
  await loadPromise;
}

// ---- Number normalization (the neural model only speaks phonemes, so digits
// must be spelled out in the language of the surrounding text) ----
function toAsciiDigits(text) {
  return String(text).replace(/[\u06F0-\u06F9]/g, (c) => String.fromCharCode(48 + c.charCodeAt(0) - 0x06f0))
    .replace(/[\u0660-\u0669]/g, (c) => String.fromCharCode(48 + c.charCodeAt(0) - 0x0660));
}

const FA_ONES = ["", "یک", "دو", "سه", "چهار", "پنج", "شش", "هفت", "هشت", "نه"];
const FA_TEENS = ["ده", "یازده", "دوازده", "سیزده", "چهارده", "پانزده", "شانزده", "هفده", "هجده", "نوزده"];
const FA_TENS = ["", "ده", "بیست", "سی", "چهل", "پنجاه", "شصت", "هفتاد", "هشتاد", "نود"];
const FA_HUNDREDS = ["", "صد", "دویست", "سیصد", "چهارصد", "پانصد", "ششصد", "هفتصد", "هشتصد", "نهصد"];
const FA_SCALES = ["", "هزار", "میلیون", "میلیارد"];

function faThreeDigits(num) {
  const h = Math.floor(num / 100);
  const r = num % 100;
  const parts = [];
  if (h > 0) parts.push(FA_HUNDREDS[h]);
  if (r >= 10 && r <= 19) parts.push(FA_TEENS[r - 10]);
  else {
    const t = Math.floor(r / 10);
    const o = r % 10;
    if (t > 0) parts.push(FA_TENS[t]);
    if (o > 0) parts.push(FA_ONES[o]);
  }
  return parts.join(" و ");
}

function faIntToWords(n) {
  n = Math.floor(Math.abs(Number(n) || 0));
  if (n === 0) return "صفر";
  if (n >= 1e12) return String(n).split("").map((d) => FA_ONES[Number(d)] || "صفر").join(" ");
  const parts = [];
  let rem = n;
  let scaleIdx = 0;
  while (rem > 0 && scaleIdx < FA_SCALES.length) {
    const chunk = rem % 1000;
    if (chunk > 0) {
      const words = faThreeDigits(chunk);
      const label = FA_SCALES[scaleIdx];
      if (!label) parts.push(words);
      else if (chunk === 1 && scaleIdx === 1) parts.push("هزار");
      else parts.push(words + " " + label);
    }
    rem = Math.floor(rem / 1000);
    scaleIdx++;
  }
  return parts.reverse().join(" و ");
}

function faNumberToken(token) {
  const clean = token.replace(/[,٬]/g, "");
  const m = clean.match(/^(\d+)(?:[.٫\/](\d+))?$/);
  if (!m) return token;
  const intPart = faIntToWords(Number(m[1]));
  if (m[2] == null) return intPart;
  return intPart + " ممیز " + faIntToWords(Number(m[2]));
}

function normalizeNumbersFa(text) {
  let s = toAsciiDigits(text);
  s = s.replace(/(\d{1,2}):(\d{2})/g, (m, h, min) => {
    const hh = Number(h), mm = Number(min);
    if (hh > 24 || mm > 59) return m;
    return mm === 0 ? faIntToWords(hh) : faIntToWords(hh) + " و " + faIntToWords(mm) + " دقیقه";
  });
  s = s.replace(/(\d+(?:[.,٬٫\/]\d+)?)\s*[%٪]/g, (m, num) => faNumberToken(num) + " درصد");
  s = s.replace(/\d+(?:[.,٬]\d{3})*(?:[.٫]\d+)?/g, (m) => faNumberToken(m));
  return s;
}

const EN_ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
  "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const EN_TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
const EN_SCALES = ["", "thousand", "million", "billion", "trillion"];

function enThreeDigits(num) {
  const h = Math.floor(num / 100);
  const r = num % 100;
  const parts = [];
  if (h > 0) parts.push(EN_ONES[h] + " hundred");
  if (r >= 20) {
    const t = Math.floor(r / 10);
    const o = r % 10;
    parts.push(o ? EN_TENS[t] + "-" + EN_ONES[o] : EN_TENS[t]);
  } else if (r > 0) {
    parts.push(EN_ONES[r]);
  }
  return parts.join(" ");
}

function enIntToWords(n) {
  n = Math.floor(Math.abs(Number(n) || 0));
  if (n === 0) return "zero";
  const parts = [];
  let rem = n;
  let scaleIdx = 0;
  while (rem > 0) {
    const chunk = rem % 1000;
    if (chunk > 0) {
      const words = enThreeDigits(chunk);
      const label = EN_SCALES[scaleIdx] || "";
      parts.unshift(label ? words + " " + label : words);
    }
    rem = Math.floor(rem / 1000);
    scaleIdx++;
  }
  return parts.join(" ");
}

function enNumberToken(token) {
  const clean = token.replace(/[,٬]/g, "");
  const m = clean.match(/^(\d+)(?:[.٫\/](\d+))?$/);
  if (!m) return token;
  let out = enIntToWords(Number(m[1]));
  if (m[2] != null) out += " point " + m[2].split("").map((d) => EN_ONES[Number(d)]).join(" ");
  return out;
}

function normalizeNumbersEn(text) {
  let s = toAsciiDigits(text);
  s = s.replace(/(\d{1,2}):(\d{2})/g, (m, h, min) => {
    const hh = Number(h), mm = Number(min);
    if (hh > 24 || mm > 59) return m;
    return mm === 0 ? enIntToWords(hh) : enIntToWords(hh) + " " + enIntToWords(mm);
  });
  s = s.replace(/(\d+(?:[.,٬٫\/]\d+)?)\s*[%٪]/g, (m, num) => enNumberToken(num) + " percent");
  s = s.replace(/\d+(?:[.,٬]\d{3})*(?:[.٫]\d+)?/g, (m) => enNumberToken(m));
  return s;
}

function normalizeText(text) {
  let s = text.normalize("NFC");
  let out = "";
  for (const ch of s) out += (ch in CHAR_MAP) ? CHAR_MAP[ch] : ch;
  out = out.replace(/[\u064b-\u064d\u0652-\u065f\u0670]/g, "");
  out = out.replace(/\.{3,}/g, "…").replace(/-{2,}|\s-\s/g, "—");
  out = out.replace(/\u200c+/g, "\u200c").replace(/\s+\u200c|\u200c\s+/g, " ");
  return out.replace(/\s+/g, " ").trim();
}

function splitSentences(text) {
  const cleaned = text.replace(/[\s\ufeff]+/g, " ").trim();
  if (!cleaned) return [];
  const raw = cleaned.split(/(?<=[.!؟?…]["')\]»]?)\s+/).map(s => s.trim()).filter(s => /[\p{L}\p{N}]/u.test(s));
  // Split longer sentences at commas/semicolons so the first clause is synthesized
  // and starts playing almost immediately while the rest is still being rendered.
  const out = [];
  for (const s of raw) {
    if (s.length <= 55) { out.push(s); continue; }
    const clauses = s.split(/(?<=[،,؛;:—])\s+/).map(c => c.trim()).filter(c => /[\p{L}\p{N}]/u.test(c));
    if (clauses.length > 1) out.push(...clauses);
    else out.push(s);
  }
  return out;
}

function ensureMark(text) {
  const s = text.trim();
  if (!s) return s;
  return ".!؟?…،,;؛:".includes(s.slice(-1)) ? s : s + ".";
}

function splitPunctChunks(text) {
  const pieces = [];
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (!PUNCTUATION.has(ch)) continue;
    const prev = i > 0 ? text[i - 1] : "";
    const nxt = i + 1 < text.length ? text[i + 1] : "";
    if (ch === "'" && /[A-Za-z0-9]/.test(prev) && /[A-Za-z0-9]/.test(nxt)) continue;
    if (".,:".includes(ch) && /\d/.test(prev) && /\d/.test(nxt)) continue;
    const seg = text.slice(start, i).trim();
    if (seg) pieces.push([false, seg]);
    pieces.push([true, ch]);
    start = i + 1;
  }
  const tail = text.slice(start).trim();
  if (tail) pieces.push([false, tail]);
  return pieces;
}

function isFaLetter(ch) {
  return /[\u0621-\u064A\u066E-\u06D3\u06FA-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/.test(ch);
}

// Split mixed Persian/English text into contiguous monolingual runs. Digits,
// spaces and punctuation stay with the surrounding script so an English word
// attached to Persian punctuation (e.g. "API،") is still treated as English.
function splitLangSpans(text) {
  const spans = [];
  let cur = null;
  let buf = "";
  const flush = () => {
    const t = buf.trim();
    if (t && cur) spans.push([cur, t]);
    buf = "";
  };
  for (const ch of String(text || "")) {
    let kind = null;
    if (isFaLetter(ch)) kind = "fa";
    else if (/[A-Za-z]/.test(ch)) kind = "en";
    if (kind) {
      if (cur && kind !== cur) flush();
      cur = kind;
    }
    if (!cur) cur = "fa";
    buf += ch;
  }
  flush();
  return spans;
}

function byt5Encode(text) {
  const bytes = utf8Enc.encode(text);
  const out = new BigInt64Array(bytes.length + 1);
  for (let i = 0; i < bytes.length; i++) out[i] = BigInt(bytes[i] + 3);
  out[bytes.length] = 1n;
  return out;
}

function byt5Decode(ids) {
  const bytes = [];
  for (const id of ids) if (id >= 3 && id <= 258) bytes.push(id - 3);
  return utf8Dec.decode(new Uint8Array(bytes)).trim();
}

async function runFaG2P(clause, maxLen = 256) {
  const inIds = byt5Encode(clause);
  const srcLen = inIds.length;
  const attn = new BigInt64Array(srcLen).fill(1n);
  const encOut = await g2pEncSess.run({
    input_ids: new ort.Tensor("int64", inIds, [1, srcLen]),
    attention_mask: new ort.Tensor("int64", attn, [1, srcLen]),
  });
  const encHidden = encOut.encoder_hidden_states;
  const attnTensor = new ort.Tensor("int64", attn, [1, srcLen]);
  const decIds = [0];
  for (let step = 0; step < maxLen; step++) {
    const dTensor = new ort.Tensor("int64", BigInt64Array.from(decIds.map(BigInt)), [1, decIds.length]);
    const decOut = await g2pDecSess.run({
      decoder_input_ids: dTensor, encoder_hidden_states: encHidden, encoder_attention_mask: attnTensor,
    });
    const logits = decOut.logits.data;
    const vocab = decOut.logits.dims[2];
    const off = (decIds.length - 1) * vocab;
    let bestId = 0, bestVal = -Infinity;
    for (let v = 0; v < vocab; v++) {
      if (logits[off + v] > bestVal) { bestVal = logits[off + v]; bestId = v; }
    }
    if (bestId === 1) break;
    decIds.push(bestId);
  }
  return byt5Decode(decIds.slice(1));
}

function repr1ToWords(repr1) {
  const words = [];
  for (const rawW of repr1.trim().split(/\s+/)) {
    if (!rawW) continue;
    const m = rawW.match(/^(.*?)-(ye|e)$/);
    let stem = m && m[1] ? m[1].replace(/-/g, "") : rawW.replace(/-/g, "");
    const ez = m && m[1] ? m[2] : "";
    if (stem.length >= 2 && stem[0] === "?" && "aAeoiu".includes(stem[1])) stem = stem.slice(1);
    const phones = [];
    for (let i = 0; i < stem.length; i++) {
      if (i + 1 < stem.length && stem[i] === "z" && stem[i + 1] === "h") { phones.push(["ʒ", 0]); i++; continue; }
      const ipa = REPR1_TO_IPA[stem[i]];
      if (ipa) phones.push([ipa, 0]);
    }
    for (let i = phones.length - 1; i >= 0; i--) {
      if (VOWELS.has(phones[i][0])) { phones[i][1] = 1; break; }
    }
    if (ez) {
      for (const ch of ez) {
        const ipa = REPR1_TO_IPA[ch];
        if (ipa) phones.push([ipa, VOWELS.has(ipa) ? 2 : 0]);
      }
    }
    if (phones.length) words.push(phones);
  }
  return words;
}

function enRuleFallback(word) {
  const out = [];
  for (let i = 0; i < word.length;) {
    const r = word.slice(i);
    if (r.startsWith("tion")) { out.push("ʃ", "ə", "n"); i += 4; }
    else if (r.startsWith("ch")) { out.push("tʃ"); i += 2; }
    else if (r.startsWith("sh")) { out.push("ʃ"); i += 2; }
    else if (r.startsWith("th")) { out.push("θ"); i += 2; }
    else if (r.startsWith("ph")) { out.push("f"); i += 2; }
    else if (r.startsWith("ng")) { out.push("ŋ"); i += 2; }
    else if (r.startsWith("ee") || r.startsWith("ea")) { out.push("iː"); i += 2; }
    else if (r.startsWith("oo")) { out.push("uː"); i += 2; }
    else if (r.startsWith("ou") || r.startsWith("ow")) { out.push("aʊ"); i += 2; }
    else if (r.startsWith("ai") || r.startsWith("ay")) { out.push("eɪ"); i += 2; }
    else if (r.startsWith("ck")) { out.push("k"); i += 2; }
    else {
      const m = { a:"æ",b:"b",c:"k",d:"d",e:"ɛ",f:"f",g:"ɡ",h:"h",i:"ɪ",j:"dʒ",k:"k",l:"l",m:"m",n:"n",o:"ɑː",p:"p",q:"k",r:"ɹ",s:"s",t:"t",u:"ʌ",v:"v",w:"w",x:"k s",y:"j",z:"z" }[word[i]];
      if (m) out.push(...m.split(" "));
      i++;
    }
  }
  return out.join(" ");
}

function englishToWords(span) {
  const spaced = span.replace(/([a-z])([A-Z])/g, "$1 $2");
  const words = [];
  for (const m of spaced.matchAll(/[A-Za-z]+(?:'[A-Za-z]+)?/g)) {
    const w = m[0], low = w.toLowerCase();
    let ipaStr = enLex.get(low);
    if (!ipaStr) {
      if ((w.length >= 2 && w.length <= 4 && w === w.toUpperCase() && !/[AEIOU]/.test(w)) || ["AI","UI","UX","ID","OS","TV","PC","OK","FT"].includes(w)) {
        ipaStr = [...low].map(c => EN_LETTERS[c] || "").filter(Boolean).join(" ");
      } else if (low.endsWith("s") && enLex.has(low.slice(0, -1))) {
        ipaStr = enLex.get(low.slice(0, -1)) + " z";
      } else if (low.endsWith("ing") && (enLex.has(low.slice(0, -3)) || enLex.has(low.slice(0, -3) + "e"))) {
        ipaStr = (enLex.get(low.slice(0, -3)) || enLex.get(low.slice(0, -3) + "e")) + " ɪ ŋ";
      } else if (low.endsWith("ed") && (enLex.has(low.slice(0, -2)) || enLex.has(low.slice(0, -2) + "e"))) {
        ipaStr = (enLex.get(low.slice(0, -2)) || enLex.get(low.slice(0, -2) + "e")) + " d";
      } else {
        ipaStr = enRuleFallback(low);
      }
    }
    const units = [];
    for (let u of ipaStr.split(/\s+/)) {
      if (!u) continue;
      let lvl = 0;
      if (u.startsWith("ˈ")) { lvl = 1; u = u.slice(1); }
      else if (u.startsWith("ˌ")) { lvl = 2; u = u.slice(1); }
      if (PHONE_SET.has(u)) units.push([u, lvl]);
    }
    if (units.length) words.push(units);
  }
  return words;
}

// ---- English → Persian-script transliteration (tiny-ava only) ----
// The Persian voices of tiny-ava v2 are trained on Persian phonemes, so feeding
// them raw English phonemes makes English words garbled or dropped. Instead,
// English words inside Persian text are rewritten with Persian letters+diacritics
// (e.g. "Claude" -> "کلود", "Google" -> "گوگِل") and read naturally by the
// selected Persian voice (Parisa/Mana).
const FA_CONS_SET = new Set(Array.from("بپتثجچحخدذرزژسشصضطظعغفقکگلمنه"));
const IPA_FA_CONS = {
  p: "پ", b: "ب", t: "ت", d: "د", k: "ک", "ɡ": "گ", g: "گ", f: "ف", v: "و",
  "θ": "س", "ð": "د", s: "س", z: "ز", "ʃ": "ش", "ʒ": "ژ", h: "ه", m: "م",
  n: "ن", "ŋ": "نگ", l: "ل", "ɹ": "ر", r: "ر", "ɾ": "ر", j: "ی", w: "و",
  "tʃ": "چ", "dʒ": "ج", "q": "ق", x: "خ",
};

function ipaUnitsToPersian(units) {
  let out = "";
  const endsConsonant = () => out.length > 0 && FA_CONS_SET.has(out[out.length - 1]);
  const addVowelMark = (mark) => {
    if (endsConsonant()) out += mark;
    else if (out && out[out.length - 1] === "ی") out += "\u200cا" + mark;
    else out += "ا" + mark;
  };
  for (let u of units) {
    if (!u) continue;
    u = u.replace(/^[ˈˌ]+/, "");
    if (!u) continue;
    if (IPA_FA_CONS[u]) {
      out += IPA_FA_CONS[u];
      continue;
    }
    switch (u) {
      case "iː":
      case "i":
        if (!out) out += "ای";
        else out += "ی";
        break;
      case "ɪ":
      case "e":
      case "ɛ":
      case "ᵻ":
        addVowelMark("ِ");
        break;
      case "æ":
      case "ʌ":
        addVowelMark("َ");
        break;
      case "ə":
        addVowelMark("ِ");
        break;
      case "ɚ":
        if (out.endsWith("ر")) out += "ِ";
        else {
          addVowelMark("ِ");
          out += "ر";
        }
        break;
      case "ɜː":
        addVowelMark("ِ");
        out += "ر";
        break;
      case "ɑː":
      case "ɑ":
        out += out ? "ا" : "آ";
        break;
      case "ɔ":
      case "ɔː":
      case "oː":
        out += out ? "و" : "او";
        break;
      case "uː":
        out += out ? "و" : "او";
        break;
      case "ʊ":
        addVowelMark("ُ");
        break;
      case "oʊ":
        addVowelMark("ُ");
        out += "و";
        break;
      case "aʊ":
        addVowelMark("َ");
        out += "و";
        break;
      case "eɪ":
        addVowelMark("َ");
        out += "ی";
        break;
      case "aɪ":
        if (!out) out += "آی";
        else {
          addVowelMark("َ");
          out += "ی";
        }
        break;
      case "ɔɪ":
        addVowelMark("ُ");
        out += "ی";
        break;
      case "əl":
        addVowelMark("ِ");
        out += "ل";
        break;
      case "n̩":
        out += "ن";
        break;
      default:
        break;
    }
  }
  return out;
}

function englishWordIpaUnits(word) {
  try {
    const low = String(word || "").toLowerCase();
    if (enLex) {
      const hit = enLex.get(low) || (low.endsWith("'s") ? enLex.get(low.slice(0, -2)) : null);
      if (hit) return hit.split(/\s+/).filter(Boolean);
    }
    const ws = englishToWords(word);
    const units = [];
    for (const w of ws) for (const [ph] of w) units.push(ph);
    return units;
  } catch (err) {
    return [];
  }
}

function transliterateLatinWords(text) {
  return String(text || "").replace(/[A-Za-z]+(?:'[A-Za-z]+)?/g, (word) => {
    const units = englishWordIpaUnits(word);
    if (!units.length) return word;
    const fa = ipaUnitsToPersian(units);
    return fa || word;
  });
}

async function phonemizeSpan(text, lang) {
  const norm = normalizeText(ensureMark(text));
  const pChunks = splitPunctChunks(norm);
  const syms = [BOS], stress = [0];
  for (const [isPunct, val] of pChunks) {
    if (isPunct) {
      if (syms[syms.length - 1] !== val && val in SYMBOL_TO_ID) { syms.push(val); stress.push(0); }
      continue;
    }
    const spoken = lang === "fa" ? normalizeNumbersFa(val) : normalizeNumbersEn(val);
    const words = lang === "fa" ? repr1ToWords(await runFaG2P(spoken)) : englishToWords(spoken);
    for (const w of words) {
      const prev = syms[syms.length - 1];
      if (PHONE_SET.has(prev) || prev === UNK) { syms.push(SP); stress.push(0); }
      for (const [ph, lvl] of w) {
        syms.push(PHONE_SET.has(ph) ? ph : UNK);
        stress.push(PHONE_SET.has(ph) ? lvl : 0);
      }
    }
  }
  syms.push(EOS); stress.push(0);
  if (!syms.some(s => PHONE_SET.has(s))) return null;
  return { syms, ids: syms.map(s => SYMBOL_TO_ID[s]), stress };
}

function limitPeak(wave) {
  let m = 0;
  for (let i = 0; i < wave.length; i++) { const a = Math.abs(wave[i]); if (a > m) m = a; }
  if (m <= PEAK || m === 0) return wave;
  const sc = PEAK / m, out = new Float32Array(wave.length);
  for (let i = 0; i < wave.length; i++) out[i] = wave[i] * sc;
  return out;
}

self.onmessage = async (ev) => {
  const msg = ev.data;
  try {
    if (msg.type === "check_cache") {
      const cached = await isCached();
      postMessage({ type: "cache_status", cached });
      if (cached) await loadAll();
      return;
    }
    if (msg.type === "clear_cache") {
      await caches.delete(CACHE_NAME);
      g2pEncSess = null; g2pDecSess = null; ttsSess = null; enLex = null;
      postMessage({ type: "cache_cleared" });
      return;
    }
    if (msg.type === "load") { await loadAll(); return; }
    if (msg.type === "cancel") { cancelledId = msg.id; return; }
    if (msg.type === "speak") {
      const { id, text, voice = "parisa", speed = 1.0, pitchShift = 0.0, pitchRange = 1.05 } = msg;
      await loadAll();
      const primaryVoiceId = AVA_VOICE_IDS[voice] != null ? AVA_VOICE_IDS[voice] : 0;
      const primaryIsFa = !!(TT.AVA_VOICES[voice] && TT.AVA_VOICES[voice].lang === "fa");
      // The unified model has a dedicated English voice (Maya, id 3). English
      // words inside Persian text must be synthesized with that voice —
      // otherwise the Persian voices drop them completely. Likewise Persian
      // words inside English text use the chosen Persian voice.
      const faSpanId = BigInt(
        msg.faVoice && AVA_VOICE_IDS[msg.faVoice] != null && TT.AVA_VOICES[msg.faVoice].lang === "fa"
          ? AVA_VOICE_IDS[msg.faVoice]
          : (primaryIsFa ? primaryVoiceId : 0)
      );
      const enSpanId = BigInt(
        msg.enVoice && AVA_VOICE_IDS[msg.enVoice] != null && TT.AVA_VOICES[msg.enVoice].lang === "en"
          ? AVA_VOICE_IDS[msg.enVoice]
          : 3
      );
      const sents = splitSentences(text);
      if (!sents.length) { postMessage({ type: "error", id, message: "متنی برای خواندن پیدا نشد." }); return; }

      const clampedSpeed = Math.min(3, Math.max(0.5, Number(speed) || 1));
      let chunkCount = 0;
      let chunkIndex = 0;
      for (let i = 0; i < sents.length; i++) {
        const normSent = normalizeText(ensureMark(sents[i]));
        // Persian voices: keep one continuous Persian utterance per sentence and
        // transliterate any English words into Persian script (Claude -> کلود)
        // so they are read by the same Persian voice. English primary voices keep
        // the mono-lingual voice split (Maya for English, Persian voice for Persian spans).
        const spans = primaryIsFa
          ? [["fa", transliterateLatinWords(normSent)]]
          : splitLangSpans(normSent);
        for (const [lang, spanText] of spans) {
          if (cancelledId === id) return;
          const ph = await phonemizeSpan(spanText, lang);
          if (!ph) continue;
          const n = ph.ids.length;
          const spanVoiceId = lang === "fa" ? faSpanId : enSpanId;
          const out = await ttsSess.run({
            tokens: new ort.Tensor("int64", BigInt64Array.from(ph.ids.map(BigInt)), [1, n]),
            stress: new ort.Tensor("int64", BigInt64Array.from(ph.stress.map(BigInt)), [1, n]),
            voice: new ort.Tensor("int64", BigInt64Array.from([spanVoiceId]), [1]),
            speed: new ort.Tensor("float32", Float32Array.from([clampedSpeed]), [1]),
            pitch_shift: new ort.Tensor("float32", Float32Array.from([pitchShift]), [1]),
            pitch_range: new ort.Tensor("float32", Float32Array.from([pitchRange]), [1]),
          });
          if (cancelledId === id) return;
          const wav = new Float32Array(limitPeak(out.audio.data));
          chunkCount++;
          // Stream every sentence/span as soon as it is synthesized so playback starts immediately.
          postMessage({ type: "chunk", id, index: chunkIndex++, audio: wav, sampleRate: SAMPLE_RATE, voice: lang === "fa" ? voice : "en_f2" }, [wav.buffer]);
        }
      }

      if (chunkCount === 0) {
        postMessage({ type: "error", id, message: "متن قابل خواندن پیدا نشد." });
        return;
      }
      postMessage({ type: "done", id });
    }
  } catch (err) {
    postMessage({ type: "error", id: msg.id, message: String(err && err.message ? err.message : err) });
  }
};
