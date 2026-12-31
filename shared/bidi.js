/*
 * TinyTranslate — shared bidi / mixed-script helpers.
 *
 * The model often returns sentences that mix Persian and English (brand names,
 * technical terms, numbers, URLs…).  A plain `dir="auto"` container is not
 * enough for those: the base direction can flip depending on the first word,
 * and punctuation near Latin runs can jump to the wrong side.
 *
 * `TTBidi.appendMixed()` keeps the paragraph's real base direction and wraps
 * every run of the opposite script in a <bdi> with an explicit `dir` + `lang`.
 * That gives the Unicode bidi algorithm clean isolation boundaries while the
 * surrounding sentence keeps its natural reading order.
 */
(function (global) {
  'use strict';

  const RTL_STRONG_SRC =
    '[\\p{Script=Arabic}\\p{Script=Hebrew}\\p{Script=Syriac}\\p{Script=Thaana}\\p{Script=Nko}]';
  const LTR_STRONG_SRC =
    '[\\p{Script=Latin}\\p{Script=Greek}\\p{Script=Cyrillic}\\p{Script=Armenian}0-9]';

  const RTL_STRONG_G = new RegExp(RTL_STRONG_SRC, 'gu');
  const LTR_STRONG_G = new RegExp(LTR_STRONG_SRC, 'gu');
  const RTL_STRONG = new RegExp(RTL_STRONG_SRC, 'u');
  const LTR_STRONG = new RegExp(LTR_STRONG_SRC, 'u');

  // Arabic-script letters only (no digits / punctuation) — used for language detection.
  const FA_LETTER =
    /[\u0621-\u063A\u0641-\u064A\u066E-\u066F\u0671-\u06D3\u06D5\u06E5-\u06E6\u06EE-\u06EF\u06FA-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
  const EN_LETTER = /[A-Za-z\u00C0-\u024F\u1E00-\u1EFF]/;

  function opposite(lang) {
    return lang === 'fa' ? 'en' : lang === 'en' ? 'fa' : null;
  }

  /**
   * Detect whether text is predominantly Persian or English.
   * Ties are resolved by the first strong letter (helpful for mixed phrases).
   * @returns {{lang: 'fa'|'en'|null, fa: number, en: number}}
   */
  function detect(text) {
    let fa = 0;
    let en = 0;
    let first = null;
    for (const ch of String(text || '')) {
      if (FA_LETTER.test(ch)) {
        fa++;
        if (!first) first = 'fa';
      } else if (EN_LETTER.test(ch)) {
        en++;
        if (!first) first = 'en';
      }
    }
    if (!fa && !en) return { lang: null, fa: 0, en: 0 };
    const lang = fa > en ? 'fa' : en > fa ? 'en' : first;
    return { lang, fa, en };
  }

  /**
   * Split text into base-direction runs and isolated opposite-script runs.
   * - baseDir "rtl": gaps between RTL strong characters that contain Latin letters/digits
   *   become `{dir:"ltr"}` runs.
   * - baseDir "ltr": gaps between LTR strong characters that contain Arabic-script
   *   characters/digits become `{dir:"rtl"}` runs.
   * All remaining text stays in `{dir:"base"}` runs and flows with the container.
   * @returns {Array<{dir: 'base'|'ltr'|'rtl', text: string}>}
   */
  function segment(text, baseDir) {
    const src = String(text || '');
    if (!src) return [];
    const base = baseDir === 'rtl' ? 'rtl' : 'ltr';
    const oppDir = base === 'rtl' ? 'ltr' : 'rtl';
    const baseRe = base === 'rtl' ? RTL_STRONG_G : LTR_STRONG_G;
    const oppRe = oppDir === 'ltr' ? LTR_STRONG : RTL_STRONG;
    const out = [];

    const push = (dir, str) => {
      if (!str) return;
      const last = out[out.length - 1];
      if (last && last.dir === dir) last.text += str;
      else out.push({ dir, text: str });
    };

    const pushGap = (gap) => {
      if (!oppRe.test(gap)) {
        push('base', gap);
        return;
      }
      // Keep outer whitespace in the paragraph's base context. Spaces inside
      // an isolated <bdi> can collapse or hang at line wraps in RTL text,
      // which makes "عاشق TypeScript هستم" look like "عاشقTypeScriptهستم".
      const lead = /^\s+/.exec(gap);
      const trail = /\s+$/.exec(gap);
      const leadText = lead ? lead[0] : '';
      const trailText = trail ? trail[0] : '';
      const core = gap.slice(leadText.length, gap.length - trailText.length);
      if (leadText) push('base', leadText);
      if (core) push(oppDir, core);
      if (trailText) push('base', trailText);
    };

    let gapStart = 0;
    let match;
    baseRe.lastIndex = 0;
    while ((match = baseRe.exec(src))) {
      const idx = match.index;
      const ch = match[0];
      if (idx > gapStart) pushGap(src.slice(gapStart, idx));
      push('base', ch);
      gapStart = idx + ch.length;
    }
    if (gapStart < src.length) pushGap(src.slice(gapStart));
    return out;
  }

  /**
   * Append mixed-direction text to a DOM parent using explicit <bdi> isolation.
   * The parent (or an ancestor) must carry the correct base `dir`.
   */
  function appendMixed(parent, text, baseDir) {
    const doc = parent.ownerDocument || document;
    const base = baseDir === 'rtl' ? 'rtl' : 'ltr';
    const frag = doc.createDocumentFragment();
    for (const seg of segment(text, base)) {
      if (seg.dir === 'base') {
        frag.appendChild(doc.createTextNode(seg.text));
      } else {
        const bdi = doc.createElement('bdi');
        bdi.setAttribute('dir', seg.dir);
        bdi.setAttribute('lang', seg.dir === 'ltr' ? 'en' : 'fa');
        bdi.className = seg.dir === 'ltr' ? 'tt-bidi-ltr' : 'tt-bidi-rtl';
        bdi.textContent = seg.text;
        frag.appendChild(bdi);
      }
    }
    parent.appendChild(frag);
    return parent;
  }

  /**
   * Replace all children of `el` with the mixed-direction rendering of `text`.
   */
  function renderMixed(el, text, baseDir) {
    while (el.firstChild) el.removeChild(el.firstChild);
    return appendMixed(el, text, baseDir);
  }

  function appendWordSpans(parent, chunk, baseOffset) {
    const doc = parent.ownerDocument || document;
    const re = /\S+/g;
    let last = 0;
    let m;
    while ((m = re.exec(chunk))) {
      if (m.index > last) parent.appendChild(doc.createTextNode(chunk.slice(last, m.index)));
      const span = doc.createElement('span');
      span.className = 'tt-word';
      const start = baseOffset + m.index;
      span.setAttribute('data-start', String(start));
      span.setAttribute('data-end', String(start + m[0].length));
      span.textContent = m[0];
      parent.appendChild(span);
      last = m.index + m[0].length;
    }
    if (last < chunk.length) parent.appendChild(doc.createTextNode(chunk.slice(last)));
  }

  /**
   * Like renderMixed, but every word becomes a `<span class="tt-word">` carrying
   * its character offsets in the original text. Used while reading text aloud
   * so speech boundary events can highlight the word being spoken.
   */
  function renderWords(el, text, baseDir) {
    const doc = el.ownerDocument || document;
    const src = String(text || '');
    while (el.firstChild) el.removeChild(el.firstChild);
    const base = baseDir === 'rtl' ? 'rtl' : 'ltr';
    const frag = doc.createDocumentFragment();
    let offset = 0;
    for (const seg of segment(src, base)) {
      if (seg.dir === 'base') {
        appendWordSpans(frag, seg.text, offset);
      } else {
        const bdi = doc.createElement('bdi');
        bdi.setAttribute('dir', seg.dir);
        bdi.setAttribute('lang', seg.dir === 'ltr' ? 'en' : 'fa');
        bdi.className = seg.dir === 'ltr' ? 'tt-bidi-ltr' : 'tt-bidi-rtl';
        appendWordSpans(bdi, seg.text, offset);
        frag.appendChild(bdi);
      }
      offset += seg.text.length;
    }
    el.appendChild(frag);
    return el;
  }

  function clearWordHighlight(el) {
    if (!el) return;
    const prev = el.querySelectorAll('.tt-word.is-halo');
    for (const node of prev) node.classList.remove('is-halo');
  }

  /**
   * Add the halo class to the word span overlapping [start, end).
   * Returns the highlighted span (or null when the text has no word spans).
   */
  function highlightWord(el, start, end, options) {
    if (!el) return null;
    const spans = el.querySelectorAll('.tt-word');
    if (!spans.length) return null;
    clearWordHighlight(el);
    const from = Number(start);
    const to = Number.isFinite(Number(end)) && Number(end) > from ? Number(end) : from + 1;
    let target = null;
    let next = null;
    for (const span of spans) {
      const s = Number(span.getAttribute('data-start'));
      const e = Number(span.getAttribute('data-end'));
      if (!Number.isFinite(s) || !Number.isFinite(e)) continue;
      if (from < e && to > s) {
        target = span;
        break;
      }
      if (!next && s >= from) next = span;
    }
    if (!target) target = next;
    if (!target) return null;
    target.classList.add('is-halo');
    if (options && options.reveal) {
      try {
        target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      } catch (err) {
        try {
          target.scrollIntoView(false);
        } catch (err2) {
          /* ignore */
        }
      }
    }
    return target;
  }

  function escapeHtml(text) {
    return String(text == null ? '' : text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /** HTML string variant (handy for tests / templates where DOM is not available). */
  function toHTML(text, baseDir) {
    const base = baseDir === 'rtl' ? 'rtl' : 'ltr';
    let html = '';
    for (const seg of segment(text, base)) {
      if (seg.dir === 'base') html += escapeHtml(seg.text);
      else {
        const cls = seg.dir === 'ltr' ? 'tt-bidi-ltr' : 'tt-bidi-rtl';
        html += `<bdi dir="${seg.dir}" lang="${seg.dir === 'ltr' ? 'en' : 'fa'}" class="${cls}">${escapeHtml(seg.text)}</bdi>`;
      }
    }
    return html;
  }

  function hasLetters(text) {
    const d = detect(text);
    return d.fa + d.en > 0;
  }

  const api = {
    detect,
    opposite,
    segment,
    appendMixed,
    renderMixed,
    renderWords,
    clearWordHighlight,
    highlightWord,
    toHTML,
    escapeHtml,
    hasLetters,
    FA_LETTER,
    EN_LETTER,
    RTL_STRONG,
    LTR_STRONG,
  };

  global.TTBidi = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : self);
