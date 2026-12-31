/*
 * TinyTranslate — content script.
 *
 * Provides two things on web pages:
 *   1. Selection translation: a floating "ترجمه" pill near selected text and a
 *      shadow-DOM result card with copy / listen actions.
 *   2. Full page translation: walks inline runs of text, preserves links and
 *      inline formatting with tinytranslate's HTML tags, masks icons/widgets,
 *      renders mixed-direction results with explicit <bdi> isolation, and can
 *      restore the original page at any time.
 *
 * Nothing leaves the page: requests go to the bundled WASM engine through the
 * extension's service worker.
 */
(() => {
  'use strict';

  const GUARD = '__TT_CONTENT_SCRIPT_V1__';
  if (globalThis[GUARD]) return;
  globalThis[GUARD] = true;

  const TT = globalThis.TT;
  const TTBidi = globalThis.TTBidi;
  const TTMirror = globalThis.TTMirror;
  if (!TT || !TTBidi || !TTMirror) return;

  const BASE_URL = chrome.runtime.getURL('');
  const HOST_ID = 'tt-extension-root';
  const SVG_NS = 'http://www.w3.org/2000/svg';

  let settings = TT.normalizeSettings({});
  let host = null;
  let shadow = null;
  let root = null;
  let refs = {};
  let triggerAnchor = null;

  const selectionState = { text: '', rect: null, src: null, range: null };
  const bubble = {
    open: false,
    reqId: 0,
    text: '',
    src: null,
    tgt: null,
    translation: '',
    anchor: null,
    loading: false,
    speakSeq: 0,
    speaking: false,
  };
  const selectionReader = {
    active: false,
    seq: 0,
    words: [],
    wordStarts: [],
    parents: new Set(),
    activeWord: -1,
  };

  // Page translation state lives for the lifetime of the document.
  let activeJob = null;
  let pageJobSeq = 0;
  let pageRecords = [];
  let dirRecordMap = new Map();
  let justifiedEls = new Set();
  const layoutMirror = TTMirror.create(document);
  // Original text of every translated run, keyed by its <bdi.tt-translation>.
  const translationMeta = new WeakMap();
  let origHoverTimer = null;
  let origHoverBlock = null;
  const origHoverPoint = { x: 0, y: 0 };
  let pageStyleInserted = false;
  let barHideTimer = null;
  let toastTimer = null;

  // ---------------------------------------------------------------------------
  // Icons + tiny DOM builder (no innerHTML: safe under Trusted Types / strict CSP)
  // ---------------------------------------------------------------------------
  const ICONS = {
    swap: ['M7 7h12l-3.2-3.2', 'M17 17H5l3.2 3.2'],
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
    close: ['M18 6 6 18', 'M6 6l12 12'],
    globe: [
      'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z',
      'M2 12h20',
      'M12 2c3 3 4.5 6.5 4.5 10S15 19 12 22c-3-3-4.5-6.5-4.5-10S9 5 12 2Z',
    ],
    retry: ['M21 12a9 9 0 1 1-2.6-6.4', 'M21 3v6h-6'],
    stop: ['M8 5h8a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3Z'],
    restore: ['M3 12a9 9 0 1 0 3-6.7', 'M3 4v5h5'],
  };
  const SOLID_ICONS = new Set(['stop']);

  function icon(name, size) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    const solid = SOLID_ICONS.has(name);
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', String(size || 16));
    svg.setAttribute('height', String(size || 16));
    svg.setAttribute('fill', solid ? 'currentColor' : 'none');
    svg.setAttribute('stroke', solid ? 'none' : 'currentColor');
    svg.setAttribute('stroke-width', '1.9');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    for (const d of ICONS[name] || []) {
      const path = document.createElementNS(SVG_NS, 'path');
      path.setAttribute('d', d);
      svg.appendChild(path);
    }
    return svg;
  }

  function el(tag, props, ...children) {
    const node = document.createElement(tag);
    if (props) {
      for (const key of Object.keys(props)) {
        const value = props[key];
        if (value == null || value === false) continue;
        if (key === 'class') node.className = value;
        else if (key === 'text') node.textContent = value;
        else if (key === 'style' && typeof value === 'object') Object.assign(node.style, value);
        else if (key.startsWith('on') && typeof value === 'function') {
          node.addEventListener(key.slice(2).toLowerCase(), value);
        } else if (value === true) node.setAttribute(key, '');
        else node.setAttribute(key, String(value));
      }
    }
    const append = (kid) => {
      if (kid == null || kid === false) return;
      if (Array.isArray(kid)) kid.forEach(append);
      else node.appendChild(kid.nodeType ? kid : document.createTextNode(String(kid)));
    };
    children.forEach(append);
    return node;
  }

  function makeMark() {
    return el('span', { class: 'tt-mark', 'aria-hidden': 'true' }, icon('swap', 15));
  }

  // ---------------------------------------------------------------------------
  // Shadow DOM + styles
  // ---------------------------------------------------------------------------
  function shadowCss() {
    const fontUrl = (file) => BASE_URL + 'fonts/' + file;
    const face = (weight, file) =>
      `@font-face{font-family:"Vazirmatn";font-style:normal;font-weight:${weight};font-display:swap;src:url("${fontUrl(file)}") format("woff2");}`;
    return `
${face(400, 'Vazirmatn-Regular.woff2')}
${face(500, 'Vazirmatn-Medium.woff2')}
${face(600, 'Vazirmatn-SemiBold.woff2')}
${face(700, 'Vazirmatn-Bold.woff2')}
:host { all: initial; }
*, *::before, *::after { box-sizing: border-box; }
[hidden] { display: none !important; }
.tt-root {
  --tt-bg: #ffffff;
  --tt-surface: #f4f6fb;
  --tt-surface-2: #eaeef7;
  --tt-text: #101828;
  --tt-muted: #667085;
  --tt-line: #e3e8f0;
  --tt-accent: #2563eb;
  --tt-accent-2: #0ea5e9;
  --tt-teal: #0d9488;
  --tt-danger: #dc2626;
  --tt-shadow: 0 18px 50px rgba(15, 23, 42, .18), 0 2px 8px rgba(15, 23, 42, .08);
  position: fixed; inset: 0; z-index: 2147483647; pointer-events: none;
  direction: rtl; text-align: right; color: var(--tt-text);
  font-family: "Vazirmatn", "Vazir", Tahoma, "Segoe UI", sans-serif;
  font-size: 14px; line-height: 1.7; letter-spacing: normal; word-spacing: normal;
  -webkit-font-smoothing: antialiased; text-rendering: optimizeLegibility;
}
@media (prefers-color-scheme: dark) {
  .tt-root {
    --tt-bg: #171c28;
    --tt-surface: #212838;
    --tt-surface-2: #2a3245;
    --tt-text: #eef2f8;
    --tt-muted: #9aa6ba;
    --tt-line: #2e374a;
    --tt-accent: #7aa7ff;
    --tt-accent-2: #38bdf8;
    --tt-teal: #2dd4bf;
    --tt-danger: #f87171;
    --tt-shadow: 0 18px 50px rgba(0, 0, 0, .55), 0 2px 8px rgba(0, 0, 0, .35);
  }
}
.tt-root *, .tt-root *::before, .tt-root *::after { box-sizing: border-box; }
.tt-root button {
  font: inherit; color: inherit; background: none; border: 0; padding: 0; margin: 0;
  cursor: pointer; pointer-events: auto; -webkit-tap-highlight-color: transparent;
}
.tt-root button:focus-visible { outline: 2px solid var(--tt-accent); outline-offset: 2px; }
.tt-root svg { display: block; flex: none; }
.tt-mark {
  display: inline-flex; align-items: center; justify-content: center; flex: none;
  width: 26px; height: 26px; border-radius: 8px; color: #fff;
  background: linear-gradient(135deg, #4f46e5 0%, #2563eb 55%, #0ea5e9 100%);
  box-shadow: 0 2px 6px rgba(37, 99, 235, .3);
}
.tt-trigger-group {
  position: fixed; display: inline-flex; align-items: center; gap: 6px;
  pointer-events: auto; animation: tt-pop .14s ease-out;
}
.tt-trigger {
  position: relative; display: inline-flex; align-items: center; gap: 6px;
  height: 34px; padding: 0 11px 0 8px !important; border-radius: 999px;
  color: #fff !important; font-size: 12.5px !important; font-weight: 600 !important;
  background: linear-gradient(135deg, #2563eb 0%, #0ea5e9 100%) !important;
  box-shadow: 0 8px 24px rgba(37, 99, 235, .38), 0 2px 6px rgba(15, 23, 42, .2);
  user-select: none; -webkit-user-select: none;
  transition: transform .15s ease, box-shadow .15s ease;
}
.tt-trigger:hover { transform: translateY(-1px); box-shadow: 0 10px 28px rgba(37, 99, 235, .45), 0 2px 6px rgba(15, 23, 42, .22); }
.tt-trigger:active { transform: translateY(0); }
.tt-trigger .tt-mark { width: 21px; height: 21px; border-radius: 7px; background: rgba(255, 255, 255, .2); box-shadow: none; }
.tt-trigger.tt-trigger-read {
  padding: 0 10px 0 9px !important;
  background: var(--tt-bg) !important; color: var(--tt-text) !important;
  border: 1px solid var(--tt-line) !important;
  box-shadow: 0 8px 24px rgba(15, 23, 42, .18), 0 2px 6px rgba(15, 23, 42, .08);
}
.tt-trigger.tt-trigger-read svg { color: var(--tt-accent); }
.tt-trigger.tt-trigger-read:hover { box-shadow: 0 10px 26px rgba(15, 23, 42, .22), 0 2px 6px rgba(15, 23, 42, .1); }
.tt-readbar {
  position: fixed; bottom: 18px; left: 50%; transform: translateX(-50%);
  display: flex; align-items: center; gap: 9px; max-width: calc(100vw - 24px);
  padding: 8px 10px 8px 13px; pointer-events: auto;
  background: var(--tt-bg); border: 1px solid var(--tt-line); border-radius: 999px;
  box-shadow: var(--tt-shadow); animation: tt-slide .18s ease-out;
}
.tt-readbar > svg { color: var(--tt-accent); }
.tt-readbar-status { display: inline-flex; align-items: center; gap: 7px; min-width: 0; font-size: 12px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tt-read-pulse { width: 7px; height: 7px; border-radius: 50%; background: var(--tt-teal); flex: none; animation: tt-pulse 1.05s ease-in-out infinite; }
.tt-readbar .tt-btn { flex: none; }
.tt-bubble {
  position: fixed; display: flex; flex-direction: column; overflow: hidden;
  width: min(384px, calc(100vw - 24px)); max-height: min(470px, calc(100vh - 24px));
  background: var(--tt-bg); border: 1px solid var(--tt-line); border-radius: 18px;
  box-shadow: var(--tt-shadow); pointer-events: auto; animation: tt-pop .16s ease-out;
}
.tt-bubble-head { display: flex; align-items: center; gap: 8px; padding: 10px 12px 8px; }
.tt-bubble-title { font-size: 12.5px; font-weight: 700; white-space: nowrap; }
.tt-chip {
  font-size: 10.5px; font-weight: 600; color: var(--tt-accent); white-space: nowrap;
  background: rgba(37, 99, 235, .1); padding: 2px 8px; border-radius: 999px; line-height: 1.8;
}
@media (prefers-color-scheme: dark) { .tt-chip { background: rgba(122, 167, 255, .14); } }
.tt-spacer { flex: 1 1 auto; }
.tt-iconbtn {
  width: 28px; height: 28px; border-radius: 9px; display: inline-flex; align-items: center; justify-content: center;
  color: var(--tt-muted) !important; flex: none; transition: background .15s ease, color .15s ease;
}
.tt-iconbtn:hover { background: var(--tt-surface) !important; color: var(--tt-text) !important; }
.tt-bubble-source {
  margin: 0 12px; padding: 7px 10px; border-radius: 10px; background: var(--tt-surface);
  color: var(--tt-muted); font-size: 12px; line-height: 1.65; max-height: 54px; overflow: hidden;
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical;
  unicode-bidi: plaintext; text-align: start; overflow-wrap: anywhere;
}
.tt-bubble-body { padding: 11px 14px 8px; overflow-y: auto; min-height: 58px; overscroll-behavior: contain; }
.tt-bubble-body::-webkit-scrollbar { width: 8px; }
.tt-bubble-body::-webkit-scrollbar-thumb { background: var(--tt-line); border-radius: 8px; border: 2px solid var(--tt-bg); }
.tt-result { font-size: 16px; line-height: 1.9; color: var(--tt-text); white-space: pre-wrap; overflow-wrap: anywhere; text-align: start; }
.tt-result[lang="fa"] {
  font-family: "Vazirmatn", "Vazir", Tahoma, sans-serif;
  text-align: justify;
  text-justify: inter-word;
  line-height: 2;
}
.tt-result[lang="en"] {
  font-family: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
  line-height: 1.65; font-size: 15.5px;
}
.tt-result bdi { unicode-bidi: isolate; }
.tt-word.is-halo {
  color: var(--tt-accent) !important;
  background: none !important;
  box-shadow: none !important;
  text-shadow: 0 0 4px rgba(14, 165, 233, .75), 0 0 10px rgba(37, 99, 235, .55), 0 0 18px rgba(79, 70, 229, .42);
  animation: tt-halo 1.15s ease-in-out infinite;
}
@media (prefers-color-scheme: dark) {
  .tt-word.is-halo {
    text-shadow: 0 0 5px rgba(56, 189, 248, .85), 0 0 12px rgba(122, 167, 255, .65), 0 0 24px rgba(99, 102, 241, .5);
  }
}
.tt-loading { display: flex; align-items: center; gap: 8px; color: var(--tt-muted); font-size: 13px; padding: 4px 0 6px; }
.tt-spinner {
  width: 16px; height: 16px; border-radius: 50%; flex: none;
  border: 2px solid rgba(37, 99, 235, .18); border-top-color: var(--tt-accent);
  animation: tt-spin .7s linear infinite;
}
.tt-error { color: var(--tt-danger); font-size: 13px; line-height: 1.75; padding: 2px 0 6px; }
.tt-retry {
  margin-top: 8px !important; display: inline-flex !important; align-items: center; gap: 6px;
  padding: 5px 12px !important; border-radius: 9px; background: var(--tt-surface) !important;
  color: var(--tt-text) !important; font-size: 12px !important; font-weight: 600 !important;
}
.tt-retry:hover { background: var(--tt-surface-2) !important; }
.tt-bubble-foot { display: flex; align-items: center; gap: 4px; padding: 7px 10px 9px; border-top: 1px solid var(--tt-line); }
.tt-action {
  display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 10px !important;
  border-radius: 9px; font-size: 12px !important; font-weight: 600 !important; color: var(--tt-muted) !important;
  transition: background .15s ease, color .15s ease; white-space: nowrap;
}
.tt-action:hover { background: var(--tt-surface) !important; color: var(--tt-text) !important; }
.tt-action.is-done { color: var(--tt-teal) !important; }
.tt-action.is-speaking { color: var(--tt-accent) !important; }
.tt-action[disabled] { opacity: .38; pointer-events: none; }
.tt-foot-note { margin-inline-start: auto; display: inline-flex; align-items: center; gap: 5px; font-size: 10.5px; color: var(--tt-muted); white-space: nowrap; }
.tt-dot { width: 6px; height: 6px; border-radius: 50%; background: #10b981; box-shadow: 0 0 0 3px rgba(16, 185, 129, .15); flex: none; }
.tt-orig-tip {
  position: fixed; display: flex; flex-direction: column; gap: 3px;
  max-width: min(420px, calc(100vw - 20px)); padding: 7px 11px 9px;
  background: var(--tt-bg); border: 1px solid var(--tt-line); border-radius: 12px;
  box-shadow: var(--tt-shadow); pointer-events: none; animation: tt-pop .12s ease-out;
}
.tt-orig-head { display: flex; align-items: center; gap: 6px; font-size: 10.5px; font-weight: 600; color: var(--tt-muted); white-space: nowrap; }
.tt-orig-head .tt-dot { width: 5px; height: 5px; box-shadow: none; }
.tt-orig-text {
  margin: 0; font-size: 13px; line-height: 1.75; color: var(--tt-text);
  white-space: pre-wrap; overflow-wrap: anywhere; max-height: min(300px, 42vh); overflow: hidden;
  text-align: start; unicode-bidi: plaintext;
}
.tt-orig-text[lang="fa"] { font-family: "Vazirmatn", "Vazir", Tahoma, "Segoe UI", sans-serif; }
.tt-orig-text[lang="en"] { font-family: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; font-size: 12.5px; line-height: 1.65; }
.tt-orig-text bdi { unicode-bidi: isolate; }
.tt-pagebar {
  position: fixed; bottom: 16px; left: 50%; transform: translateX(-50%); pointer-events: auto;
  width: min(620px, calc(100vw - 24px)); display: flex; flex-direction: column; gap: 8px;
  padding: 10px 12px; background: var(--tt-bg); border: 1px solid var(--tt-line);
  border-radius: 16px; box-shadow: var(--tt-shadow); animation: tt-slide .2s ease-out;
}
.tt-pagebar-row { display: flex; align-items: center; gap: 9px; min-width: 0; }
.tt-pagebar-title { font-size: 12.5px; font-weight: 700; white-space: nowrap; }
.tt-pagebar-status { flex: 1 1 auto; min-width: 0; font-size: 12px; color: var(--tt-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-variant-numeric: tabular-nums; }
.tt-pagebar-actions { display: flex; align-items: center; gap: 5px; flex: none; }
.tt-btn {
  display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 11px !important;
  border-radius: 9px; font-size: 12px !important; font-weight: 600 !important; white-space: nowrap;
  transition: background .15s ease, color .15s ease, opacity .15s ease;
}
.tt-btn-soft { background: var(--tt-surface) !important; color: var(--tt-text) !important; border: 1px solid var(--tt-line) !important; }
.tt-btn-soft:hover { background: var(--tt-surface-2) !important; }
.tt-btn-danger { background: rgba(220, 38, 38, .1) !important; color: var(--tt-danger) !important; }
.tt-progress { height: 4px; border-radius: 999px; background: var(--tt-surface); overflow: hidden; }
.tt-progress > i { display: block; height: 100%; width: 0%; border-radius: 999px; background: linear-gradient(90deg, #2563eb, #0ea5e9); transition: width .25s ease; }
@media (max-width: 560px) {
  .tt-pagebar { bottom: 8px; width: calc(100vw - 16px); padding: 9px 10px; }
  .tt-pagebar-title { display: none; }
  .tt-pagebar-actions .tt-btn span { display: none; }
  .tt-pagebar-actions .tt-btn { padding: 0 8px !important; }
}
@keyframes tt-pop { from { opacity: 0; transform: translateY(4px) scale(.98); } to { opacity: 1; transform: none; } }
@keyframes tt-slide { from { opacity: 0; transform: translate(-50%, 8px); } to { opacity: 1; transform: translate(-50%, 0); } }
@keyframes tt-spin { to { transform: rotate(360deg); } }
@keyframes tt-pulse { 0%, 100% { opacity: .45; transform: scale(.85); } 50% { opacity: 1; transform: scale(1.1); } }
@keyframes tt-halo {
  0%, 100% {
    text-shadow: 0 0 3px rgba(14, 165, 233, .6), 0 0 8px rgba(37, 99, 235, .45), 0 0 14px rgba(79, 70, 229, .3);
  }
  50% {
    text-shadow: 0 0 5px rgba(14, 165, 233, .9), 0 0 14px rgba(37, 99, 235, .72), 0 0 26px rgba(79, 70, 229, .52);
  }
}
@media (prefers-reduced-motion: reduce) {
  .tt-trigger-group, .tt-bubble, .tt-pagebar, .tt-orig-tip, .tt-readbar { animation: none; }
  .tt-spinner { animation-duration: 1.4s; }
  .tt-word.is-halo { animation: none; }
  .tt-read-pulse { animation: none; opacity: 1; }
}
`;
  }

  function ensureShadow() {
    if (shadow) return;
    host = document.createElement('div');
    host.id = HOST_ID;
    host.setAttribute('data-tt-skip', '');
    host.style.cssText =
      'all: initial !important; position: fixed !important; top: 0 !important; left: 0 !important; width: 0 !important; height: 0 !important; z-index: 2147483647 !important; pointer-events: none !important;';
    (document.documentElement || document.body).appendChild(host);
    shadow = host.attachShadow({ mode: 'open' });
    const css = shadowCss();
    try {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(css);
      shadow.adoptedStyleSheets = [sheet];
    } catch (err) {
      const style = document.createElement('style');
      style.textContent = css;
      shadow.appendChild(style);
    }
    root = el('div', { class: 'tt-root' });
    shadow.appendChild(root);
    buildTrigger();
    buildBubble();
    buildPageBar();
    buildOrigTip();
    buildReadBar();
  }

  function buildTrigger() {
    const keepSelection = (e) => {
      e.preventDefault();
      e.stopPropagation();
    };
    const translateBtn = el(
      'button',
      { class: 'tt-trigger', type: 'button', 'aria-label': 'ترجمه متن انتخاب‌شده', title: 'ترجمه انتخاب' },
      makeMark(),
      el('span', { text: 'ترجمه' })
    );
    translateBtn.addEventListener('pointerdown', keepSelection);
    translateBtn.addEventListener('mousedown', keepSelection);
    translateBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const text = selectionState.text;
      const anchor = selectionState.rect;
      hideTrigger();
      if (text) openBubbleForText(text, anchor);
    });

    const readBtn = el(
      'button',
      {
        class: 'tt-trigger tt-trigger-read',
        type: 'button',
        'aria-label': 'خوانش متن انتخاب‌شده',
        title: 'خوانش متن انتخاب‌شده',
      },
      icon('volume', 15),
      el('span', { text: 'خوانش' })
    );
    readBtn.addEventListener('pointerdown', keepSelection);
    readBtn.addEventListener('mousedown', keepSelection);
    readBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      hideTrigger();
      const info = getSelectionForReading();
      if (info) startReadSelection(info);
      else showNotice('متنی برای خواندن پیدا نشد؛ دوباره متن را انتخاب کنید.');
    });

    const group = el('div', { class: 'tt-trigger-group', hidden: true }, translateBtn, readBtn);
    refs.trigger = group;
    refs.triggerTranslate = translateBtn;
    refs.triggerRead = readBtn;
    root.appendChild(group);
  }

  function actionButton(iconName, label, onClick) {
    const labelEl = el('span', { text: label });
    const btn = el('button', { class: 'tt-action', type: 'button' }, icon(iconName, 15), labelEl);
    btn.addEventListener('click', onClick);
    btn._label = labelEl;
    btn._iconName = iconName;
    return btn;
  }

  function setActionButton(btn, iconName, label) {
    btn.replaceChildren(icon(iconName, 15), el('span', { text: label }));
    btn._label = btn.lastChild;
    btn._iconName = iconName;
  }

  function buildBubble() {
    const closeBtn = el(
      'button',
      { class: 'tt-iconbtn', type: 'button', 'aria-label': 'بستن', title: 'بستن' },
      icon('close', 16)
    );
    closeBtn.addEventListener('click', () => closeBubble());

    const chip = el('span', { class: 'tt-chip', text: 'فارسی ↔ انگلیسی' });
    const head = el(
      'div',
      { class: 'tt-bubble-head' },
      makeMark(),
      el('span', { class: 'tt-bubble-title', text: 'TinyTranslate' }),
      chip,
      el('span', { class: 'tt-spacer' }),
      closeBtn
    );

    const source = el('div', { class: 'tt-bubble-source' });
    const result = el('div', { class: 'tt-result', dir: 'auto' });
    const body = el('div', { class: 'tt-bubble-body' }, result);

    const copyBtn = actionButton('copy', 'کپی', () => copyBubble(copyBtn));
    const speakBtn = actionButton('volume', 'خوانش', () => speakBubble(speakBtn));
    const foot = el(
      'div',
      { class: 'tt-bubble-foot' },
      copyBtn,
      speakBtn,
      el('span', { class: 'tt-foot-note' }, el('span', { class: 'tt-dot' }), 'آفلاین')
    );

    const card = el(
      'div',
      { class: 'tt-bubble', role: 'dialog', 'aria-label': 'ترجمه متن انتخاب‌شده', hidden: true },
      head,
      source,
      body,
      foot
    );
    card.addEventListener('pointerdown', (e) => e.stopPropagation());
    card.addEventListener('mousedown', (e) => e.stopPropagation());

    refs.bubble = card;
    refs.bubbleChip = chip;
    refs.bubbleSource = source;
    refs.bubbleResult = result;
    refs.bubbleCopy = copyBtn;
    refs.bubbleSpeak = speakBtn;
    root.appendChild(card);
  }

  function buildPageBar() {
    const stopBtn = el('button', { class: 'tt-btn tt-btn-danger', type: 'button' }, icon('stop', 14), el('span', { text: 'توقف' }));
    stopBtn.addEventListener('click', () => cancelPageTranslation());

    const restoreBtn = el('button', { class: 'tt-btn tt-btn-soft', type: 'button' }, icon('restore', 14), el('span', { text: 'نمایش متن اصلی' }));
    restoreBtn.addEventListener('click', () => restorePage(true));

    const closeBtn = el('button', { class: 'tt-iconbtn', type: 'button', 'aria-label': 'بستن', title: 'بستن' }, icon('close', 15));
    closeBtn.addEventListener('click', () => closePageBar());

    const title = el('span', { class: 'tt-pagebar-title', text: 'TinyTranslate' });
    const status = el('span', { class: 'tt-pagebar-status', role: 'status', 'aria-live': 'polite' });
    const row = el(
      'div',
      { class: 'tt-pagebar-row' },
      makeMark(),
      title,
      status,
      el('div', { class: 'tt-pagebar-actions' }, stopBtn, restoreBtn, closeBtn)
    );
    const fill = el('i');
    const progress = el('div', { class: 'tt-progress' }, fill);
    const bar = el('div', { class: 'tt-pagebar', role: 'region', 'aria-label': 'ترجمه صفحه', hidden: true }, row, progress);
    bar.addEventListener('pointerdown', (e) => e.stopPropagation());

    refs.pageBar = bar;
    refs.pageStatus = status;
    refs.pageProgress = progress;
    refs.pageFill = fill;
    refs.pageStop = stopBtn;
    refs.pageRestore = restoreBtn;
    refs.pageBarClose = closeBtn;
    refs.pageReady = false;
    root.appendChild(bar);
  }

  function buildOrigTip() {
    const text = el('div', { class: 'tt-orig-text', dir: 'auto' });
    const head = el(
      'div',
      { class: 'tt-orig-head' },
      el('span', { class: 'tt-dot' }),
      el('span', { text: 'متن اصلی' }),
      el('span', { class: 'tt-orig-lang' })
    );
    const tip = el('div', { class: 'tt-orig-tip', role: 'tooltip', hidden: true }, head, text);
    refs.origTip = tip;
    refs.origTipText = text;
    refs.origTipLang = head.lastChild;
    root.appendChild(tip);
  }

  function buildReadBar() {
    const stopBtn = el(
      'button',
      { class: 'tt-btn tt-btn-danger', type: 'button', 'aria-label': 'توقف پخش', title: 'توقف پخش' },
      icon('stop', 14),
      el('span', { text: 'توقف' })
    );
    stopBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      stopReadSelection(true);
    });
    const status = el(
      'span',
      { class: 'tt-readbar-status' },
      el('span', { class: 'tt-read-pulse', 'aria-hidden': 'true' }),
      el('span', { text: 'در حال خوانش متن انتخاب‌شده…' })
    );
    const bar = el(
      'div',
      { class: 'tt-readbar', role: 'status', 'aria-live': 'polite', hidden: true },
      icon('volume', 15),
      status,
      stopBtn
    );
    bar.addEventListener('pointerdown', (e) => e.stopPropagation());
    bar.addEventListener('mousedown', (e) => e.stopPropagation());
    refs.readBar = bar;
    refs.readStop = stopBtn;
    root.appendChild(bar);
  }

  // ---------------------------------------------------------------------------
  // Selection detection + trigger
  // ---------------------------------------------------------------------------
  function eventInHost(e) {
    if (!host) return false;
    const path = typeof e.composedPath === 'function' ? e.composedPath() : null;
    if (path) return path.includes(host);
    return e.target === host || (shadow && shadow.contains(e.target));
  }

  function nodeInHost(node) {
    if (!host || !node) return false;
    return node === host || host.contains(node);
  }

  function normalizeSelectionText(text) {
    return String(text || '')
      .replace(/\u00a0/g, ' ')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  function selectionAnchor(range) {
    let rects = [];
    try {
      rects = Array.from(range.getClientRects()).filter((r) => r.width > 0 || r.height > 0);
    } catch (err) {
      rects = [];
    }
    if (!rects.length) {
      try {
        const r = range.getBoundingClientRect();
        if (r && (r.width > 0 || r.height > 0)) rects = [r];
      } catch (err) {
        rects = [];
      }
    }
    if (!rects.length) return null;
    const first = rects[0];
    const last = rects[rects.length - 1];
    return {
      left: last.left,
      right: last.right,
      top: first.top,
      bottom: last.bottom,
      width: Math.max(1, last.width),
      height: Math.max(1, last.height),
      firstTop: first.top,
      lastTop: last.top,
      lastBottom: last.bottom,
    };
  }

  // Whether this frame should answer the keyboard shortcut.  Only the frame
  // that owns the active selection may react: sub-frames need real focus, and
  // an ancestor frame whose active element is a child <iframe> must stay
  // quiet (Chrome reports document.hasFocus() === true for it as well).
  function frameOwnsFocus() {
    const inSubframe = window !== window.top;
    if (inSubframe && !document.hasFocus()) return false;
    const ae = document.activeElement;
    return !(ae && /^(IFRAME|FRAME)$/i.test(ae.tagName || ''));
  }

  // Selected text inside <input>/<textarea>, where window.getSelection() is
  // always empty (the selection lives on the field itself).
  function selectedTextInField() {
    const ae = document.activeElement;
    if (!ae || ae.nodeType !== 1) return null;
    const tag = String(ae.tagName || '').toUpperCase();
    if (tag !== 'TEXTAREA' && tag !== 'INPUT') return null;
    if (tag === 'INPUT') {
      const type = String(ae.getAttribute('type') || 'text').toLowerCase();
      if (!/^(text|search|url|tel|email)$/.test(type)) return null;
    }
    let start;
    let end;
    try {
      start = ae.selectionStart;
      end = ae.selectionEnd;
    } catch (err) {
      return null;
    }
    if (typeof start !== 'number' || typeof end !== 'number' || end <= start) return null;
    const value = typeof ae.value === 'string' ? ae.value : '';
    const raw = value.slice(start, end);
    const text = normalizeSelectionText(raw);
    if (!text) return null;
    let anchor = null;
    try {
      const r = ae.getBoundingClientRect();
      if (r && (r.width > 0 || r.height > 0)) {
        anchor = {
          left: r.left,
          right: r.right,
          top: r.top,
          bottom: r.bottom,
          width: Math.max(1, r.width),
          height: Math.max(1, r.height),
          firstTop: r.top,
          lastTop: r.top,
          lastBottom: r.bottom,
        };
      }
    } catch (err) {
      anchor = null;
    }
    return { text, raw, lang: TTBidi.detect(raw).lang, anchor };
  }

  // Current selection for the keyboard shortcut: DOM range selection or text
  // highlighted inside an input/textarea.
  function readShortcutSelection() {
    const field = selectedTextInField();
    if (field) return field;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return null;
    let range;
    try {
      range = sel.getRangeAt(0);
    } catch (err) {
      return null;
    }
    if (nodeInHost(range.commonAncestorContainer) || nodeInHost(sel.anchorNode) || nodeInHost(sel.focusNode)) return null;
    const segments = collectRangeTextSegments(range);
    const raw = segments.length
      ? segments.map((seg) => seg.node.data.slice(seg.start, seg.end)).join('')
      : range.toString();
    const text = normalizeSelectionText(raw);
    if (!text) return null;
    return { text, raw, segments, lang: TTBidi.detect(raw).lang, anchor: selectionAnchor(range) || selectionState.rect };
  }

  function hideTrigger() {
    triggerAnchor = null;
    if (refs.trigger) {
      refs.trigger.hidden = true;
      refs.trigger.style.visibility = '';
    }
  }

  function positionTrigger(anchor) {
    if (!anchor) return;
    ensureShadow();
    const trigger = refs.trigger;
    trigger.hidden = false;
    trigger.style.visibility = 'hidden';
    trigger.style.left = '0px';
    trigger.style.top = '0px';
    const tw = trigger.offsetWidth || 186;
    const th = trigger.offsetHeight || 34;
    const margin = 8;
    let left = anchor.right - tw + 10;
    let top = anchor.lastBottom + 8;
    if (top + th > window.innerHeight - margin) top = anchor.firstTop - th - 8;
    left = Math.max(margin, Math.min(window.innerWidth - tw - margin, left));
    top = Math.max(margin, Math.min(window.innerHeight - th - margin, top));
    trigger.style.left = Math.round(left) + 'px';
    trigger.style.top = Math.round(top) + 'px';
    trigger.style.visibility = 'visible';
    triggerAnchor = anchor;
  }

  function handleSelectionChange(showUi) {
    if (selectionReader.active) {
      hideTrigger();
      return;
    }
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) {
      hideTrigger();
      return;
    }
    let range;
    try {
      range = sel.getRangeAt(0);
    } catch (err) {
      hideTrigger();
      return;
    }
    if (nodeInHost(range.commonAncestorContainer)) return;
    const text = normalizeSelectionText(sel.toString());
    if (!text || !TTBidi.hasLetters(text)) {
      hideTrigger();
      return;
    }
    const anchor = selectionAnchor(range);
    if (!anchor) {
      hideTrigger();
      return;
    }
    selectionState.text = text;
    selectionState.rect = anchor;
    selectionState.src = TTBidi.detect(text).lang;
    try {
      selectionState.range = range.cloneRange();
    } catch (err) {
      selectionState.range = null;
    }
    if (showUi === false) return;
    if (settings.instantSelection) {
      hideTrigger();
      openBubbleForText(text, anchor);
    } else if (settings.showTrigger) {
      positionTrigger(anchor);
    }
  }

  // ---------------------------------------------------------------------------
  // Read selected text on the page (main-page word highlight + stop UI)
  // ---------------------------------------------------------------------------
  const UNREADABLE_TAGS = new Set([
    'SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'TEXTAREA', 'SELECT', 'OPTION',
    'HEAD', 'TITLE', 'META', 'LINK', 'IFRAME', 'OBJECT', 'EMBED', 'CANVAS',
  ]);

  function isReadableTextNode(node) {
    if (!node || node.nodeType !== Node.TEXT_NODE || !node.data) return false;
    if (nodeInHost(node)) return false;
    let elm = node.parentElement;
    while (elm && elm !== document.documentElement) {
      if (UNREADABLE_TAGS.has(elm.tagName) || elm.hidden) return false;
      let style = null;
      try {
        style = window.getComputedStyle(elm);
      } catch (err) {
        style = null;
      }
      if (
        style &&
        (style.display === 'none' ||
          style.visibility === 'hidden' ||
          style.visibility === 'collapse' ||
          style.contentVisibility === 'hidden')
      ) {
        return false;
      }
      elm = elm.parentElement;
    }
    return true;
  }

  function collectRangeTextSegments(range) {
    const segments = [];
    try {
      const root = range.commonAncestorContainer;
      const nodes = [];
      if (root.nodeType === Node.TEXT_NODE) {
        nodes.push(root);
      } else {
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
        let node = walker.nextNode();
        while (node) {
          nodes.push(node);
          node = walker.nextNode();
        }
      }
      let offset = 0;
      for (const node of nodes) {
        if (!isReadableTextNode(node)) continue;
        const data = node.data || '';
        if (!data) continue;
        let intersects = false;
        try {
          intersects = range.intersectsNode(node);
        } catch (err) {
          intersects = false;
        }
        if (!intersects) continue;
        let start = 0;
        let end = data.length;
        if (node === range.startContainer) start = range.startOffset;
        if (node === range.endContainer) end = range.endOffset;
        start = Math.max(0, Math.min(data.length, start));
        end = Math.max(0, Math.min(data.length, end));
        if (end <= start) continue;
        segments.push({ node, start, end, textStart: offset, textEnd: offset + (end - start) });
        offset += end - start;
      }
    } catch (err) {
      /* ignore */
    }
    return segments;
  }

  function getSelectionForReading() {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && !sel.isCollapsed) {
      let range = null;
      try {
        range = sel.getRangeAt(0);
      } catch (err) {
        range = null;
      }
      if (range && !nodeInHost(range.commonAncestorContainer)) {
        const segments = collectRangeTextSegments(range);
        const raw = segments.length
          ? segments.map((seg) => seg.node.data.slice(seg.start, seg.end)).join('')
          : range.toString();
        const normalized = normalizeSelectionText(raw);
        if (normalized && TTBidi.hasLetters(normalized)) {
          return { raw, segments, lang: TTBidi.detect(raw).lang, range };
        }
      }
    }
    const field = selectedTextInField();
    if (field && field.text && TTBidi.hasLetters(field.text)) {
      return { raw: field.raw || field.text, segments: [], lang: field.lang || TTBidi.detect(field.text).lang };
    }
    return null;
  }

  function clearPageWordHighlight() {
    const idx = selectionReader.activeWord;
    if (idx >= 0 && selectionReader.words[idx]) {
      for (const span of selectionReader.words[idx]) {
        if (!span) continue;
        span.classList.remove('is-reading');
        for (const prop of ['background-color', 'color', 'box-shadow', 'border-radius', 'text-shadow']) {
          try {
            span.style.removeProperty(prop);
          } catch (err) {
            /* ignore */
          }
        }
      }
    }
    selectionReader.activeWord = -1;
  }

  function revealPageWord(span) {
    try {
      const rect = span.getBoundingClientRect();
      if (!rect || (!rect.width && !rect.height)) return;
      const margin = 48;
      if (rect.top >= margin && rect.bottom <= window.innerHeight - margin) return;
      const targetTop = window.scrollY + rect.top - window.innerHeight * 0.38;
      window.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
    } catch (err) {
      /* ignore */
    }
  }

  function highlightPageWord(index) {
    if (selectionReader.activeWord === index) return;
    clearPageWordHighlight();
    const spans = selectionReader.words[index] || [];
    selectionReader.activeWord = index;
    let firstVisible = null;
    for (const span of spans) {
      if (!span || !span.isConnected) continue;
      span.classList.add('is-reading');
      try {
        span.style.setProperty('background-color', 'rgba(56, 189, 248, 0.42)', 'important');
        span.style.setProperty('color', 'inherit', 'important');
        span.style.setProperty('border-radius', '4px', 'important');
        span.style.setProperty('box-shadow', '0 0 0 1px rgba(37, 99, 235, 0.22), 0 0 10px rgba(14, 165, 233, 0.38)', 'important');
        span.style.setProperty('text-shadow', '0 0 6px rgba(14, 165, 233, 0.55)', 'important');
      } catch (err) {
        /* ignore */
      }
      if (!firstVisible) firstVisible = span;
    }
    if (firstVisible) revealPageWord(firstVisible);
  }

  function preparePageWordWraps(segments, raw) {
    const wordSpans = [];
    const wordStarts = [];
    const parents = new Set();
    if (!segments || !segments.length) {
      selectionReader.words = wordSpans;
      selectionReader.wordStarts = wordStarts;
      selectionReader.parents = parents;
      selectionReader.activeWord = -1;
      return;
    }
    const piecesByNode = new Map();
    const re = /\S+/g;
    let match;
    let wordIndex = 0;
    while ((match = re.exec(raw))) {
      const wordStart = match.index;
      const wordEnd = wordStart + match[0].length;
      wordStarts[wordIndex] = wordStart;
      for (const seg of segments) {
        if (seg.textEnd <= wordStart || seg.textStart >= wordEnd) continue;
        const from = seg.start + (Math.max(wordStart, seg.textStart) - seg.textStart);
        const to = seg.start + (Math.min(wordEnd, seg.textEnd) - seg.textStart);
        if (to <= from) continue;
        let list = piecesByNode.get(seg.node);
        if (!list) {
          list = [];
          piecesByNode.set(seg.node, list);
        }
        list.push({ from, to, wordIndex });
      }
      wordIndex++;
    }

    for (const [node, pieces] of piecesByNode) {
      if (!node || !node.parentNode || !node.isConnected) continue;
      const parent = node.parentNode;
      const tag = parent && parent.tagName ? parent.tagName : '';
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'TEXTAREA' || tag === 'OPTION') continue;
      const data = node.data || '';
      pieces.sort((a, b) => a.from - b.from || a.to - b.to);
      const frag = document.createDocumentFragment();
      let cursor = 0;
      for (const piece of pieces) {
        const from = Math.max(cursor, Math.min(data.length, piece.from));
        const to = Math.max(from, Math.min(data.length, piece.to));
        if (from > cursor) frag.appendChild(document.createTextNode(data.slice(cursor, from)));
        if (to > from) {
          const span = document.createElement('span');
          span.className = 'tt-page-read-word';
          span.setAttribute('data-tt-read-word', String(piece.wordIndex));
          span.textContent = data.slice(from, to);
          frag.appendChild(span);
          if (!wordSpans[piece.wordIndex]) wordSpans[piece.wordIndex] = [];
          wordSpans[piece.wordIndex].push(span);
        }
        cursor = Math.max(cursor, to);
      }
      if (cursor < data.length) frag.appendChild(document.createTextNode(data.slice(cursor)));
      if (!frag.childNodes.length) continue;
      try {
        parent.replaceChild(frag, node);
        parents.add(parent);
      } catch (err) {
        /* ignore */
      }
    }
    selectionReader.words = wordSpans;
    selectionReader.wordStarts = wordStarts;
    selectionReader.parents = parents;
    selectionReader.activeWord = -1;
  }

  function clearPageWordWraps() {
    const words = selectionReader.words || [];
    const parents = selectionReader.parents || new Set();
    for (const spans of words) {
      if (!spans) continue;
      for (const span of spans) {
        if (!span || !span.parentNode) continue;
        const parent = span.parentNode;
        parents.add(parent);
        try {
          parent.replaceChild(document.createTextNode(span.textContent || ''), span);
        } catch (err) {
          /* ignore */
        }
      }
    }
    for (const parent of parents) {
      try {
        if (parent && parent.isConnected) parent.normalize();
      } catch (err) {
        /* ignore */
      }
    }
    selectionReader.words = [];
    selectionReader.wordStarts = [];
    selectionReader.parents = new Set();
    selectionReader.activeWord = -1;
  }

  function showReadBar() {
    if (!refs.readBar) return;
    refs.readBar.hidden = false;
    try {
      refs.readBar.style.bottom = refs.pageBar && !refs.pageBar.hidden ? '88px' : '';
    } catch (err) {
      /* ignore */
    }
  }

  function hideReadBar() {
    if (!refs.readBar) return;
    refs.readBar.hidden = true;
    refs.readBar.style.bottom = '';
  }

  function stopReadSelection(stopAudio) {
    const wasActive = selectionReader.active || selectionReader.words.length > 0;
    selectionReader.seq++;
    selectionReader.active = false;
    if (stopAudio !== false) TT.stopSpeak();
    clearPageWordHighlight();
    clearPageWordWraps();
    hideReadBar();
    return wasActive;
  }

  function clearUserSelection() {
    try {
      const sel = window.getSelection();
      if (sel && sel.rangeCount) sel.removeAllRanges();
    } catch (err) {
      /* ignore */
    }
    const ae = document.activeElement;
    if (!ae || ae.nodeType !== 1) return;
    const tag = String(ae.tagName || '').toUpperCase();
    if (tag !== 'TEXTAREA' && tag !== 'INPUT') return;
    try {
      if (typeof ae.selectionEnd === 'number' && typeof ae.setSelectionRange === 'function') {
        ae.setSelectionRange(ae.selectionEnd, ae.selectionEnd);
      }
    } catch (err) {
      /* ignore */
    }
  }

  function startReadSelection(info) {
    const raw = String((info && info.raw) || '');
    const normalized = normalizeSelectionText(raw);
    if (!raw.trim() || !TTBidi.hasLetters(normalized)) {
      showNotice('متنی برای خواندن پیدا نشد؛ دوباره متن را انتخاب کنید.');
      return false;
    }
    if (raw.length > TT.SELECTION_LIMIT) {
      showNotice(
        `متن انتخاب‌شده ${raw.length.toLocaleString('fa-IR')} نویسه است؛ حداکثر ${TT.SELECTION_LIMIT.toLocaleString('fa-IR')} نویسه برای خواندن پشتیبانی می‌شود.`
      );
      return false;
    }
    const lang = (info && info.lang) || TTBidi.detect(raw).lang || 'en';
    if (bubble.speaking) stopBubbleSpeech(false);
    stopReadSelection(false);
    TT.stopSpeak();
    selectionReader.active = true;
    const mySeq = ++selectionReader.seq;
    clearUserSelection();
    preparePageWordWraps(info && info.segments ? info.segments : [], raw);
    hideTrigger();
    showReadBar();
    const active = () => selectionReader.active && selectionReader.seq === mySeq;
    const ok = TT.speak(
      raw,
      lang,
      (st) => {
        if (!active()) return;
        if (st === 'start') {
          showReadBar();
        } else {
          selectionReader.active = false;
          clearPageWordHighlight();
          clearPageWordWraps();
          hideReadBar();
          if (st === 'unsupported') showNotice('خوانش صوتی در این مرورگر پشتیبانی نمی‌شود.');
        }
      },
      {
        rate: TT.speechRateForLang(settings, lang),
        onWord: (start) => {
          if (!active()) return;
          const starts = selectionReader.wordStarts || [];
          let idx = starts.indexOf(Number(start));
          if (idx < 0) {
            for (let i = 0; i < starts.length; i++) {
              if (starts[i] <= start) idx = i;
              else break;
            }
          }
          if (idx >= 0) highlightPageWord(idx);
        },
      }
    );
    if (!ok) {
      selectionReader.active = false;
      clearPageWordHighlight();
      clearPageWordWraps();
      hideReadBar();
      return false;
    }
    return true;
  }

  let selectionTimer = null;
  function scheduleSelectionCheck(showUi) {
    clearTimeout(selectionTimer);
    selectionTimer = setTimeout(() => handleSelectionChange(showUi), 15);
  }

  document.addEventListener(
    'pointerdown',
    (e) => {
      hideOrigTip();
      if (eventInHost(e)) return;
      hideTrigger();
      if (bubble.open) closeBubble();
    },
    true
  );

  document.addEventListener(
    'pointerup',
    (e) => {
      if (eventInHost(e)) return;
      if (e.button === 2) {
        // Right click: remember the selection for the context-menu action, but
        // let the browser's own menu be the UI.
        scheduleSelectionCheck(false);
      } else {
        scheduleSelectionCheck(true);
      }
    },
    true
  );

  document.addEventListener(
    'keyup',
    (e) => {
      if (eventInHost(e)) return;
      if (e.key === 'Escape') {
        hideTrigger();
        hideOrigTip();
        stopReadSelection(true);
        closeBubble();
        return;
      }
      const target = e.target;
      const tag = target && target.tagName ? target.tagName : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || (target && target.isContentEditable)) return;
      const selectAll = (e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === 'a';
      if (e.key === 'Shift' || e.shiftKey || selectAll) scheduleSelectionCheck(true);
    },
    true
  );

  document.addEventListener(
    'selectionchange',
    () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed) hideTrigger();
    },
    true
  );

  window.addEventListener(
    'scroll',
    (e) => {
      hideOrigTip();
      if (eventInHost(e)) return;
      hideTrigger();
    },
    true
  );

  window.addEventListener('resize', () => {
    hideOrigTip();
    hideTrigger();
    if (bubble.open) positionBubble();
  });

  // ---------------------------------------------------------------------------
  // Selection result card
  // ---------------------------------------------------------------------------
  function restoreBubbleResult() {
    const result = refs.bubbleResult;
    if (!result) return;
    TTBidi.clearWordHighlight(result);
    if (result.querySelector('.tt-word') && bubble.translation && bubble.tgt) {
      const dir = TT.langDir(bubble.tgt);
      result.dir = dir;
      result.lang = bubble.tgt;
      result.className = 'tt-result';
      TTBidi.renderMixed(result, bubble.translation, dir);
    }
  }

  function stopBubbleSpeech(stopAudio) {
    bubble.speaking = false;
    bubble.speakSeq++;
    if (stopAudio !== false) TT.stopSpeak();
    if (refs.bubbleSpeak) {
      refs.bubbleSpeak.classList.remove('is-speaking');
      setActionButton(refs.bubbleSpeak, 'volume', 'خوانش');
    }
    restoreBubbleResult();
  }

  function closeBubble() {
    bubble.open = false;
    bubble.reqId++;
    bubble.speakSeq++;
    bubble.speaking = false;
    bubble.loading = false;
    if (refs.bubble) refs.bubble.hidden = true;
    if (refs.bubbleSpeak) {
      refs.bubbleSpeak.classList.remove('is-speaking');
      setActionButton(refs.bubbleSpeak, 'volume', 'خوانش');
    }
    TT.stopSpeak();
    restoreBubbleResult();
  }

  function setBubbleActions(enabled) {
    if (refs.bubbleCopy) refs.bubbleCopy.disabled = !enabled;
    if (refs.bubbleSpeak) refs.bubbleSpeak.disabled = !enabled;
  }

  function positionBubble() {
    const card = refs.bubble;
    if (!card || !bubble.open) return;
    card.hidden = false;
    card.style.visibility = 'hidden';
    const rect = card.getBoundingClientRect();
    const w = rect.width || Math.min(384, window.innerWidth - 24);
    const h = rect.height || 220;
    const a = bubble.anchor;
    let left;
    let top;
    if (a && Number.isFinite(a.left) && a.bottom > -20 && a.top < window.innerHeight + 20) {
      left = a.left + a.width / 2 - w / 2;
      top = a.bottom + 12;
      if (top + h > window.innerHeight - 10) top = a.top - h - 12;
      if (top < 10) top = Math.max(10, Math.min(window.innerHeight - h - 10, a.bottom + 12));
    } else {
      left = (window.innerWidth - w) / 2;
      top = Math.max(72, (window.innerHeight - h) / 2 - 30);
    }
    left = Math.max(12, Math.min(window.innerWidth - w - 12, left));
    top = Math.max(10, Math.min(window.innerHeight - h - 10, top));
    card.style.left = Math.round(left) + 'px';
    card.style.top = Math.round(top) + 'px';
    card.style.visibility = 'visible';
  }

  function renderBubbleLoading() {
    const result = refs.bubbleResult;
    result.dir = bubble.tgt ? TT.langDir(bubble.tgt) : 'auto';
    if (bubble.tgt) result.lang = bubble.tgt;
    else result.removeAttribute('lang');
    result.replaceChildren(
      el('div', { class: 'tt-loading' }, el('span', { class: 'tt-spinner' }), el('span', { text: 'در حال ترجمه…' }))
    );
  }

  function renderBubbleError(message, retry) {
    const result = refs.bubbleResult;
    result.dir = bubble.tgt ? TT.langDir(bubble.tgt) : 'auto';
    if (bubble.tgt) result.lang = bubble.tgt;
    else result.removeAttribute('lang');
    const children = [el('div', { class: 'tt-error', text: message })];
    if (retry) {
      const btn = el('button', { class: 'tt-retry', type: 'button' }, icon('retry', 13), el('span', { text: 'تلاش دوباره' }));
      btn.addEventListener('click', () => runBubbleTranslation());
      children.push(btn);
    }
    result.replaceChildren(...children);
  }

  function renderBubbleTranslation() {
    const result = refs.bubbleResult;
    const dir = TT.langDir(bubble.tgt);
    result.dir = dir;
    result.lang = bubble.tgt;
    result.className = 'tt-result';
    TTBidi.renderMixed(result, bubble.translation, dir);
  }

  function updateActionButton(btn, iconName, label, done, ms) {
    if (!btn) return;
    setActionButton(btn, iconName, label);
    btn.classList.toggle('is-done', !!done);
    if (done) {
      clearTimeout(btn._resetTimer);
      btn._resetTimer = setTimeout(() => {
        if (!btn.isConnected) return;
        btn.classList.remove('is-done');
        setActionButton(btn, btn._defaultIcon || iconName, btn._defaultLabel || label);
      }, ms || 1500);
    }
  }

  function openBubbleForText(rawText, anchor, explicit) {
    ensureShadow();
    const text = String(rawText || '').trim();
    hideTrigger();
    clearTimeout(toastTimer);
    if (refs.pageBar && !activeJob) {
      // keep page translation bar if it is showing a result, only notices are replaced
    }
    bubble.open = true;
    try {
      if (settings) TT.warmNeuralModels(settings);
    } catch (err) {
      /* ignore */
    }
    bubble.reqId++;
    bubble.speakSeq++;
    bubble.speaking = false;
    bubble.text = text;
    bubble.translation = '';
    bubble.loading = false;
    stopReadSelection(false);
    TT.stopSpeak();
    bubble.anchor = anchor || selectionState.rect || {
      left: window.innerWidth / 2 - 1,
      right: window.innerWidth / 2 + 1,
      top: 70,
      bottom: 70,
      width: 2,
      height: 0,
      firstTop: 70,
      lastBottom: 70,
    };

    const detected = explicit && explicit.lang ? explicit.lang : TTBidi.detect(text).lang;
    const src = detected === 'fa' ? 'fa' : detected === 'en' ? 'en' : null;
    const tgt = src ? TT.opposite(src) : null;
    bubble.src = src;
    bubble.tgt = tgt;

    refs.bubbleSource.textContent = text;
    refs.bubbleSource.dir = 'auto';
    refs.bubbleSource.hidden = !text;
    refs.bubbleChip.textContent = src && tgt ? `${TT.langName(src)} به ${TT.langName(tgt)}` : 'فارسی ↔ انگلیسی';
    refs.bubble.hidden = false;
    refs.bubble.style.visibility = 'hidden';
    setBubbleActions(false);
    refs.bubbleSpeak.classList.remove('is-speaking');
    setActionButton(refs.bubbleCopy, 'copy', 'کپی');
    refs.bubbleCopy._defaultIcon = 'copy';
    refs.bubbleCopy._defaultLabel = 'کپی';
    refs.bubbleCopy.classList.remove('is-done');
    setActionButton(refs.bubbleSpeak, 'volume', 'خوانش');
    refs.bubbleSpeak._defaultIcon = 'volume';
    refs.bubbleSpeak._defaultLabel = 'خوانش';
    refs.bubbleSpeak.classList.remove('is-speaking');

    if (!text || !src || !tgt) {
      renderBubbleError('متن قابل ترجمه‌ای پیدا نشد. فقط متن فارسی یا انگلیسی پشتیبانی می‌شود.', false);
      positionBubble();
      return;
    }
    if (text.length > TT.SELECTION_LIMIT) {
      renderBubbleError(
        `متن انتخاب‌شده ${text.length.toLocaleString('fa-IR')} نویسه است؛ حداکثر ${TT.SELECTION_LIMIT.toLocaleString('fa-IR')} نویسه پشتیبانی می‌شود. بخش کوتاه‌تری را انتخاب کنید.`,
        false
      );
      positionBubble();
      return;
    }
    runBubbleTranslation();
  }

  async function runBubbleTranslation() {
    if (!bubble.open || !bubble.text || !bubble.src || !bubble.tgt) return;
    const reqId = ++bubble.reqId;
    bubble.speakSeq++;
    bubble.speaking = false;
    bubble.loading = true;
    bubble.translation = '';
    stopReadSelection(false);
    TT.stopSpeak();
    setBubbleActions(false);
    refs.bubbleSpeak.classList.remove('is-speaking');
    setActionButton(refs.bubbleSpeak, 'volume', 'خوانش');
    renderBubbleLoading();
    positionBubble();

    const res = await TT.sendBg('translate', {
      text: bubble.text,
      src: bubble.src,
      tgt: bubble.tgt,
      opts: { isHtml: false, beam: 1, ctrl: TT.ctrlMaskFromSettings(settings) },
    });
    if (!bubble.open || bubble.reqId !== reqId) return;
    bubble.loading = false;
    if (!res || !res.ok) {
      renderBubbleError((res && res.error) || 'ترجمه ناموفق بود.', true);
      positionBubble();
      return;
    }
    const translated = String(res.text || '').trim();
    if (!translated) {
      renderBubbleError('ترجمه‌ای برای این متن تولید نشد. دوباره تلاش کنید.', true);
      positionBubble();
      return;
    }
    bubble.translation = translated;
    renderBubbleTranslation();
    setBubbleActions(true);
    positionBubble();
    TT.addHistory({
      source: bubble.text,
      translation: translated,
      from: bubble.src,
      to: bubble.tgt,
    });
    if (settings.autoRead) speakBubble(refs.bubbleSpeak);
  }

  async function copyBubble(btn) {
    if (!bubble.translation || !btn) return;
    const ok = await TT.copyText(bubble.translation);
    updateActionButton(btn, ok ? 'check' : 'copy', ok ? 'کپی شد' : 'ناموفق', ok, 1600);
  }

  function speakBubble(btn) {
    if (!bubble.translation) return;
    if (bubble.speaking) {
      stopBubbleSpeech(true);
      return;
    }
    const text = bubble.translation;
    const lang = bubble.tgt;
    const dir = TT.langDir(lang);
    const result = refs.bubbleResult;
    if (selectionReader.active) stopReadSelection(true);
    const mySeq = ++bubble.speakSeq;
    bubble.speaking = true;
    const active = () => bubble.open && bubble.speaking && bubble.speakSeq === mySeq;
    result.dir = dir;
    result.lang = lang;
    result.className = 'tt-result';
    TTBidi.renderWords(result, text, dir);
    refs.bubbleSpeak.classList.add('is-speaking');
    setActionButton(refs.bubbleSpeak, 'stop', 'توقف');
    const resetButton = () => {
      refs.bubbleSpeak.classList.remove('is-speaking');
      setActionButton(refs.bubbleSpeak, 'volume', 'خوانش');
      refs.bubbleSpeak._defaultIcon = 'volume';
      refs.bubbleSpeak._defaultLabel = 'خوانش';
    };
    const ok = TT.speak(
      text,
      lang,
      (state) => {
        if (!active()) return;
        if (state === 'start') {
          refs.bubbleSpeak.classList.add('is-speaking');
          setActionButton(refs.bubbleSpeak, 'stop', 'توقف');
        } else {
          bubble.speaking = false;
          resetButton();
          restoreBubbleResult();
          if (state === 'unsupported' && btn) {
            updateActionButton(btn, 'volume', 'پشتیبانی نمی‌شود', false);
            btn._resetTimer = setTimeout(() => setActionButton(btn, 'volume', 'خوانش'), 1700);
          }
        }
      },
      {
        rate: TT.speechRateForLang(settings, lang),
        onWord: (start, end) => {
          if (!active()) return;
          TTBidi.highlightWord(result, start, end, { reveal: true });
        },
      }
    );
    if (!ok) {
      bubble.speaking = false;
      resetButton();
      restoreBubbleResult();
    }
  }

  function translateSelectionMessage(text, open) {
    const clean = normalizeSelectionText(text);
    if (!clean || !TTBidi.hasLetters(clean)) {
      showNotice('متن انتخاب‌شده قابل ترجمه نیست.');
      return;
    }
    const anchor = selectionState.rect && selectionState.rect.top < window.innerHeight && selectionState.rect.bottom > 0
      ? selectionState.rect
      : null;
    if (open !== false) openBubbleForText(clean, anchor);
  }

  // ---------------------------------------------------------------------------
  // Page translation: DOM collection
  // ---------------------------------------------------------------------------
  const SUBTREE_SKIP_TAGS = new Set([
    'SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'LINK', 'META', 'TITLE', 'BASE', 'HEAD', 'DATALIST',
  ]);
  const ATOMIC_TAGS = new Set([
    'BR', 'IMG', 'PICTURE', 'VIDEO', 'AUDIO', 'CANVAS', 'SVG', 'IFRAME', 'OBJECT', 'EMBED',
    'INPUT', 'SELECT', 'TEXTAREA', 'CODE', 'PRE', 'KBD', 'SAMP', 'HR', 'WBR', 'MATH', 'METER',
    'PROGRESS', 'MAP', 'AREA', 'TRACK', 'SOURCE',
  ]);
  const BLOCK_TAGS = new Set([
    'ADDRESS', 'ARTICLE', 'ASIDE', 'BLOCKQUOTE', 'BODY', 'CAPTION', 'CENTER', 'DD', 'DETAILS', 'DIALOG',
    'DIR', 'DIV', 'DL', 'DT', 'FIELDSET', 'FIGCAPTION', 'FIGURE', 'FOOTER', 'FORM', 'H1', 'H2', 'H3',
    'H4', 'H5', 'H6', 'HEADER', 'HGROUP', 'LI', 'MAIN', 'MENU', 'NAV', 'OL', 'P', 'SECTION', 'SUMMARY',
    'TABLE', 'TBODY', 'TD', 'TFOOT', 'TH', 'THEAD', 'TR', 'UL', 'BUTTON', 'LEGEND',
  ]);
  const BLOCK_DISPLAYS = new Set([
    'block', 'flow-root', 'list-item', 'flex', 'grid', 'table', 'table-row', 'table-row-group',
    'table-header-group', 'table-footer-group', 'table-cell', 'table-caption', 'table-column',
    'table-column-group', 'ruby-base-container',
  ]);
  const INLINE_BLOCK_DISPLAYS = new Set(['inline-block', 'inline-flex', 'inline-grid', 'inline-table']);
  const BLOCK_DESC_SELECTOR =
    'address,article,aside,blockquote,details,dialog,dd,div,dl,dt,fieldset,figcaption,figure,footer,form,h1,h2,h3,h4,h5,h6,header,hgroup,hr,li,main,nav,ol,p,pre,section,table,tbody,td,tfoot,th,thead,tr,ul';
  const FORMAT_TAGS = {
    B: 'b', STRONG: 'b', I: 'i', EM: 'i', U: 'u', S: 's', STRIKE: 's', DEL: 's',
  };
  const MAX_ATOMIC_PER_RUN = 28;
  const MAX_RUN_HTML = 18000;

  function isProtectedElement(el) {
    if (!el || el.nodeType !== 1) return false;
    const tag = el.tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'TEMPLATE') return true;
    if (el.getAttribute('translate') === 'no') return true;
    const cls = el.classList;
    if (cls && (cls.contains('notranslate') || cls.contains('tt-translation'))) return true;
    if (el.isContentEditable) return true;
    if (el.hasAttribute('data-tt-skip')) return true;
    return false;
  }

  function hasLettersInNode(node) {
    if (node.nodeType === 3) return TTBidi.hasLetters(node.nodeValue);
    if (node.nodeType !== 1) return false;
    if (ATOMIC_TAGS.has(node.tagName) || isProtectedElement(node)) return false;
    for (const child of node.childNodes) {
      if (hasLettersInNode(child)) return true;
    }
    return false;
  }

  function collectTranslatableText(nodes) {
    let out = '';
    const visit = (node) => {
      if (node.nodeType === 3) {
        out += node.nodeValue || '';
        return;
      }
      if (node.nodeType !== 1) return;
      if (ATOMIC_TAGS.has(node.tagName) || isProtectedElement(node)) {
        if (node.tagName === 'BR') out += '\n';
        return;
      }
      for (const child of node.childNodes) visit(child);
    };
    for (const n of nodes) visit(n);
    return out;
  }

  function copyRect(anchor) {
    return anchor ? Object.assign({}, anchor) : null;
  }

  function collectRuns(rootEl, target) {
    const runs = [];
    const styles = new WeakMap();
    const cs = (elm) => {
      let s = styles.get(elm);
      if (!s) {
        s = window.getComputedStyle(elm);
        styles.set(elm, s);
      }
      return s;
    };

    const isBlock = (elm, style) => {
      const display = style.display || '';
      if (BLOCK_DISPLAYS.has(display)) return true;
      if (BLOCK_TAGS.has(elm.tagName) && display !== 'inline' && display !== 'contents') return true;
      return false;
    };
    const isInlineBlockContainer = (elm, style) => {
      const display = style.display || '';
      if (!INLINE_BLOCK_DISPLAYS.has(display)) return false;
      return hasLettersInNode(elm);
    };

    const walk = (container) => {
      let current = [];

      const flush = () => {
        if (!current.length) return;
        const nodes = current;
        current = [];
        const sample = collectTranslatableText(nodes);
        if (!TTBidi.hasLetters(sample)) return;
        const info = TTBidi.detect(sample);
        if (!info.lang || info.lang === target) return;
        runs.push({
          parent: container,
          nodes,
          src: info.lang,
          target,
          sample: sample.slice(0, 400),
          rawText: nodes.map((n) => n.textContent || '').join(''),
        });
      };

      for (const node of Array.from(container.childNodes)) {
        if (node.nodeType === 3) {
          current.push(node);
          continue;
        }
        if (node.nodeType !== 1) continue;
        const elm = node;
        if (elm === host || elm.id === HOST_ID) continue;
        const tag = elm.tagName;

        if (SUBTREE_SKIP_TAGS.has(tag)) {
          flush();
          continue;
        }
        const style = cs(elm);
        if (style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse') {
          flush();
          continue;
        }
        if (isProtectedElement(elm)) {
          // Inline protected content is masked as an atomic unit; block-level
          // protected content stays untouched and ends the current run.
          if (isBlock(elm, style)) flush();
          else current.push(elm);
          continue;
        }
        if (ATOMIC_TAGS.has(tag)) {
          // code/pre inline are masked; block-level <pre> stays untouched.
          if (isBlock(elm, style)) flush();
          else current.push(elm);
          continue;
        }
        if (style.display === 'contents') {
          flush();
          walk(elm);
          continue;
        }
        if (isBlock(elm, style)) {
          flush();
          walk(elm);
          continue;
        }
        if (isInlineBlockContainer(elm, style)) {
          flush();
          walk(elm);
          continue;
        }
        if (elm.firstElementChild && elm.querySelector(BLOCK_DESC_SELECTOR)) {
          flush();
          walk(elm);
          continue;
        }
        current.push(elm);
      }
      flush();
    };

    walk(rootEl);
    return runs;
  }

  // ---------------------------------------------------------------------------
  // Page translation: HTML serialization for tinytranslate's tag-aware mode
  // ---------------------------------------------------------------------------
  function isAtomicInRun(elm) {
    if (!elm || elm.nodeType !== 1) return false;
    if (ATOMIC_TAGS.has(elm.tagName)) return true;
    if (isProtectedElement(elm)) return true;
    return false;
  }

  function formatWrapper(elm) {
    const tag = elm.tagName;
    if (FORMAT_TAGS[tag]) {
      const t = FORMAT_TAGS[tag];
      return { open: `<${t}>`, close: `</${t}>` };
    }
    if (tag === 'A') {
      const href = elm.getAttribute('href');
      if (!href) return null;
      return { open: `<a href="${TTBidi.escapeHtml(href)}">`, close: '</a>' };
    }
    return null;
  }

  function buildRunHtml(run) {
    const markers = [];
    const markerByNode = new Map();

    const markerFor = (elm) => {
      let id = markerByNode.get(elm);
      if (id) return id;
      if (markers.length >= MAX_ATOMIC_PER_RUN) throw new Error('TT_TOO_MANY_ATOMICS');
      id = 'tt' + markers.length;
      markerByNode.set(elm, id);
      markers.push({ id, node: elm });
      return id;
    };

    const serialize = (node) => {
      if (node.nodeType === 3) return TTBidi.escapeHtml(node.nodeValue || '');
      if (node.nodeType !== 1) return '';
      const elm = node;
      if (isAtomicInRun(elm)) return `<emoji doc-id="${markerFor(elm)}"></emoji>`;
      if (!hasLettersInNode(elm)) return `<emoji doc-id="${markerFor(elm)}"></emoji>`;
      let inner = '';
      for (const child of elm.childNodes) inner += serialize(child);
      const wrap = formatWrapper(elm);
      if (wrap && inner.trim()) return wrap.open + inner + wrap.close;
      return inner;
    };

    let html = '';
    try {
      for (const node of run.nodes) html += serialize(node);
    } catch (err) {
      if (String(err && err.message) === 'TT_TOO_MANY_ATOMICS') return null;
      throw err;
    }
    if (!html || html.length > MAX_RUN_HTML) return null;
    return { html, markers };
  }

  // ---------------------------------------------------------------------------
  // Page translation: sanitizing + rendering tinytranslate's HTML output
  // ---------------------------------------------------------------------------
  function decodeEntities(text) {
    return String(text || '').replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (match, body) => {
      if (body[0] === '#') {
        const hex = body[1] === 'x' || body[1] === 'X';
        const cp = parseInt(body.slice(hex ? 2 : 1), hex ? 16 : 10);
        if (Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff) {
          try {
            return String.fromCodePoint(cp);
          } catch (err) {
            return match;
          }
        }
        return match;
      }
      switch (body) {
        case 'amp':
          return '&';
        case 'lt':
          return '<';
        case 'gt':
          return '>';
        case 'quot':
          return '"';
        case 'apos':
          return "'";
        case 'nbsp':
          return '\u00a0';
        default:
          return match;
      }
    });
  }

  function sanitizeHref(raw) {
    const href = decodeEntities(raw || '').trim();
    if (!href) return null;
    // Reject control characters and script-bearing schemes before URL parsing.
    const compact = href.replace(/[\u0000-\u001f\u007f\s]+/g, '');
    if (/^(javascript|data|vbscript|file):/i.test(compact)) return null;
    try {
      const parsed = new URL(href, window.location.href);
      if (!['http:', 'https:', 'mailto:', 'tel:'].includes(parsed.protocol)) return null;
    } catch (err) {
      return null;
    }
    return href;
  }

  const SANITIZE_TAGS = {
    b: 'B', strong: 'B', i: 'I', em: 'I', u: 'U', s: 'S', strike: 'S', del: 'S',
    a: 'A', code: 'CODE', pre: 'PRE', br: 'BR',
  };
  const TAG_TOKEN_RE = /<emoji\s+doc-id="(tt\d+)"\s*>(?:\s*<\/emoji>)?|<(\/?)([a-zA-Z][a-zA-Z0-9]*)([^<>]*)>/g;

  function buildTranslatedFragment(html, markers, targetLang) {
    const doc = document;
    const bdi = doc.createElement('bdi');
    bdi.className = 'tt-translation';
    bdi.setAttribute('dir', TT.langDir(targetLang));
    bdi.setAttribute('lang', targetLang);

    const markerMap = new Map();
    for (const m of markers) markerMap.set(m.id, m.node);
    const markerUsed = new Set();
    const stack = [{ el: bdi, tag: null }];
    const top = () => stack[stack.length - 1].el;

    let last = 0;
    let match;
    TAG_TOKEN_RE.lastIndex = 0;
    while ((match = TAG_TOKEN_RE.exec(html))) {
      if (match.index > last) {
        const chunk = html.slice(last, match.index);
        if (chunk) TTBidi.appendMixed(top(), decodeEntities(chunk), TT.langDir(targetLang));
      }
      last = match.index + match[0].length;

      if (match[1]) {
        // <emoji doc-id="ttN"></emoji> — put the original DOM node back.
        const id = match[1];
        const original = markerMap.get(id);
        if (original && !markerUsed.has(id)) {
          markerUsed.add(id);
          top().appendChild(original);
        }
        continue;
      }

      const closing = match[2] === '/';
      const tag = String(match[3] || '').toLowerCase();
      const mapped = SANITIZE_TAGS[tag];
      if (!mapped) {
        // Unknown / disallowed tags are dropped, their text content is kept.
        continue;
      }
      if (closing) {
        for (let i = stack.length - 1; i >= 1; i--) {
          if (stack[i].tag === mapped) {
            stack.length = i;
            break;
          }
        }
        continue;
      }
      if (mapped === 'BR') {
        top().appendChild(doc.createElement('br'));
        continue;
      }
      const node = doc.createElement(mapped);
      if (mapped === 'A') {
        const hrefMatch = /href\s*=\s*"([^"]*)"/i.exec(match[4] || '');
        const safe = hrefMatch ? sanitizeHref(hrefMatch[1]) : null;
        if (safe) node.setAttribute('href', safe);
      }
      top().appendChild(node);
      const selfClosing = /\/\s*$/.test(match[4] || '');
      if (!selfClosing && stack.length < 32) stack.push({ el: node, tag: mapped });
    }
    if (last < html.length) {
      const tail = html.slice(last);
      if (tail) TTBidi.appendMixed(top(), decodeEntities(tail), TT.langDir(targetLang));
    }

    // If the model ever drops a mask, never lose the original element.
    for (const m of markers) {
      if (!markerUsed.has(m.id)) bdi.appendChild(m.node);
    }
    return bdi;
  }

  // ---------------------------------------------------------------------------
  // Page translation: applying + restoring runs
  // ---------------------------------------------------------------------------
  function setDirRecorded(elm, dir) {
    if (!elm || elm.nodeType !== 1 || !dir) return;
    if (elm.getAttribute('dir') === dir) return;
    // Snapshot the page's original physical spacing before the first dir
    // change of this translation, so margins/paddings/offsets can be mirrored
    // while the resolved direction differs from the original one.
    layoutMirror.capture();
    if (!dirRecordMap.has(elm)) {
      dirRecordMap.set(elm, {
        had: elm.hasAttribute('dir'),
        prev: elm.getAttribute('dir'),
      });
    }
    elm.setAttribute('dir', dir);
    layoutMirror.schedule();
  }

  function setJustifiedFa(elm) {
    if (!elm || elm.nodeType !== 1) return;
    if (elm.hasAttribute('data-tt-justify')) return;
    justifiedEls.add(elm);
    elm.setAttribute('data-tt-justify', 'fa');
  }

  function isBlockLikeElement(elm, style) {
    const display = (style && style.display) || '';
    if (BLOCK_DISPLAYS.has(display)) return true;
    if (BLOCK_TAGS.has(elm.tagName) && display !== 'inline' && display !== 'contents') return true;
    return false;
  }

  /**
   * Align the whole page and each section with the language it actually shows:
   * Persian sections become RTL, English sections stay/become LTR. Called after
   * a page translation (including partial/cancelled ones) so untranslated or
   * protected English sections never get flipped just because the page became
   * RTL.
   */
  function applySectionDirections(target) {
    const body = document.body;
    if (!body) return;
    const targetDir = TT.langDir(target);
    setDirRecorded(document.documentElement, targetDir);
    setDirRecorded(body, targetDir);

    const walk = (container) => {
      for (const child of Array.from(container.children)) {
        if (child === host || child.id === HOST_ID) continue;
        const tag = child.tagName;
        if (SUBTREE_SKIP_TAGS.has(tag)) continue;
        if (tag === 'SVG' || tag === 'CANVAS' || tag === 'VIDEO' || tag === 'IFRAME' || tag === 'OBJECT' || tag === 'EMBED') continue;
        let style = null;
        try {
          style = window.getComputedStyle(child);
        } catch (err) {
          style = null;
        }
        if (style && style.display === 'none') continue;
        if (isBlockLikeElement(child, style)) {
          const raw = child.textContent || '';
          if (raw && TTBidi.hasLetters(raw)) {
            const info = TTBidi.detect(raw.length > 20000 ? raw.slice(0, 20000) : raw);
            if (info.lang === 'fa') setDirRecorded(child, 'rtl');
            else if (info.lang === 'en') setDirRecorded(child, 'ltr');
          }
        }
        walk(child);
      }
    };
    walk(body);
    layoutMirror.flush();
  }

  function applyTranslatedRun(run, markers, translatedHtml, targetLang) {
    const parent = run.parent;
    if (!run.nodes.length) return false;
    for (const n of run.nodes) {
      if (n.parentNode !== parent) return false;
    }
    for (const m of markers) {
      if (!parent.contains(m.node) && m.node.parentNode !== parent) return false;
    }

    // Align the block with the target language: an English paragraph translated
    // into Persian should flow RTL (right-aligned, bullets on the right, flex
    // rows mirrored), and a Persian block translated into English should flow
    // LTR.  Ancestors up to <body> are aligned too, so containers such as
    // <main>, flex navbars or list/table wrappers follow the new direction.
    // Every touched element is recorded and gets its original dir restored.
    const targetDir = TT.langDir(targetLang);
    if (targetLang === 'fa') setJustifiedFa(parent);
    setDirRecorded(document.documentElement, targetDir);
    setDirRecorded(document.body, targetDir);
    let dirEl = parent;
    let dirHops = 0;
    while (
      dirEl &&
      dirEl.nodeType === 1 &&
      dirEl !== document.body &&
      dirEl !== document.documentElement &&
      dirEl !== host &&
      dirHops < 64
    ) {
      setDirRecorded(dirEl, targetDir);
      dirEl = dirEl.parentElement;
      dirHops++;
    }

    const moved = markers.map((m) => ({
      node: m.node,
      parent: m.node.parentNode,
      next: m.node.nextSibling,
    }));

    // Markers are moved into the new fragment while it is built, and the run's
    // first node can itself be a marker (e.g. a leading <br> or icon). Anchor the
    // insertion point with a placeholder before building, otherwise `first` is no
    // longer a child of `parent` by the time the fragment is inserted.
    const first = run.nodes[0];
    const anchor = document.createTextNode('');
    parent.insertBefore(anchor, first);
    let bdi;
    try {
      bdi = buildTranslatedFragment(translatedHtml, markers, targetLang);
    } catch (err) {
      if (anchor.parentNode === parent) parent.removeChild(anchor);
      throw err;
    }
    const raw = run.rawText || '';
    // Remember the original text so hovering the translated block can show it.
    translationMeta.set(bdi, { text: raw, lang: run.src || TT.opposite(targetLang) || 'en' });
    const leadMatch = /^\s*/.exec(raw);
    const trailMatch = /\s*$/.exec(raw);
    const lead = leadMatch ? leadMatch[0] : '';
    const trail = trailMatch ? trailMatch[0] : '';

    const fragment = document.createDocumentFragment();
    if (lead) fragment.appendChild(document.createTextNode(lead));
    fragment.appendChild(bdi);
    if (trail) fragment.appendChild(document.createTextNode(trail));

    parent.insertBefore(fragment, anchor);
    parent.removeChild(anchor);
    for (const n of run.nodes) {
      if (n.parentNode === parent) parent.removeChild(n);
    }
    const added = [bdi];
    if (lead) added.unshift(bdi.previousSibling);
    if (trail) added.push(bdi.nextSibling);
    // Only keep nodes that really ended up next to each other in this parent.
    const liveAdded = added.filter((n) => n && n.parentNode === parent);
    pageRecords.push({
      parent,
      added: liveAdded,
      originals: run.nodes.slice(),
      moved,
    });
    return true;
  }

  function restoreRecords() {
    hideOrigTip();
    for (let i = pageRecords.length - 1; i >= 0; i--) {
      const rec = pageRecords[i];
      try {
        // Nested atomic elements (e.g. an icon inside a link) go back inside
        // their original parent before the top-level run nodes are restored.
        for (const mv of rec.moved || []) {
          if (mv.parent !== rec.parent) {
            try {
              mv.parent.insertBefore(mv.node, mv.next && mv.next.parentNode === mv.parent ? mv.next : null);
            } catch (err) {
              /* original parent may have been removed by the page */
            }
          }
        }
        const first = rec.added && rec.added[0];
        if (!first || first.parentNode !== rec.parent) continue;
        for (const orig of rec.originals) rec.parent.insertBefore(orig, first);
        for (const node of rec.added) {
          if (node.parentNode === rec.parent) rec.parent.removeChild(node);
        }
      } catch (err) {
        console.warn('[TinyTranslate] restore run failed:', err);
      }
    }
    pageRecords = [];
    // Remove justification markers added to Persian translated blocks.
    for (const elm of justifiedEls) {
      try {
        elm.removeAttribute('data-tt-justify');
      } catch (err) {
        /* element may have been removed by the page */
      }
    }
    justifiedEls = new Set();
    // Undo mirrored margins/paddings/offsets added while the page was RTL/LTR.
    layoutMirror.restore();
    // Restore original page/block direction attributes (dir="auto", dir="ltr", …).
    for (const [elm, rec] of dirRecordMap) {
      try {
        if (rec.had) elm.setAttribute('dir', rec.prev == null ? '' : rec.prev);
        else elm.removeAttribute('dir');
      } catch (err) {
        /* element may have been removed by the page */
      }
    }
    dirRecordMap = new Map();
  }

  // ---------------------------------------------------------------------------
  // Page translation: hover a translated block to peek at its original text
  // ---------------------------------------------------------------------------
  const ORIG_HOVER_DELAY = 320;

  function hideOrigTip() {
    if (origHoverTimer != null) {
      clearTimeout(origHoverTimer);
      origHoverTimer = null;
    }
    origHoverBlock = null;
    if (refs.origTip) {
      refs.origTip.hidden = true;
      refs.origTip.style.visibility = '';
    }
  }

  /** Find the translated run under the mouse (accepts the block's padding too). */
  function translatedRunFor(target) {
    if (!target || target.nodeType !== 1) return null;
    const direct = target.closest ? target.closest('bdi.tt-translation') : null;
    if (direct && translationMeta.has(direct)) return direct;
    for (const child of target.children) {
      if (child.classList && child.classList.contains('tt-translation') && translationMeta.has(child)) return child;
    }
    return null;
  }

  /** Original text of the block containing `bdi` (all translated runs in it). */
  function originalTextFor(bdi) {
    const parent = bdi.parentElement;
    if (!parent) return null;
    let text = '';
    let lang = null;
    for (const child of parent.children) {
      if (!child.classList || !child.classList.contains('tt-translation')) continue;
      const meta = translationMeta.get(child);
      if (!meta) continue;
      if (!lang) lang = meta.lang;
      const chunk = String(meta.text || '').replace(/\s+/g, ' ').trim();
      if (chunk) text += (text ? ' ' : '') + chunk;
    }
    if (!text) return null;
    return { text, lang: lang || TTBidi.detect(text).lang || 'en' };
  }

  function showOrigTip(bdi, x, y) {
    const tip = refs.origTip;
    const textEl = refs.origTipText;
    if (!tip || !textEl) return;
    const info = originalTextFor(bdi);
    if (!info) return;
    const dir = TT.langDir(info.lang);
    textEl.dir = dir;
    textEl.lang = info.lang;
    TTBidi.renderMixed(textEl, info.text, dir);
    if (refs.origTipLang) refs.origTipLang.textContent = `· ${TT.langName(info.lang)}`;
    tip.hidden = false;
    tip.style.visibility = 'hidden';
    tip.style.left = '0px';
    tip.style.top = '0px';
    const margin = 10;
    const tw = tip.offsetWidth || 280;
    const th = tip.offsetHeight || 80;
    let left = x + 14;
    if (left + tw > window.innerWidth - margin) left = x - tw - 14;
    left = Math.max(margin, Math.min(window.innerWidth - tw - margin, left));
    let top = y + 18;
    if (top + th > window.innerHeight - margin) top = y - th - 14;
    top = Math.max(margin, Math.min(window.innerHeight - th - margin, top));
    tip.style.left = Math.round(left) + 'px';
    tip.style.top = Math.round(top) + 'px';
    tip.style.visibility = 'visible';
  }

  document.addEventListener(
    'mouseover',
    (e) => {
      if (!pageRecords.length || eventInHost(e)) return;
      if (e.buttons) {
        hideOrigTip();
        return;
      }
      const target = e.target;
      const bdi = translatedRunFor(target);
      if (!bdi) {
        hideOrigTip();
        return;
      }
      origHoverPoint.x = e.clientX;
      origHoverPoint.y = e.clientY;
      const block = bdi.parentElement || bdi;
      if (origHoverBlock === block) return;
      hideOrigTip();
      origHoverBlock = block;
      origHoverTimer = setTimeout(() => {
        origHoverTimer = null;
        if (origHoverBlock !== block || !bdi.isConnected) return;
        showOrigTip(bdi, origHoverPoint.x, origHoverPoint.y);
      }, ORIG_HOVER_DELAY);
    },
    true
  );

  document.documentElement.addEventListener('mouseleave', hideOrigTip);
  window.addEventListener('blur', hideOrigTip);

  // ---------------------------------------------------------------------------
  // Page translation: toolbar + orchestration
  // ---------------------------------------------------------------------------
  function faNum(n) {
    try {
      return Number(n).toLocaleString('fa-IR');
    } catch (err) {
      return String(n);
    }
  }

  function clearPageBarTimers() {
    clearTimeout(barHideTimer);
    barHideTimer = null;
    clearTimeout(toastTimer);
    toastTimer = null;
  }

  function showPageBar() {
    ensureShadow();
    clearPageBarTimers();
    refs.pageBar.hidden = false;
  }

  function scheduleHidePageBar(ms) {
    clearTimeout(barHideTimer);
    barHideTimer = setTimeout(() => {
      if (activeJob && !activeJob.finished) return;
      if (refs.pageBar) refs.pageBar.hidden = true;
    }, ms);
  }

  function renderPageBar(mode, info) {
    const data = info || {};
    ensureShadow();
    clearPageBarTimers();
    const bar = refs.pageBar;
    bar.hidden = false;
    const stop = refs.pageStop;
    const restore = refs.pageRestore;
    stop.hidden = true;
    restore.hidden = true;
    refs.pageProgress.hidden = true;
    refs.pageFill.style.width = '0%';

    if (mode === 'running') {
      const targetName = TT.langName(data.target);
      if (data.retrying && data.retryTotal) {
        refs.pageStatus.textContent = `تلاش دوباره برای ${faNum(data.retryTotal)} بخش ناموفق… ${faNum(data.retryDone)} از ${faNum(data.retryTotal)}`;
      } else {
        refs.pageStatus.textContent = `در حال ترجمه صفحه به ${targetName}… ${faNum(data.done)} از ${faNum(data.total)}`;
      }
      refs.pageProgress.hidden = false;
      const pct = data.total ? Math.round((data.done / data.total) * 100) : 0;
      refs.pageFill.style.width = pct + '%';
      stop.hidden = false;
    } else if (mode === 'done') {
      refs.pageStatus.textContent =
        `ترجمه صفحه کامل شد` + (data.failed ? ` (${faNum(data.failed)} بخش ناموفق)` : '');
      refs.pageProgress.hidden = false;
      refs.pageFill.style.width = '100%';
      restore.hidden = !pageRecords.length;
      // Hide the bar once the translation is finished; the page stays
      // translated and can still be restored from the context menu/popup.
      scheduleHidePageBar(2600);
    } else if (mode === 'cancelled') {
      refs.pageStatus.textContent = `ترجمه متوقف شد (${faNum(data.done)} از ${faNum(data.total)})`;
      refs.pageProgress.hidden = false;
      const pct = data.total ? Math.round((data.done / data.total) * 100) : 0;
      refs.pageFill.style.width = pct + '%';
      restore.hidden = !pageRecords.length;
    } else if (mode === 'restored') {
      refs.pageStatus.textContent = 'متن اصلی صفحه بازگردانده شد.';
      scheduleHidePageBar(2600);
    } else if (mode === 'error') {
      refs.pageStatus.textContent = data.message || 'ترجمه صفحه ناموفق بود.';
      stop.hidden = true;
      restore.hidden = !pageRecords.length;
      scheduleHidePageBar(6000);
    } else {
      // notice
      refs.pageStatus.textContent = data.message || '';
      scheduleHidePageBar(data.ms || 3600);
    }
  }

  function showNotice(message, ms) {
    ensureShadow();
    if (activeJob && !activeJob.finished) return;
    renderPageBar('notice', { message, ms: ms || 3600 });
  }

  function closePageBar() {
    if (activeJob && !activeJob.finished) {
      activeJob.cancelled = true;
      activeJob = null;
    }
    clearPageBarTimers();
    if (refs.pageBar) refs.pageBar.hidden = true;
  }

  function cancelPageTranslation() {
    const job = activeJob;
    if (job && !job.finished) {
      job.cancelled = true;
      activeJob = null;
      if (pageRecords.length) applySectionDirections(job.target);
      renderPageBar('cancelled', { done: job.done, total: job.total });
    }
  }

  function restorePage(notify) {
    if (selectionReader.active || selectionReader.words.length) stopReadSelection(true);
    const job = activeJob;
    if (job && !job.finished) {
      job.cancelled = true;
      activeJob = null;
    }
    const hadRecords = pageRecords.length > 0;
    restoreRecords();
    if (!notify) return;
    if (hadRecords) {
      renderPageBar('restored');
    } else if (job && !job.finished) {
      // cancelled before anything was applied
      renderPageBar('notice', { message: 'ترجمه صفحه متوقف شد؛ متنی برای بازگردانی نبود.' });
    } else {
      renderPageBar('notice', { message: 'صفحه‌ای برای بازگردانی وجود ندارد.' });
    }
  }

  async function ensurePageStyle() {
    if (pageStyleInserted) return;
    const res = await TT.sendBg('ensure-page-style');
    if (res && res.ok) pageStyleInserted = true;
  }

  async function startPageTranslation(target) {
    if (target !== 'fa' && target !== 'en') return;
    ensureShadow();
    if (selectionReader.active || selectionReader.words.length) stopReadSelection(true);

    // A new request supersedes any in-flight job and restores a previous translation.
    if (activeJob) {
      activeJob.cancelled = true;
      activeJob = null;
    }
    hideOrigTip();
    if (pageRecords.length) restoreRecords();

    try {
      await ensurePageStyle();
    } catch (err) {
      console.warn('[TinyTranslate] page style injection failed:', err);
    }

    const runs = collectRuns(document.body, target);
    if (!runs.length) {
      activeJob = null;
      renderPageBar('notice', {
        message:
          target === 'fa'
            ? 'این صفحه از قبل فارسی است یا متن قابل ترجمه‌ای ندارد.'
            : 'This page is already in English or has no translatable text.',
        ms: 4200,
      });
      return;
    }

    const job = {
      id: ++pageJobSeq,
      target,
      total: runs.length,
      done: 0,
      applied: 0,
      failed: 0,
      cancelled: false,
      finished: false,
    };
    activeJob = job;
    renderPageBar('running', job);

    const ctrl = TT.ctrlMaskFromSettings(settings);
    const concurrency = Math.max(1, Math.min(TT.enginePoolSize(), runs.length));
    // Identical runs (e.g. repeated "Read more" links) share one engine call,
    // including while that call is still in flight.
    const translationCache = new Map();

    const requestTranslation = (run, built) => {
      const key = run.src + '\u0000' + target + '\u0000' + built.html;
      let pending = translationCache.get(key);
      if (!pending) {
        pending = (async () => {
          const res = await TT.sendBg('translate', {
            text: built.html,
            src: run.src,
            tgt: target,
            opts: { isHtml: true, beam: 1, ctrl },
          });
          if (!(res && res.ok && res.text)) throw new Error((res && res.error) || 'Translation failed');
          return res.text;
        })();
        translationCache.set(key, pending);
        pending.catch(() => {
          if (translationCache.get(key) === pending) translationCache.delete(key);
        });
      }
      return pending;
    };

    // Translate one run. Returns 'ok' (applied), 'failed' (retryable),
    // 'skip' (nothing sendable, e.g. too many atomics) or 'stop' (job ended).
    const translateRun = async (run) => {
      let built = null;
      try {
        built = buildRunHtml(run);
      } catch (err) {
        built = null;
      }
      if (!built) return 'skip';
      let translated = null;
      try {
        translated = await requestTranslation(run, built);
      } catch (err) {
        translated = null;
      }
      if (job.cancelled || activeJob !== job) return 'stop';
      if (translated) {
        // One awkward section must never abort the whole page job: a failed
        // apply counts as 'failed' so it is retried/reported like a bad reply.
        try {
          if (applyTranslatedRun(run, built.markers, translated, target)) return 'ok';
        } catch (err) {
          console.warn('[TinyTranslate] applying a translated section failed:', err);
        }
      }
      return 'failed';
    };

    // The WASM engine is single-threaded, so spread the sections over the
    // worker pool: several requests are in flight at once and each runs on its
    // own core.  Results are applied as they arrive (out of order).
    const failedRuns = [];
    let nextRun = 0;
    const runWorker = async () => {
      while (!job.cancelled && activeJob === job) {
        const run = runs[nextRun++];
        if (!run) break;
        const outcome = await translateRun(run);
        if (outcome === 'stop') break;
        if (outcome === 'ok') job.applied++;
        else if (outcome === 'failed') {
          job.failed++;
          failedRuns.push(run);
        }
        job.done++;
        if (!job.cancelled && activeJob === job) renderPageBar('running', job);
      }
    };
    try {
      await Promise.all(Array.from({ length: concurrency }, () => runWorker()));
    } catch (err) {
      // Keep the job alive even if a worker rejects unexpectedly, so already
      // applied sections stay consistent and the user gets a final status.
      console.warn('[TinyTranslate] page translation pass failed:', err);
    }

    // One retry pass at the end for the sections that failed.
    if (!job.cancelled && activeJob === job && failedRuns.length) {
      job.retrying = true;
      job.retryTotal = failedRuns.length;
      job.retryDone = 0;
      renderPageBar('running', job);
      let nextRetry = 0;
      const retryWorker = async () => {
        while (!job.cancelled && activeJob === job) {
          const run = failedRuns[nextRetry++];
          if (!run) break;
          const outcome = await translateRun(run);
          if (outcome === 'stop') break;
          job.retryDone++;
          if (outcome === 'ok') {
            job.applied++;
            job.failed = Math.max(0, job.failed - 1);
          }
          if (!job.cancelled && activeJob === job) renderPageBar('running', job);
        }
      };
      const retryWorkers = Math.min(concurrency, failedRuns.length);
      try {
        await Promise.all(Array.from({ length: retryWorkers }, () => retryWorker()));
      } catch (err) {
        console.warn('[TinyTranslate] page translation retry pass failed:', err);
      }
      job.retrying = false;
    }

    if (job.cancelled || activeJob !== job) {
      // Cancelled (or closed) mid-way: the page may already contain some
      // translated blocks, so align it without touching a newer/restored job.
      if (!activeJob && job.cancelled && pageRecords.length) applySectionDirections(target);
      return;
    }
    if (pageRecords.length) applySectionDirections(target);
    job.finished = true;
    if (!job.applied && job.failed) {
      renderPageBar('error', { message: 'ترجمه صفحه ناموفق بود. لطفاً دوباره تلاش کنید.' });
    } else {
      renderPageBar('done', job);
    }
  }

  // ---------------------------------------------------------------------------
  // Messaging from the background / popup
  // ---------------------------------------------------------------------------
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (!msg || msg.target !== 'content') return undefined;
    try {
      switch (msg.type) {
        case 'ping':
          sendResponse({ ok: true, version: '1.0.1' });
          return false;
        case 'get-selection-text': {
          const hit = readShortcutSelection();
          if (hit && hit.text && TTBidi.hasLetters(hit.text)) {
            sendResponse({ ok: true, text: hit.text, lang: hit.lang || TTBidi.detect(hit.text).lang });
          }
          return false;
        }
        case 'translate-selection':
          translateSelectionMessage(msg.text, msg.open);
          sendResponse({ ok: true });
          return false;
        case 'translate-selection-command': {
          const hit = frameOwnsFocus() ? readShortcutSelection() : null;
          if (hit && hit.text) {
            if (!TTBidi.hasLetters(hit.text)) {
              showNotice('متن انتخاب‌شده قابل ترجمه نیست.');
            } else {
              openBubbleForText(hit.text, hit.anchor || selectionState.rect);
            }
            sendResponse({ ok: true, handled: true });
            return false;
          }
          if (msg.notify) {
            showNotice('ابتدا متنی را در صفحه انتخاب کنید، سپس دوباره تلاش کنید.');
            sendResponse({ ok: true, handled: false });
            return false;
          }
          // Stay silent: another frame may own the active selection.
          return undefined;
        }
        case 'read-selection-command': {
          const hit = frameOwnsFocus() ? readShortcutSelection() : null;
          if (hit && hit.text) {
            if (!TTBidi.hasLetters(hit.text)) {
              showNotice('متن انتخاب‌شده قابل خواندن نیست.');
              sendResponse({ ok: true, handled: true });
              return false;
            }
            startReadSelection({
              raw: hit.raw || hit.text,
              segments: hit.segments || [],
              lang: hit.lang || TTBidi.detect(hit.text).lang,
            });
            sendResponse({ ok: true, handled: true });
            return false;
          }
          if (msg.notify) {
            showNotice('ابتدا متنی را در صفحه انتخاب کنید، سپس دوباره تلاش کنید.');
            sendResponse({ ok: true, handled: false });
            return false;
          }
          // Stay silent: another frame may own the active selection.
          return undefined;
        }
        case 'read-selection': {
          const info = getSelectionForReading();
          if (info) {
            startReadSelection(info);
          } else {
            const fallback = normalizeSelectionText(msg.text || '');
            if (fallback && TTBidi.hasLetters(fallback)) {
              startReadSelection({ raw: fallback, segments: [], lang: TTBidi.detect(fallback).lang });
            } else {
              showNotice('متنی برای خواندن پیدا نشد؛ دوباره متن را انتخاب کنید.');
            }
          }
          sendResponse({ ok: true });
          return false;
        }
        case 'translate-page':
          startPageTranslation(msg.lang).catch((err) => {
            console.warn('[TinyTranslate] page translation failed:', err);
          });
          sendResponse({ ok: true });
          return false;
        case 'restore-page':
          restorePage(msg.notify !== false);
          sendResponse({ ok: true });
          return false;
        default:
          return undefined;
      }
    } catch (err) {
      sendResponse({ ok: false, error: String((err && err.message) || err) });
      return false;
    }
  });

  // ---------------------------------------------------------------------------
  // Settings sync + boot
  // ---------------------------------------------------------------------------
  async function refreshSettings() {
    settings = await TT.getSettings();
  }

  try {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'sync') return;
      const keys = ['instantSelection', 'showTrigger', 'saveHistory', 'tone', 'speaker', 'listener', 'faSpeechRate', 'enSpeechRate', 'autoRead'];
      if (Object.keys(changes).some((k) => keys.includes(k))) refreshSettings();
    });
  } catch (err) {
    /* ignore */
  }

  refreshSettings();
})();
