/*
 * TinyTranslate — MV3 service worker.
 *
 * Responsibilities:
 *  - context menus (selection / page translation / restore)
 *  - keyboard command routing
 *  - lazily creating the offscreen document that owns the WASM worker
 *  - injecting on-demand CSS (Vazirmatn font for translated pages)
 *  - injecting content scripts into tabs that were open before install/reload
 */
'use strict';

// In Chrome this file runs as an MV3 service worker and loads its helpers with
// importScripts().  In Firefox/Safari it runs as a background page script whose
// manifest lists those helpers (bidi, common, engine-pool, offscreen) first.
if (typeof importScripts === 'function') {
  importScripts(chrome.runtime.getURL('shared/bidi.js'), chrome.runtime.getURL('shared/common.js'));
}

const OFFSCREEN_PATH = 'offscreen/offscreen.html';
// Only Chromium exposes the offscreen API; Firefox/Safari host the engine in
// this background page (see callEngine below).
const HAS_OFFSCREEN = !!(chrome.offscreen && typeof chrome.offscreen.createDocument === 'function');
const MENU_PARENT = 'tt-parent';
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ---------------------------------------------------------------------------
// Context menus
// ---------------------------------------------------------------------------
function createMenu(props) {
  const onError = (err) => {
    if (err) console.warn('[TinyTranslate] context menu:', (err && err.message) || err);
  };
  try {
    // Chrome calls back with runtime.lastError; Safari/Firefox return the id
    // synchronously and report failures by throwing or rejecting a promise.
    const created = chrome.contextMenus.create(props, () => onError(chrome.runtime.lastError));
    if (created && typeof created.catch === 'function') created.catch(onError);
  } catch (err) {
    onError(err);
  }
}

function setupMenus() {
  chrome.contextMenus.removeAll(() => {
    createMenu({
      id: MENU_PARENT,
      title: 'TinyTranslate',
      contexts: ['page', 'selection'],
    });
    createMenu({
      id: 'tt-selection',
      parentId: MENU_PARENT,
      title: 'ترجمه انتخاب',
      contexts: ['selection'],
    });
    createMenu({
      id: 'tt-read-selection',
      parentId: MENU_PARENT,
      title: 'خوانش متن انتخاب‌شده',
      contexts: ['selection'],
    });
    createMenu({
      id: 'tt-sep-1',
      parentId: MENU_PARENT,
      type: 'separator',
      contexts: ['page', 'selection'],
    });
    createMenu({
      id: 'tt-page-fa',
      parentId: MENU_PARENT,
      title: 'ترجمه این صفحه به فارسی',
      contexts: ['page'],
    });
    createMenu({
      id: 'tt-page-en',
      parentId: MENU_PARENT,
      title: 'Translate this page to English',
      contexts: ['page'],
    });
    createMenu({
      id: 'tt-restore',
      parentId: MENU_PARENT,
      title: 'بازگردانی متن اصلی صفحه',
      contexts: ['page'],
    });
  });
}

chrome.runtime.onInstalled.addListener(() => {
  setupMenus();
});
chrome.runtime.onStartup.addListener(() => {
  setupMenus();
});

// ---------------------------------------------------------------------------
// Page CSS: Vazirmatn @font-face + bidi helpers for translated page content
// ---------------------------------------------------------------------------
function buildPageCss() {
  const fontUrl = (file) => chrome.runtime.getURL('fonts/' + file);
  const face = (weight, file) =>
    `@font-face{font-family:"Vazirmatn";font-style:normal;font-weight:${weight};font-display:swap;src:url("${fontUrl(file)}") format("woff2");}`;
  return [
    face(400, 'Vazirmatn-Regular.woff2'),
    face(500, 'Vazirmatn-Medium.woff2'),
    face(600, 'Vazirmatn-SemiBold.woff2'),
    face(700, 'Vazirmatn-Bold.woff2'),
    'bdi.tt-translation{unicode-bidi:isolate;letter-spacing:normal;word-spacing:normal;text-transform:none;}',
    'bdi.tt-translation[lang="fa"]{font-family:"Vazirmatn","Vazir",Tahoma,"Segoe UI",sans-serif;line-height:1.75;}',
    'bdi.tt-translation[lang="en"]{font-family:ui-sans-serif,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;}',
    '[data-tt-justify="fa"]{text-align:justify !important;text-justify:inter-word;}',
    'bdi.tt-translation b,bdi.tt-translation strong{font-weight:700;}',
    'bdi.tt-translation a{color:inherit;text-decoration:underline;}',
    'bdi.tt-translation code,bdi.tt-translation pre,bdi.tt-translation kbd,bdi.tt-translation samp{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace !important;font-size:.88em;direction:ltr;unicode-bidi:isolate;letter-spacing:normal;}',
    // Keep original code blocks left-to-right when an ancestor was aligned RTL.
    'pre:dir(rtl),code:dir(rtl),kbd:dir(rtl),samp:dir(rtl){direction:ltr;unicode-bidi:isolate;}',
    'bdi.tt-bidi-ltr,bdi.tt-bidi-rtl{unicode-bidi:isolate;}',
  ].join('\n');
}

async function ensurePageStyle(sender) {
  if (!sender || !sender.tab || sender.tab.id == null) {
    throw new Error('این صفحه قابل ویرایش نیست.');
  }
  const frameId = Number.isInteger(sender.frameId) ? sender.frameId : 0;
  await chrome.scripting.insertCSS({
    target: { tabId: sender.tab.id, frameIds: [frameId] },
    css: buildPageCss(),
  });
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Offscreen engine bridge
// ---------------------------------------------------------------------------
let offscreenCreating = null;

async function hasOffscreen() {
  try {
    if (chrome.offscreen && typeof chrome.offscreen.hasDocument === 'function') {
      return await chrome.offscreen.hasDocument();
    }
    if (chrome.runtime.getContexts) {
      const contexts = await chrome.runtime.getContexts({
        contextTypes: ['OFFSCREEN_DOCUMENT'],
        documentUrls: [chrome.runtime.getURL(OFFSCREEN_PATH)],
      });
      return contexts.length > 0;
    }
  } catch (err) {
    /* fall through */
  }
  return false;
}

async function ensureOffscreen() {
  if (offscreenCreating) {
    try {
      await offscreenCreating;
    } catch (err) {
      /* checked again below */
    }
  }
  if (await hasOffscreen()) return;
  const task = (async () => {
    try {
      await chrome.offscreen.createDocument({
        url: OFFSCREEN_PATH,
        reasons: ['WORKERS', 'AUDIO_PLAYBACK'],
        justification: 'Run the bundled TinyTranslate WebAssembly worker for on-device offline translation and read translated text aloud.',
      });
    } catch (err) {
      const message = String((err && err.message) || err);
      if (!/single offscreen|already exists|Only a single/i.test(message)) throw err;
    }
  })();
  offscreenCreating = task;
  try {
    await task;
  } finally {
    if (offscreenCreating === task) offscreenCreating = null;
  }
}

function isNoReceiverError(err) {
  const m = String((err && err.message) || err || '');
  return /Receiving end does not exist|Could not establish connection/i.test(m);
}

async function callEngine(payload) {
  if (!HAS_OFFSCREEN) {
    // Firefox/Safari background page: offscreen.js is loaded as a background
    // script and exposes handle() as TTEngineHost, so call it directly instead
    // of round-tripping a message through an offscreen document.
    const host = globalThis.TTEngineHost;
    if (!host || typeof host.handle !== 'function') {
      return { ok: false, error: 'موتور ترجمه در دسترس نیست.' };
    }
    try {
      const res = await host.handle(Object.assign({}, payload));
      const out = Object.assign({}, res);
      delete out.type;
      delete out.id;
      return Object.assign({ ok: true }, out);
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err || 'خطای موتور ترجمه') };
    }
  }
  let lastErr = null;
  for (let attempt = 0; attempt < 40; attempt++) {
    try {
      await ensureOffscreen();
      const res = await chrome.runtime.sendMessage(Object.assign({ target: 'offscreen' }, payload));
      if (res && typeof res === 'object') return res;
      lastErr = new Error('پاسخی از موتور ترجمه دریافت نشد.');
    } catch (err) {
      lastErr = err;
      if (!isNoReceiverError(err)) throw err;
    }
    await delay(150);
  }
  throw lastErr || new Error('موتور ترجمه در دسترس نیست.');
}

async function handleEngineMessage(msg) {
  if (msg.type === 'warmup') {
    return callEngine({ type: 'warmup' });
  }
  if (msg.type === 'tts-speak') {
    const text = typeof msg.text === 'string' ? msg.text : '';
    if (!text.trim()) return { ok: false, error: 'متنی برای خواندن وجود ندارد.' };
    const engine = msg.engine === 'cilla' ? 'cilla' : 'ava';
    const voices = engine === 'cilla' ? TT.CILLA_VOICES : TT.AVA_VOICES;
    const voice = typeof msg.voice === 'string' && voices[msg.voice] ? msg.voice : 'parisa';
    const faVoice = typeof msg.faVoice === 'string' && voices[msg.faVoice] && voices[msg.faVoice].lang === 'fa' ? msg.faVoice : '';
    const enVoice = typeof msg.enVoice === 'string' && voices[msg.enVoice] && voices[msg.enVoice].lang === 'en' ? msg.enVoice : '';
    const rate = Math.min(TT.MAX_SPEECH_RATE, Math.max(TT.MIN_SPEECH_RATE, Number(msg.rate) || 1));
    return callEngine({ type: 'tts-speak', engine, text, voice, faVoice, enVoice, rate });
  }
  if (msg.type === 'tts-status') {
    return callEngine({ type: 'tts-status' });
  }
  if (msg.type === 'tts-warmup') {
    return callEngine({ type: 'tts-warmup', engine: msg.engine === 'cilla' ? 'cilla' : 'ava' });
  }
  if (msg.type === 'tts-stop') {
    return callEngine({ type: 'tts-stop' });
  }
  if (msg.type === 'tts-clear') {
    return callEngine({ type: 'tts-clear', engine: msg.engine === 'cilla' ? 'cilla' : 'ava' });
  }
  if (msg.type === 'translate') {
    const src = msg.src === 'fa' ? 'fa' : msg.src === 'en' ? 'en' : '';
    const tgt = msg.tgt === 'fa' ? 'fa' : msg.tgt === 'en' ? 'en' : '';
    if (!src || !tgt || src === tgt) {
      return { ok: false, error: 'فقط ترجمه فارسی ↔ انگلیسی پشتیبانی می‌شود.' };
    }
    const text = typeof msg.text === 'string' ? msg.text : '';
    if (!text.trim()) return { ok: false, error: 'متنی برای ترجمه وجود ندارد.' };
    const opts = msg.opts || {};
    return callEngine({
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
  }
  return { ok: false, error: 'درخواست نامعتبر است.' };
}

// ---------------------------------------------------------------------------
// Tab messaging / on-demand content-script injection
// ---------------------------------------------------------------------------
async function flashBadge(tabId) {
  if (tabId == null) return;
  try {
    await chrome.action.setBadgeBackgroundColor({ tabId, color: '#dc2626' });
    await chrome.action.setBadgeText({ tabId, text: '!' });
    setTimeout(() => {
      chrome.action.setBadgeText({ tabId, text: '' }).catch(() => {});
    }, 3500);
  } catch (err) {
    /* tab may be gone */
  }
}

async function pingTab(tabId, frameId) {
  try {
    const res = await chrome.tabs.sendMessage(tabId, { target: 'content', type: 'ping' }, { frameId });
    return !!(res && res.ok);
  } catch (err) {
    return false;
  }
}

const CONTENT_FILES = ['shared/bidi.js', 'shared/layout-mirror.js', 'shared/common.js', 'content/content.js'];

async function injectContent(tabId, frameId) {
  const target = frameId === 'all' ? { tabId, allFrames: true } : { tabId, frameIds: [frameId] };
  await chrome.scripting.executeScript({ target, files: CONTENT_FILES });
}

async function sendToTab(tabId, frameId, message) {
  const fid = Number.isInteger(frameId) ? frameId : 0;
  if (!(await pingTab(tabId, fid))) {
    await injectContent(tabId, fid);
    await delay(25);
  }
  return chrome.tabs.sendMessage(tabId, message, { frameId: fid });
}

async function getTabSelection(tabId) {
  try {
    if (!(await pingTab(tabId, 0))) {
      try {
        await injectContent(tabId, 'all');
      } catch (err) {
        await injectContent(tabId, 0);
      }
      await delay(25);
    }
  } catch (err) {
    return null;
  }
  try {
    const res = await chrome.tabs.sendMessage(tabId, { target: 'content', type: 'get-selection-text' });
    return res && typeof res.text === 'string' && res.text ? res : null;
  } catch (err) {
    return null;
  }
}

async function activeTab() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  return tabs && tabs[0] ? tabs[0] : null;
}

// ---------------------------------------------------------------------------
// Context menu + keyboard command handlers
// ---------------------------------------------------------------------------
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (!tab || tab.id == null) return;
  const frameId = Number.isInteger(info.frameId) ? info.frameId : 0;
  try {
    if (info.menuItemId === 'tt-selection') {
      await sendToTab(tab.id, frameId, {
        target: 'content',
        type: 'translate-selection',
        text: info.selectionText || '',
        open: true,
      });
    } else if (info.menuItemId === 'tt-read-selection') {
      await sendToTab(tab.id, frameId, {
        target: 'content',
        type: 'read-selection',
        text: info.selectionText || '',
      });
    } else if (info.menuItemId === 'tt-page-fa' || info.menuItemId === 'tt-page-en') {
      const target = info.menuItemId === 'tt-page-fa' ? 'fa' : 'en';
      await sendToTab(tab.id, frameId, { target: 'content', type: 'translate-page', lang: target });
    } else if (info.menuItemId === 'tt-restore') {
      await sendToTab(tab.id, frameId, { target: 'content', type: 'restore-page', notify: true });
    }
  } catch (err) {
    console.warn('[TinyTranslate] context menu action failed:', err);
    await flashBadge(tab.id);
  }
});

// Keyboard commands have no frame id, so the selection may live in any frame
// (and in a text field rather than a DOM range).  Broadcast to every frame:
// the focused frame that owns a selection handles it and answers
// `{ handled: true }`; frames without a selection stay silent.  When nothing
// was handled, ask the top frame to show the "select some text" notice.
async function sendSelectionCommand(tabId, type) {
  if (!(await pingTab(tabId, 0))) {
    try {
      await injectContent(tabId, 'all');
    } catch (err) {
      await injectContent(tabId, 0);
    }
    await delay(25);
  }
  const message = { target: 'content', type: type || 'translate-selection-command' };
  let res;
  try {
    res = await chrome.tabs.sendMessage(tabId, message);
  } catch (err) {
    if (!isNoReceiverError(err)) throw err;
    return;
  }
  if (res && res.handled) return;
  try {
    await chrome.tabs.sendMessage(tabId, Object.assign({}, message, { notify: true }), { frameId: 0 });
  } catch (err) {
    if (!isNoReceiverError(err)) throw err;
  }
}

if (chrome.commands && chrome.commands.onCommand) {
  chrome.commands.onCommand.addListener(async (command) => {
    let type = null;
    if (command === 'translate-selection') type = 'translate-selection-command';
    else if (command === 'read-selection') type = 'read-selection-command';
    if (!type) return;
    try {
      const tab = await activeTab();
      if (!tab || tab.id == null) return;
      await sendSelectionCommand(tab.id, type);
    } catch (err) {
      console.warn('[TinyTranslate] command failed:', err);
      const tab = await activeTab().catch(() => null);
      if (tab && tab.id != null) await flashBadge(tab.id);
    }
  });
}

// ---------------------------------------------------------------------------
// Runtime message router
// ---------------------------------------------------------------------------
async function handleBgMessage(msg, sender) {
  switch (msg.type) {
    case 'translate':
    case 'warmup':
    case 'tts-speak':
    case 'tts-stop':
    case 'tts-status':
    case 'tts-warmup':
    case 'tts-clear':
      return handleEngineMessage(msg);
    case 'ensure-page-style':
      return ensurePageStyle(sender);
    case 'get-selection-text': {
      let tabId = msg.tabId;
      if (tabId == null) {
        const tab = await activeTab();
        tabId = tab && tab.id;
      }
      if (tabId == null) return { ok: true, text: '' };
      const hit = await getTabSelection(tabId);
      return { ok: true, text: hit && hit.text ? hit.text : '' };
    }
    case 'translate-page-in-tab': {
      const target = msg.targetLang === 'en' ? 'en' : msg.targetLang === 'fa' ? 'fa' : '';
      if (!target) return { ok: false, error: 'زبان مقصد نامعتبر است.' };
      let tabId = msg.tabId;
      if (tabId == null) {
        const tab = await activeTab();
        tabId = tab && tab.id;
      }
      if (tabId == null) return { ok: false, error: 'هیچ زبانه فعالی پیدا نشد.' };
      await sendToTab(tabId, 0, { target: 'content', type: 'translate-page', lang: target });
      return { ok: true };
    }
    case 'restore-page-in-tab': {
      let tabId = msg.tabId;
      if (tabId == null) {
        const tab = await activeTab();
        tabId = tab && tab.id;
      }
      if (tabId == null) return { ok: false, error: 'هیچ زبانه فعالی پیدا نشد.' };
      await sendToTab(tabId, 0, { target: 'content', type: 'restore-page', notify: true });
      return { ok: true };
    }
    default:
      return { ok: false, error: 'درخواست نامعتبر است.' };
  }
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || msg.target !== 'bg') return undefined;
  handleBgMessage(msg, sender)
    .then((res) => sendResponse(res && typeof res === 'object' ? res : { ok: true }))
    .catch((err) => {
      console.warn('[TinyTranslate] message failed:', err);
      sendResponse({
        ok: false,
        error: TT.friendlyError((err && err.message) || err),
      });
    });
  return true;
});
