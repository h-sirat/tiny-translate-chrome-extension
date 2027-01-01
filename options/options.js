/*
 * TinyTranslate — options page.
 * Settings are stored in chrome.storage.sync; history stays in chrome.storage.local.
 */
(() => {
  'use strict';

  const TT = globalThis.TT;
  let settings = TT.normalizeSettings({});
  let savedTimer = null;
  let toastTimer = null;
  let els = {};
  let hasAvaModel = false;
  let hasCillaModel = false;
  let avaDownloading = false;
  let cillaDownloading = false;

  const $ = (id) => document.getElementById(id);

  function faNum(n) {
    return Number(n).toLocaleString('fa-IR');
  }

  function el(tag, props, ...kids) {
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
    for (const kid of kids) {
      if (kid == null) continue;
      node.appendChild(kid.nodeType ? kid : document.createTextNode(String(kid)));
    }
    return node;
  }

  function showToast(message, ms) {
    els.toast.textContent = message;
    els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.hidden = true;
    }, ms || 2800);
  }

  function flashSaved() {
    els.savedPill.hidden = false;
    clearTimeout(savedTimer);
    savedTimer = setTimeout(() => {
      els.savedPill.hidden = true;
    }, 1700);
  }

  function formatSpeechRate(rate) {
    const value = Math.round(Number(rate) * 10) / 10;
    try {
      return value.toLocaleString('fa-IR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '×';
    } catch (err) {
      return value.toFixed(1) + '×';
    }
  }

  function applyForm(s) {
    els.instantSelection.checked = !!s.instantSelection;
    els.showTrigger.checked = s.showTrigger !== false;
    els.saveHistory.checked = s.saveHistory !== false;
    els.autoRead.checked = !!s.autoRead;
    els.toneSelect.value = s.tone;
    els.speakerSelect.value = s.speaker;
    els.listenerSelect.value = s.listener;
    els.faSpeechRate.value = String(s.faSpeechRate);
    els.faSpeechRateValue.textContent = formatSpeechRate(s.faSpeechRate);
    els.enSpeechRate.value = String(s.enSpeechRate);
    els.enSpeechRateValue.textContent = formatSpeechRate(s.enSpeechRate);
    repopulateVoices();
  }

  function repopulateVoices() {
    if (!els.faVoiceSelect || !els.enVoiceSelect) return;
    TT.populateVoiceSelect(els.faVoiceSelect, 'fa', settings.faVoice, hasAvaModel, hasCillaModel);
    TT.populateVoiceSelect(els.enVoiceSelect, 'en', settings.enVoice, hasAvaModel, hasCillaModel);
    renderMacVoiceTip();
  }

  function isMacDesktop() {
    const nav = globalThis.navigator || {};
    const platform = (nav.userAgentData && nav.userAgentData.platform) || nav.platform || nav.userAgent || '';
    const text = String(platform);
    return /mac/i.test(text) && !/iphone|ipad|ipod/i.test(text);
  }

  function findDariushVoice() {
    for (const voice of TT.listSystemVoices('fa')) {
      const label = `${voice.name || ''} ${voice.voiceURI || ''}`;
      if (/dariush|داریوش/i.test(label)) return voice;
    }
    return null;
  }

  function systemVoicesLoaded() {
    try {
      return !!(globalThis.speechSynthesis && (globalThis.speechSynthesis.getVoices() || []).length);
    } catch (err) {
      return false;
    }
  }

  function renderMacVoiceTip() {
    if (!els.macVoiceTip) return;
    // Safari does not expose the installed Persian voices through
    // speechSynthesis.getVoices(), but "auto" reads Persian correctly with the
    // system voice, so the "Dariush is not installed" tip would be wrong there.
    if (TT.isSafari()) {
      els.macVoiceTip.hidden = true;
      return;
    }
    const isMac = isMacDesktop();
    const loaded = systemVoicesLoaded();
    els.macVoiceTip.hidden = !isMac || !loaded;
    if (!isMac || !loaded) return;
    const voice = findDariushVoice();
    els.macVoiceTipInstalled.hidden = !voice;
    els.macVoiceTipMissing.hidden = !!voice;
    if (!voice) return;
    const value = 'sys:' + (voice.voiceURI || voice.name);
    const selected = settings.faVoice === value;
    if (els.macDariushBtn) {
      els.macDariushBtn.hidden = selected;
      els.macDariushBtn.disabled = selected;
    }
    if (els.macDariushSelected) els.macDariushSelected.hidden = !selected;
  }

  async function selectDariushVoice() {
    const voice = findDariushVoice();
    if (!voice || !els.faVoiceSelect) return;
    const value = 'sys:' + (voice.voiceURI || voice.name);
    els.faVoiceSelect.value = value;
    if (els.faVoiceSelect.value !== value) {
      repopulateVoices();
      els.faVoiceSelect.value = value;
    }
    await persist({ faVoice: value }, 'صدای «داریوش» برای خوانش فارسی انتخاب شد.');
    repopulateVoices();
  }

  function refreshMacVoices() {
    repopulateVoices();
    if (findDariushVoice()) {
      showToast('صدای «داریوش» پیدا شد و در فهرست صداهای فارسی قرار گرفت.', 3500);
    } else {
      showToast('صدای «داریوش» هنوز پیدا نشد؛ اگر همین حالا نصبش کردید، مرورگر را یک‌بار ببندید و دوباره باز کنید.', 5000);
    }
  }

  function renderAvaStatus(state, info) {
    if (!els.avaStatus) return;
    const detail = info || {};
    els.avaProgress.hidden = state !== 'downloading';
    if (state === 'checking') {
      els.avaStatus.textContent = 'در حال بررسی وضعیت مدل صوتی…';
    } else if (state === 'missing') {
      els.avaStatus.textContent =
        'مدل صوتی دانلود نشده است. با دانلود آن (حدود ۴۶ مگابایت) صداهای پریسا، مانا و مایا در دسترس قرار می‌گیرند.';
    } else if (state === 'downloading') {
      const percent = Math.max(0, Math.min(100, Math.floor(Number(detail.percent) || 0)));
      els.avaStatus.textContent = `در حال دانلود مدل صوتی… ${faNum(percent)}٪`;
      els.avaProgressBar.style.width = percent + '%';
    } else if (state === 'ready') {
      els.avaStatus.textContent =
        'مدل صوتی آماده است — صداهای پریسا و مانا (فارسی) و مایا (انگلیسی) در فهرست صداها قابل انتخاب‌اند.';
    } else if (state === 'error') {
      els.avaStatus.textContent = `دانلود مدل صوتی ناموفق بود${detail.message ? ': ' + detail.message : ''}. دوباره تلاش کنید.`;
    }
    const downloading = state === 'downloading';
    els.avaDownloadBtn.hidden = downloading || state === 'ready';
    els.avaDownloadBtn.disabled = downloading;
    els.avaDownloadBtn.textContent = downloading ? 'در حال دانلود…' : 'دانلود مدل صوتی (حدود ۴۶ مگابایت)';
    els.avaDeleteBtn.hidden = state !== 'ready';
  }

  function renderCillaStatus(state, info) {
    if (!els.cillaStatus) return;
    const detail = info || {};
    els.cillaProgress.hidden = state !== 'downloading';
    if (state === 'checking') {
      els.cillaStatus.textContent = 'در حال بررسی وضعیت مدل صوتی Cilla Mini…';
    } else if (state === 'missing') {
      els.cillaStatus.textContent =
        'مدل صوتی Cilla Mini دانلود نشده است. با دانلود آن (حدود ۱۰۸ مگابایت) صداهای فارسی پریسا، زنانه ۱ و مردانه ۲ در دسترس قرار می‌گیرند.';
    } else if (state === 'downloading') {
      const percent = Math.max(0, Math.min(100, Math.floor(Number(detail.percent) || 0)));
      els.cillaStatus.textContent = `در حال دانلود مدل صوتی Cilla Mini… ${faNum(percent)}٪`;
      els.cillaProgressBar.style.width = percent + '%';
    } else if (state === 'ready') {
      els.cillaStatus.textContent =
        'مدل صوتی Cilla Mini آماده است — صداهای فارسی پریسا (زنانه)، زنانه ۱ و مردانه ۲ در فهرست صدای فارسی قابل انتخاب‌اند.';
    } else if (state === 'error') {
      els.cillaStatus.textContent = `دانلود مدل صوتی Cilla Mini ناموفق بود${detail.message ? ': ' + detail.message : ''}. دوباره تلاش کنید.`;
    }
    const downloading = state === 'downloading';
    els.cillaDownloadBtn.hidden = downloading || state === 'ready';
    els.cillaDownloadBtn.disabled = downloading;
    els.cillaDownloadBtn.textContent = downloading ? 'در حال دانلود…' : 'دانلود مدل صوتی (حدود ۱۰۸ مگابایت)';
    els.cillaDeleteBtn.hidden = state !== 'ready';
  }

  function warmNeuralIfSelected() {
    TT.warmNeuralModels(settings);
  }

  async function refreshAvaState() {
    hasAvaModel = await TT.avaModelReady();
    repopulateVoices();
    if (!avaDownloading) renderAvaStatus(hasAvaModel ? 'ready' : 'missing');
    warmNeuralIfSelected();
  }

  async function refreshCillaState() {
    hasCillaModel = await TT.cillaModelReady();
    repopulateVoices();
    if (!cillaDownloading) renderCillaStatus(hasCillaModel ? 'ready' : 'missing');
    warmNeuralIfSelected();
  }

  async function downloadFilesToCache(cacheName, files, totalBytes, onProgress) {
    const store = await caches.open(cacheName);
    let done = 0;
    for (const file of files) {
      onProgress(Math.min(99, Math.floor((done / totalBytes) * 100)));
      const resp = await fetch(file.url, { cache: 'no-store' });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const totalLen = Number(resp.headers.get('content-length')) || file.bytes || 0;
      let buf;
      if (resp.body && totalLen) {
        const reader = resp.body.getReader();
        const chunks = [];
        let got = 0;
        while (true) {
          const step = await reader.read();
          if (step.done) break;
          chunks.push(step.value);
          got += step.value.length;
          const factor = totalLen ? file.bytes / totalLen : 1;
          onProgress(Math.min(99, Math.floor(((done + got * factor) / totalBytes) * 100)));
        }
        buf = new Uint8Array(got);
        let off = 0;
        for (const chunk of chunks) {
          buf.set(chunk, off);
          off += chunk.length;
        }
      } else {
        buf = new Uint8Array(await resp.arrayBuffer());
      }
      await store.put(file.url, new Response(buf));
      done += buf.length;
      onProgress(Math.min(99, Math.floor((done / totalBytes) * 100)));
    }
  }

  async function downloadAvaModel() {
    if (avaDownloading) return;
    if (!globalThis.caches) {
      renderAvaStatus('error', { message: 'Cache Storage در دسترس نیست' });
      return;
    }
    avaDownloading = true;
    renderAvaStatus('downloading', { percent: 0 });
    try {
      await downloadFilesToCache(TT.AVA_CACHE, TT.AVA_MODEL_FILES, TT.AVA_TOTAL_BYTES, (percent) => {
        renderAvaStatus('downloading', { percent });
      });
      avaDownloading = false;
      hasAvaModel = true;
      repopulateVoices();
      renderAvaStatus('ready');
      showToast('مدل صوتی tiny-ava v2 دانلود شد. حالا صداهای پریسا، مانا و مایا قابل انتخاب‌اند.');
    } catch (err) {
      avaDownloading = false;
      renderAvaStatus('error', { message: String((err && err.message) || err) });
      showToast('دانلود مدل صوتی ناموفق بود؛ اتصال اینترنت را بررسی کنید.');
    }
  }

  async function downloadCillaModel() {
    if (cillaDownloading) return;
    if (!globalThis.caches) {
      renderCillaStatus('error', { message: 'Cache Storage در دسترس نیست' });
      return;
    }
    cillaDownloading = true;
    renderCillaStatus('downloading', { percent: 0 });
    try {
      await downloadFilesToCache(TT.CILLA_CACHE, TT.CILLA_MODEL_FILES, TT.CILLA_TOTAL_BYTES, (percent) => {
        renderCillaStatus('downloading', { percent });
      });
      cillaDownloading = false;
      hasCillaModel = true;
      repopulateVoices();
      renderCillaStatus('ready');
      showToast('مدل صوتی Cilla Mini دانلود شد. حالا صداهای فارسی پریسا، زنانه ۱ و مردانه ۲ قابل انتخاب‌اند.');
    } catch (err) {
      cillaDownloading = false;
      renderCillaStatus('error', { message: String((err && err.message) || err) });
      showToast('دانلود مدل صوتی Cilla Mini ناموفق بود؛ اتصال اینترنت را بررسی کنید.');
    }
  }

  async function deleteAvaModel() {
    try {
      if (globalThis.caches) await caches.delete(TT.AVA_CACHE);
    } catch (err) {
      /* ignore */
    }
    TT.sendBg('tts-clear');
    hasAvaModel = false;
    const patch = {};
    if (String(settings.faVoice || '').startsWith('ava:')) patch.faVoice = 'auto';
    if (String(settings.enVoice || '').startsWith('ava:')) patch.enVoice = 'auto';
    if (Object.keys(patch).length) {
      try {
        await TT.saveSettings(patch);
        settings = TT.normalizeSettings(Object.assign({}, settings, patch));
      } catch (err) {
        /* ignore */
      }
    }
    repopulateVoices();
    renderAvaStatus('missing');
    showToast('مدل صوتی حذف شد.');
  }

  async function deleteCillaModel() {
    try {
      if (globalThis.caches) await caches.delete(TT.CILLA_CACHE);
    } catch (err) {
      /* ignore */
    }
    TT.sendBg('tts-clear', { engine: 'cilla' });
    hasCillaModel = false;
    const patch = {};
    if (String(settings.faVoice || '').startsWith('cilla:')) patch.faVoice = 'auto';
    if (String(settings.enVoice || '').startsWith('cilla:')) patch.enVoice = 'auto';
    if (Object.keys(patch).length) {
      try {
        await TT.saveSettings(patch);
        settings = TT.normalizeSettings(Object.assign({}, settings, patch));
      } catch (err) {
        /* ignore */
      }
    }
    repopulateVoices();
    renderCillaStatus('missing');
    showToast('مدل صوتی Cilla Mini حذف شد.');
  }

  async function persist(patch, message) {
    try {
      await TT.saveSettings(patch);
      settings = TT.normalizeSettings(Object.assign({}, settings, patch));
      flashSaved();
      if (message) showToast(message);
    } catch (err) {
      showToast('ذخیره تنظیمات ممکن نشد؛ دوباره تلاش کنید.');
    }
    refreshHistoryHint();
  }

  async function refreshHistoryHint() {
    try {
      const list = await TT.getHistory();
      els.historyCountHint.textContent = list.length
        ? `${faNum(list.length)} ترجمه ذخیره شده است`
        : 'سابقه‌ای ذخیره نشده است';
      els.clearHistoryBtn.disabled = list.length === 0;
    } catch (err) {
      els.historyCountHint.textContent = '';
    }
  }

  async function clearHistory() {
    await TT.clearHistory();
    refreshHistoryHint();
    showToast('سابقه ترجمه‌ها پاک شد.');
  }

  function resetSettings() {
    const patch = Object.assign({}, TT.DEFAULT_SETTINGS);
    persist(patch, 'تنظیمات به حالت اولیه بازگشت.').then(() => {
      applyForm(settings);
    });
  }

  async function warmup() {
    els.enginePill.dataset.state = 'loading';
    els.enginePillText.textContent = 'در حال آماده‌سازی موتور…';
    const res = await TT.sendBg('warmup');
    if (res && res.ok) {
      els.enginePill.dataset.state = 'ready';
      els.enginePillText.textContent = 'موتور آفلاین آماده است';
    } else {
      els.enginePill.dataset.state = 'error';
      els.enginePillText.textContent = 'موتور آفلاین بارگذاری نشد';
      els.enginePill.title = (res && res.error) || '';
    }
  }

  function isFirefoxRuntime() {
    try {
      const rt = globalThis.chrome && chrome.runtime;
      if (!rt) return false;
      if (typeof rt.getBrowserInfo === 'function') return true;
      if (typeof rt.getURL === 'function') return String(rt.getURL('')).startsWith('moz-extension://');
    } catch (err) {
      /* ignore */
    }
    return false;
  }

  const IS_FIREFOX = isFirefoxRuntime();
  // Chrome lists shortcuts on chrome://extensions/shortcuts; Firefox has no such
  // page, so shortcuts are managed in about:addons from the gear (⚙) menu.
  const SHORTCUTS_URL = IS_FIREFOX ? 'about:addons' : 'chrome://extensions/shortcuts';
  const SHORTCUTS_FALLBACK_HINT = IS_FIREFOX
    ? 'این نشانی را در مرورگر باز کنید: about:addons ← منوی چرخ‌دنده ⚙ ← «مدیریت میان‌برها»'
    : 'این نشانی را در مرورگر باز کنید: ' + SHORTCUTS_URL;
  const SHORTCUT_DEFAULTS = {
    'translate-selection': 'Alt+Shift+Y',
    'read-selection': 'Alt+Shift+R',
  };

  // On Firefox, point the "change shortcuts" button at about:addons instead of
  // the Chrome-only chrome://extensions/shortcuts page.
  function applyShortcutUi() {
    const btn = els.shortcutSettingsBtn;
    if (!btn || !IS_FIREFOX) return;
    btn.title = 'نشانی about:addons کپی می‌شود؛ «مدیریت میان‌برها» در منوی چرخ‌دنده (⚙) بالای about:addons است';
    const url = btn.querySelector('code');
    if (url) url.textContent = 'about:addons ← ⚙ مدیریت میان‌برها';
  }

  function isMacPlatform() {
    const nav = globalThis.navigator || {};
    const platform = (nav.userAgentData && nav.userAgentData.platform) || nav.platform || nav.userAgent || '';
    return /mac|iphone|ipad|ipod/i.test(String(platform));
  }

  // Chrome reports Mac shortcuts as glued symbols ("⌥⇧Y") and other platforms
  // as "Alt+Shift+Y". Split both forms into one token per key so the UI can
  // render them as separate keycaps, and use native symbols on Mac.
  function shortcutTokens(shortcut) {
    const raw = String(shortcut || '').trim();
    if (!raw) return [];
    let parts = raw.includes('+')
      ? raw.split('+')
      : raw.match(/[⌃⌥⇧⌘]|[^⌃⌥⇧⌘]+/g) || [raw];
    parts = parts.map((part) => part.trim()).filter(Boolean);
    if (isMacPlatform()) {
      const macNames = {
        Alt: '⌥',
        Option: '⌥',
        Shift: '⇧',
        Ctrl: '⌘',
        Command: '⌘',
        Cmd: '⌘',
        Meta: '⌘',
        MacCtrl: '⌃',
        Control: '⌃',
      };
      parts = parts.map((part) => macNames[part] || part);
    }
    return parts;
  }

  // Render the shortcut the browser actually assigned to a command (the user
  // may have changed it on chrome://extensions/shortcuts in Chrome or in
  // about:addons in Firefox), or its default when the commands API is
  // unavailable (e.g. the static preview).
  function renderShortcutBox(box, shortcut) {
    if (!box) return;
    const tokens = shortcutTokens(shortcut);
    if (!tokens.length) {
      box.replaceChildren(el('span', { class: 'shortcut-unset', text: 'تعیین نشده' }));
      return;
    }
    box.replaceChildren(
      ...tokens.map((token) =>
        el('kbd', {
          class: token.length === 1 && !/[a-z0-9]/i.test(token) ? 'is-glyph' : null,
          text: token,
        })
      )
    );
  }

  async function refreshShortcutHint() {
    if (!els.shortcutKeys && !els.readShortcutKeys) return;
    let commands = null;
    try {
      if (chrome.commands && typeof chrome.commands.getAll === 'function') {
        commands = (await chrome.commands.getAll()) || [];
      }
    } catch (err) {
      commands = null;
    }
    const resolveShortcut = (name) => {
      if (!commands) return SHORTCUT_DEFAULTS[name] || '';
      const cmd = commands.find((c) => c && c.name === name);
      return cmd && cmd.shortcut ? String(cmd.shortcut).trim() : '';
    };
    renderShortcutBox(els.shortcutKeys, resolveShortcut('translate-selection'));
    renderShortcutBox(els.readShortcutKeys, resolveShortcut('read-selection'));
  }

  async function openShortcutSettings() {
    // Safari has no chrome://extensions/shortcuts page; the button is hidden
    // there and this is only a safety net.
    if (TT.isSafari()) return;
    try {
      if (chrome.tabs && typeof chrome.tabs.create === 'function') {
        await chrome.tabs.create({ url: SHORTCUTS_URL });
        return;
      }
      throw new Error('tabs.create unavailable');
    } catch (err) {
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          await navigator.clipboard.writeText(SHORTCUTS_URL);
        }
      } catch (copyErr) {
        /* ignore */
      }
      showToast(SHORTCUTS_FALLBACK_HINT, 4500);
    }
  }

  async function init() {
    els = {
      instantSelection: $('instantSelection'),
      showTrigger: $('showTrigger'),
      saveHistory: $('saveHistory'),
      autoRead: $('autoRead'),
      toneSelect: $('toneSelect'),
      speakerSelect: $('speakerSelect'),
      listenerSelect: $('listenerSelect'),
      faSpeechRate: $('faSpeechRate'),
      faSpeechRateValue: $('faSpeechRateValue'),
      enSpeechRate: $('enSpeechRate'),
      enSpeechRateValue: $('enSpeechRateValue'),
      faVoiceSelect: $('faVoiceSelect'),
      enVoiceSelect: $('enVoiceSelect'),
      macVoiceTip: $('macVoiceTip'),
      macVoiceTipInstalled: $('macVoiceTipInstalled'),
      macVoiceTipMissing: $('macVoiceTipMissing'),
      macDariushBtn: $('macDariushBtn'),
      macDariushSelected: $('macDariushSelected'),
      macVoiceRefreshBtn: $('macVoiceRefreshBtn'),
      avaStatus: $('avaStatus'),
      avaProgress: $('avaProgress'),
      avaProgressBar: $('avaProgressBar'),
      avaDownloadBtn: $('avaDownloadBtn'),
      avaDeleteBtn: $('avaDeleteBtn'),
      cillaStatus: $('cillaStatus'),
      cillaProgress: $('cillaProgress'),
      cillaProgressBar: $('cillaProgressBar'),
      cillaDownloadBtn: $('cillaDownloadBtn'),
      cillaDeleteBtn: $('cillaDeleteBtn'),
      clearHistoryBtn: $('clearHistoryBtn'),
      historyCountHint: $('historyCountHint'),
      resetBtn: $('resetBtn'),
      toast: $('toast'),
      savedPill: $('savedPill'),
      enginePill: $('enginePill'),
      enginePillText: $('enginePillText'),
      shortcutKeys: $('shortcutKeys'),
      readShortcutKeys: $('readShortcutKeys'),
      shortcutSettingsBtn: $('shortcutSettingsBtn'),
      shortcutSafariNote: $('shortcutSafariNote'),
    };

    applyShortcutUi();

    // Safari cannot open chrome://extensions/shortcuts: hide that button and
    // explain the shortcut situation instead.  Safari also blocks the neural
    // TTS AudioContext in the background page (autoplay policy), so hide the
    // neural model boxes and keep the system voices only.
    if (TT.isSafari()) {
      if (els.shortcutSettingsBtn) els.shortcutSettingsBtn.hidden = true;
      if (els.shortcutSafariNote) els.shortcutSafariNote.hidden = false;
      const avaBox = $('avaBox');
      const cillaBox = $('cillaBox');
      if (avaBox) avaBox.hidden = true;
      if (cillaBox) cillaBox.hidden = true;
      const safariVoiceNote = $('safariVoiceNote');
      if (safariVoiceNote) safariVoiceNote.hidden = false;
      const voiceModelsNote = $('voiceModelsNote');
      if (voiceModelsNote) voiceModelsNote.hidden = true;
      if (els.macVoiceTip) els.macVoiceTip.hidden = true;
    }

    refreshShortcutHint();
    settings = await TT.getSettings();
    applyForm(settings);
    refreshHistoryHint();
    if (!TT.isSafari()) {
      renderAvaStatus('checking');
      renderCillaStatus('checking');
      refreshAvaState();
      refreshCillaState();
    }
    try {
      if (globalThis.speechSynthesis && typeof speechSynthesis.addEventListener === 'function') {
        speechSynthesis.addEventListener('voiceschanged', repopulateVoices);
      }
    } catch (err) {
      /* ignore */
    }
    // Some browsers fill the voice list shortly after load without firing
    // `voiceschanged` reliably; re-check once so the macOS tip updates.
    setTimeout(repopulateVoices, 800);

    els.instantSelection.addEventListener('change', () => {
      persist({ instantSelection: els.instantSelection.checked });
    });
    els.showTrigger.addEventListener('change', () => {
      persist({ showTrigger: els.showTrigger.checked });
    });
    els.saveHistory.addEventListener('change', () => {
      persist({ saveHistory: els.saveHistory.checked });
    });
    els.autoRead.addEventListener('change', () => {
      persist({ autoRead: els.autoRead.checked });
    });
    const saveTextTone = () => {
      persist({
        tone: els.toneSelect.value,
        speaker: els.speakerSelect.value,
        listener: els.listenerSelect.value,
      });
    };
    const saveSpeech = () => {
      persist({
        faSpeechRate: Number(els.faSpeechRate.value),
        enSpeechRate: Number(els.enSpeechRate.value),
      });
    };
    els.toneSelect.addEventListener('change', saveTextTone);
    els.speakerSelect.addEventListener('change', saveTextTone);
    els.listenerSelect.addEventListener('change', saveTextTone);
    els.faSpeechRate.addEventListener('input', () => {
      els.faSpeechRateValue.textContent = formatSpeechRate(els.faSpeechRate.value);
    });
    els.faSpeechRate.addEventListener('change', saveSpeech);
    els.enSpeechRate.addEventListener('input', () => {
      els.enSpeechRateValue.textContent = formatSpeechRate(els.enSpeechRate.value);
    });
    els.enSpeechRate.addEventListener('change', saveSpeech);
    const saveVoices = () => {
      persist({ faVoice: els.faVoiceSelect.value, enVoice: els.enVoiceSelect.value }).then(() => {
        warmNeuralIfSelected();
      });
    };
    els.faVoiceSelect.addEventListener('change', saveVoices);
    els.enVoiceSelect.addEventListener('change', saveVoices);
    if (els.macDariushBtn) els.macDariushBtn.addEventListener('click', selectDariushVoice);
    if (els.macVoiceRefreshBtn) els.macVoiceRefreshBtn.addEventListener('click', refreshMacVoices);
    els.avaDownloadBtn.addEventListener('click', downloadAvaModel);
    els.avaDeleteBtn.addEventListener('click', deleteAvaModel);
    els.cillaDownloadBtn.addEventListener('click', downloadCillaModel);
    els.cillaDeleteBtn.addEventListener('click', deleteCillaModel);
    els.clearHistoryBtn.addEventListener('click', clearHistory);
    els.resetBtn.addEventListener('click', resetSettings);
    if (els.shortcutSettingsBtn) {
      els.shortcutSettingsBtn.addEventListener('click', openShortcutSettings);
    }
    // Shortcuts can be edited on another tab; refresh the keycaps when the
    // user comes back to this page.
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) refreshShortcutHint();
    });
    globalThis.addEventListener('focus', refreshShortcutHint);

    try {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area === 'sync') {
          TT.getSettings().then((s) => {
            settings = s;
            applyForm(s);
          });
        } else if (area === 'local' && changes.tt_history_v1) {
          refreshHistoryHint();
        }
      });
    } catch (err) {
      /* ignore */
    }

    warmup();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
