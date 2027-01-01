## TinyTranslate — مترجم آفلاین فارسی ↔ انگلیسی (Chrome · Firefox · Safari)

ترجمهٔ کاملاً آفلاین فارسی ↔ انگلیسی با مدل TinyTranslate (متعلق به تلگرام، حدود ۶۶ مگابایت) — بدون ارسال داده.

در این Release سه نسخه منتشر می‌شود؛ فایل مناسب مرورگر خود را از بخش **Assets** همین صفحه دانلود کنید:

| مرورگر | فایل | وضعیت |
| --- | --- | --- |
| **Chrome / Edge ۱۱۶+** | `tiny-translate-chrome-v*.zip` | ✅ پیشنهادی — نصب دستی با Load unpacked |
| **Firefox ۱۱۵+** | `tiny-translate-firefox-v*.xpi` (اگر موجود باشد؛ در غیر این صورت `.zip`) | ✅ پیشنهادی — نصب دائمی با xpi امضاشده |
| **Safari (macOS، آزمایشی)** | `tiny-translate-safari-v*.zip` | ⚠️ آزمایشی — بدون حساب Apple Developer؛ راهنمای کامل پایین‌تر |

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

### 🍎 نصب در سافاری (macOS) — آزمایشی، بدون حساب Apple Developer
> ⚠️ این نسخه فقط ad-hoc امضا شده و **notarized نیست**؛ Gatekeeper در اولین اجرا هشدار می‌دهد و سافاری افزونه را فقط با حالت توسعه‌دهنده می‌پذیرد. برای کاربران فنی مناسب است؛ در غیر این صورت از نسخهٔ کروم یا فایرفاکس استفاده کنید. راهنمای کامل: `INSTALL-SAFARI.md` داخل zip و [docs/SAFARI-INSTALL.md](https://github.com/h-sirat/tiny-translate-chrome-extension/blob/main/docs/SAFARI-INSTALL.md).

1. فایل `tiny-translate-safari-v*.zip` را دانلود و اکسترکت کنید (`TinyTranslate.app` + راهنما).
2. `TinyTranslate.app` را به پوشهٔ **Applications** بکشید.
3. اولین اجرا: در Finder روی برنامه راست‌کلیک → **Open** → دوباره **Open**. اگر پیام «damaged / cannot be verified» دیدید، در Terminal اجرا کنید:
   `xattr -dr com.apple.quarantine /Applications/TinyTranslate.app`
   و دوباره برنامه را باز کنید.
4. در سافاری: **Settings (⌘,) → Advanced** → **Show features for web developer tools** (یا Show Develop menu) را روشن کنید.
5. **Settings → Developer** (یا منوی **Develop**) → **Allow Unsigned Extensions** را روشن کنید. ⚠️ این گزینه بعد از هر بار بستن کامل و باز کردن مجدد سافاری باید **دوباره** روشن شود.
6. **Settings → Extensions** → **TinyTranslate** را فعال کنید و Website access را روی **Allow on Every Website** (یا سایت‌های دلخواه) بگذارید.
7. آیکون را از راست‌کلیک روی نوار ابزار → **Customize Toolbar…** اضافه کنید.

**محدودیت‌های سافاری:** فقط macOS؛ خوانش عصبی (tiny-ava/Cilla) در سافاری غیرفعال است و فقط **صداهای سیستمی** کار می‌کنند (گزینهٔ «خودکار» صدای فارسی را درست پخش می‌کند)؛ `storage.sync` بین دستگاه‌ها همگام نمی‌شود؛ زیرمنوهای منوی راست‌کلیک پشتیبانی نمی‌شوند؛ برای نصب عادی و بدون هشدار به حساب Apple Developer نیاز است.

---

## English

**TinyTranslate** — 100% offline Persian ↔ English translator (TinyTranslate model owned by Telegram, ~66 MB); no data leaves your device. Pick the asset for your browser in **Assets**:

| Browser | Asset | Status |
| --- | --- | --- |
| **Chrome / Edge 116+** | `tiny-translate-chrome-v*.zip` | ✅ Recommended — manual install with Load unpacked |
| **Firefox 115+** | `tiny-translate-firefox-v*.xpi` (if present; otherwise `.zip`) | ✅ Recommended — permanent install with the signed XPI |
| **Safari (macOS, experimental)** | `tiny-translate-safari-v*.zip` | ⚠️ Experimental — no Apple Developer account; see steps below |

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

### 🍎 Safari (macOS) — experimental, no Apple Developer account
> ⚠️ This build is only ad-hoc signed and **not notarized**; Gatekeeper warns on first launch and Safari only accepts the extension with developer mode enabled. Intended for technical users / testing — otherwise use Chrome or Firefox. Full guide: `INSTALL-SAFARI.md` inside the zip and [docs/SAFARI-INSTALL.md](https://github.com/h-sirat/tiny-translate-chrome-extension/blob/main/docs/SAFARI-INSTALL.md).

1. Download and extract `tiny-translate-safari-v*.zip` (`TinyTranslate.app` + guide).
2. Move `TinyTranslate.app` to **Applications**.
3. First launch: right-click the app in Finder → **Open** → **Open** again. If macOS says “damaged / cannot be verified”, run:
   `xattr -dr com.apple.quarantine /Applications/TinyTranslate.app`
   then open the app again.
4. In Safari: **Settings (⌘,) → Advanced** → enable **Show features for web developer tools** (or Show Develop menu).
5. **Settings → Developer** (or the **Develop** menu) → enable **Allow Unsigned Extensions**. ⚠️ This must be enabled **again** after every full quit/relaunch of Safari.
6. **Settings → Extensions** → enable **TinyTranslate** and set Website access to **Allow on Every Website** (or chosen sites).
7. Add the toolbar icon via right-click on the toolbar → **Customize Toolbar…**.

**Safari limitations:** macOS only; neural read-aloud (tiny-ava/Cilla) is disabled in Safari and only **system voices** work (“auto” picks the Persian system voice correctly); `storage.sync` does not sync between devices; context-menu submenus are unsupported; a normal warning-free install requires an Apple Developer account.
