<p align="center">
  <img src="docs/assets/banner.png" alt="TinyTranslate — مترجم آفلاین فارسی ↔ انگلیسی / Offline Persian ↔ English translator" width="100%">
</p>

<p align="center">
  <a href="https://github.com/h-sirat/tiny-translate-chrome-extension/releases/latest"><img alt="Download latest release" src="https://img.shields.io/github/v/release/h-sirat/tiny-translate-chrome-extension?style=for-the-badge&amp;logo=github&amp;label=Download&amp;color=16a34a&amp;cache=2"></a>
  <a href="https://github.com/h-sirat/tiny-translate-chrome-extension/releases/latest"><img alt="Total downloads" src="https://img.shields.io/github/downloads/h-sirat/tiny-translate-chrome-extension/total?style=for-the-badge&amp;logo=github&amp;color=16a34a&amp;cache=2"></a>
  <a href="https://github.com/h-sirat/tiny-translate-chrome-extension"><img alt="GitHub stars" src="https://img.shields.io/github/stars/h-sirat/tiny-translate-chrome-extension?style=for-the-badge&amp;logo=github&amp;color=f59e0b&amp;cache=2"></a>
</p>

<p align="center">
  <img alt="Manifest V3" src="https://img.shields.io/badge/Manifest-V3-2563eb?style=for-the-badge&amp;logo=googlechrome&amp;logoColor=white">
  <img alt="Chrome 116+" src="https://img.shields.io/badge/Chrome-116+-0ea5e9?style=for-the-badge&amp;logo=googlechrome&amp;logoColor=white">
  <img alt="Firefox 115+" src="https://img.shields.io/badge/Firefox-115+-ff7139?style=for-the-badge&amp;logo=firefoxbrowser&amp;logoColor=white">
  <img alt="100% Offline" src="https://img.shields.io/badge/100%25-Offline-0d9488?style=for-the-badge">
  <img alt="Model size: about 66 MiB" src="https://img.shields.io/badge/Model-66.4_MiB_(~66_MB)-4f46e5?style=for-the-badge">
  <img alt="License: Apache 2.0" src="https://img.shields.io/badge/License-Apache_2.0-334155?style=for-the-badge">
</p>
<p align="center">
  <img alt="TinyTranslate model owned by Telegram" src="https://img.shields.io/badge/TinyTranslate_model-owned_by_Telegram-229ED9?style=for-the-badge&amp;logo=telegram&amp;logoColor=white">
  <img alt="Persian ↔ English" src="https://img.shields.io/badge/Persian_%E2%86%94_English-ff5a1f?style=for-the-badge">
  <img alt="Engine: WebAssembly" src="https://img.shields.io/badge/Engine-WebAssembly-654ff0?style=for-the-badge&amp;logo=webassembly&amp;logoColor=white">
  <img alt="Version 1.1.1" src="https://img.shields.io/badge/Version-1.1.1-7c3aed?style=for-the-badge">
</p>

<p align="center">
  <a href="#فارسی"><b>🇮🇷 فارسی</b></a> &nbsp;·&nbsp; <a href="#english"><b>🇬🇧 English</b></a>
</p>

---

## فارسی

اکستنشن **TinyTranslate** برای کروم و فایرفاکس (Manifest V3) با الهام از گوگل ترنسلیت ساخته شده است و ترجمهٔ **فارسی ↔ انگلیسی** را **کاملاً روی دستگاه شما و بدون اینترنت** انجام می‌دهد. موتور ترجمه، مدل متن‌باز **TinyTranslate (متعلق به تلگرام)** است که به WebAssembly کامپایل شده و بسته‌های مدل داخل خود اکستنشن قرار دارند؛ کل مدل‌های ترجمه فقط حدود **۶۶ مگابایت** (۶۶٫۴ MiB) حجم دارند و همین سبکی، ترجمهٔ آفلاین واقعی را روی هر دستگاهی ممکن می‌کند. فقط دو جهت **فارسی ← انگلیسی** و **انگلیسی ← فارسی** پشتیبانی می‌شود و زبان مبدأ به‌صورت خودکار تشخیص داده می‌شود.

فونت رابط کاربری و متن‌های ترجمه‌شده **وزیرمتن (Vazirmatn)** است و متن‌های ترکیبی فارسی/انگلیسی (مثل `TypeScript`، `Next.js`، اعداد، لینک‌ها و پرانتزها) با جهت‌دهی هوشمند و ایزوله‌سازی `<bdi>` نمایش داده می‌شوند.

> **چرا TinyTranslate؟**
> - 🔒 **۱۰۰٪ آفلاین و خصوصی:** هیچ متنی از دستگاه شما خارج نمی‌شود؛ نه سرور، نه API، نه اینترنت.
> - 🪶 **مدل سبک ≈ ۶۶ مگابایت:** مدل **TinyTranslate (متعلق به تلگرام)** فقط ۶۶٫۴ MiB حجم دارد و در ۷ بستهٔ `.ttpack` داخل اکستنشن جا گرفته است.
> - 🌐 **فارسی ↔ انگلیسی با نمایش درست:** فونت وزیرمتن، `<bdi>` برای واژه‌های انگلیسی داخل فارسی (و برعکس) و تراز دوطرفهٔ متن‌های فارسی.
> - 📄 **ترجمهٔ کل صفحه:** با حفظ ساختار و لینک‌ها، آینه‌سازی فاصله‌ها در چیدمان راست‌به‌چپ و بازگردانی دقیق متن اصلی.
> - 🔊 **خواندن با صدا:** خوانش متن بدون نیاز به ترجمه (متن اصلی در پنجره یا متن انتخاب‌شده در صفحه) و خوانش ترجمه با صداهای نصب‌شدهٔ سیستم یا مدل‌های صوتی اختیاری **tiny-ava v2** و **Cilla Mini**، همراه با هایلایت کلمهٔ در حال پخش.

### 📸 تصاویر

<p align="center">
  <img src="docs/screenshots/popup-light.png" width="44%" alt="پنجرهٔ ترجمه در حالت روشن — ترجمهٔ فارسی به انگلیسی">
  &nbsp;
  <img src="docs/screenshots/popup-dark.png" width="44%" alt="پنجرهٔ ترجمه در حالت تاریک — ترجمهٔ انگلیسی به فارسی">
</p>
<p align="center"><sub><b>پنجرهٔ ترجمه (Popup):</b> حالت روشن (فارسی ← انگلیسی) و حالت تاریک (انگلیسی ← فارسی)</sub></p>

<p align="center">
  <img src="docs/screenshots/popup-reading.png" width="44%" alt="خوانش ترجمه در پنجرهٔ ترجمه با هایلایت کلمهٔ در حال پخش و دکمهٔ توقف">
</p>
<p align="center"><sub><b>خوانش با صدای بلند:</b> کلمهٔ در حال پخش («interested») با افکت هاله هایلایت می‌شود و دکمهٔ «خوانش» به «توقف» تبدیل می‌شود</sub></p>

<p align="center">
  <img src="docs/screenshots/popup-history.png" width="34%" alt="تاریخچهٔ ترجمه‌ها در پنجرهٔ ترجمه">
  &nbsp;
  <img src="docs/screenshots/popup-tone.png" width="34%" alt="پنل تنظیمات لحن، جنسیت، سرعت خواندن و صدای گوینده">
</p>
<p align="center"><sub><b>چپ:</b> تاریخچهٔ ۳۰ ترجمهٔ آخر &nbsp;·&nbsp; <b>راست:</b> تنظیمات لحن و جنسیت متن، سرعت خواندن فارسی/انگلیسی (۰٫۵× تا ۳×) و انتخاب صدا</sub></p>

<p align="center">
  <img src="docs/screenshots/selection-card.png" width="78%" alt="ترجمهٔ متن انتخاب‌شده روی یک صفحهٔ فارسی همراه با کارت ترجمه">
</p>
<p align="center"><sub><b>ترجمهٔ انتخاب متن:</b> کارت ترجمه روی صفحهٔ فارسی، با حفظ جهت‌دهی و فونت درست</sub></p>

<p align="center">
  <img src="docs/screenshots/selection-read.png" width="78%" alt="خوانش متن انتخاب‌شده روی صفحه بدون ترجمه، با هایلایت کلمهٔ در حال پخش و نوار توقف">
</p>
<p align="center"><sub><b>خوانش متن انتخاب‌شده بدون ترجمه:</b> صفحه به زبان اصلی خود می‌ماند؛ کلمهٔ در حال پخش روی خود صفحه هایلایت می‌شود و نوار «در حال خوانش…» با دکمهٔ «توقف» نمایش داده می‌شود</sub></p>

<p align="center">
  <img src="docs/screenshots/page-translate-fa.png" width="48%" alt="نمونهٔ ترجمهٔ کل یک صفحهٔ فارسی به انگلیسی">
  &nbsp;
  <img src="docs/screenshots/page-translate-en.png" width="48%" alt="نمونهٔ ترجمهٔ کل یک صفحهٔ انگلیسی به فارسی">
</p>
<p align="center"><sub><b>ترجمهٔ کل صفحه:</b> فارسی ← انگلیسی (چپ) و انگلیسی ← فارسی با چیدمان راست‌به‌چپ، لینک‌ها و قالب‌بندی حفظ‌شده (راست)</sub></p>

<p align="center">
  <img src="docs/screenshots/options-light.png" width="82%" alt="صفحهٔ تنظیمات TinyTranslate">
</p>
<p align="center"><sub><b>صفحهٔ تنظیمات:</b> انتخاب، صوت، لحن و جنسیت، تاریخچه، حریم خصوصی و دربارهٔ TinyTranslate</sub></p>

### ✨ امکانات

#### ۱. پنجرهٔ ترجمه (Popup)

- باز شدن با کلیک روی آیکون اکستنشن (یا میان‌بر دلخواه از `chrome://extensions/shortcuts` در کروم، یا `about:addons` ← منوی چرخ‌دنده ⚙ در فایرفاکس).
- تشخیص خودکار زبان مبدأ؛ در صورت نیاز می‌توانید زبان مبدأ را دستی انتخاب کنید.
- ترجمه با دکمهٔ «ترجمه» یا `Ctrl+Enter` / `Cmd+Enter`.
- شمارندهٔ نویسه با ارقام فارسی (حداکثر ۵٬۰۰۰ نویسه).
- دکمه‌های **کپی**، **خوانش ترجمه** (با صداهای نصب‌شدهٔ سیستم یا مدل‌های صوتی آفلاین tiny-ava v2 و Cilla Mini)، **پاک‌کردن** و **جابه‌جایی زبان‌ها**.
- **خوانش متن بدون نیاز به ترجمه:** دکمهٔ بلندگو کنار کادر «متن مبدأ» فقط متن موجود در کادر را با صدا می‌خواند و هیچ ترجمه‌ای انجام نمی‌دهد؛ برای خواندن متن انتخاب‌شده در صفحه هم دکمهٔ «خوانش» (یا `Alt+Shift+R`) متن اصلی را بدون ترجمه می‌خواند.
- **هایلایت کلمهٔ در حال پخش:** هنگام خواندن صوتی، کلمه‌ای که گوینده تلفظ می‌کند با افکت نورانی «هاله» (halo) مشخص می‌شود؛ این هایلایت هم در خوانش ترجمه، هم در خوانش متن مبدأ و هم در خوانش متن انتخاب‌شده روی صفحه نمایش داده می‌شود.
- **خوانش خودکار پس از ترجمه:** با روشن‌کردن این گزینه، ترجمه بلافاصله پس از نمایش به‌صورت خودکار خوانده می‌شود و کلمهٔ در حال خواندن با همان افکت هایلایت می‌شود.
- **اسلایدرهای سرعت خواندن (۰٫۵× تا ۳×):** سرعت خواندن متن‌های **فارسی** و **انگلیسی** جدا از هم تنظیم می‌شود و روی همهٔ بخش‌های همان زبان (متن مبدأ، ترجمه و خواندن انتخاب در صفحه) اثر می‌گذارد.
- نمایش خروجی با جهت‌دهی درست و `<bdi>` برای واژه‌های انگلیسی داخل فارسی (و برعکس)؛ متن‌های فارسی با **تراز دوطرفه (Justify)** نمایش داده می‌شوند.
- **لحن و جنسیت متن** (`خودکار / رسمی / خودمانی / خطاب جمع` و گوینده/مخاطب زن یا مرد) که فقط روی متن ترجمه‌های بعدی اعمال می‌شود، نه روی صوت. مدل **TinyTranslate (متعلق به تلگرام)** از این نشانه‌ها برای انتخاب ضمیر و لحن مناسب استفاده می‌کند.
- **تاریخچهٔ ترجمه‌ها:** ۳۰ ترجمهٔ آخر، فقط در حافظهٔ محلی مرورگر (`chrome.storage.local`)، با امکان بازخوانی و پاک‌کردن. با خاموش‌کردن گزینهٔ «ذخیره آخرین ترجمه‌ها» چیزی ذخیره نمی‌شود.
- دکمهٔ **«ترجمه صفحه به …»** برای ترجمهٔ کل زبانهٔ فعلی بر اساس جهت انتخابی.

#### ۲. ترجمهٔ متن انتخاب‌شده در صفحه‌ها

- پس از انتخاب متن (drag یا Shift+کلیدهای جهت‌دار)، دو دکمهٔ کوچک کنار متن ظاهر می‌شود: **ترجمه** (باز کردن کارت ترجمه) و **خوانش** (خواندن متن اصلی انتخاب‌شده با صدا، بدون ترجمه).
- هنگام خواندن متن انتخاب‌شده، متن صفحه دست‌نخورده و ترجمه‌نشده می‌ماند؛ کلمهٔ در حال پخش در همان صفحه هایلایت می‌شود و یک نوار کوچک «در حال خوانش…» با دکمهٔ **توقف** برای قطع پخش نمایش داده می‌شود.
- حالت **«ترجمهٔ فوری انتخاب»** (در تنظیمات): به‌محض انتخاب متن، ترجمه بدون نیاز به کلیک نمایش داده می‌شود.
- کارت ترجمه شامل متن مبدأ، ترجمه، برچسب جهت (مثلاً «فارسی به انگلیسی»)، دکمه‌های کپی/خوانش (با نمایش کلمهٔ در حال پخش و افکت halo) و بستن (`Esc`) است و در مرزهای صفحه (viewport) جابه‌جا می‌شود تا بیرون کادر نماند.
- میان‌بر صفحه‌کلید **`Alt+Shift+Y`** (در مک **`Option+Shift+Y`**) برای ترجمهٔ متن انتخاب‌شده و **`Alt+Shift+R`** (در مک **`Option+Shift+R`**) برای خواندن متن انتخاب‌شده (قابل تغییر در `chrome://extensions/shortcuts` کروم یا `about:addons` ← منوی چرخ‌دنده ⚙ ← **Manage Extension Shortcuts** در فایرفاکس).
- محدودیت طول انتخاب: ۶٬۰۰۰ نویسه (با پیام فارسی مناسب).

#### ۳. منوی راست‌کلیک (Context Menu)

زیرمنوی **TinyTranslate**:

- «ترجمه انتخاب»
- «خوانش متن انتخاب‌شده»
- «ترجمه این صفحه به فارسی»
- «Translate this page to English»
- «بازگردانی متن اصلی صفحه»

#### ۴. ترجمهٔ کل صفحه + بازگردانی

- ترجمهٔ بلوک‌به‌بلوک صفحه (پاراگراف‌ها، عنوان‌ها، آیتم‌های لیست، نقل‌قول‌ها، دکمه‌ها، سلول‌های جدول و …) با نمایش نوار پیشرفت شامل «توقف»، «نمایش متن اصلی» و «بستن».
- **حفظ ساختار صفحه:** تگ‌های قالب‌بندی (`<b>`، `<i>`، `<u>`، `<s>` و لینک‌های `<a>` با همان `href`) در ترجمه باقی می‌مانند؛ تصاویر، آیکون‌ها، `<code>`/`<pre>`، ورودی‌ها و عناصر محافظت‌شده دست‌نخورده می‌مانند.
- **هم‌ترازی جهت صفحه:** هنگام ترجمه به فارسی، کل صفحه (به‌همراه `html` و `body`) و بلوک‌ها و ظرف‌های والد (مثل `main`، `article`، منوها، لیست‌ها و ردیف‌های Flex) راست‌به‌چپ می‌شوند و هنگام ترجمه به انگلیسی چپ‌به‌راست؛ با این حال هر بخشی که متن آن فارسی/انگلیسی نباشد (مثلاً بخش‌های محافظت‌شده یا ترجمه‌نشده) جهت مناسب خود را حفظ می‌کند. جهت اصلی همهٔ عناصر هنگام بازگردانی دقیقاً برمی‌گردد. بلوک‌های کد (`pre`/`code`) در صفحه‌های راست‌به‌چپ همچنان چپ‌به‌راست می‌مانند. متن‌های فارسی ترجمه‌شده در صفحه نیز Justify می‌شوند.
- **آینه‌شدن فاصله‌ها در حالت راست‌به‌چپ:** با تغییر جهت صفحه، ویژگی‌های فیزیکی مثل `margin-left/right`، `padding-left/right`، `left/right`، `border-left/right`، گردی گوشه‌ها، `float`، `clear` و `text-align: left/right` هم برای عناصری که جهتشان عوض شده آینه می‌شوند تا متن روی تصویرهای شناور/مطلق نیفتد و فاصله‌ها در سمت درست بمانند. عناصری که جهت اصلی‌شان حفظ می‌شود (مثلاً بخش انگلیسی ترجمه‌نشده یا کد) دست‌نخورده می‌مانند و با بازگردانی صفحه، استایل درون‌خطی اصلی دقیقاً برمی‌گردد.
- **تلاش دوباره برای بخش‌های ناموفق:** اگر ترجمهٔ یک بخش در دور اول خطا بدهد، پس از پایان مرور همهٔ بخش‌ها یک بار دیگر (به‌صورت خودکار و با نمایش وضعیت «تلاش دوباره» در نوار پیشرفت) برای همان بخش‌ها تلاش می‌شود و فقط خطاهای باقی‌مانده در پیام پایانی شمرده می‌شوند.
- **ترجمهٔ موازی برای سرعت بیشتر:** موتور WASM تک‌رشته‌ای است، بنابراین اکستنشن استخری از چند Worker موازی (حداکثر ۴، بر اساس تعداد هسته‌ها و حافظهٔ دستگاه) نگه می‌دارد و بخش‌های صفحه را هم‌زمان بین آن‌ها پخش می‌کند؛ بخش‌های یکسان و تکراری (مثل چند دکمهٔ «Read more») هم فقط یک بار ترجمه می‌شوند و نتیجه بین‌شان به اشتراک گذاشته می‌شود. چون هزینهٔ اصلی، تولید توکن‌به‌توکن توسط مدل **TinyTranslate (متعلق به تلگرام)** است (نه سربار هر درخواست)، ادغام چند بخش در یک درخواست سرعتی نمی‌دهد و حتی ممکن است کیفیت را کم کند؛ به همین دلیل به‌جای ادغام، درخواست‌ها موازی اجرا می‌شوند.
- **دیدن متن اصلی با نگه‌داشتن موس:** با بردن موس روی هر پاراگراف/بلوک ترجمه‌شده و مکث کوتاه (حدود ۰٫۳ ثانیه)، متن اصلی آن بلوک در یک راهنمای شناور (با جهت و فونت درست زبان مبدأ) نمایش داده می‌شود؛ با خارج‌شدن موس، اسکرول، کلیک یا `Esc` بسته می‌شود و روی چیدمان صفحه اثری ندارد.
- **بازگردانی دقیق:** متن اصلی هر بخش ذخیره می‌شود و با «نمایش متن اصلی» یا گزینهٔ منوی راست‌کلیک، ساختار اولیهٔ صفحه (از جمله ویژگی `dir` عناصر) بایت‌به‌بایت برمی‌گردد.
- ترجمهٔ مجدد یا درخواست جهت دیگر، ابتدا متن اصلی را بازمی‌گرداند و سپس دوباره ترجمه می‌کند؛ بنابراین ترجمهٔ دوباره روی خروجی قبلی انجام نمی‌شود.
- اگر صفحه از قبل به زبان مقصد باشد یا متن قابل ترجمه نداشته باشد، پیام مناسب (فارسی/انگلیسی) نشان داده می‌شود.
- خطاهای شبکه/موتور با پیام‌های فارسی راهنما نمایش داده می‌شوند.

#### ۵. صفحهٔ تنظیمات

- ترجمهٔ فوری انتخاب (on/off)
- نمایش دکمهٔ «ترجمه» کنار متن انتخاب‌شده (on/off)
- تنظیمات متن ترجمه: لحن متن ترجمه، جنسیت گویندهٔ متن و جنسیت مخاطب متن
- تنظیمات صوت (خواندن با دکمه‌های «خوانش»): خوانش خودکار پس از ترجمه (on/off)، اسلایدر سرعت خواندن متن فارسی و اسلایدر سرعت خواندن متن انگلیسی (۰٫۵× تا ۳×، جدا از هم)
- توصیهٔ صدای فارسی در مک: اگر با مک وارد صفحهٔ تنظیمات شوید، صدای سیستمی **«داریوش» (Dariush)** پیشنهاد می‌شود (با دکمهٔ انتخاب سریع) و اگر نصب نباشد، راهنمای نصب آن نمایش داده می‌شود
- انتخاب صدای گوینده برای هر زبان (فارسی و انگلیسی): از میان صداهای نصب‌شدهٔ سیستم یا صداهای مدل چندصدایی **tiny-ava v2** (پریسا، مانا و مایا) — مدل صوتی با یک دکمه از صفحهٔ تنظیمات (حدود ۴۶ مگابایت) دانلود و در Cache Storage ذخیره می‌شود و پس از آن کاملاً آفلاین اجرا می‌شود
- مدل صوتی اختیاری **Cilla Mini** (فقط فارسی، حدود ۱۰۸ مگابایت) در کنار tiny-ava v2: سه صدای فارسی **پریسا**، **زنانه ۱** و **مردانه ۲**؛ با دکمهٔ جداگانه در صفحهٔ تنظیمات دانلود و در Cache Storage نگه‌داری می‌شود و پس از آن کاملاً آفلاین با موتور Phonon (WebAssembly) اجرا می‌شود. واژه‌های انگلیسی داخل متن فارسی (مثل Google یا Claude) در این مدل هم مانند tiny-ava به خط فارسی برگردانده و خوانده می‌شوند و سرعت خوانش بدون تغییر لحن صدا اعمال می‌شود؛ وزن‌های آن با مجوز غیرتجاری CC BY-NC 4.0 است
- خوانش روان و بلافاصله با مدل‌های صوتی (پخش جمله‌به‌جمله به‌محض آماده شدن، پیش‌گرم‌شدن مدل هنگام باز شدن پنجره/تنظیمات) و خواندن درست اعداد، درصدها، اعشار و ساعت به فارسی و انگلیسی
- ذخیرهٔ آخرین ترجمه‌ها (on/off) + پاک‌کردن سابقه
- بازگردانی تنظیمات به حالت اولیه
- نمایش وضعیت موتور آفلاین (آماده / در حال آماده‌سازی / خطا)
- حالت روشن و تاریک (پیروی از تنظیم سیستم‌عامل)

#### ۶. ظاهر

- طراحی راست‌به‌چپ و فارسی، فونت وزیرمتن (چهار وزن ۴۰۰/۵۰۰/۶۰۰/۷۰۰ به‌صورت `woff2` داخل اکستنشن).
- پشتیبانی از `prefers-color-scheme: dark` در پنجرهٔ ترجمه، تنظیمات و رابط تزریقی صفحه‌ها.

### 🧠 مدل و حجم آن

موتور ترجمهٔ TinyTranslate بر پایهٔ مدل متن‌باز **TinyTranslate (متعلق به تلگرام)** است: یک مدل ترجمهٔ عصبی سبک که به WebAssembly کامپایل شده و همهٔ بسته‌های آن داخل اکستنشن قرار دارند. **حجم کل مدل‌های ترجمه تنها حدود ۶۶ مگابایت (۶۶٫۴ MiB) است** و همین حجم کم، ترجمهٔ آفلاین را روی هر دستگاهی ممکن می‌کند.

<p align="center">
  <img src="docs/assets/model-sizes.png" width="88%" alt="نمودار حجم مدل‌های ترجمه TinyTranslate (متعلق به تلگرام): ۶۶٫۴ MiB در ۷ بسته">
</p>

| بسته | نقش | حجم (MiB) | حجم (MB) | سهم |
| --- | --- | ---: | ---: | ---: |
| `core.ttpack` | هستهٔ مشترک (توکنایزر و شبکهٔ ترجمه) | 27.1 | 28.4 | 40.8% |
| `fa.ttpack` | بستهٔ زبان فارسی | 3.9 | 4.1 | 5.9% |
| `fa_in.ttpack` | کدگذار ورودی فارسی | 7.6 | 8.0 | 11.5% |
| `fa_out.ttpack` | کدگشای خروجی فارسی | 8.2 | 8.5 | 12.3% |
| `en.ttpack` | بستهٔ زبان انگلیسی | 3.8 | 4.0 | 5.8% |
| `en_in.ttpack` | کدگذار ورودی انگلیسی | 7.6 | 8.0 | 11.5% |
| `en_out.ttpack` | کدگشای خروجی انگلیسی | 8.2 | 8.5 | 12.3% |
| **مجموع** | **۷ بستهٔ مدل TinyTranslate (متعلق به تلگرام)** | **66.4** | **69.6** | **100%** |

موتور اجرایی (WASM) در مقابل مدل‌ها بسیار کوچک است:

| فایل | نقش | حجم |
| --- | --- | ---: |
| `engine/tinytranslate-relaxed.wasm` | Relaxed SIMD — اولویت اول (روی پردازنده‌های پشتیبانی‌شده حدود ۲ تا ۳ برابر سریع‌تر) | 561 KiB |
| `engine/tinytranslate.wasm` | SIMD128 — جایگزین دوم | 560 KiB |
| `engine/tinytranslate-scalar.wasm` | بدون SIMD — جایگزین آخر | 437 KiB |

**حجم کل پوشهٔ اکستنشن** (بدون مستندات و تست‌ها) حدود **۸۸ مگابایت** است: ۶۶٫۴ مگابایت مدل ترجمه + ۱٫۵ مگابایت موتور WASM + حدود ۱۰٫۸ مگابایت ONNX Runtime برای صوت اختیاری tiny-ava + حدود ۸ مگابایت موتور Phonon و کد Cilla Mini + کد و فونت. بدون بخش صوت، حجم حدود **۶۸ مگابایت** می‌شود.

### 🚀 نصب و اجرا

**در هر Release گیت‌هاب نسخه‌های Chrome و Firefox منتشر می‌شود** (نسخهٔ Safari فعلاً در Release قرار ندارد). فایل مناسب مرورگر خود را از [بخش Releases](https://github.com/h-sirat/tiny-translate-chrome-extension/releases/latest) دانلود کنید:

| مرورگر | فایل Release | وضعیت / روش نصب |
| --- | --- | --- |
| **Chrome / Edge ۱۱۶+** | `tiny-translate-chrome-v<version>.zip` | ✅ پیشنهادی — اکسترکت + `Load unpacked` (پایین) |
| **Firefox ۱۱۵+** | `tiny-translate-firefox-v<version>.xpi` (اگر موجود باشد؛ وگرنه `.zip`) | ✅ پیشنهادی — xpi امضاشده را در فایرفاکس باز و Add کنید (بخش فایرفاکس پایین). اگر فقط zip بود، امضا نشده است. |
| **Safari (macOS، آزمایشی)** | فعلاً در Release قرار ندارد | ⚠️ ساخت محلی با `node scripts/build-safari.mjs --clean --build` — راهنما: [`docs/SAFARI-INSTALL.md`](docs/SAFARI-INSTALL.md) |

#### 🟢 کروم / Edge (Chrome 116+)

**پیش‌نیاز:** Google Chrome نسخهٔ ۱۱۶ یا جدیدتر (یا مرورگرهای سازگار با Manifest V3 مثل Edge).

**دانلود:** فایل `tiny-translate-chrome-v<version>.zip` را از [بخش Releases](https://github.com/h-sirat/tiny-translate-chrome-extension/releases/latest) بگیرید.

1. اکستنشن را در یک پوشهٔ دائمی از حالت فشرده خارج کنید (پوشه‌ای که `manifest.json` در آن است).
2. در کروم به آدرس `chrome://extensions` بروید.
3. کلید **Developer mode** (حالت توسعه‌دهنده) را روشن کنید.
4. روی **Load unpacked** کلیک کنید و پوشهٔ اکستنشن (همین پوشه) را انتخاب کنید.
5. آیکون TinyTranslate را در نوار ابزار پین کنید (از منوی پازل 🧩 کنار نوار آدرس).

پس از نصب، اولین بار که پنجرهٔ ترجمه را باز کنید، موتور آفلاین (WASM و مدل‌های **TinyTranslate (متعلق به تلگرام)**) از داخل خود اکستنشن بارگذاری می‌شود؛ نیازی به اینترنت نیست و حجم مدل‌ها حدود **۶۶ مگابایت** است.

> **نکته:** صفحات وب معمولی، `http://` و `https://` بدون تنظیم اضافه کار می‌کنند. اگر می‌خواهید فایل‌های محلی (`file://`) را هم ترجمه کنید، در `chrome://extensions` → جزئیات TinyTranslate، گزینهٔ **Allow access to file URLs** را روشن کنید.

#### فایرفاکس (Firefox 115 یا جدیدتر)

**نصب از Release گیت‌هاب (کد آماده):** فایل `tiny-translate-firefox-v<version>.xpi` را از Releases دانلود کنید، در فایرفاکس بازش کنید و **Add** را بزنید (نصب دائمی). اگر در Assets فقط فایل `.zip` باشد، یعنی کلیدهای AMO در Secrets تنظیم نشده‌اند و بسته امضاشده نیست؛ در آن صورت یا از نصب موقت `about:debugging` استفاده کنید یا zip را در [addons.mozilla.org](https://addons.mozilla.org/developers/) امضا کنید.

**ساخت از سورس:** نسخهٔ فایرفاکس از `manifest.firefox.json` ساخته می‌شود (بدون مجوز `offscreen`؛ موتور ترجمه و صوت در خود صفحهٔ پس‌زمینه اجرا می‌شوند). برای ساخت پوشهٔ آماده و فایل zip مخصوص AMO:

```bash
node scripts/build-firefox.mjs
```

خروجی، پوشهٔ `dist/firefox/` و فایل `dist/tiny-translate-firefox-v<version>.zip` است.

1. **نصب موقت (توسعه):** در فایرفاکس به `about:debugging#/runtime/this-firefox` بروید، روی **Load Temporary Add-on…** کلیک کنید و `dist/firefox/manifest.json` را انتخاب کنید. با بستن فایرفاکس این نصب از بین می‌رود.
2. **نصب دائمی:** فایل xpi امضاشده (خروجی `web-ext sign` یا Asset همین Release) را در فایرفاکس باز کنید و **Add** را بزنید؛ یا zip ساخته‌شده را در AMO بارگذاری و امضا کنید.

> **نکته:** در فایرفاکس نشانی `chrome://extensions/shortcuts` وجود ندارد؛ میان‌برها را از `about:addons` ← منوی چرخ‌دنده (⚙) ← **Manage Extension Shortcuts** تغییر دهید (دکمهٔ «تغییر میان‌برها» در صفحهٔ تنظیمات نشانی `about:addons` را کپی و مسیر را نشان می‌دهد، چون فایرفاکس اجازهٔ باز کردن مستقیم صفحه‌های `about:` را به اکستنشن نمی‌دهد). صفحه‌های داخلی فایرفاکس (`about:` و `moz-extension://`) قابل ترجمه نیستند.

#### 🍎 نصب و اجرا در سافاری (macOS) — آزمایشی، بدون حساب Apple Developer

> ⚠️ این نسخه فقط ad-hoc امضا شده و notarized نیست؛ Gatekeeper در اولین اجرا هشدار می‌دهد و سافاری افزونه را فقط با حالت توسعه‌دهنده می‌پذیرد. برای کاربران فنی مناسب است؛ در غیر این صورت از نسخهٔ کروم یا فایرفاکس استفاده کنید. راهنمای کامل و عیب‌یابی: [`docs/SAFARI-INSTALL.md`](docs/SAFARI-INSTALL.md) (همین راهنما به‌صورت `INSTALL-SAFARI.md` داخل zip نسخهٔ سافاری هم هست).

**نصب از Release گیت‌هاب:**
1. فایل `tiny-translate-safari-v<version>.zip` را از Releases دانلود و اکسترکت کنید (`TinyTranslate.app` + راهنما).
2. `TinyTranslate.app` را به پوشهٔ **Applications** بکشید.
3. اولین اجرا: در Finder روی برنامه راست‌کلیک → **Open** → دوباره **Open**. اگر پیام «damaged / cannot be verified» دیدید، در Terminal اجرا کنید: `xattr -dr com.apple.quarantine /Applications/TinyTranslate.app` و دوباره برنامه را باز کنید (پنجرهٔ اپ که یک بار باز شد کافی است).
4. در سافاری: **Settings (⌘,) → Advanced** → **Show features for web developer tools** (یا Show Develop menu) را روشن کنید.
5. **Settings → Developer** (یا منوی **Develop**) → **Allow Unsigned Extensions** را روشن کنید. ⚠️ این گزینه بعد از هر بار بستن کامل و باز کردن مجدد سافاری باید **دوباره** روشن شود.
6. **Settings → Extensions** → **TinyTranslate** را فعال کنید و Website access را روی **Allow on Every Website** (یا سایت‌های دلخواه) بگذارید.
7. آیکون را از راست‌کلیک روی نوار ابزار → **Customize Toolbar…** اضافه کنید.

**ساخت از سورس:** نسخهٔ سافاری فقط روی **macOS** پشتیبانی می‌شود (از iOS پشتیبانی نمی‌شود) و از همان کد و بدون وابستگی اضافه، از روی `manifest.safari.json` ساخته می‌شود: مجوز `offscreen` حذف شده، `background.service_worker` به `background.scripts` تبدیل شده (موتور ترجمه و صوت مستقیم در صفحهٔ پس‌زمینه اجرا می‌شود) و CSP با `'wasm-unsafe-eval'` بدون تغییر مانده است. فایل `manifest.json` اصلی همچنان مخصوص کروم است.

**پیش‌نیاز ساخت:** macOS، Xcode (شامل `xcrun safari-web-extension-converter` و `xcodebuild`) و Node.js.

```bash
node scripts/build-safari.mjs            # فقط ساخت dist/safari از manifest.safari.json
node scripts/build-safari.mjs --convert  # + ساخت پروژهٔ Xcode در build/safari-xcode/
node scripts/build-safari.mjs --build    # + کامپایل Release با xcodebuild (امضای ad-hoc)
```

خروجی `--build` برنامه‌ای با امضای ad-hoc («Sign to Run Locally») در `build/safari-derived/Build/Products/Release/TinyTranslate.app` است؛ چون entitlementهای App Sandbox حفظ می‌شوند، Safari افزونه را می‌شناسد. پوشه‌های `dist/` و `build/` در git نادیده گرفته می‌شوند.

**اجرای آزمایشی با Xcode (توسعه):**

1. پروژهٔ Xcode را باز کنید (`build/safari-xcode/TinyTranslate/TinyTranslate.xcodeproj`) و Run بزنید، یا برنامهٔ ساخته‌شده را یک بار اجرا کنید تا سافاری اکستنشن را بشناسد.
2. مراحل ۴ تا ۷ بالا (Allow Unsigned Extensions، فعال‌سازی افزونه و دسترسی وب‌سایت) را انجام دهید.

**توزیع:** انتشار عمومیِ بدون هشدار (بیرون از حالت توسعه) نیاز به امضا، notarization و توزیع از App Store یا Developer ID دارد که مستلزم عضویت در **Apple Developer Program** است. نسخهٔ منتشرشده در GitHub با امضای ad-hoc فقط برای آزمایش است و کاربر باید مراحل بالا را انجام دهد.

**محدودیت‌های نسخهٔ سافاری:**

- فقط macOS؛ نسخهٔ iOS ساخته یا آزمایش نشده است.
- خوانش عصبی (مدل‌های صوتی tiny-ava v2 و Cilla Mini) در سافاری کار نمی‌کند: سافاری پخش صدا از `AudioContext` صفحهٔ پس‌زمینه را مسدود می‌کند (حتی با کلیک کاربر). در سافاری خوانش فقط با صداهای سیستمی انجام می‌شود و بخش دانلود مدل‌های صوتی در تنظیمات پنهان می‌شود.
- سافاری صداهای فارسی نصب‌شده (مثل «داریوش») را در `speechSynthesis.getVoices()` نشان نمی‌دهد؛ بنابراین در فهرست صداهای فارسی فقط «خودکار» وجود دارد و سافاری خودش بهترین صدای سیستمی را انتخاب می‌کند و خوانش فارسی درست انجام می‌شود. به همین دلیل راهنمای «صدای داریوش نصب نیست» در سافاری پنهان شده و متن‌های تنظیمات و پاپ‌آپ برای سافاری جداگانه نوشته شده‌اند.
- صفحهٔ `chrome://extensions/shortcuts` در سافاری وجود ندارد؛ در صفحهٔ تنظیمات، دکمهٔ «تغییر میان‌برها» پنهان می‌شود و یادداشت کوتاهی نمایش داده می‌شود. میان‌برها (`⌥⇧Y` و `⌥⇧R`) در سافاری ۲۶ به بعد از روی manifest ثبت می‌شوند و ممکن است در تنظیمات سافاری قابل ویرایش نباشند.
- `storage.sync` در سافاری مانند `storage.local` عمل می‌کند و بین دستگاه‌ها همگام نمی‌شود.
- زیرمنوهای منوی راست‌کلیک در سافاری پشتیبانی نمی‌شوند؛ ممکن است گزینه‌های TinyTranslate در ریشهٔ منوی راست‌کلیک نمایش داده شوند.
- پخش صدای مدل‌های صوتی عصبی (tiny-ava v2 و Cilla Mini) از طریق `AudioContext` در صفحهٔ پس‌زمینه انجام می‌شود و سافاری آن را مسدود می‌کند؛ به همین دلیل خوانش عصبی در سافاری غیرفعال است و فقط صداهای سیستمی (`speechSynthesis`) در دسترس‌اند.

#### امتحان با صفحه‌های آزمایشی

در پوشهٔ `tests/fixtures` دو صفحهٔ آماده با محتوای ترکیبی فارسی/انگلیسی، لینک، کد، تصویر، لیست و نقل‌قول وجود دارد:

```bash
cd tests/fixtures
python3 -m http.server 8000
```

سپس در کروم باز کنید:

- `http://localhost:8000/page-fa.html` (فارسی → انگلیسی)
- `http://localhost:8000/page-en.html` (انگلیسی → فارسی)

### 🖱️ نحوهٔ استفادهٔ سریع

| کار | روش |
| --- | --- |
| ترجمهٔ متن دلخواه | کلیک روی آیکون اکستنشن → تایپ/چسباندن متن → «ترجمه» یا `Ctrl+Enter` |
| خواندن متن اصلی بدون ترجمه (در پنجره) | کلیک روی آیکون بلندگو کنار کادر «متن مبدأ» → متن داخل کادر با صدا خوانده می‌شود و کلمهٔ در حال پخش هایلایت می‌شود |
| ترجمهٔ متن انتخاب‌شده | انتخاب متن → کلیک روی دکمهٔ شناور «ترجمه» کنار متن (یا `Alt+Shift+Y`؛ در مک `Option+Shift+Y`) |
| خواندن متن انتخاب‌شده (بدون ترجمه) | انتخاب متن → کلیک روی دکمهٔ شناور «خوانش» کنار متن (یا `Alt+Shift+R`؛ در مک `Option+Shift+R`)؛ برای قطع پخش از دکمهٔ «توقف» استفاده کنید |
| ترجمهٔ فوری انتخاب | تنظیمات → «ترجمهٔ فوری انتخاب» را روشن کنید |
| ترجمهٔ کل صفحه | منوی راست‌کلیک → TinyTranslate → ترجمه این صفحه به فارسی/انگلیسی، یا دکمهٔ «ترجمه صفحه» در پنجرهٔ ترجمه |
| بازگردانی صفحه | دکمهٔ «نمایش متن اصلی» روی نوار پایین صفحه یا منوی راست‌کلیک → بازگردانی متن اصلی صفحه |
| تغییر لحن/جنسیت متن و سرعت صوت | آیکون لغزنده‌ها در پنجرهٔ ترجمه یا صفحهٔ تنظیمات |
| تاریخچه | آیکون ساعت در پنجرهٔ ترجمه |
| تنظیمات کامل | آیکون چرخ‌دنده در پنجرهٔ ترجمه |

### 🔐 حریم خصوصی و آفلاین بودن

- **هیچ داده‌ای ارسال نمی‌شود.** مدل‌ها و موتور ترجمه داخل بستهٔ اکستنشن هستند (`models/*.ttpack` و `engine/*.wasm`) و هیچ درخواست شبکه‌ای برای ترجمه انجام نمی‌شود.
- هیچ کد راه دوری بارگذاری نمی‌شود؛ CSP اکستنشن فقط `'self'` و `'wasm-unsafe-eval'` را مجاز می‌کند.
- ترجمه‌ها و تاریخچه فقط در حافظهٔ محلی مرورگر می‌مانند و با پاک‌کردن داده‌های اکستنشن از بین می‌روند.
- حالت پیش‌فرض خواندن صوتی از موتور `speechSynthesis` خود سیستم‌عامل استفاده می‌کند؛ اگر صدای فارسی/انگلیسی روی سیستم نصب باشد آفلاین کار می‌کند. در صورت انتخاب صداهای tiny-ava v2 یا Cilla Mini، مدل صوتی فقط زمانی که کاربر دکمهٔ دانلود را در تنظیمات بزند دریافت و به‌صورت محلی نگه‌داری می‌شود؛ پس از دانلود هیچ درخواست شبکه‌ای برای خواندن صوتی انجام نمی‌شود.

#### چرا این مجوزها لازم است؟

| مجوز | دلیل |
| --- | --- |
| `activeTab` + `host_permissions: <all_urls>` | ترجمهٔ صفحه و نمایش دکمهٔ انتخاب روی هر سایتی که کاربر باز می‌کند |
| `scripting` | تزریق اسکریپت محتوا و CSS فونت وزیرمتن در برگه‌هایی که پیش از نصب اکستنشن باز بوده‌اند، و ترجمهٔ صفحه از داخل پنجرهٔ ترجمه |
| `contextMenus` | افزودن زیرمنوی TinyTranslate به منوی راست‌کلیک |
| `offscreen` | اجرای پایدار موتور WebAssembly در یک سند Offscreen (چون Service Worker کروم به DOM/Worker پایدار دسترسی محدود دارد)؛ فقط کروم — در مانیفست فایرفاکس حذف شده است |
| `storage` | ذخیرهٔ تنظیمات (`storage.sync`) و تاریخچهٔ ۳۰ ترجمهٔ آخر (`storage.local`) |
| `clipboardWrite` | دکمهٔ کپی در پنجرهٔ ترجمه و کارت انتخاب |

### 🏗️ معماری

```mermaid
flowchart LR
  subgraph ui["Extension UI"]
    popup["Popup — text translation"]
    options["Options page"]
    content["Content script — selection & page translation"]
  end
  sw["Service worker — routing, menus, shortcuts, injection"]
  offscreen["Offscreen document — engine pool host"]
  pool["Engine pool (1–4 Web Workers)"]
  worker["engine/worker.js — WASM + model packs"]
  models[("models/*.ttpack — 7 packs · 66.4 MiB")]

  popup -->|"messages (target: bg)"| sw
  options --> sw
  content -->|"blocks to translate"| sw
  sw -->|"messages (target: offscreen)"| offscreen
  offscreen --> pool
  pool --> worker
  worker --> models
  sw -->|"inject CSS + content script"| content
```

1. **Service Worker** پیام‌ها را مسیریابی می‌کند (`target: 'bg'`)، در صورت نیاز سند Offscreen را می‌سازد و اسکریپت محتوا/CSS را در برگه‌ها تزریق می‌کند.
2. **Offscreen Document** استخری از Web Workerهای پایدار (`engine/worker.js`، مدیریت‌شده با `shared/engine-pool.js`) را اجرا می‌کند؛ هر Worker فایل‌های WASM و مدل را با `fetch(chrome.runtime.getURL(...))` از داخل بستهٔ اکستنشن می‌خواند. موتور تک‌رشته‌ای است، پس درخواست‌های هم‌زمان بین Workerها پخش می‌شوند و هر Worker در هر لحظه یک ترجمه اجرا می‌کند؛ استخر به‌صورت تنبل و تا سقف `TT.enginePoolSize()` (بر اساس هسته‌ها/حافظه، حداکثر ۴) ساخته می‌شود.
3. ترجمه با `tinytranslate_translate(..., isHtml, beam, ctrl, ...)` انجام می‌شود. برای صفحه‌ها `isHtml=1` و `beam=1` و برای پنجرهٔ ترجمه `beam=2` استفاده می‌شود. در ترجمهٔ صفحه چند بخش هم‌زمان درخواست می‌شوند و بخش‌های با HTML یکسان در همان کار یک درخواست مشترک دارند.
4. در ترجمهٔ صفحه، عناصر درون‌خطی به HTML ساده با تگ‌های مجاز (`b`، `i`، `u`، `s`، `a`) تبدیل و عناصر اتمی (تصویر، آیکون، کد و …) با نشانگر `<emoji doc-id="ttN">` ماسک می‌شوند؛ خروجی پس از پاک‌سازی (allowlist تگ‌ها و بررسی پروتکل `href`) دوباره در صفحه جای‌گذاری می‌شود.
5. `shared/bidi.js` متن‌های ترکیبی را به قطعه‌های هم‌جهت تقسیم می‌کند و قطعه‌های مخالف جهت غالب را در `<bdi dir="ltr|rtl" lang="en|fa">` قرار می‌دهد تا فاصله‌ها، علامت‌ها و ترتیب خواندن درست بمانند.
6. `shared/layout-mirror.js` پیش از اولین تغییر جهت، مقادیر محاسبه‌شدهٔ فاصله‌ها/آفست‌های فیزیکی همهٔ عناصر را ذخیره می‌کند و بعد فقط برای عناصری که جهت مؤثرشان عوض شده، معادل آینه‌ای (`left↔right`) را به‌صورت استایل درون‌خطی اعمال می‌کند؛ هنگام بازگردانی، استایل اصلی عناصر برمی‌گردد.
7. **فایرفاکس:** فایرفاکس API سند Offscreen را ندارد؛ `manifest.firefox.json` همان اسکریپت‌ها را به‌صورت `background.scripts` (به ترتیب `shared/bidi.js`، `shared/common.js`، `shared/engine-pool.js`، `offscreen/offscreen.js`، `background/service-worker.js`) در صفحهٔ پس‌زمینه بارگذاری می‌کند و `callEngine` به‌جای پیام‌رسانی به Offscreen، مستقیم `TTEngineHost.handle()` را صدا می‌زند. استخر Workerها و `AudioContext` خوانش صوتی در همان صفحهٔ پس‌زمینه (Event Page) قرار دارند.

### 📁 ساختار پروژه

```text
manifest.json                  تنظیمات اکستنشن کروم (MV3)
manifest.firefox.json          تنظیمات نسخهٔ فایرفاکس (MV3؛ background.scripts به‌جای service worker و بدون offscreen)
scripts/build-firefox.mjs      ساخت پوشهٔ آمادهٔ dist/firefox و zip مخصوص AMO (بدون وابستگی، فقط Node)

manifest.json                  تنظیمات اکستنشن (MV3) — مخصوص کروم
manifest.safari.json           تنظیمات نسخهٔ سافاری (background.scripts بدون offscreen)
scripts/build-safari.mjs       ساخت dist/safari، تبدیل به پروژهٔ Xcode و کامپایل با xcodebuild (فقط macOS)
background/service-worker.js   منوها، میان‌برها، مسیریابی پیام‌ها، تزریق CSS فونت و اسکریپت
offscreen/offscreen.{html,js}  میزبان سند Offscreen و ترجمه/صوت (استخر Workerهای موتور)
shared/engine-pool.js         استخر تنبل Workerها برای اجرای موازی ترجمه‌ها (مشترک بین Offscreen و پیش‌نمایش)
engine/worker.js               بارگذاری WASM و بسته‌های مدل و اجرای ترجمه
voice/ava-worker.js            Worker مدل صوتی tiny-ava v2 (G2P فارسی، واژه‌نامهٔ انگلیسی، خواندن اعداد)
voice/cilla/engine.js          موتور مدل صوتی Cilla Mini (بارگذاری از Cache Storage، متن‌سازی فارسی، آماده‌سازی و تغییر سرعت بدون تغییر لحن صدا)
voice/cilla/translit.js        برگردان واژه‌های انگلیسی به خط فارسی برای خوانده‌شدن با Cilla Mini (استفاده از واژه‌نامهٔ tiny-ava در صورت وجود + واژه‌نامه و قواعد داخلی)
voice/cilla/persian.js         نرمال‌سازی متن فارسی Cilla Mini (اعداد، نقطه‌گذاری، تقسیم جمله)
voice/cilla/persian_tables.js  جدول‌های نرمال‌سازی متن فارسی Cilla Mini
voice/cilla/vendor/            runtime Phonon / phonon-tts 0.7.1 (WASM + JS، مجوز MIT/Apache-2.0) برای اجرای آفلاین Cilla Mini
voice/ort/                     ONNX Runtime Web 1.20.1 (wasm) برای اجرای آفلاین مدل صوتی tiny-ava (اختیاری)
engine/tinytranslate-relaxed.wasm  موتور اصلی (Relaxed SIMD، حدود ۵۶۱ کیلوبایت) — اولویت اول
engine/tinytranslate.wasm      نسخهٔ جایگزین (SIMD128، حدود ۵۶۰ کیلوبایت)
engine/tinytranslate-scalar.wasm  نسخهٔ جایگزین بدون SIMD (حدود ۴۳۷ کیلوبایت)
models/*.ttpack                مدل‌های TinyTranslate (متعلق به تلگرام): core، fa/en، fa_in/en_in، fa_out/en_out — حدود ۶۶ مگابایت
shared/bidi.js                 تشخیص زبان و تقسیم‌بندی/رندر متن ترکیبی با <bdi>
shared/layout-mirror.js        آینه‌کردن فاصله‌ها و ویژگی‌های فیزیکی هنگام راست‌به‌چپ/چپ‌به‌راست شدن صفحه
shared/common.js               ثابت‌ها، تنظیمات، تاریخچه، پیام‌رسانی، کپی و گفتار
content/content.js             انتخاب متن و کارت ترجمه، جمع‌آوری/اعمال/بازگردانی ترجمهٔ صفحه
popup/popup.{html,css,js}      پنجرهٔ ترجمه
options/options.{html,css,js}  صفحهٔ تنظیمات
fonts/                         وزیرمتن (۴ وزن woff2) + مجوز OFL
icons/                         آیکون‌های اکستنشن
tests/fixtures/                صفحه‌های آزمایشی ترکیبی فارسی/انگلیسی
tests/mirror-test.html         تست خودکار آینه‌سازی چیدمان
tests/engine-pool-test.html    تست خودکار استخر موتور و پل Offscreen
tests/preview/                 ابزار توسعه برای ساخت صفحه‌های پیش‌نمایش (خارج از اکستنشن)
docs/                          تصاویر و بنر مستندات (بخش README)
LICENSE                        مجوز Apache 2.0 خود پروژه
LICENSE-tinytranslate.txt      مجوز Apache 2.0 موتور TinyTranslate (متعلق به تلگرام)
```

### 🧪 تست‌ها

| تست | نحوهٔ اجرا | چه چیزی را بررسی می‌کند |
| --- | --- | --- |
| `tests/mirror-test.html` | باز کردن با یک سرور محلی (مثلاً `python3 -m http.server`) در کروم | آینه‌شدن درست `margin`/`padding`/`border`/`float`/`left`/`right` و بازگردانی دقیق استایل‌ها هنگام تغییر جهت صفحه |
| `tests/engine-pool-test.html` | همان روش | ساخت تنبل Workerها، اجرای موازی ترجمه‌ها و پل پیام‌رسانی Offscreen (با شبیه‌سازی `chrome.runtime`) |
| `tests/fixtures/page-fa.html` و `page-en.html` | بخش «امتحان با صفحه‌های آزمایشی» | ترجمهٔ کل صفحه، حفظ لینک/کد/تصویر، چیدمان RTL/LTR و بازگردانی |
| `tests/preview/build.mjs` | `node tests/preview/build.mjs` از ریشهٔ پروژه | ساخت چهار صفحهٔ پیش‌نمایش (`preview-popup.html`، `preview-options.html`، `preview-page-fa.html`، `preview-page-en.html`) از روی سورس واقعی؛ همین صفحه‌ها برای تولید تصاویر `docs/screenshots` و `docs/assets` استفاده شده‌اند |
| `scripts/build-firefox.mjs` + `npx --yes web-ext lint -s dist/firefox` | از ریشهٔ پروژه | ساخت بستهٔ فایرفاکس (`dist/firefox` و zip) و بررسی مانیفست و APIها با web-ext lint |

### 📦 انتشار خودکار (GitHub Releases)

ورک‌فلو `.github/workflows/release.yml` با push کردن هر تگ `v*` (هم‌نام با نسخهٔ `manifest.json`، مثلاً `v1.1.1`) اجرا می‌شود، خروجی کروم و فایرفاکس را می‌سازد و به همان Release در GitHub پیوست می‌کند:

| Job | Runner | خروجی | توضیح |
| --- | --- | --- | --- |
| `chrome` | `ubuntu-latest` | `tiny-translate-chrome-v<version>.zip` | اکستنشن unpacked کروم |
| `firefox` | `ubuntu-latest` | `tiny-translate-firefox-v<version>.zip` + در صورت تنظیم کلیدها `...xpi` | اگر Secretهای `WEB_EXT_API_KEY` و `WEB_EXT_API_SECRET` (کلیدهای رایگان AMO) تنظیم شده باشند، با `web-ext sign --channel unlisted` نسخهٔ امضاشدهٔ `.xpi` ساخته و پیوست می‌شود؛ وگرنه فقط zip امضانشده پیوست می‌شود و در لاگ کار هشدار می‌دهد. |

نکات:
- **سافاری (پیوست دستی):** runnerهای macOS در GitHub Actions برای این مخزن چند بار پشت سر هم بدون تخصیص runner لغو شدند؛ به همین دلیل ساخت سافاری از ورک‌فلوی تگ حذف شده است. خروجی سافاری را محلی بسازید و به Release پیوست کنید:
  ```bash
  node scripts/build-safari.mjs --clean --build
  # خروجی: dist/tiny-translate-safari-v<version>.zip (شامل TinyTranslate.app + INSTALL-SAFARI.md)
  ```
  این zip را در صفحهٔ همان Release به بخش Assets بکشید (Drag & Drop). ورک‌فلوی دستی `.github/workflows/safari-release.yml` هم برای زمانی که runner مک در دسترس باشد نگه داشته شده است (Actions ← Safari Release ← Run workflow با تگ Release).
- **کلیدهای AMO (اختیاری اما توصیه‌شده):** از [addons.mozilla.org/developers](https://addons.mozilla.org/developers/) → API Keys بگیرید و در GitHub → Settings → Secrets and variables → Actions با نام‌های `WEB_EXT_API_KEY` و `WEB_EXT_API_SECRET` ذخیره کنید. بدون آن‌ها نسخهٔ فایرفاکس فقط به‌صورت zip امضانشده منتشر می‌شود (نصب موقت با `about:debugging`).
- **سافاری بدون حساب Apple Developer:** خروجی همیشه ad-hoc و آزمایشی است؛ کاربر باید مراحل [`docs/SAFARI-INSTALL.md`](docs/SAFARI-INSTALL.md) را انجام دهد و بعد از هر ری‌استارت سافاری **Allow Unsigned Extensions** را دوباره روشن کند.
- متن توضیحات Release از `.github/release-notes.md` خوانده می‌شود و راهنمای نصب هر سه مرورگر را دارد.

### ⚠️ محدودیت‌ها و نکات

- فقط **فارسی ↔ انگلیسی** پشتیبانی می‌شود؛ متن‌های بدون حرف فارسی/انگلیسی (اعداد محض، سیریلیک، عربیِ بدون حروف مشترک و …) قابل ترجمه نیستند و پیام راهنما نمایش داده می‌شود.
- این یک مدل کوچک روی دستگاه است؛ کیفیت ترجمه برای جمله‌های روزمره و کوتاه خوب است، اما برای متون تخصصی یا بسیار طولانی ممکن است به‌اندازهٔ مدل‌های ابری روان نباشد. ترجمه‌های طولانی چند ثانیه طول می‌کشد (مدل **TinyTranslate (متعلق به تلگرام)** روی CPU اجرا می‌شود).
- سقف طول متن در پنجرهٔ ترجمه ۵٬۰۰۰ نویسه و در انتخاب متن ۶٬۰۰۰ نویسه است.
- صفحه‌های داخلی مرورگر (`chrome://…` در کروم، `about:…` و `moz-extension://…` در فایرفاکس و `safari-web-extension://…` در سافاری)، فروشگاه افزونه‌ها و برخی صفحه‌های محافظت‌شده قابل ترجمه نیستند؛ در این موارد پیام فارسی مناسب نشان داده می‌شود.
- محتوایی که پس از ترجمه به‌صورت پویا به صفحه اضافه شود (مثلاً اسکرول بی‌نهایت) خودکار ترجمه نمی‌شود؛ کافی است دوباره ترجمهٔ صفحه را اجرا کنید.
- سند Offscreen و Workerها بعد از بی‌کاری طولانی ممکن است توسط کروم بسته شوند؛ درخواست بعدی به‌صورت خودکار آن‌ها را دوباره ایجاد و مدل را بارگذاری می‌کند (بار اول چند ثانیه). در فایرفاکس نیز صفحهٔ پس‌زمینه (Event Page) پس از مدتی بی‌کاری تخلیه می‌شود، بنابراین اولین ترجمه پس از یک وقفه مدل را از نو بارگذاری می‌کند. هر Worker استخر نسخهٔ خودش از مدل را در حافظهٔ رم نگه می‌دارد؛ به همین دلیل تعداد Workerها حداکثر ۴ است و روی دستگاه‌های کم‌حافظه (≤ ۴ گیگابایت) به ۲ و (≤ ۲ گیگابایت) به ۱ کاهش می‌یابد.
- در صفحه‌های دارای iframe، ترجمهٔ صفحه از فریم اصلی فعال می‌شود و اسکریپت محتوا در همهٔ فریم‌ها برای انتخاب متن و منوی راست‌کلیک حاضر است.
- مدل‌های صوتی tiny-ava v2 (حدود ۴۶ مگابایت) و Cilla Mini (حدود ۱۰۸ مگابایت) به‌صورت پیش‌فرض همراه اکستنشن نیستند و فقط در صورت دانلود اختیاری فعال می‌شوند. Cilla Mini فقط زبان فارسی را می‌خواند؛ واژه‌های انگلیسی داخل متن فارسی در آن هم مانند tiny-ava به خط فارسی برگردانده و خوانده می‌شوند، اما برای متن‌های کاملاً انگلیسی از tiny-ava (مایا) یا صدای سیستم استفاده کنید.

### 🙏 اعتبارها و مجوزها

- **موتور و مدل:** **TinyTranslate (متعلق به تلگرام)** — کد و مدل متن‌باز از [dkaraush/tinytranslate](https://github.com/dkaraush/tinytranslate) با مجوز Apache License 2.0؛ متن مجوز در `LICENSE-tinytranslate.txt` و فایل‌های مدل در `models/`. (حجم مدل‌ها حدود ۶۶ مگابایت است.)
- **مدل صوتی اختیاری:** [tiny-ava v2](https://github.com/mallahyari/tiny-ava) اثر Mehdi Allahyari / OncillaAI — کد با مجوز Apache 2.0 و وزن‌های مدل با مجوز CC BY 4.0 (فقط پس از دانلود توسط کاربر استفاده می‌شود)؛ ONNX Runtime Web با مجوز MIT.
- **مدل صوتی اختیاری Cilla Mini:** [mehdi-hf/cilla-mini](https://huggingface.co/mehdi-hf/cilla-mini) — وزن‌های مدل با مجوز CC BY-NC 4.0 (فقط استفادهٔ غیرتجاری؛ فقط پس از دانلود توسط کاربر استفاده می‌شود)؛ runtime [Phonon / phonon-tts](https://github.com/gradium-ai/xn-ptts) با مجوز MIT OR Apache-2.0 (فایل‌های مجوز در `voice/cilla/vendor/`).
- **فونت:** [Vazirmatn (وزیرمتن)](https://github.com/rastikerdar/vazirmatn) اثر صابر راستی‌کردار، با مجوز SIL Open Font License 1.1 — متن مجوز در `fonts/OFL.txt`.
- ساخته‌شده با WebAssembly، بدون سرور و بدون ارسال داده.

نسخه: **1.1.1**

<p align="right"><a href="#english">🇬🇧 Continue in English ↓</a></p>

---

<a id="english"></a>

## English

**TinyTranslate** is a Chrome and Firefox extension (Manifest V3) inspired by Google Translate that translates **Persian ↔ English** **entirely on your device, with no internet connection**. The translation engine is the open-source **TinyTranslate model (owned by Telegram)**, compiled to WebAssembly, with all model packs bundled inside the extension. The translation models weigh only about **66 MB** (66.4 MiB) in total — small enough to make true offline translation possible on any machine. Only **Persian → English** and **English → Persian** are supported, and the source language is detected automatically.

The UI and translated text use the **Vazirmatn** font, and mixed Persian/English text (such as `TypeScript`, `Next.js`, numbers, links and parentheses) is rendered with proper directionality and `<bdi>` isolation.

> **Why TinyTranslate?**
> - 🔒 **100% offline & private:** no text ever leaves your device — no server, no API, no internet.
> - 🪶 **Small ≈ 66 MB model:** the **TinyTranslate model (owned by Telegram)** is only 66.4 MiB, shipped as 7 `.ttpack` bundles inside the extension.
> - 🌐 **Persian ↔ English, rendered right:** Vazirmatn typography, `<bdi>` isolation for English words inside Persian (and vice versa), and justified Persian text.
> - 📄 **Full-page translation:** keeps structure and links, mirrors physical spacing for RTL layouts, and restores the original page exactly.
> - 🔊 **Read aloud:** read text without translating it (the source text in the popup or selected text on a page) and read translations aloud with system voices or the optional **tiny-ava v2** / **Cilla Mini** neural voices, with word-by-word highlighting while speaking.

### 📸 Screenshots

<p align="center">
  <img src="docs/screenshots/popup-light.png" width="44%" alt="Translation popup in light mode — Persian to English">
  &nbsp;
  <img src="docs/screenshots/popup-dark.png" width="44%" alt="Translation popup in dark mode — English to Persian">
</p>
<p align="center"><sub><b>Popup:</b> light mode (Persian → English) and dark mode (English → Persian)</sub></p>

<p align="center">
  <img src="docs/screenshots/popup-reading.png" width="44%" alt="Reading a translation aloud in the popup with the spoken word highlighted and a Stop button">
</p>
<p align="center"><sub><b>Reading aloud:</b> the word being spoken (“interested”) glows with a halo and the “Read” button turns into “Stop”</sub></p>

<p align="center">
  <img src="docs/screenshots/popup-history.png" width="34%" alt="Translation history in the popup">
  &nbsp;
  <img src="docs/screenshots/popup-tone.png" width="34%" alt="Tone, gender, reading-speed and voice settings panel">
</p>
<p align="center"><sub><b>Left:</b> last 30 translations &nbsp;·&nbsp; <b>Right:</b> tone &amp; gender, Persian/English reading speed (0.5×–3×) and voice selection</sub></p>

<p align="center">
  <img src="docs/screenshots/selection-card.png" width="78%" alt="Selected-text translation card on a Persian page">
</p>
<p align="center"><sub><b>Selection translation:</b> the translation card on a Persian page, with correct directionality and font</sub></p>

<p align="center">
  <img src="docs/screenshots/selection-read.png" width="78%" alt="Reading selected text on a page without translating it, with the spoken word highlighted and a Stop bar">
</p>
<p align="center"><sub><b>Reading selected text without translating:</b> the page stays in its original language; the word being spoken is highlighted in place and a “Reading…” bar with a Stop button appears</sub></p>

<p align="center">
  <img src="docs/screenshots/page-translate-fa.png" width="48%" alt="A Persian page translated into English">
  &nbsp;
  <img src="docs/screenshots/page-translate-en.png" width="48%" alt="An English page translated into Persian">
</p>
<p align="center"><sub><b>Full-page translation:</b> Persian → English (left) and English → Persian with right-to-left layout, links and formatting preserved (right)</sub></p>

<p align="center">
  <img src="docs/screenshots/options-light.png" width="82%" alt="TinyTranslate options page">
</p>
<p align="center"><sub><b>Options page:</b> selection, voice, tone &amp; gender, history, privacy and about</sub></p>

### ✨ Features

#### 1. Translation popup

- Open it from the toolbar icon (or bind your own shortcut at `chrome://extensions/shortcuts` in Chrome, or in `about:addons` → gear menu ⚙ in Firefox).
- Automatic source-language detection, with manual override when needed.
- Translate with the **Translate** button or `Ctrl+Enter` / `Cmd+Enter`.
- Character counter (Persian digits, 5,000 characters max).
- **Copy**, **Read translation** (system voices or the offline tiny-ava v2 / Cilla Mini voice models), **Clear** and **Swap languages** buttons.
- **Read text without translating:** the speaker button next to the source text box reads the text in the box aloud without translating anything; on pages, the **Read** button (or `Alt+Shift+R`) reads the selected original text aloud without translating it.
- **Word highlighting while speaking:** the word being spoken glows with a halo effect — while reading the translation, the source text, or a selection on the page.
- **Auto-read after translation:** when enabled, the translation is read aloud automatically as soon as it appears, with the same word highlighting.
- **Reading-speed sliders (0.5×–3×):** **Persian** and **English** speeds are configured independently and apply to every passage in that language (source text, translation, and selection read-aloud).
- Output is rendered with correct directionality and `<bdi>` for English words inside Persian (and vice versa); Persian text is **justified**.
- **Tone & gender controls** (`auto / formal / informal / plural` and speaker/listener female or male) affect only the translated text, not speech. The **TinyTranslate model (owned by Telegram)** uses these cues to choose the right pronouns and register.
- **Translation history:** the last 30 translations, stored only in local browser storage (`chrome.storage.local`), with restore and clear. Turning off “Save recent translations” stores nothing.
- A **“Translate page to …”** button to translate the current tab in the selected direction.

#### 2. Selected-text translation on any page

- Select text (drag or Shift+arrow keys) and two small buttons appear next to it: **Translate** (opens the translation card) and **Read** (reads the selected original text aloud, with no translation).
- While reading a selection, the page stays untouched and untranslated; the word being spoken is highlighted in place and a small “Reading…” bar with a **Stop** button appears.
- **Instant selection translation** (in Options): show the translation as soon as text is selected, with no click required.
- The translation card shows the source text, the translation, a direction badge (e.g. “Persian to English”), copy/read buttons (with word highlighting and the halo effect) and a close button (`Esc`); it is clamped to the viewport so it never leaves the screen.
- Keyboard shortcuts: **`Alt+Shift+Y`** (`Option+Shift+Y` on macOS) translates the selection, **`Alt+Shift+R`** (`Option+Shift+R` on macOS) reads it aloud — customizable at `chrome://extensions/shortcuts` in Chrome or **Manage Extension Shortcuts** under the gear menu ⚙ in `about:addons` in Firefox.
- Selection length limit: 6,000 characters (with a clear Persian message).

#### 3. Context menu

Under the **TinyTranslate** submenu:

- “ترجمه انتخاب” (Translate selection)
- “خوانش متن انتخاب‌شده” (Read selection aloud)
- “ترجمه این صفحه به فارسی” (Translate this page to Persian)
- “Translate this page to English”
- “بازگردانی متن اصلی صفحه” (Restore the original page)

#### 4. Full-page translation & restore

- Block-by-block translation (paragraphs, headings, list items, quotes, buttons, table cells, …) with a progress bar offering **Stop**, **Show original** and **Close**.
- **Structure preservation:** inline formatting tags (`<b>`, `<i>`, `<u>`, `<s>` and `<a>` links with the same `href`) are kept in the translation; images, icons, `<code>`/`<pre>`, inputs and protected elements are left untouched.
- **Page direction alignment:** when translating to Persian, the whole page (including `html` and `body`) and its blocks and parent containers (`main`, `article`, menus, lists, flex rows) switch to right-to-left; when translating to English they switch to left-to-right. Any part whose text is neither Persian nor English (protected or untranslated sections) keeps its natural direction, and every element’s original direction is restored exactly. Code blocks (`pre`/`code`) stay left-to-right on RTL pages, and translated Persian text is justified.
- **Mirrored spacing for RTL:** when the page direction flips, physical properties such as `margin-left/right`, `padding-left/right`, `left/right`, `border-left/right`, corner radii, `float`, `clear` and `text-align: left/right` are mirrored for the elements whose direction changed, so text never overlaps floated/absolute images and spacing stays on the correct side. Elements that keep their original direction (e.g. protected English islands or code) are untouched, and the original inline styles are restored exactly when the page is restored.
- **Retry pass for failed blocks:** if a block fails in the first pass, it is retried once automatically after the first sweep (shown as “retrying” in the progress bar); only the remaining errors are counted in the final message.
- **Parallel translation for speed:** the WASM engine is single-threaded, so the extension keeps a pool of concurrent workers (up to 4, scaled by CPU cores and device memory) and spreads page blocks across them. Identical blocks (such as repeated “Read more” buttons) are translated once and the result is shared. Because the real cost is token-by-token generation by the **TinyTranslate model (owned by Telegram)** — not per-request overhead — batching blocks into one request does not make it faster and may even hurt quality, so requests run in parallel instead.
- **Peek at the original:** hovering over any translated block for a moment (~0.3 s) shows its original text in a floating tooltip (with the source language’s direction and font). Moving the mouse away, scrolling, clicking or pressing `Esc` closes it, and it never affects page layout.
- **Exact restore:** the original text of every block is saved; “Show original” or the context-menu item restores the page’s initial structure (including each element’s `dir` attribute) byte-for-byte.
- Translating again or requesting the other direction restores the original text first, so the model never translates its own previous output.
- If the page is already in the target language or has no translatable text, an appropriate message (Persian/English) is shown.
- Engine/network errors are reported with helpful Persian messages.

#### 5. Options page

- Instant selection translation (on/off)
- Show the “Translate” button next to selected text (on/off)
- Translation text settings: translation tone, text speaker gender and text listener gender
- Speech settings (for the Read buttons): auto-read after translation (on/off), Persian reading-speed slider and English reading-speed slider (0.5×–3×, independent)
- Voice per language (Persian and English): system-installed voices or the multilingual **tiny-ava v2** voices (Parisa, Mana and Maya). The voice model is downloaded from the Options page with one button (~46 MB), stored in Cache Storage and then runs fully offline.
- macOS Persian voice tip: when you open the Options page on a Mac, the system voice **“Dariush”** is recommended for Persian (with a one-click select button), and if it is not installed a short guide shows how to install it
- Optional **Cilla Mini** voice model (Persian only, ~108 MB) alongside tiny-ava v2: three Persian voices, **Parisa**, **Female 1** and **Male 2**. It has its own download button on the Options page, is kept in Cache Storage, and then runs fully offline on the Phonon WebAssembly runtime. English words inside Persian text (such as Google or Claude) are transliterated into Persian script and read aloud, just like tiny-ava, and reading speed is applied without changing voice pitch. Its weights are under the non-commercial CC BY-NC 4.0 license.
- Smooth, immediate speech with the neural models (sentence-by-sentence streaming as soon as audio is ready, model warm-up when the popup/options page opens) and correct reading of numbers, percentages, decimals and times in Persian and English
- Save recent translations (on/off) + clear history
- Reset settings to defaults
- Offline engine status (ready / warming up / error)
- Light and dark mode (follows the OS preference)

#### 6. Look & feel

- Right-to-left Persian UI, Vazirmatn font (four weights 400/500/600/700, `woff2`, bundled).
- `prefers-color-scheme: dark` support in the popup, Options page and injected page UI.

### 🧠 Model & size

The TinyTranslate engine is built on the open-source **TinyTranslate model (owned by Telegram)**: a lightweight neural translation model compiled to WebAssembly, with every pack bundled inside the extension. **All translation models together are only about 66 MB (66.4 MiB)**, which is what makes true on-device offline translation practical on any machine.

<p align="center">
  <img src="docs/assets/model-sizes.png" width="88%" alt="Size breakdown of the TinyTranslate model (owned by Telegram): 66.4 MiB across 7 packs">
</p>

| Pack | Role | Size (MiB) | Size (MB) | Share |
| --- | --- | ---: | ---: | ---: |
| `core.ttpack` | Shared core (tokenizer and translation network) | 27.1 | 28.4 | 40.8% |
| `fa.ttpack` | Persian language pack | 3.9 | 4.1 | 5.9% |
| `fa_in.ttpack` | Persian input encoder | 7.6 | 8.0 | 11.5% |
| `fa_out.ttpack` | Persian output decoder | 8.2 | 8.5 | 12.3% |
| `en.ttpack` | English language pack | 3.8 | 4.0 | 5.8% |
| `en_in.ttpack` | English input encoder | 7.6 | 8.0 | 11.5% |
| `en_out.ttpack` | English output decoder | 8.2 | 8.5 | 12.3% |
| **Total** | **7 packs of the TinyTranslate model (owned by Telegram)** | **66.4** | **69.6** | **100%** |

The execution engine (WASM) is tiny compared to the models:

| File | Role | Size |
| --- | --- | ---: |
| `engine/tinytranslate-relaxed.wasm` | Relaxed SIMD — preferred (about 2–3× faster where supported) | 561 KiB |
| `engine/tinytranslate.wasm` | SIMD128 — second choice | 560 KiB |
| `engine/tinytranslate-scalar.wasm` | No SIMD — last-resort fallback | 437 KiB |

**The extension folder** (excluding docs and tests) is about **88 MB**: 66.4 MB of translation models + 1.5 MB of WASM engines + about 10.8 MB of ONNX Runtime for the optional tiny-ava voice + about 8 MB of the Phonon engine and Cilla Mini code + code and fonts. Without the voice parts it is about **68 MB**.

### 🚀 Install & run

**Every GitHub Release ships the Chrome and Firefox builds** (the Safari build is not attached yet). Download the asset for your browser from [Releases](https://github.com/h-sirat/tiny-translate-chrome-extension/releases/latest):

| Browser | Release asset | Status / install |
| --- | --- | --- |
| **Chrome / Edge 116+** | `tiny-translate-chrome-v<version>.zip` | ✅ Recommended — extract + **Load unpacked** (below) |
| **Firefox 115+** | `tiny-translate-firefox-v<version>.xpi` (when present; otherwise `.zip`) | ✅ Recommended — open the signed XPI in Firefox and click **Add** (Firefox section below). A `.zip`-only release is unsigned. |
| **Safari (macOS, experimental)** | Not attached to the release yet | ⚠️ Build locally with `node scripts/build-safari.mjs --clean --build` — guide: [`docs/SAFARI-INSTALL.md`](docs/SAFARI-INSTALL.md) |

#### 🟢 Chrome / Edge (Chrome 116+)

**Requirements:** Google Chrome 116 or newer (or a Manifest V3-compatible browser such as Edge).

**Download:** get `tiny-translate-chrome-v<version>.zip` from the [Releases section](https://github.com/h-sirat/tiny-translate-chrome-extension/releases/latest).

1. Unzip the extension into a permanent folder (the folder containing `manifest.json`).
2. Open `chrome://extensions` in Chrome.
3. Enable **Developer mode**.
4. Click **Load unpacked** and pick the extension folder.
5. Pin the TinyTranslate icon to the toolbar (puzzle-piece menu 🧩 next to the address bar).

The first time you open the popup, the offline engine (WASM and the **TinyTranslate model (owned by Telegram)**, about **66 MB** of model packs) is loaded from inside the extension. No internet connection is needed.

> **Note:** regular `http://` and `https://` pages work out of the box. To translate local `file://` pages as well, open `chrome://extensions` → TinyTranslate details and enable **Allow access to file URLs**.

#### Firefox (Firefox 115 or newer)

**Install from the GitHub Release (ready-made):** download `tiny-translate-firefox-v<version>.xpi` from Releases, open it in Firefox and click **Add** (permanent install). If Assets contain only the `.zip`, the AMO secrets are not configured and the package is unsigned; use the temporary `about:debugging` install or sign the zip on [addons.mozilla.org](https://addons.mozilla.org/developers/).

**Build from source:** the Firefox build is generated from `manifest.firefox.json` (no `offscreen` permission; the engine and read-aloud run in the background page itself). To build the ready-to-load folder and the AMO zip:

```bash
node scripts/build-firefox.mjs
```

This writes `dist/firefox/` and `dist/tiny-translate-firefox-v<version>.zip`.

1. **Temporary install (development):** open `about:debugging#/runtime/this-firefox` in Firefox, click **Load Temporary Add-on…** and pick `dist/firefox/manifest.json`. The extension is removed when Firefox closes.
2. **Permanent install:** open the signed XPI (output of `web-ext sign` or the Release asset) in Firefox and click **Add**, or upload the generated zip to [addons.mozilla.org](https://addons.mozilla.org/developers/) (AMO), get it signed and install the signed build.

> **Note:** Firefox has no `chrome://extensions/shortcuts` page; change shortcuts in `about:addons` → gear menu (⚙) → **Manage Extension Shortcuts** (the “Change shortcuts” button on the Options page copies the `about:addons` address and shows the path, since Firefox does not let extensions open `about:` pages directly). Firefox-internal pages (`about:` and `moz-extension://`) cannot be translated.

#### 🍎 Install & run in Safari (macOS) — experimental, no Apple Developer account

> ⚠️ This build is only ad-hoc signed and not notarized; Gatekeeper warns on first launch and Safari only accepts the extension with developer mode enabled. It is intended for technical users; otherwise use the Chrome or Firefox build. Full guide and troubleshooting: [`docs/SAFARI-INSTALL.md`](docs/SAFARI-INSTALL.md) (also shipped as `INSTALL-SAFARI.md` inside the Safari zip).

**Install from the GitHub Release:**
1. Download and extract `tiny-translate-safari-v<version>.zip` from Releases (`TinyTranslate.app` + guide).
2. Move `TinyTranslate.app` to **Applications**.
3. First launch: right-click the app in Finder → **Open** → **Open** again. If macOS says “damaged / cannot be verified”, run `xattr -dr com.apple.quarantine /Applications/TinyTranslate.app` in Terminal and open the app again (launching it once is enough).
4. In Safari: **Settings (⌘,) → Advanced** → enable **Show features for web developer tools** (or Show Develop menu).
5. **Settings → Developer** (or the **Develop** menu) → enable **Allow Unsigned Extensions**. ⚠️ This must be enabled **again** after every full quit/relaunch of Safari.
6. **Settings → Extensions** → enable **TinyTranslate** and set Website access to **Allow on Every Website** (or chosen sites).
7. Add the toolbar icon via right-click on the toolbar → **Customize Toolbar…**.

**Build from source:** the Safari build targets **macOS only** (iOS is not supported). It uses the same runtime code with no extra dependencies and is driven by `manifest.safari.json`: the `offscreen` permission is dropped, `background.service_worker` is replaced by `background.scripts` (the background page hosts the translation and speech engine itself), and the CSP keeps `'wasm-unsafe-eval'`. The root `manifest.json` stays Chrome-only.

**Build requirements:** macOS, Xcode (for `xcrun safari-web-extension-converter` and `xcodebuild`) and Node.js.

```bash
node scripts/build-safari.mjs            # assemble dist/safari from manifest.safari.json only
node scripts/build-safari.mjs --convert  # + generate the Xcode project in build/safari-xcode/
node scripts/build-safari.mjs --build    # + Release build with xcodebuild (ad-hoc signed)
```

`--build` produces an ad-hoc signed (“Sign to Run Locally”) app at `build/safari-derived/Build/Products/Release/TinyTranslate.app`; because the App Sandbox entitlements are preserved, Safari/pkd registers the extension. `dist/` and `build/` are gitignored.

**Try it locally with Xcode (development):**

1. Open the generated project (`build/safari-xcode/TinyTranslate/TinyTranslate.xcodeproj`) and press Run, or launch the built app once so Safari discovers the extension.
2. Follow steps 4–7 above (Allow Unsigned Extensions, enable the extension and website access).

**Distribution:** a normal warning-free install (outside developer mode) requires code signing, notarization and App Store or Developer ID distribution, which needs an **Apple Developer Program** membership. The ad-hoc signed GitHub release is for testing; users must follow the steps above.

**Safari limitations:**

- macOS only; no iOS build has been made or tested.
- Neural read-aloud (the tiny-ava v2 and Cilla Mini voice models) does not work in Safari: Safari keeps the background page `AudioContext` suspended even after a user click. In Safari, read-aloud uses system voices only and the voice-model download boxes are hidden in Options.
- Safari does not list the installed Persian voices (such as Dariush) in `speechSynthesis.getVoices()`, so the voice list only offers “auto” for Persian; Safari picks the best system voice automatically and Persian read-aloud works. The “Dariush is not installed” tip is therefore hidden in Safari, and the Options/Popup notes are Safari-specific.
- Safari has no `chrome://extensions/shortcuts` page; the Options page hides the “change shortcuts” button and shows a short note instead. The `⌥⇧Y` / `⌥⇧R` commands come from the manifest `commands` key, which Safari supports from version 26, and may not be editable in Safari's settings.
- `storage.sync` behaves like `storage.local` in Safari and does not sync between devices.
- Safari does not support context-menu submenus; the TinyTranslate items may appear at the top level of the right-click menu.
- Neural voices (tiny-ava v2 and Cilla Mini) play through an `AudioContext` in the background page, which Safari suspends; neural read-aloud is therefore disabled in Safari and only system voices (`speechSynthesis`) are available.

#### Try the bundled test pages

`tests/fixtures` contains two ready-made pages with mixed Persian/English content, links, code, images, lists and quotes:

```bash
cd tests/fixtures
python3 -m http.server 8000
```

Then open in Chrome:

- `http://localhost:8000/page-fa.html` (Persian → English)
- `http://localhost:8000/page-en.html` (English → Persian)

### 🖱️ Quick usage

| Task | How |
| --- | --- |
| Translate arbitrary text | Click the extension icon → type/paste text → **Translate** or `Ctrl+Enter` |
| Read source text without translating (popup) | Click the speaker icon next to the source text box → the text in the box is read aloud with word highlighting |
| Translate selected text | Select text → click the floating **Translate** button (or `Alt+Shift+Y`; `Option+Shift+Y` on macOS) |
| Read selected text aloud (without translating) | Select text → click the floating **Read** button (or `Alt+Shift+R`; `Option+Shift+R` on macOS); press **Stop** to cancel |
| Instant selection translation | Options → turn on **Instant selection translation** |
| Translate the whole page | Right-click → TinyTranslate → Translate this page to Persian/English, or the **Translate page** button in the popup |
| Restore the page | **Show original** on the bottom bar, or right-click → TinyTranslate → restore original page |
| Change tone/gender & reading speed | Sliders icon in the popup or the Options page |
| History | Clock icon in the popup |
| Full settings | Gear icon in the popup |

### 🔐 Privacy & offline guarantees

- **No data is ever sent.** Models and the engine live inside the extension package (`models/*.ttpack`, `engine/*.wasm`); translating makes no network requests.
- No remote code is loaded; the extension CSP only allows `'self'` and `'wasm-unsafe-eval'`.
- Translations and history stay in local browser storage and disappear when you clear the extension’s data.
- By default, read-aloud uses the operating system’s `speechSynthesis` engine, which works offline when a Persian/English system voice is installed. If you choose tiny-ava v2 or Cilla Mini voices, the voice model is fetched only when you press its download button in Options and is kept locally; after that, read-aloud makes no network requests.

#### Why these permissions?

| Permission | Reason |
| --- | --- |
| `activeTab` + `host_permissions: <all_urls>` | Translate pages and show the selection buttons on any site you open |
| `scripting` | Inject the content script and Vazirmatn font CSS into tabs opened before installation, and translate the page from the popup |
| `contextMenus` | Add the TinyTranslate submenu to the right-click menu |
| `offscreen` | Keep the WebAssembly engine alive in an Offscreen document (Chrome service workers have limited DOM/Worker access); Chrome only — removed from the Firefox manifest |
| `storage` | Save settings (`storage.sync`) and the last 30 translations (`storage.local`) |
| `clipboardWrite` | Copy buttons in the popup and the selection card |

### 🏗️ Architecture

```mermaid
flowchart LR
  subgraph ui["Extension UI"]
    popup["Popup — text translation"]
    options["Options page"]
    content["Content script — selection & page translation"]
  end
  sw["Service worker — routing, menus, shortcuts, injection"]
  offscreen["Offscreen document — engine pool host"]
  pool["Engine pool (1–4 Web Workers)"]
  worker["engine/worker.js — WASM + model packs"]
  models[("models/*.ttpack — 7 packs · 66.4 MiB")]

  popup -->|"messages (target: bg)"| sw
  options --> sw
  content -->|"blocks to translate"| sw
  sw -->|"messages (target: offscreen)"| offscreen
  offscreen --> pool
  pool --> worker
  worker --> models
  sw -->|"inject CSS + content script"| content
```

1. **Service worker** routes messages (`target: 'bg'`), creates the offscreen document on demand, and injects the content script/CSS into tabs.
2. **Offscreen document** hosts a pool of persistent Web Workers (`engine/worker.js`, managed by `shared/engine-pool.js`). Each worker loads the WASM engine and model packs with `fetch(chrome.runtime.getURL(...))` from inside the extension package. The engine is single-threaded, so concurrent requests are spread across workers (one translation at a time per worker); the pool is created lazily up to `TT.enginePoolSize()` (based on cores/memory, max 4).
3. Translation runs via `tinytranslate_translate(..., isHtml, beam, ctrl, ...)`: pages use `isHtml=1, beam=1`; the popup uses `beam=2`. Page translation requests several blocks concurrently, and identical HTML blocks within a job share one request.
4. For page translation, inline markup is reduced to simple HTML with an allowlist of tags (`b`, `i`, `u`, `s`, `a`), and atomic elements (images, icons, code, …) are masked as `<emoji doc-id="ttN">`. The output is sanitized (tag allowlist and `href` protocol check) before being placed back into the page.
5. `shared/bidi.js` splits mixed-direction text into same-direction runs and wraps runs that oppose the dominant direction in `<bdi dir="ltr|rtl" lang="en|fa">`, keeping spaces, punctuation and reading order correct.
6. `shared/layout-mirror.js` snapshots the computed physical spacing/offsets of all elements before the first direction change, then applies mirrored equivalents (`left↔right`) as inline styles only to elements whose effective direction changed; restoring the page puts the original inline styles back.
7. **Firefox:** Firefox has no offscreen document API, so `manifest.firefox.json` loads the same scripts as `background.scripts` (in order: `shared/bidi.js`, `shared/common.js`, `shared/engine-pool.js`, `offscreen/offscreen.js`, `background/service-worker.js`) in the background page, and `callEngine` calls `TTEngineHost.handle()` directly instead of messaging an offscreen document. The worker pool and the read-aloud `AudioContext` live in that background event page.

### 📁 Project structure

```text
manifest.json                  Extension manifest for Chrome (MV3)
manifest.firefox.json          Firefox manifest (MV3; background.scripts instead of a service worker, no offscreen)
scripts/build-firefox.mjs      Builds dist/firefox and the AMO zip (dependency-free, Node only)

manifest.json                  Extension manifest (MV3) — Chrome
manifest.safari.json           Safari manifest (background.scripts, no offscreen permission)
scripts/build-safari.mjs       Safari build: dist/safari → Xcode project → xcodebuild (macOS only)
background/service-worker.js   Context menus, shortcuts, message routing, font CSS & script injection
offscreen/offscreen.{html,js}  Offscreen document host for translation/speech (engine worker pool)
shared/engine-pool.js         Lazy worker pool for parallel translations (shared by offscreen & preview)
engine/worker.js               Loads WASM + model packs and runs translations
voice/ava-worker.js            tiny-ava v2 voice worker (Persian G2P, English lexicon, number reading)
voice/cilla/engine.js          Cilla Mini voice engine (cache loading, Persian text pieces, audio cleanup and pitch-preserving speed change)
voice/cilla/translit.js        English→Persian-script transliteration for Cilla Mini (reuses the tiny-ava lexicon when cached, plus a built-in dictionary/rules)
voice/cilla/persian.js         Cilla Mini Persian text normalisation (numbers, punctuation, sentence splitting)
voice/cilla/persian_tables.js  Cilla Mini Persian text normalisation tables
voice/cilla/vendor/            Phonon / phonon-tts 0.7.1 runtime (WASM + JS, MIT/Apache-2.0) for offline Cilla Mini speech
voice/ort/                     ONNX Runtime Web 1.20.1 (wasm) for the offline voice (optional)
engine/tinytranslate-relaxed.wasm  Main engine (Relaxed SIMD, ~561 KiB) — first priority
engine/tinytranslate.wasm      Fallback build (SIMD128, ~560 KiB)
engine/tinytranslate-scalar.wasm  No-SIMD fallback build (~437 KiB)
models/*.ttpack                TinyTranslate model (owned by Telegram) packs: core, fa/en, fa_in/en_in, fa_out/en_out — ~66 MB
shared/bidi.js                 Language detection and mixed-direction rendering with <bdi>
shared/layout-mirror.js        Physical spacing/offset mirroring for RTL/LTR page flips
shared/common.js               Constants, settings, history, messaging, clipboard and speech helpers
content/content.js             Selection UI + translation card, page collect/apply/restore
popup/popup.{html,css,js}      Translation popup
options/options.{html,css,js}  Options page
fonts/                         Vazirmatn (4 woff2 weights) + OFL license
icons/                         Extension icons
tests/fixtures/                Mixed Persian/English test pages
tests/mirror-test.html         Automated layout-mirroring test
tests/engine-pool-test.html    Automated engine-pool & offscreen-bridge test
tests/preview/                 Dev-only tool that builds the preview pages (not shipped)
docs/                          README screenshots, banner and size chart
LICENSE                        Apache 2.0 license of this project
LICENSE-tinytranslate.txt      Apache 2.0 license of the TinyTranslate engine (owned by Telegram)
```

### 🧪 Tests

| Test | How to run | What it checks |
| --- | --- | --- |
| `tests/mirror-test.html` | Open in Chrome via a local server (e.g. `python3 -m http.server`) | Correct mirroring of `margin`/`padding`/`border`/`float`/`left`/`right` and exact style restore on page direction flips |
| `tests/engine-pool-test.html` | Same | Lazy worker creation, parallel translations and the offscreen message bridge (with a mocked `chrome.runtime`) |
| `tests/fixtures/page-fa.html`, `page-en.html` | See “Try the bundled test pages” | Full-page translation, link/code/image preservation, RTL/LTR layout and restore |
| `tests/preview/build.mjs` | `node tests/preview/build.mjs` from the project root | Builds four preview pages (`preview-popup.html`, `preview-options.html`, `preview-page-fa.html`, `preview-page-en.html`) from the real sources — these were used to generate `docs/screenshots` and `docs/assets` |
| `scripts/build-firefox.mjs` + `npx --yes web-ext lint -s dist/firefox` | From the project root | Builds the Firefox package (`dist/firefox` and zip) and checks the manifest and APIs with web-ext lint |

### 📦 Automated release (GitHub Releases)

The `.github/workflows/release.yml` workflow runs when a `v*` tag matching the manifest version is pushed (e.g. `v1.1.1`), builds the Chrome and Firefox packages and attaches them to that GitHub Release:

| Job | Runner | Output | Notes |
| --- | --- | --- | --- |
| `chrome` | `ubuntu-latest` | `tiny-translate-chrome-v<version>.zip` | Unpacked Chrome extension |
| `firefox` | `ubuntu-latest` | `tiny-translate-firefox-v<version>.zip` + `...xpi` when configured | With the `WEB_EXT_API_KEY` / `WEB_EXT_API_SECRET` repository secrets (free AMO API keys), `web-ext sign --channel unlisted` produces a signed `.xpi` that is attached too; otherwise the unsigned zip is attached and the job logs a notice. |

Notes:
- **Safari (manual attach):** GitHub-hosted macOS runners repeatedly failed to start for this repository (jobs stayed queued and were cancelled), so the Safari build was removed from the tag workflow. Build and attach the Safari zip locally:
  ```bash
  node scripts/build-safari.mjs --clean --build
  # output: dist/tiny-translate-safari-v<version>.zip (TinyTranslate.app + INSTALL-SAFARI.md)
  ```
  Drag that zip into the Release's Assets section. The manual `.github/workflows/safari-release.yml` workflow is kept for when a macOS runner is available (Actions → Safari Release → Run workflow with the release tag).
- **AMO keys (optional but recommended):** create API keys at [addons.mozilla.org/developers](https://addons.mozilla.org/developers/) and store them as GitHub → Settings → Secrets and variables → Actions secrets named `WEB_EXT_API_KEY` and `WEB_EXT_API_SECRET`. Without them the Firefox build is published as an unsigned zip only (temporary `about:debugging` install).
- **Safari without an Apple Developer account:** the output is always ad-hoc/experimental; users must follow [`docs/SAFARI-INSTALL.md`](docs/SAFARI-INSTALL.md) and re-enable **Allow Unsigned Extensions** after each Safari restart.
- Release notes come from `.github/release-notes.md` and include install instructions for all three browsers.

### ⚠️ Limitations

- Only **Persian ↔ English** is supported. Text with no Persian/English letters (digits only, Cyrillic, Arabic without shared letters, …) is not translatable and shows a guidance message.
- This is a small on-device model: everyday, short sentences translate well, but very long or highly technical text may not be as fluent as large cloud models. Long translations take a few seconds (the **TinyTranslate model (owned by Telegram)** runs on CPU).
- Text limits: 5,000 characters in the popup, 6,000 characters for selection translation.
- Browser-internal pages (`chrome://…` in Chrome, `about:…` and `moz-extension://…` in Firefox, `safari-web-extension://…` in Safari), the Web Store and some protected pages cannot be translated; a clear Persian message is shown instead.
- Content added dynamically after translation (e.g. infinite scroll) is not translated automatically — just run page translation again.
- The offscreen document and its workers may be shut down by Chrome after long idle periods; the next request recreates them and reloads the model automatically (a few seconds on first use). In Firefox the background event page is likewise unloaded after idle, so the first translation after a pause cold-starts the model again. Each pool worker keeps its own copy of the model in RAM, which is why the pool is capped at 4 workers and scaled down on low-memory devices (≤ 4 GB → 2, ≤ 2 GB → 1).
- On pages with iframes, page translation starts from the top frame, while the content script runs in every frame for selection and the context menu.
- The optional tiny-ava v2 (~46 MB) and Cilla Mini (~108 MB) voice models are not bundled and only activate after an explicit download. Cilla Mini speaks Persian only; English words inside Persian text are transliterated into Persian script and read aloud (like tiny-ava), but for fully English text use tiny-ava (Maya) or a system voice.

### 🙏 Credits & licenses

- **Engine & model:** **TinyTranslate (owned by Telegram)** — open-source code and model from [dkaraush/tinytranslate](https://github.com/dkaraush/tinytranslate) under the Apache License 2.0; the license text is in `LICENSE-tinytranslate.txt` and the model files are in `models/`. (The models total about 66 MB.)
- **Optional voice model:** [tiny-ava v2](https://github.com/mallahyari/tiny-ava) by Mehdi Allahyari / OncillaAI — code under Apache 2.0, model weights under CC BY 4.0 (used only after the user downloads them); ONNX Runtime Web under MIT.
- **Optional Cilla Mini voice model:** [mehdi-hf/cilla-mini](https://huggingface.co/mehdi-hf/cilla-mini) — model weights under CC BY-NC 4.0 (non-commercial use only; used only after the user downloads them); runtime [Phonon / phonon-tts](https://github.com/gradium-ai/xn-ptts) under MIT OR Apache-2.0 (license files in `voice/cilla/vendor/`).
- **Font:** [Vazirmatn](https://github.com/rastikerdar/vazirmatn) by Saber Rastikerdar under the SIL Open Font License 1.1 — license text in `fonts/OFL.txt`.
- Built with WebAssembly — no server, no data collection.

Version: **1.1.1**

<p align="right"><a href="#فارسی">↑ بازگشت به فارسی</a></p>
