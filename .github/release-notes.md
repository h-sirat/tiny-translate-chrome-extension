## TinyTranslate — مترجم آفلاین فارسی ↔ انگلیسی (Chrome · Firefox)

ترجمهٔ کاملاً آفلاین فارسی ↔ انگلیسی با مدل TinyTranslate (متعلق به تلگرام، حدود ۶۶ مگابایت) — بدون ارسال داده.

در این Release دو نسخهٔ کروم و فایرفاکس منتشر می‌شود (نسخهٔ سافاری فعلاً در Release قرار ندارد و باید محلی ساخته شود؛ راهنما: `docs/SAFARI-INSTALL.md`)؛ فایل مناسب مرورگر خود را از بخش **Assets** همین صفحه دانلود کنید:

| مرورگر | فایل | وضعیت |
| --- | --- | --- |
| **Chrome / Edge ۱۱۶+** | `tiny-translate-chrome-v*.zip` | ✅ پیشنهادی — نصب دستی با Load unpacked |
| **Firefox ۱۱۵+** | `tiny-translate-firefox-v*.xpi` (اگر موجود باشد؛ در غیر این صورت `.zip`) | ✅ پیشنهادی — نصب دائمی با xpi امضاشده |

---

### 🟢 نصب در کروم / Edge (Chrome 116+)
1. فایل `tiny-translate-chrome-v*.zip` را دانلود و در یک پوشهٔ دائمی اکسترکت کنید (پوشه‌ای که `manifest.json` در آن است).
2. به `chrome://extensions` بروید.
3. **Developer mode** را روشن کنید.
4. روی **Load unpacked** بزنید و پوشهٔ اکسترکت‌شده را انتخاب کنید.
5. آیکون TinyTranslate را از منوی پازل 🧩 کنار نوار آدرس پین کنید.
6. برای ترجمهٔ فایل‌های محلی (`file://`): در `chrome://extensions` → جزئیات TinyTranslate → **Allow access to file URLs** را روشن کنید.

### 🦊 نصب در فایرفاکس (Firefox 115+)
- **اگر فایل `.xpi` در Assets هست (امضاشده توسط AMO):** آن را دانلود کنید و در فایرفاکس باز کنید → **Add** را بزنید. نصب دائمی است.
- **اگر فقط فایل `.zip` هست (کلیدهای AMO تنظیم نشده‌اند):** این بسته امضا نشده است و برای نصب دائمی باید در [addons.mozilla.org](https://addons.mozilla.org/developers/) امضا شود. برای تست موقت: `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on…** → انتخاب `manifest.json` (با بستن فایرفاکس حذف می‌شود).
- میان‌برها: `about:addons` → منوی چرخ‌دنده ⚙ → **Manage Extension Shortcuts** (صفحهٔ `chrome://extensions/shortcuts` در فایرفاکس وجود ندارد).

---

## English

**TinyTranslate** — 100% offline Persian ↔ English translator (TinyTranslate model owned by Telegram, ~66 MB); no data leaves your device. This release ships the Chrome and Firefox builds (the Safari build is not attached yet and has to be built locally — see `docs/SAFARI-INSTALL.md`):

| Browser | Asset | Status |
| --- | --- | --- |
| **Chrome / Edge 116+** | `tiny-translate-chrome-v*.zip` | ✅ Recommended — manual install with Load unpacked |
| **Firefox 115+** | `tiny-translate-firefox-v*.xpi` (if present; otherwise `.zip`) | ✅ Recommended — permanent install with the signed XPI |

### 🟢 Chrome / Edge (Chrome 116+)
1. Download `tiny-translate-chrome-v*.zip` and extract it into a permanent folder (the folder containing `manifest.json`).
2. Open `chrome://extensions`.
3. Enable **Developer mode**.
4. Click **Load unpacked** and select the extracted folder.
5. Pin the TinyTranslate icon from the puzzle-piece menu 🧩 next to the address bar.
6. For local `file://` pages: `chrome://extensions` → TinyTranslate details → enable **Allow access to file URLs**.

### 🦊 Firefox (Firefox 115+)
- **If the `.xpi` asset is present (signed by AMO):** download it and open it in Firefox → click **Add**. This is a permanent install.
- **If only the `.zip` asset is present (AMO keys not configured):** it is unsigned and must be signed on [addons.mozilla.org](https://addons.mozilla.org/developers/) for a permanent install. For a temporary test: `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on…** → pick `manifest.json` (removed when Firefox closes).
- Shortcuts: `about:addons` → gear menu ⚙ → **Manage Extension Shortcuts** (Firefox has no `chrome://extensions/shortcuts` page).
