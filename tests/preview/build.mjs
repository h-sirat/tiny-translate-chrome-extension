/*
 * TinyTranslate — preview page generator (DEV ONLY, not part of the extension).
 *
 * Reads the real popup/options/fixture HTML and emits four pages at the
 * project root, where the in-app browser can serve every project asset:
 *
 *   preview-popup.html , preview-options.html ,
 *   preview-page-fa.html , preview-page-en.html
 *
 * Run from the project root:   node tests/preview/build.mjs
 * Then serve the project root (tests/preview/serve.mjs) and open the pages.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const write = (rel, text) => fs.writeFileSync(path.join(root, rel), text);

function replaceOnce(source, from, to, label) {
  const i = source.indexOf(from);
  if (i < 0) throw new Error(`build.mjs: pattern not found while transforming ${label}: ${from}`);
  return source.slice(0, i) + to + source.slice(i + from.length);
}

function bar({ hint = '', buttons = [], links = [] }) {
  const btns = buttons
    .map(
      (b) =>
        `<button type="button" class="tt-preview-btn${b.primary ? ' is-primary' : ''}" data-tt-action="${b.action}">${b.label}</button>`
    )
    .join('\n      ');
  const lks = links.map((l) => `<a href="${l.href}">${l.label}</a>`).join('\n      ');
  return `<div class="tt-preview-bar" dir="rtl" role="region" aria-label="نوار پیش‌نمایش (جزو اکستنشن نیست)">
    <span class="tt-preview-badge">پیش‌نمایش</span>
    ${hint ? `<span class="tt-preview-hint">${hint}</span>` : ''}
    <span class="tt-preview-actions">
      ${btns}
    </span>
    <nav class="tt-preview-links" aria-label="صفحه‌های پیش‌نمایش">
      ${lks}
    </nav>
  </div>`;
}

const POPUP_LINKS = [
  { href: 'preview-options.html', label: 'تنظیمات' },
  { href: 'preview-page-fa.html', label: 'صفحه فارسی' },
  { href: 'preview-page-en.html', label: 'صفحه انگلیسی' },
];
const OPTIONS_LINKS = [
  { href: 'preview-popup.html', label: 'پنجره ترجمه' },
  { href: 'preview-page-fa.html', label: 'صفحه فارسی' },
  { href: 'preview-page-en.html', label: 'صفحه انگلیسی' },
];

// ---------------------------------------------------------------------------
// 1. Popup preview
// ---------------------------------------------------------------------------
{
  let html = read('popup/popup.html');
  html = replaceOnce(
    html,
    '<title>TinyTranslate — مترجم آفلاین</title>',
    '<title>پیش‌نمایش پنجره ترجمه — TinyTranslate</title>',
    'popup title'
  );
  html = replaceOnce(html, '../icons/icon32.png', 'icons/icon32.png', 'popup favicon');
  html = replaceOnce(html, '../icons/icon128.png', 'icons/icon128.png', 'popup brand icon');
  html = replaceOnce(
    html,
    '<link rel="stylesheet" href="popup.css">',
    '<link rel="stylesheet" href="popup/popup.css">\n  <link rel="stylesheet" href="tests/preview/preview.css">',
    'popup css'
  );
  const popupBar = bar({
    hint: 'این نوار جزو اکستنشن نیست؛ ترجمه‌ها با موتور واقعی آفلاین انجام می‌شوند.',
    buttons: [
      { action: 'empty', label: 'خالی' },
      { action: 'fa-en', label: 'فارسی → انگلیسی' },
      { action: 'en-fa', label: 'انگلیسی → فارسی' },
      { action: 'long', label: 'متن بلند' },
      { action: 'history', label: 'تاریخچه' },
      { action: 'tone', label: 'لحن' },
      { action: 'reset', label: 'پاک‌کردن داده' },
    ],
    links: POPUP_LINKS,
  });
  html = replaceOnce(
    html,
    '<body>',
    `<body class="tt-preview-popup" data-preview="popup">\n${popupBar}`,
    'popup body'
  );
  html = replaceOnce(
    html,
    '<script src="../shared/bidi.js"></script>',
    '<script src="shared/engine-pool.js"></script>\n  <script src="tests/preview/shim.js"></script>\n  <script src="shared/bidi.js"></script>',
    'popup scripts'
  );
  html = replaceOnce(html, '<script src="../shared/common.js"></script>', '<script src="shared/common.js"></script>', 'popup common');
  html = replaceOnce(
    html,
    '<script src="popup.js"></script>',
    '<script src="popup/popup.js"></script>\n  <script src="tests/preview/toolbar.js"></script>',
    'popup js'
  );
  write('preview-popup.html', html);
}

// ---------------------------------------------------------------------------
// 2. Options preview
// ---------------------------------------------------------------------------
{
  let html = read('options/options.html');
  html = replaceOnce(
    html,
    '<title>تنظیمات TinyTranslate</title>',
    '<title>پیش‌نمایش تنظیمات — TinyTranslate</title>',
    'options title'
  );
  html = replaceOnce(html, '../icons/icon32.png', 'icons/icon32.png', 'options favicon');
  html = replaceOnce(html, '../icons/icon128.png', 'icons/icon128.png', 'options brand icon');
  html = replaceOnce(
    html,
    '<link rel="stylesheet" href="options.css">',
    '<link rel="stylesheet" href="options/options.css">\n  <link rel="stylesheet" href="tests/preview/preview.css">',
    'options css'
  );
  const optionsBar = bar({
    hint: 'این نوار جزو اکستنشن نیست؛ تغییرات در حافظه محلی همین پیش‌نمایش ذخیره می‌شود.',
    buttons: [{ action: 'reset', label: 'پاک‌کردن داده پیش‌نمایش' }],
    links: OPTIONS_LINKS,
  });
  html = replaceOnce(
    html,
    '<body>',
    `<body class="tt-preview-options" data-preview="options">\n${optionsBar}`,
    'options body'
  );
  html = replaceOnce(
    html,
    '<script src="../shared/bidi.js"></script>',
    '<script src="shared/engine-pool.js"></script>\n  <script src="tests/preview/shim.js"></script>\n  <script src="shared/bidi.js"></script>',
    'options scripts'
  );
  html = replaceOnce(html, '<script src="../shared/common.js"></script>', '<script src="shared/common.js"></script>', 'options common');
  html = replaceOnce(
    html,
    '<script src="options.js"></script>',
    '<script src="options/options.js"></script>\n  <script src="tests/preview/toolbar.js"></script>',
    'options js'
  );
  write('preview-options.html', html);
}

// ---------------------------------------------------------------------------
// 3. Page previews (fixtures + real content script + real engine)
// ---------------------------------------------------------------------------
function buildPage({ fixture, out, lang, otherLabel, otherHref }) {
  let html = read(fixture);
  const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/);
  const oldTitle = titleMatch ? titleMatch[0] : '';
  const titleText = titleMatch ? titleMatch[1] : 'TinyTranslate';
  if (oldTitle) html = replaceOnce(html, oldTitle, `<title>پیش‌نمایش — ${titleText}</title>`, 'fixture title');

  const translateAction = lang === 'fa' ? 'translate-en' : 'translate-fa';
  const translateLabel = lang === 'fa' ? 'ترجمه صفحه به انگلیسی' : 'ترجمه صفحه به فارسی';
  const pageBar = bar({
    hint: 'برای ترجمه انتخاب: متنی را با ماوس انتخاب کنید تا دکمه شناور ظاهر شود، یا دکمه «کارت ترجمه انتخاب» را بزنید.',
    buttons: [
      { action: translateAction, label: translateLabel, primary: true },
      { action: 'restore', label: 'بازگردانی متن اصلی' },
      { action: 'bubble', label: 'کارت ترجمه انتخاب' },
    ],
    links: [
      { href: 'preview-popup.html', label: 'پنجره ترجمه' },
      { href: 'preview-options.html', label: 'تنظیمات' },
      { href: otherHref, label: otherLabel },
    ],
  });

  html = replaceOnce(
    html,
    '</head>',
    '  <link rel="icon" type="image/png" href="icons/icon32.png">\n  <link rel="stylesheet" href="tests/preview/preview.css">\n</head>',
    'fixture head'
  );
  html = replaceOnce(html, '<body>', `<body class="tt-preview-page" data-preview="page">\n${pageBar}`, 'fixture body');
  html = replaceOnce(
    html,
    '</body>',
    `  <script src="tests/preview/shim.js"></script>
  <script src="shared/bidi.js"></script>
  <script src="shared/layout-mirror.js"></script>
  <script src="shared/engine-pool.js"></script>
  <script src="shared/common.js"></script>
  <script src="content/content.js"></script>
  <script src="tests/preview/toolbar.js"></script>
</body>`,
    'fixture scripts'
  );
  write(out, html);
}

buildPage({
  fixture: 'tests/fixtures/page-fa.html',
  out: 'preview-page-fa.html',
  lang: 'fa',
  otherLabel: 'صفحه انگلیسی',
  otherHref: 'preview-page-en.html',
});
buildPage({
  fixture: 'tests/fixtures/page-en.html',
  out: 'preview-page-en.html',
  lang: 'en',
  otherLabel: 'صفحه فارسی',
  otherHref: 'preview-page-fa.html',
});

console.log('preview build OK:', ['preview-popup.html', 'preview-options.html', 'preview-page-fa.html', 'preview-page-en.html'].join(', '));
