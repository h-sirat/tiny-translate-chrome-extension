/*
 * TinyTranslate — preview toolbar actions (DEV ONLY, not part of the extension).
 * The toolbar buttons are shortcuts for reaching interesting UI states quickly;
 * they simply drive the real popup/options/content scripts loaded on the page.
 */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);

  const POPUP_SAMPLES = {
    'fa-en':
      'من از React و Next.js برای ساخت برنامه‌های وب استفاده می‌کنم و به TypeScript علاقه زیادی دارم. این ابزار برای پروژه‌های کوچک و بزرگ مناسب است.',
    'en-fa':
      'I use React and Next.js to build web applications, and I am very interested in TypeScript. This tool is suitable for small and large projects.',
    long:
      'امروز درباره مدل‌های زبانی و کاربردهای عملی آن‌ها در زندگی روزمره صحبت می‌کنیم. ترجمه آفلاین روی دستگاه شما انجام می‌شود و هیچ داده‌ای به اینترنت ارسال نمی‌شود. من از React و Next.js برای ساخت برنامه‌های وب استفاده می‌کنم و به TypeScript علاقه زیادی دارم. لطفاً فایل config.json را باز کن و مقدار timeout را بررسی کن؛ این API خیلی سریع است و latency کمی دارد.',
  };

  function clearPreviewStorage() {
    try {
      localStorage.removeItem('tt_preview_sync_v1');
      localStorage.removeItem('tt_preview_local_v1');
    } catch (err) {
      /* ignore */
    }
  }

  function popupAction(action) {
    const input = $('input');
    const closeIfOpen = (panelId, closeId) => {
      const panel = $(panelId);
      if (panel && !panel.hidden) {
        const btn = $(closeId);
        if (btn) btn.click();
      }
    };
    if (action === 'empty') {
      closeIfOpen('historyPanel', 'historyCloseBtn');
      closeIfOpen('tonePanel', 'toneCloseBtn');
      const clear = $('clearBtn');
      if (clear && !clear.disabled) clear.click();
      if (input) input.focus();
      return;
    }
    if (POPUP_SAMPLES[action]) {
      closeIfOpen('historyPanel', 'historyCloseBtn');
      closeIfOpen('tonePanel', 'toneCloseBtn');
      if (!input) return;
      input.value = POPUP_SAMPLES[action];
      input.dispatchEvent(new Event('input', { bubbles: true }));
      const btn = $('translateBtn');
      if (btn && !btn.disabled) btn.click();
      return;
    }
    if (action === 'history') {
      const btn = $('historyBtn');
      if (btn) btn.click();
      return;
    }
    if (action === 'tone') {
      const btn = $('toneBtn');
      if (btn) btn.click();
    }
  }

  function contentAction(action) {
    const send = (payload) => {
      try {
        const p = chrome.runtime.sendMessage(Object.assign({ target: 'content' }, payload));
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch (err) {
        console.warn('[preview toolbar] message failed:', err);
      }
    };
    if (action === 'translate-fa') send({ type: 'translate-page', lang: 'fa' });
    else if (action === 'translate-en') send({ type: 'translate-page', lang: 'en' });
    else if (action === 'restore') send({ type: 'restore-page', notify: true });
    else if (action === 'bubble') {
      const el = document.querySelector('#mixed') || document.querySelector('p');
      const text = el ? el.textContent.replace(/\s+/g, ' ').trim() : '';
      if (text) send({ type: 'translate-selection', text, open: true });
    }
  }

  document.addEventListener('click', (ev) => {
    const target = ev.target instanceof Element ? ev.target.closest('[data-tt-action]') : null;
    if (!target) return;
    ev.preventDefault();
    const action = target.getAttribute('data-tt-action');
    const kind = document.body ? document.body.getAttribute('data-preview') : '';
    if (action === 'reset') {
      clearPreviewStorage();
      location.reload();
      return;
    }
    if (kind === 'popup') popupAction(action);
    else if (kind === 'page') contentAction(action);
  });
})();
