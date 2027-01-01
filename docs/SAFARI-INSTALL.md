# نصب TinyTranslate روی سافاری (macOS) — نسخهٔ آزمایشی

> **مهم:** این نسخه بدون حساب **Apple Developer** ساخته و فقط به‌صورت ad-hoc امضا شده است (نه notarized). بنابراین macOS در اولین اجرا هشدار امنیتی می‌دهد و سافاری هم افزونه را فقط وقتی می‌پذیرد که حالت توسعه‌دهنده فعال باشد. این نسخه برای کاربران فنی و آزمایش است؛ اگر این مراحل برایتان مناسب نیست از نسخهٔ **کروم** یا **فایرفاکس** استفاده کنید.

## پیش‌نیازها
- macOS با سافاری نسخهٔ ۲۶ یا جدیدتر (برای پشتیبانی از میان‌برهای manifest؛ ترجمه روی نسخه‌های قدیمی‌تر هم باید کار کند)
- یک بار باز کردن برنامهٔ TinyTranslate برای اینکه سافاری افزونه را بشناسد

## مراحل نصب
1. فایل `tiny-translate-safari-v<version>.zip` را از بخش **Releases** در گیت‌هاب دانلود و از حالت فشرده خارج کنید. داخل آن `TinyTranslate.app` و همین راهنما قرار دارد.
2. برنامهٔ **TinyTranslate.app** را به پوشهٔ **Applications** بکشید (Drag & Drop).
3. **اولین اجرا (دور زدن Gatekeeper):** در Finder روی `TinyTranslate` راست‌کلیک کنید → **Open** → در پنجرهٔ باز شده دوباره **Open** را بزنید.
   - اگر پیام «TinyTranslate.app is damaged» یا «cannot be opened because the developer cannot be verified» دیدید، Terminal را باز کنید و این دستور را اجرا کنید:
     ```bash
     xattr -dr com.apple.quarantine /Applications/TinyTranslate.app
     ```
     سپس دوباره برنامه را باز کنید. پنجرهٔ TinyTranslate که باز شد کافی است؛ می‌توانید ببندیدش.
4. در سافاری: **Safari → Settings (⌘,)** → تب **Advanced** → گزینهٔ **Show features for web developer tools** (یا **Show Develop menu in menu bar**) را روشن کنید.
5. در سافاری: **Safari → Settings → Developer** (یا از منوی **Develop** در نوار منو) → گزینهٔ **Allow Unsigned Extensions** را روشن کنید.
   - ⚠️ این اجازه بعد از هر بار بستن کامل و باز کردن مجدد سافاری از حالت خودکار خارج می‌شود و باید **دوباره** روشن شود؛ وگرنه افزونه غیرفعال می‌شود.
6. در سافاری: **Safari → Settings → Extensions** → گزینهٔ **TinyTranslate** را فعال کنید. در بخش دسترسی وب‌سایت‌ها (Website access) گزینهٔ **Allow on Every Website** (یا اجازه برای سایت‌های موردنظر) را انتخاب کنید.
7. برای نمایش آیکون در نوار ابزار: در سافاری روی نوار ابزار راست‌کلیک کنید → **Customize Toolbar…** (یا View → Customize Toolbar) و آیکون **TinyTranslate** را اضافه کنید.

## عیب‌یابی
- **TinyTranslate در Safari → Settings → Extensions دیده نمی‌شود:** مطمئن شوید برنامه در `/Applications` است و یک بار اجرا شده؛ بعد سافاری را کامل ببندید (⌘Q) و دوباره باز کنید. گاهی لازم است یک بار `pluginkit -a "/Applications/TinyTranslate.app/Contents/PlugIns/TinyTranslate Extension.appex"` را در Terminal اجرا کنید و سافاری را ری‌استارت کنید.
- **افزونه بعد از ری‌استارت سافاری غیرفعال شده:** مرحلهٔ ۵ (**Allow Unsigned Extensions**) را دوباره انجام دهید.
- **صفحه‌ای ترجمه نمی‌شود:** در Safari → Settings → Extensions → TinyTranslate دسترسی وب‌سایت را بررسی کنید؛ صفحه‌های داخلی سافاری و `safari-web-extension://` قابل ترجمه نیستند.
- **صدای سیستم پخش نمی‌شود:** سافاری صدای فارسی را با گزینهٔ «خودکار» خودکار انتخاب می‌کند؛ در خوانش از صداهای سیستم استفاده کنید (خوانش عصبی tiny-ava/Cilla در سافاری در دسترس نیست).

## محدودیت‌های نسخهٔ سافاری
- فقط **macOS**؛ نسخهٔ iOS ساخته نشده است.
- **خوانش عصبی** (مدل‌های صوتی tiny-ava v2 و Cilla Mini) در سافاری کار نمی‌کند (سافاری پخش صدای پس‌زمینه را مسدود می‌کند)؛ فقط **صداهای سیستم** در دسترس‌اند و بخش دانلود مدل‌های صوتی در تنظیمات پنهان است.
- سافاری صداهای فارسی نصب‌شده (مثل «داریوش») را در فهرست صداها نشان نمی‌دهد؛ گزینهٔ «خودکار» بهترین صدای سیستم را خودکار انتخاب می‌کند و خوانش فارسی درست انجام می‌شود.
- `storage.sync` در سافاری بین دستگاه‌ها همگام نمی‌شود (مثل `storage.local` رفتار می‌کند).
- زیرمنوهای منوی راست‌کلیک در سافاری پشتیبانی نمی‌شوند.
- صفحهٔ `chrome://extensions/shortcuts` وجود ندارد؛ میان‌برها (`⌥⇧Y` و `⌥⇧R`) از روی manifest ثبت می‌شوند و ممکن است در تنظیمات سافاری قابل ویرایش نباشند.
- برای تجربهٔ عادی و نصب بدون فعال‌کردن حالت توسعه‌دهنده، اپل باید برنامه را با حساب **Apple Developer Program** امضا و notarize کند.

---

# TinyTranslate for Safari (macOS) — experimental

> **Important:** This build has no **Apple Developer** account and is only ad-hoc signed (not notarized). macOS will show a security warning on first launch, and Safari only accepts an unsigned extension while developer mode is enabled. It is meant for technical users / testing; if that is not acceptable, use the **Chrome** or **Firefox** build instead.

## Steps
1. Download `tiny-translate-safari-v<version>.zip` from GitHub **Releases** and extract it (`TinyTranslate.app` + this guide).
2. Move **TinyTranslate.app** to **Applications**.
3. **First launch (bypass Gatekeeper):** in Finder, right-click `TinyTranslate` → **Open** → click **Open** again in the dialog.
   - If macOS says “TinyTranslate.app is damaged” or “cannot be opened because the developer cannot be verified”, run in Terminal:
     ```bash
     xattr -dr com.apple.quarantine /Applications/TinyTranslate.app
     ```
     and open the app again. The app window opening once is enough; you can close it.
4. In Safari: **Safari → Settings (⌘,) → Advanced** → enable **Show features for web developer tools** (or **Show Develop menu in menu bar**).
5. In Safari: **Safari → Settings → Developer** (or the **Develop** menu in the menu bar) → enable **Allow Unsigned Extensions**.
   - ⚠️ This permission is reset after every full quit/relaunch of Safari and must be enabled **again**, otherwise the extension is disabled.
6. In Safari: **Safari → Settings → Extensions** → enable **TinyTranslate** and set Website access to **Allow on Every Website** (or chosen sites).
7. To show the toolbar icon: right-click the toolbar → **Customize Toolbar…** (or View → Customize Toolbar) and add **TinyTranslate**.

## Troubleshooting
- **TinyTranslate does not appear in Safari → Settings → Extensions:** make sure the app is in `/Applications` and has been launched once, then quit Safari fully (⌘Q) and reopen it. If needed, run `pluginkit -a "/Applications/TinyTranslate.app/Contents/PlugIns/TinyTranslate Extension.appex"` in Terminal and restart Safari.
- **Extension is disabled after restarting Safari:** repeat step 5 (**Allow Unsigned Extensions**).
- **A page is not translated:** check Website access in Safari → Settings → Extensions → TinyTranslate; Safari internal pages and `safari-web-extension://` pages cannot be translated.
- **System voice is silent:** Safari picks the Persian system voice automatically with “auto”; use system voices (the tiny-ava/Cilla neural voices are not available in Safari).

## Safari limitations
- **macOS only**; no iOS build.
- **Neural read-aloud** (tiny-ava v2 / Cilla Mini voice models) does not work in Safari (Safari suspends the background `AudioContext`); only **system voices** are available and the voice-model download boxes are hidden.
- Safari does not list installed Persian voices (such as Dariush) in `speechSynthesis.getVoices()`; the “auto” option picks the best system voice and Persian read-aloud works.
- `storage.sync` does not sync between devices in Safari (it behaves like `storage.local`).
- Context-menu submenus are not supported in Safari.
- There is no `chrome://extensions/shortcuts`; the `⌥⇧Y` / `⌥⇧R` shortcuts come from the manifest and may not be editable in Safari settings.
- A normal, warning-free install requires the app to be signed and notarized with an **Apple Developer Program** membership.
