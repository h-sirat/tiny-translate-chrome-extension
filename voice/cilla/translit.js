/*
 * English → Persian-script transliteration for Cilla Mini (same approach as the
 * tiny-ava path in voice/ava-worker.js). Cilla Mini only reads Persian letters,
 * so Latin words are rewritten with Persian letters (e.g. Google → گوگل,
 * Claude → کلود) before the Persian text normaliser runs.
 *
 * When the optional tiny-ava model (and its English lexicon) is already in
 * Cache Storage, that lexicon is reused so common words get the same high
 * quality pronunciation as tiny-ava; otherwise a built-in dictionary plus
 * rule-based English→IPA→Persian conversion is used.
 */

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
const PHONE_SET = new Set(SYMBOLS.slice(17));

const EN_LETTERS = {
  a: "ˈeɪ", b: "b ˈiː", c: "s ˈiː", d: "d ˈiː", e: "ˈiː", f: "ˈɛ f", g: "dʒ ˈiː", h: "ˈeɪ tʃ",
  i: "ˈaɪ", j: "dʒ ˈeɪ", k: "k ˈeɪ", l: "ˈɛ l", m: "ˈɛ m", n: "ˈɛ n", o: "ˈoʊ", p: "p ˈiː",
  q: "k j ˈuː", r: "ˈɑːɹ", s: "ˈɛ s", t: "t ˈiː", u: "j ˈuː", v: "v ˈiː", w: "d ˈʌ b əl j uː",
  x: "ˈɛ k s", y: "w ˈaɪ", z: "z ˈiː",
};

const FA_CONS_SET = new Set(Array.from("بپتثجچحخدذرزژسشصضطظعغفقکگلمنه"));
const IPA_FA_CONS = {
  p: "پ", b: "ب", t: "ت", d: "د", k: "ک", "ɡ": "گ", g: "گ", f: "ف", v: "و",
  "θ": "س", "ð": "د", s: "س", z: "ز", "ʃ": "ش", "ʒ": "ژ", h: "ه", m: "م",
  n: "ن", "ŋ": "نگ", l: "ل", "ɹ": "ر", r: "ر", "ɾ": "ر", j: "ی", w: "و",
  "tʃ": "چ", "dʒ": "ج", "q": "ق", x: "خ",
};

// Common words and tech names, used when the tiny-ava lexicon is not cached.
const WORD_FA = {
  google: "گوگل", claude: "کلود", react: "ری‌اکت", next: "نکست", typescript: "تایپ‌اسکریپت",
  javascript: "جاوااسکریپت", python: "پایتون", java: "جاوا", android: "اندروید", windows: "ویندوز",
  linux: "لینوکس", mac: "مک", ios: "آی‌اواس", chrome: "کروم", openai: "اوپن‌ای‌آی",
  chatgpt: "چت‌جی‌پی‌تی", gpt: "جی‌پی‌تی", api: "ای‌پی‌آی", ai: "ای‌آی", ui: "یو‌آی", ux: "یو‌ایکس",
  app: "اپ", email: "ایمیل", online: "آنلاین", offline: "آفلاین", internet: "اینترنت",
  software: "سافت‌ور", hardware: "هاردور", computer: "کامپیوتر", mobile: "موبایل",
  web: "وب", site: "سایت", server: "سرور", client: "کلاینت", code: "کد", design: "دیزاین",
  data: "دیتا", model: "مدل", update: "آپدیت", download: "دانلود", upload: "آپلود",
  video: "ویدیو", audio: "آدیو", image: "ایمیج", photo: "فوتو", music: "میوزیک",
  hello: "هلو", world: "ورلد", github: "گیت‌هاب", git: "گیت", npm: "ان‌پی‌ام",
  node: "نود", json: "جیسون", html: "اچ‌تی‌ام‌ال", css: "سی‌اس‌اس", sql: "اس‌کیو‌ال",
  telegram: "تلگرام", whatsapp: "واتس‌اپ", instagram: "اینستاگرام", youtube: "یوتیوب",
  twitter: "توییتر", facebook: "فیسبوک", apple: "اپل", microsoft: "مایکروسافت",
  amazon: "آمازون", meta: "متا", nvidia: "انویدیا", samsung: "سامسونگ",
  tehran: "تهران", iran: "ایران", english: "انگلیش", persian: "پرشین",
  file: "فایل", folder: "فولدر", link: "لینک", click: "کلیک", test: "تست",
  version: "ورژن", error: "ارور", bug: "باگ", fix: "فیکس",
  virtual: "ویرچوال", machine: "ماشین", learning: "لرنینگ", deep: "دیپ",
  intelligence: "اینتلیجنس", artificial: "آرتیفیشال", technology: "تکنولوژی",
  science: "ساینس", digital: "دیجیتال", network: "نتورک", security: "سکیوریتی",
  privacy: "پرایوسی", account: "اکانت", password: "پسورد", login: "لاگین",
  proxy: "پروکسی", vpn: "وی‌پی‌ان", dns: "دی‌ان‌اس", ip: "آی‌پی",
  streaming: "استریمینگ", stream: "استریم", platform: "پلتفرم", platforms: "پلتفرمز",
  film: "فیلم", films: "فیلمز", show: "شو", shows: "شوز", government: "گاورمنت",
  law: "لا", industry: "اینداستری", country: "کانتری", revenue: "روونو",
  folha: "فولیا", tv: "تیوی", via: "ویا", media: "مدیا", news: "نیوز",
  is: "ایز", are: "آر", the: "ده", of: "آو", and: "اند", to: "تو", in: "این",
  for: "فور", with: "وید", from: "فرام", this: "دیس", that: "دت", you: "یو",
  your: "یور", my: "مای", we: "وی", they: "دی", it: "ایت", on: "آن", at: "ات",
};

let enLex = null;
let lexPromise = null;

async function loadLexicon() {
  try {
    if (typeof caches === "undefined" || typeof TT === "undefined") return;
    const file = Array.isArray(TT.AVA_MODEL_FILES)
      ? TT.AVA_MODEL_FILES.find((f) => f && f.key === "lexicon_en")
      : null;
    if (!file) return;
    const store = await caches.open(TT.AVA_CACHE);
    const hit = await store.match(file.url);
    if (!hit) return;
    const map = new Map();
    for (const line of (await hit.text()).split("\n")) {
      const t = line.indexOf("\t");
      if (t > 0) map.set(line.slice(0, t), line.slice(t + 1).trim());
    }
    if (map.size) enLex = map;
  } catch (err) {
    /* optional lexicon: ignore errors and use the built-in dictionary/rules */
  }
}

export function ensureEnglishLexicon() {
  if (!lexPromise) lexPromise = loadLexicon();
  return lexPromise;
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
    let ipaStr = enLex ? enLex.get(low) : null;
    if (!ipaStr) {
      if ((w.length >= 2 && w.length <= 4 && w === w.toUpperCase() && !/[AEIOU]/.test(w)) || ["AI","UI","UX","ID","OS","TV","PC","OK","FT"].includes(w)) {
        ipaStr = [...low].map(c => EN_LETTERS[c] || "").filter(Boolean).join(" ");
      } else if (low.endsWith("s") && enLex && enLex.has(low.slice(0, -1))) {
        ipaStr = enLex.get(low.slice(0, -1)) + " z";
      } else if (low.endsWith("ing") && enLex && (enLex.has(low.slice(0, -3)) || enLex.has(low.slice(0, -3) + "e"))) {
        ipaStr = (enLex.get(low.slice(0, -3)) || enLex.get(low.slice(0, -3) + "e")) + " ɪ ŋ";
      } else if (low.endsWith("ed") && enLex && (enLex.has(low.slice(0, -2)) || enLex.has(low.slice(0, -2) + "e"))) {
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

function englishWordToPersian(word) {
  try {
    const low = String(word || "").toLowerCase();
    const base = low.endsWith("'s") ? low.slice(0, -2) : low;
    if (enLex) {
      const ipa = enLex.get(low) || enLex.get(base);
      if (ipa) {
        const fa = ipaUnitsToPersian(ipa.split(/\s+/).filter(Boolean));
        if (fa) return fa;
      }
    }
    if (WORD_FA[low]) return WORD_FA[low];
    if (WORD_FA[base]) return WORD_FA[base];
    const ws = englishToWords(word);
    const units = [];
    for (const w of ws) for (const [ph] of w) units.push(ph);
    return ipaUnitsToPersian(units) || word;
  } catch (err) {
    return word;
  }
}

export function transliterateLatinWords(text) {
  return String(text || "").replace(/[A-Za-z]+(?:'[A-Za-z]+)?/g, (word) => {
    const fa = englishWordToPersian(word);
    return fa || word;
  });
}
