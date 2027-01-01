/*
 * TinyTranslate — popup translator.
 * Offline Persian <-> English translation with auto direction detection,
 * mixed-direction rendering, copy/listen, history and tone controls.
 */
(() => {
  'use strict';

  const TT = globalThis.TT;
  const TTBidi = globalThis.TTBidi;
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const POPUP_ICONS = {
    copy: [
      'M9 9h11v11H9z',
      'M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1',
    ],
    check: ['M20 6 9 17l-5-5'],
    volume: [
      'M11 5 6 9H2v6h4l5 4V5Z',
      'M15.5 8.5a5 5 0 0 1 0 7',
      'M19 5a10 10 0 0 1 0 14',
    ],
    retry: ['M21 12a9 9 0 1 1-2.6-6.4', 'M21 3v6h-6'],
    swap: ['M7 7h12l-3.2-3.2', 'M17 17H5l3.2 3.2'],
    stop: ['M8 5h8a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3Z'],
  };
  const POPUP_SOLID_ICONS = new Set(['stop']);

  const state = {
    sourceMode: 'auto',
    detected: null,
    effectiveSource: 'en',
    target: 'fa',
    output: '',
    outputSource: null,
    outputLang: null,
    busy: false,
    reqSeq: 0,
    settings: TT.normalizeSettings({}),
    history: [],
    engineReady: false,
    pageBusy: false,
    hasAvaModel: false,
    hasCillaModel: false,
  };

  let els = {};
  let toastTimer = null;
  let copyTimer = null;
  let outputSpeakSeq = 0;
  let outputSpeakActive = false;
  let inputSpeakSeq = 0;
  let inputSpeakActive = false;

  function $(id) {
    return document.getElementById(id);
  }

  function faNum(n) {
    return Number(n).toLocaleString('fa-IR');
  }

  function makeIcon(name, size) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    const solid = POPUP_SOLID_ICONS.has(name);
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', String(size || 15));
    svg.setAttribute('height', String(size || 15));
    svg.setAttribute('fill', solid ? 'currentColor' : 'none');
    svg.setAttribute('stroke', solid ? 'none' : 'currentColor');
    svg.setAttribute('stroke-width', '1.8');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    for (const d of POPUP_ICONS[name] || []) {
      const path = document.createElementNS(SVG_NS, 'path');
      path.setAttribute('d', d);
      svg.appendChild(path);
    }
    return svg;
  }

  function h(tag, props, ...kids) {
    const node = document.createElement(tag);
    if (props) {
      for (const key of Object.keys(props)) {
        const value = props[key];
        if (value == null || value === false) continue;
        if (key === 'class') node.className = value;
        else if (key === 'text') node.textContent = value;
        else if (value === true) node.setAttribute(key, '');
        else node.setAttribute(key, String(value));
      }
    }
    const append = (kid) => {
      if (kid == null || kid === false) return;
      if (Array.isArray(kid)) kid.forEach(append);
      else node.appendChild(kid.nodeType ? kid : document.createTextNode(String(kid)));
    };
    kids.forEach(append);
    return node;
  }

  // ---------------------------------------------------------------------------
  // Direction + UI state
  // ---------------------------------------------------------------------------
  function computeDirection() {
    const input = els.input.value;
    const detected = TTBidi.detect(input).lang;
    if (state.sourceMode === 'auto') {
      state.detected = detected;
      state.effectiveSource = detected || state.effectiveSource || 'en';
    } else {
      state.detected = detected;
      state.effectiveSource = state.sourceMode;
    }
    state.target = TT.opposite(state.effectiveSource) || 'fa';
  }

  function setEngineStatus(kind, text, title) {
    els.engineStatus.dataset.state = kind;
    els.engineText.textContent = text;
    if (title !== undefined) els.engineStatus.title = title;
  }

  function defaultEngineTitle() {
    return 'ترجمه کاملاً روی دستگاه شما انجام می‌شود';
  }

  function clearOutputState() {
    state.output = '';
    state.outputSource = null;
    state.outputLang = null;
    outputSpeakSeq++;
    outputSpeakActive = false;
    TT.stopSpeak();
    cancelInputSpeech(false);
    clearTimeout(copyTimer);
    resetCopyButton();
    resetSpeakOutputButton();
  }

  function updateUi() {
    const value = els.input.value;
    const len = value.length;
    const hasLetters = TTBidi.hasLetters(value);
    const over = len > TT.POPUP_LIMIT;

    els.targetName.textContent = TT.langName(state.target);
    els.targetChip.dataset.lang = state.target;

    if (state.sourceMode === 'auto') {
      els.detectBadge.textContent = state.detected
        ? `تشخیص: ${TT.langName(state.detected)}`
        : hasLetters
          ? 'تشخیص خودکار'
          : 'در انتظار متن';
      els.detectBadge.classList.toggle('is-detected', !!state.detected);
    } else {
      els.detectBadge.textContent = `زبان مبدأ: ${TT.langName(state.sourceMode)}`;
      els.detectBadge.classList.add('is-detected');
    }

    els.charCount.textContent = `${faNum(len)} از ${faNum(TT.POPUP_LIMIT)}`;
    els.charCount.classList.toggle('is-over', over);
    // An empty textarea with dir="auto" falls back to LTR (caret on the left);
    // keep it RTL for the Persian placeholder, then let auto-detect take over.
    els.input.dir = value ? 'auto' : 'rtl';

    els.translateBtn.disabled = state.busy || !hasLetters || over;
    els.speakInputBtn.disabled = !hasLetters;
    els.sourceLang.disabled = state.busy;
    els.swapBtn.disabled = state.busy;
    els.clearBtn.disabled = !value;

    if (state.output && state.outputLang) {
      els.targetMeta.textContent = `${TT.langName(state.outputSource)} به ${TT.langName(state.outputLang)}`;
    } else {
      els.targetMeta.textContent = 'آماده';
    }

    els.copyBtn.disabled = state.busy || !state.output;
    els.speakOutputBtn.disabled = state.busy || !state.output;

    els.pageBtn.disabled = state.pageBusy;
    els.pageBtnLabel.textContent = state.pageBusy
      ? 'در حال ارسال به صفحه…'
      : `ترجمه صفحه به ${TT.langName(state.target)}`;

    els.targetChip.title = `ترجمه به ${TT.langName(state.target)}`;
  }

  function setBusy(busy) {
    state.busy = busy;
    updateUi();
  }

  // ---------------------------------------------------------------------------
  // Output area
  // ---------------------------------------------------------------------------
  function renderOutputEmpty() {
    const out = els.output;
    out.className = 'output is-empty';
    out.dir = 'rtl';
    out.lang = 'fa';
    out.replaceChildren(
      h(
        'div',
        { class: 'placeholder' },
        h('span', { class: 'placeholder-icon' }, makeIcon('swap', 18)),
        h('p', { text: 'ترجمه اینجا نمایش داده می‌شود' }),
        h('span', {
          text: 'خروجی برای متن‌های ترکیبی فارسی و انگلیسی با جهت‌دهی هوشمند نمایش داده می‌شود.',
        })
      )
    );
  }

  function renderOutputLoading() {
    const out = els.output;
    out.className = 'output is-loading';
    out.dir = 'rtl';
    out.lang = 'fa';
    out.replaceChildren(
      h(
        'div',
        { class: 'loading-box' },
        h('span', { class: 'spinner', 'aria-hidden': 'true' }),
        h('span', { text: 'در حال ترجمه…' }),
        h('span', { class: 'skeleton', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'))
      )
    );
  }

  function renderOutputError(message, retry) {
    const out = els.output;
    out.className = 'output is-error';
    out.dir = 'rtl';
    out.lang = 'fa';
    const box = h('div', { class: 'error-box' }, h('p', { text: message || 'ترجمه ناموفق بود.' }));
    if (retry) {
      const btn = h('button', { type: 'button' }, makeIcon('retry', 13), h('span', { text: 'تلاش دوباره' }));
      btn.addEventListener('click', () => translateNow());
      box.appendChild(btn);
    }
    out.replaceChildren(box);
  }

  function renderOutputTranslation() {
    const out = els.output;
    const dir = TT.langDir(state.outputLang);
    out.className = 'output';
    out.dir = dir;
    out.lang = state.outputLang;
    TTBidi.renderMixed(out, state.output, dir);
    out.scrollTop = 0;
  }

  function resetCopyButton() {
    if (!els.copyBtn) return;
    els.copyBtn.classList.remove('is-done');
    els.copyBtn.replaceChildren(makeIcon('copy', 15), h('span', { id: 'copyBtnLabel', text: 'کپی' }));
  }

  function resetSpeakOutputButton() {
    if (!els.speakOutputBtn) return;
    els.speakOutputBtn.classList.remove('is-speaking');
    els.speakOutputBtn.title = 'خوانش ترجمه';
    els.speakOutputBtn.setAttribute('aria-label', 'خوانش ترجمه');
    els.speakOutputBtn.replaceChildren(makeIcon('volume', 15), h('span', { id: 'speakOutputLabel', text: 'خوانش' }));
  }

  function showToast(message, ms) {
    if (!els.toast) return;
    els.toast.textContent = message;
    els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.hidden = true;
    }, ms || 3200);
  }

  // ---------------------------------------------------------------------------
  // Translation
  // ---------------------------------------------------------------------------
  function cancelInflight() {
    if (!state.busy) return;
    state.reqSeq++;
    state.busy = false;
    if (state.engineReady) setEngineStatus('ready', 'موتور آفلاین آماده است', defaultEngineTitle());
    else setEngineStatus('loading', 'در حال آماده‌سازی موتور آفلاین…', defaultEngineTitle());
  }

  function onInput() {
    if (inputSpeakActive) cancelInputSpeech(true);
    cancelInflight();
    computeDirection();
    if (!els.input.value.trim() || !TTBidi.hasLetters(els.input.value)) {
      clearOutputState();
      renderOutputEmpty();
    } else if (state.output && (state.target !== state.outputLang || state.effectiveSource !== state.outputSource)) {
      clearOutputState();
      renderOutputEmpty();
    }
    updateUi();
  }

  async function translateNow() {
    if (state.busy) return;
    const raw = els.input.value;
    const text = raw.trim();
    if (!text || !TTBidi.hasLetters(text)) {
      showToast('متن فارسی یا انگلیسی وارد کنید.');
      els.input.focus();
      return;
    }
    if (raw.length > TT.POPUP_LIMIT) {
      showToast(`حداکثر ${faNum(TT.POPUP_LIMIT)} نویسه پشتیبانی می‌شود.`);
      return;
    }

    computeDirection();
    const src = state.effectiveSource;
    const tgt = TT.opposite(src);
    if (!src || !tgt) return;

    TT.stopSpeak();
    const reqId = ++state.reqSeq;
    clearOutputState();
    state.busy = true;
    renderOutputLoading();
    updateUi();
    setEngineStatus('translating', 'در حال ترجمه…', defaultEngineTitle());

    const res = await TT.sendBg('translate', {
      text,
      src,
      tgt,
      opts: { isHtml: false, beam: 2, ctrl: TT.ctrlMaskFromSettings(state.settings) },
    });
    if (reqId !== state.reqSeq) return;

    state.busy = false;
    if (!res || !res.ok) {
      renderOutputError((res && res.error) || 'ترجمه ناموفق بود.', true);
      updateUi();
      setEngineStatus('error', 'ترجمه ناموفق بود', (res && res.error) || 'خطای موتور ترجمه');
      return;
    }

    const translated = String(res.text || '').trim();
    if (!translated) {
      renderOutputError('ترجمه‌ای برای این متن تولید نشد. دوباره تلاش کنید.', true);
      updateUi();
      return;
    }

    state.output = translated;
    state.outputSource = src;
    state.outputLang = tgt;
    state.engineReady = true;
    resetCopyButton();
    resetSpeakOutputButton();
    renderOutputTranslation();
    updateUi();
    setEngineStatus('ready', 'موتور آفلاین آماده است', defaultEngineTitle());
    TT.addHistory({ source: text, translation: translated, from: src, to: tgt });
    if (state.settings.autoRead) speakOutput();
  }

  function clearAll() {
    if (state.busy) cancelInflight();
    state.reqSeq++;
    els.input.value = '';
    clearOutputState();
    renderOutputEmpty();
    computeDirection();
    updateUi();
    els.input.focus();
  }

  function swapNow() {
    if (state.busy) return;
    TT.stopSpeak();
    const oldSourceText = els.input.value;
    const oldOutput = state.output;
    const oldSrc = state.effectiveSource;
    const oldTgt = state.target;

    state.sourceMode = oldTgt;
    els.sourceLang.value = oldTgt;
    if (oldOutput) {
      els.input.value = oldOutput;
      clearOutputState();
      computeDirection();
      // The previous source is the exact translation back into the new target.
      state.output = oldSourceText.trim();
      state.outputSource = oldTgt;
      state.outputLang = oldSrc;
      renderOutputTranslation();
    } else {
      clearOutputState();
      renderOutputEmpty();
      computeDirection();
    }
    updateUi();
  }

  // ---------------------------------------------------------------------------
  // Copy / speech
  // ---------------------------------------------------------------------------
  async function copyOutput() {
    if (!state.output) return;
    const ok = await TT.copyText(state.output);
    clearTimeout(copyTimer);
    if (ok) {
      els.copyBtn.classList.add('is-done');
      els.copyBtn.replaceChildren(makeIcon('check', 15), h('span', { text: 'کپی شد' }));
      copyTimer = setTimeout(() => {
        els.copyBtn.classList.remove('is-done');
        resetCopyButton();
      }, 1600);
    } else {
      showToast('کپی در این صفحه ممکن نشد.');
      resetCopyButton();
    }
  }

  function formatSpeechRate(rate) {
    const value = Math.round(Number(rate) * 10) / 10;
    try {
      return value.toLocaleString('fa-IR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '×';
    } catch (err) {
      return value.toFixed(1) + '×';
    }
  }

  // ---- Source textarea word-highlight mirror ----
  function resetInputMirror() {
    if (!els.inputMirror) return;
    els.inputMirror.hidden = true;
    els.inputMirror.replaceChildren();
    els.inputMirror.scrollTop = 0;
    if (els.speakInputBtn) {
      els.speakInputBtn.classList.remove('is-speaking');
      els.speakInputBtn.title = 'خوانش متن مبدأ';
      els.speakInputBtn.setAttribute('aria-label', 'خوانش متن مبدأ');
      els.speakInputBtn.replaceChildren(makeIcon('volume', 15));
    }
  }

  function cancelInputSpeech(stopAudio) {
    inputSpeakSeq++;
    inputSpeakActive = false;
    resetInputMirror();
    if (stopAudio) TT.stopSpeak();
  }

  function syncInputMirrorSize() {
    const m = els.inputMirror;
    if (!m || m.hidden) return;
    const input = els.input;
    const field = input.parentElement || m.parentElement;
    if (!field) return;
    const ir = input.getBoundingClientRect();
    const fr = field.getBoundingClientRect();
    let bl = 0;
    let br = 0;
    let bt = 0;
    let bb = 0;
    try {
      const cs = getComputedStyle(input);
      bl = parseFloat(cs.borderLeftWidth) || 0;
      br = parseFloat(cs.borderRightWidth) || 0;
      bt = parseFloat(cs.borderTopWidth) || 0;
      bb = parseFloat(cs.borderBottomWidth) || 0;
    } catch (err) {
      /* ignore */
    }
    // A RTL textarea puts a classic vertical scrollbar on its LEFT side, so its
    // text area is shifted right (clientLeft). Mirror the exact client box so
    // lines wrap and sit on the same pixels as the real textarea text.
    const sbTotal = Math.max(0, input.offsetWidth - input.clientWidth - Math.round(bl + br));
    const sbLeft = Math.min(sbTotal, Math.max(0, input.clientLeft - Math.round(bl)));
    const sbRight = Math.max(0, sbTotal - sbLeft);
    m.style.left = ir.left - fr.left + bl + sbLeft + 'px';
    m.style.top = ir.top - fr.top + bt + 'px';
    m.style.width = Math.max(0, ir.width - bl - br - sbLeft - sbRight) + 'px';
    m.style.height = Math.max(0, ir.height - bt - bb) + 'px';
    m.scrollTop = input.scrollTop;
  }

  function prepareInputMirror(text, lang) {
    const m = els.inputMirror;
    const input = els.input;
    // Copy the exact textarea typography so wrapped lines land on the same
    // coordinates as the real text underneath.
    let cs = null;
    try {
      cs = getComputedStyle(input);
    } catch (err) {
      cs = null;
    }
    if (cs) {
      m.style.fontFamily = cs.fontFamily;
      m.style.fontSize = cs.fontSize;
      m.style.fontWeight = cs.fontWeight;
      m.style.fontStyle = cs.fontStyle;
      m.style.lineHeight = cs.lineHeight;
      m.style.letterSpacing = cs.letterSpacing;
      m.style.wordSpacing = cs.wordSpacing;
      m.style.paddingTop = cs.paddingTop;
      m.style.paddingRight = cs.paddingRight;
      m.style.paddingBottom = cs.paddingBottom;
      m.style.paddingLeft = cs.paddingLeft;
    }
    m.hidden = false;
    m.dir = 'auto';
    syncInputMirrorSize();
    TTBidi.renderWords(m, text, TT.langDir(lang));
    m.scrollTop = input.scrollTop;
  }

  function revealInputWord(span) {
    if (!span) return;
    const input = els.input;
    const m = els.inputMirror;
    if (!m || m.hidden) return;
    const srect = span.getBoundingClientRect();
    const mrect = m.getBoundingClientRect();
    const top = srect.top - mrect.top + m.scrollTop;
    const bottom = top + srect.height;
    const viewTop = m.scrollTop;
    const viewBottom = viewTop + m.clientHeight;
    let next = viewTop;
    if (top < viewTop + 2) next = Math.max(0, top - 6);
    else if (bottom > viewBottom - 2) next = bottom - m.clientHeight + 6;
    if (next !== viewTop) {
      m.scrollTop = next;
      input.scrollTop = next;
    }
  }

  function speakInput() {
    if (inputSpeakActive) {
      cancelInputSpeech(true);
      return;
    }
    const raw = els.input.value;
    if (!raw.trim()) return;
    if (outputSpeakActive) cancelOutputSpeech(false);
    const lang = state.sourceMode === 'auto' ? state.detected || state.effectiveSource : state.sourceMode;
    const mySeq = ++inputSpeakSeq;
    inputSpeakActive = true;
    const active = () => inputSpeakSeq === mySeq && inputSpeakActive;
    prepareInputMirror(raw, lang);
    markInputSpeaking();
    const ok = TT.speak(
      raw,
      lang,
      (st) => {
        if (!active()) return;
        if (st === 'start') {
          inputSpeakActive = true;
          markInputSpeaking();
        } else {
          inputSpeakActive = false;
          resetInputMirror();
          if (st === 'unsupported') showToast('خوانش صوتی در این مرورگر پشتیبانی نمی‌شود.');
        }
      },
      {
        rate: TT.speechRateForLang(state.settings, lang),
        onWord: (start, end) => {
          if (!active()) return;
          const span = TTBidi.highlightWord(els.inputMirror, start, end, { reveal: false });
          if (span) revealInputWord(span);
        },
      }
    );
    if (!ok) {
      inputSpeakActive = false;
      resetInputMirror();
    }
  }

  function markInputSpeaking() {
    els.speakInputBtn.classList.add('is-speaking');
    els.speakInputBtn.title = 'توقف پخش';
    els.speakInputBtn.setAttribute('aria-label', 'توقف پخش');
    els.speakInputBtn.replaceChildren(makeIcon('stop', 15));
  }

  function restoreOutputAfterSpeech(text, dir, keepScroll) {
    const out = els.output;
    if (!out || !out.querySelector('.tt-word')) return;
    const top = keepScroll ? out.scrollTop : 0;
    TTBidi.clearWordHighlight(out);
    TTBidi.renderMixed(out, text, dir);
    out.scrollTop = top;
  }

  function cancelOutputSpeech(stopAudio) {
    outputSpeakSeq++;
    outputSpeakActive = false;
    if (stopAudio) TT.stopSpeak();
    resetSpeakOutputButton();
    if (state.output && state.outputLang) {
      restoreOutputAfterSpeech(state.output, TT.langDir(state.outputLang), true);
    }
  }

  function markOutputSpeaking() {
    els.speakOutputBtn.classList.add('is-speaking');
    els.speakOutputBtn.title = 'توقف پخش';
    els.speakOutputBtn.setAttribute('aria-label', 'توقف پخش');
    els.speakOutputBtn.replaceChildren(makeIcon('stop', 15), h('span', { id: 'speakOutputLabel', text: 'توقف' }));
  }

  function speakOutput() {
    if (outputSpeakActive) {
      cancelOutputSpeech(true);
      return;
    }
    if (!state.output) return;
    const text = state.output;
    const lang = state.outputLang;
    const dir = TT.langDir(lang);
    if (inputSpeakActive) cancelInputSpeech(false);
    const mySeq = ++outputSpeakSeq;
    outputSpeakActive = true;
    const active = () => outputSpeakSeq === mySeq && outputSpeakActive;
    TTBidi.clearWordHighlight(els.output);
    TTBidi.renderWords(els.output, text, dir);
    markOutputSpeaking();
    const ok = TT.speak(
      text,
      lang,
      (st) => {
        if (!active()) return;
        if (st === 'start') {
          markOutputSpeaking();
        } else {
          outputSpeakActive = false;
          resetSpeakOutputButton();
          restoreOutputAfterSpeech(text, dir, true);
          if (st === 'unsupported') showToast('خوانش صوتی در این مرورگر پشتیبانی نمی‌شود.');
        }
      },
      {
        rate: TT.speechRateForLang(state.settings, lang),
        onWord: (start, end) => {
          if (!active()) return;
          TTBidi.highlightWord(els.output, start, end, { reveal: true });
        },
      }
    );
    if (!ok) {
      outputSpeakActive = false;
      resetSpeakOutputButton();
      restoreOutputAfterSpeech(text, dir, true);
    }
  }

  // ---------------------------------------------------------------------------
  // History panel
  // ---------------------------------------------------------------------------
  function closePanels() {
    els.historyPanel.hidden = true;
    els.tonePanel.hidden = true;
  }

  function formatHistoryTime(ts) {
    try {
      return new Intl.DateTimeFormat('fa-IR', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(ts));
    } catch (err) {
      return '';
    }
  }

  async function openHistory() {
    closePanels();
    els.tonePanel.hidden = true;
    els.historyPanel.hidden = false;
    state.history = await TT.getHistory();
    renderHistory();
  }

  function renderHistory() {
    const list = els.historyList;
    list.replaceChildren();
    if (!state.history.length) {
      list.appendChild(
        h(
          'div',
          { class: 'history-empty' },
          h('span', { class: 'placeholder-icon' }, makeIcon('swap', 18)),
          h('p', { text: 'هنوز ترجمه‌ای انجام نشده است' }),
          h('span', { text: 'ترجمه‌های شما فقط روی همین دستگاه ذخیره می‌شوند.' })
        )
      );
      els.clearHistoryBtn.disabled = true;
      return;
    }
    els.clearHistoryBtn.disabled = false;
    for (const item of state.history) {
      const meta = h(
        'div',
        { class: 'history-meta' },
        h('span', { class: 'history-dir', text: `${TT.langName(item.from)} به ${TT.langName(item.to)}` }),
        h('span', { text: formatHistoryTime(item.ts) })
      );
      const source = h('div', { class: 'history-source', dir: 'auto', text: item.source });
      const translation = h('div', { class: 'history-translation' });
      translation.dir = TT.langDir(item.to);
      translation.lang = item.to;
      TTBidi.appendMixed(translation, item.translation, TT.langDir(item.to));
      const btn = h('button', { class: 'history-item', type: 'button' }, meta, source, translation);
      btn.addEventListener('click', () => loadHistoryItem(item));
      list.appendChild(btn);
    }
  }

  function loadHistoryItem(item) {
    TT.stopSpeak();
    if (state.busy) cancelInflight();
    state.reqSeq++;
    state.sourceMode = item.from === 'fa' ? 'fa' : 'en';
    els.sourceLang.value = state.sourceMode;
    els.input.value = item.source;
    clearOutputState();
    computeDirection();
    state.output = item.translation;
    state.outputSource = item.from;
    state.outputLang = item.to;
    renderOutputTranslation();
    closePanels();
    updateUi();
    els.input.focus();
  }

  async function clearHistory() {
    await TT.clearHistory();
    state.history = [];
    renderHistory();
    showToast('سابقه ترجمه‌ها پاک شد.');
  }

  // ---------------------------------------------------------------------------
  // Tone panel
  // ---------------------------------------------------------------------------
  function syncToneForm() {
    els.toneSelect.value = state.settings.tone;
    els.speakerSelect.value = state.settings.speaker;
    els.listenerSelect.value = state.settings.listener;
    els.autoRead.checked = !!state.settings.autoRead;
    els.faSpeechRate.value = String(state.settings.faSpeechRate);
    els.faSpeechRateValue.textContent = formatSpeechRate(state.settings.faSpeechRate);
    els.enSpeechRate.value = String(state.settings.enSpeechRate);
    els.enSpeechRateValue.textContent = formatSpeechRate(state.settings.enSpeechRate);
    syncVoiceSelects();
  }

  function syncVoiceSelects() {
    if (!els.faVoiceSelect || !els.enVoiceSelect) return;
    TT.populateVoiceSelect(els.faVoiceSelect, 'fa', state.settings.faVoice, state.hasAvaModel, state.hasCillaModel);
    TT.populateVoiceSelect(els.enVoiceSelect, 'en', state.settings.enVoice, state.hasAvaModel, state.hasCillaModel);
    if (els.voiceModelHint) {
      if (TT.isSafari()) {
        els.voiceModelHint.textContent =
          'در سافاری خوانش فقط با صداهای سیستم انجام می‌شود؛ صدای فارسی «خودکار» با بهترین صدای سیستم پخش می‌شود و برای انگلیسی می‌توانید یکی از صداهای فهرست را انتخاب کنید.';
        els.voiceModelHint.hidden = false;
      } else {
        els.voiceModelHint.hidden = !!(state.hasAvaModel || state.hasCillaModel);
      }
    }
  }

  // Preload downloaded neural models in the background so the first "listen"
  // click starts playing immediately instead of waiting for the model to load.
  function warmNeuralIfSelected(settings) {
    TT.warmNeuralModels(settings || state.settings);
  }

  function openTone() {
    closePanels();
    syncToneForm();
    els.tonePanel.hidden = false;
    Promise.all([TT.avaModelReady(), TT.cillaModelReady()]).then(([ava, cilla]) => {
      if (ava === state.hasAvaModel && cilla === state.hasCillaModel) return;
      state.hasAvaModel = ava;
      state.hasCillaModel = cilla;
      syncVoiceSelects();
    });
  }

  async function saveTone() {
    const patch = {
      tone: els.toneSelect.value,
      speaker: els.speakerSelect.value,
      listener: els.listenerSelect.value,
      autoRead: els.autoRead.checked,
      faSpeechRate: Number(els.faSpeechRate.value),
      enSpeechRate: Number(els.enSpeechRate.value),
      faVoice: els.faVoiceSelect.value,
      enVoice: els.enVoiceSelect.value,
    };
    try {
      await TT.saveSettings(patch);
      state.settings = TT.normalizeSettings(Object.assign({}, state.settings, patch));
      syncToneForm();
      warmNeuralIfSelected(state.settings);
      closePanels();
      showToast('تنظیمات متن ترجمه و صدا ذخیره شد.');
    } catch (err) {
      showToast('ذخیره تنظیمات ممکن نشد.');
    }
  }

  // ---------------------------------------------------------------------------
  // Page translation from popup
  // ---------------------------------------------------------------------------
  async function translateCurrentPage() {
    if (state.pageBusy) return;
    computeDirection();
    const target = state.target;
    let tab = null;
    try {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      tab = tabs && tabs[0] ? tabs[0] : null;
    } catch (err) {
      tab = null;
    }
    if (!tab || tab.id == null) {
      showToast('زبانه فعالی پیدا نشد.');
      return;
    }
    state.pageBusy = true;
    updateUi();
    const res = await TT.sendBg('translate-page-in-tab', { tabId: tab.id, targetLang: target });
    if (res && res.ok) {
      window.close();
      return;
    }
    state.pageBusy = false;
    updateUi();
    showToast((res && res.error) || 'ترجمه این صفحه ممکن نیست؛ ممکن است صفحه محافظت‌شده باشد.');
  }

  // ---------------------------------------------------------------------------
  // Engine warm-up
  // ---------------------------------------------------------------------------
  async function warmup() {
    setEngineStatus('loading', 'در حال آماده‌سازی موتور آفلاین…', defaultEngineTitle());
    const res = await TT.sendBg('warmup');
    if (res && res.ok) {
      state.engineReady = true;
      if (!state.busy) setEngineStatus('ready', 'موتور آفلاین آماده است', defaultEngineTitle());
    } else {
      state.engineReady = false;
      if (!state.busy) {
        setEngineStatus(
          'error',
          'موتور آفلاین بارگذاری نشد',
          (res && res.error) || 'بارگذاری موتور ترجمه ناموفق بود'
        );
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Wiring
  // ---------------------------------------------------------------------------
  function bindEvents() {
    els.input.addEventListener('input', onInput);
    els.input.addEventListener('scroll', () => {
      if (els.inputMirror && !els.inputMirror.hidden) els.inputMirror.scrollTop = els.input.scrollTop;
    });
    window.addEventListener('resize', () => {
      if (els.inputMirror && !els.inputMirror.hidden) syncInputMirrorSize();
    });
    els.input.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        translateNow();
      }
    });

    els.translateBtn.addEventListener('click', translateNow);
    els.clearBtn.addEventListener('click', clearAll);
    els.swapBtn.addEventListener('click', swapNow);
    els.copyBtn.addEventListener('click', copyOutput);
    els.speakInputBtn.addEventListener('click', speakInput);
    els.speakOutputBtn.addEventListener('click', speakOutput);

    els.sourceLang.addEventListener('change', () => {
      if (state.busy) {
        els.sourceLang.value = state.sourceMode;
        return;
      }
      cancelInputSpeech(false);
      TT.stopSpeak();
      state.sourceMode = els.sourceLang.value;
      computeDirection();
      // Keep an existing translation only when it was produced for the exact
      // same direction; otherwise clear the stale result.
      if (state.output && (state.target !== state.outputLang || state.effectiveSource !== state.outputSource)) {
        clearOutputState();
        renderOutputEmpty();
      }
      updateUi();
    });

    els.historyBtn.addEventListener('click', openHistory);
    els.historyCloseBtn.addEventListener('click', closePanels);
    els.clearHistoryBtn.addEventListener('click', clearHistory);
    els.toneBtn.addEventListener('click', openTone);
    els.toneCloseBtn.addEventListener('click', closePanels);
    els.toneSaveBtn.addEventListener('click', saveTone);
    els.faSpeechRate.addEventListener('input', () => {
      els.faSpeechRateValue.textContent = formatSpeechRate(els.faSpeechRate.value);
    });
    els.enSpeechRate.addEventListener('input', () => {
      els.enSpeechRateValue.textContent = formatSpeechRate(els.enSpeechRate.value);
    });
    try {
      if (globalThis.speechSynthesis && typeof speechSynthesis.addEventListener === 'function') {
        speechSynthesis.addEventListener('voiceschanged', syncVoiceSelects);
      }
    } catch (err) {
      /* ignore */
    }
    Promise.all([TT.avaModelReady(), TT.cillaModelReady()]).then(([ava, cilla]) => {
      state.hasAvaModel = !!ava;
      state.hasCillaModel = !!cilla;
      syncVoiceSelects();
    });
    els.optionsBtn.addEventListener('click', () => {
      chrome.runtime.openOptionsPage();
    });
    els.pageBtn.addEventListener('click', translateCurrentPage);

    els.toast.addEventListener('click', () => {
      els.toast.hidden = true;
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && (!els.historyPanel.hidden || !els.tonePanel.hidden)) {
        closePanels();
      }
    });

    try {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area === 'sync') {
          TT.getSettings().then((s) => {
            state.settings = s;
            if (!els.tonePanel.hidden) syncToneForm();
          });
        } else if (area === 'local' && changes.tt_history_v1 && !els.historyPanel.hidden) {
          TT.getHistory().then((list) => {
            state.history = list;
            renderHistory();
          });
        }
      });
    } catch (err) {
      /* ignore */
    }
  }

  // ---------------------------------------------------------------------------
  // Prefill from page selection on popup open
  // ---------------------------------------------------------------------------
  async function prefillFromPageSelection() {
    const res = await TT.sendBg('get-selection-text');
    if (!res || !res.ok) return false;
    const text = typeof res.text === 'string' ? res.text.trim() : '';
    if (!text || !TTBidi.hasLetters(text)) return false;
    if (state.busy || els.input.value.trim()) return false;
    els.input.value = text;
    onInput();
    if (!els.input.value.trim() || !TTBidi.hasLetters(els.input.value)) return false;
    translateNow();
    return true;
  }

  async function init() {
    els = {
      input: $('input'),
      inputMirror: $('inputMirror'),
      sourceLang: $('sourceLang'),
      swapBtn: $('swapBtn'),
      targetChip: $('targetChip'),
      targetName: $('targetName'),
      detectBadge: $('detectBadge'),
      charCount: $('charCount'),
      clearBtn: $('clearBtn'),
      speakInputBtn: $('speakInputBtn'),
      translateBtn: $('translateBtn'),
      translateKbd: $('translateKbd'),
      targetMeta: $('targetMeta'),
      output: $('output'),
      copyBtn: $('copyBtn'),
      speakOutputBtn: $('speakOutputBtn'),
      engineStatus: $('engineStatus'),
      engineText: $('engineText'),
      pageBtn: $('pageBtn'),
      pageBtnLabel: $('pageBtnLabel'),
      toast: $('toast'),
      historyPanel: $('historyPanel'),
      historyList: $('historyList'),
      historyBtn: $('historyBtn'),
      historyCloseBtn: $('historyCloseBtn'),
      clearHistoryBtn: $('clearHistoryBtn'),
      tonePanel: $('tonePanel'),
      toneBtn: $('toneBtn'),
      toneCloseBtn: $('toneCloseBtn'),
      toneSaveBtn: $('toneSaveBtn'),
      toneSelect: $('toneSelect'),
      speakerSelect: $('speakerSelect'),
      listenerSelect: $('listenerSelect'),
      autoRead: $('autoRead'),
      faSpeechRate: $('faSpeechRate'),
      faSpeechRateValue: $('faSpeechRateValue'),
      enSpeechRate: $('enSpeechRate'),
      enSpeechRateValue: $('enSpeechRateValue'),
      faVoiceSelect: $('faVoiceSelect'),
      enVoiceSelect: $('enVoiceSelect'),
      voiceModelHint: $('voiceModelHint'),
      optionsBtn: $('optionsBtn'),
    };

    state.settings = await TT.getSettings();
    if (els.translateKbd) {
      const nav = globalThis.navigator || {};
      const platform = (nav.userAgentData && nav.userAgentData.platform) || nav.platform || '';
      els.translateKbd.textContent = /mac|iphone|ipad|ipod/i.test(String(platform)) ? '⌘ ↵' : 'Ctrl ↵';
    }
    syncToneForm();
    warmNeuralIfSelected(state.settings);
    els.sourceLang.value = state.sourceMode;
    computeDirection();
    renderOutputEmpty();
    updateUi();
    bindEvents();
    warmup();
    els.input.focus();
    prefillFromPageSelection().catch(() => {});
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
