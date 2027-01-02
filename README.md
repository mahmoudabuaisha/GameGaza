# نعمّرها

لعبة قيادة ثلاثية الأبعاد في المتصفح: معك بكب ومقطورة وعشرة شوارع في قطاع غزة. رحّل الركام، وانقل مواد البناء، وشوف الشارع يقوم أمامك. بالعربية والإنجليزية، وتعمل دون إنترنت بعد أول زيارة.

**العب الآن:** <https://mahmoudabuaisha.github.io/GameGaza/>

> الشوارع من الخريطة الحقيقية، أما المحلات والمخازن والناس فمن خيال اللعبة. لا مشروع إعمار فعلي هنا ولا مكان فعلي للمساعدة.

![بعد العمار](public/hero.jpg)
![قبل العمار](public/hero-before.jpg)
![ترحيل الركام](public/shots/dig.jpg)
![خروفان في المقطورة](public/shots/sheep.jpg)

في المستودع لعبتان تشتركان في المحرك والخرائط والقيادة:

| الرابط | اللعبة |
|---|---|
| `/` | الصفحة الرئيسية، وهي صفحة «نعمّرها» |
| `/nammerha/` | **نعمّرها**، اللعبة الرئيسية |
| `/play/` | **وصلت المعونة**، اللعبة الأولى |

## اللعبة الأولى: «وصلت المعونة»
باسم **بي هيومان**: حمّل المقطورة، سوق دون أن تتلف الحمولة، ووزّع على العائلات حسب بطاقاتها. عشرة خطوط فيها 30 مرحلة و6 مهمات سريعة، وفصل «أيام صعبة»: 6 مهمات عن أزمات موثّقة مع دفتر حقائق بمصادره. المخزن ونقاط التوزيع والعائلات من الخيال، ولا تصلح للوصول إلى مساعدة فعلية. تفاصيل العمل في [PLAN.md](PLAN.md).

![دور الميّ](docs/water.jpg)
![القيادة](docs/drive.jpg)
![التوزيع](docs/serve.jpg)
![طرود العيد](docs/festive.jpg)
![خريطة القطاع](docs/map.jpg)
![قافلة الليل](docs/convoy.jpg)
![الشتا في المواصي](docs/rain.jpg)

## التشغيل

```bash
npm install
npm run dev
```

ثم افتح <http://localhost:5173/>، أو <http://localhost:5173/nammerha/> للعبة مباشرة.

| أمر | الوظيفة |
|---|---|
| `npm run build` | فحص الأنواع وبناء `dist/` |
| `npm run preview` | تشغيل نسخة البناء |
| `npm run test` | اختبارات الفيزياء والحمولة والنقاط والحفظ والمراحل |
| `npm run e2e` | يلعب المرحلة الأولى من الواجهة، ويفحص الكراج والحفظ والدرس ويد التحكم والصوت (بعد `build`) |
| `npm run e2e:lines` | يكمل المهمات الـ42 آليًا. `PART=1/4` يشغّل ربعها |
| `npm run e2e:ui` | كل الشاشات وصفحة التعريف باللغتين: القص والتداخل وحجم أهداف اللمس وaxe، ثم لوحة المفاتيح وفقدان WebGL (مع `npm run dev`) |
| `npm run e2e:offline` | يفتح نسخة البناء تحت مسار فرعي، ثم يطفئ الخادم ويلعب مهمة (بعد `build`) |
| `npm run shots` | يعيد تصوير لقطات صفحة التعريف (مع `npm run dev`) |
| `npm run plan -- shati` | يختار مواقع المخزن والمحطات لمراحل خط ويكتب ملفاتها |
| `npm run map -- shati` | يستخرج خريطة الخط من OpenStreetMap حول مسارات مراحله |

## «نعمّرها»
صاحب مركبة ومقطورة يرجّع القطاع شارعًا شارعًا. ترحّل الركام، وتنقل مواد البناء، والشارع يتعمّر أمامك. عشرة شوارع على الخطوط العشرة، وفي كل شارع أربع طلبيات: ركام، وبناية، وساحة، ومشوار غريب له طبعه (كعكة عرس، حمام يفزع من الزمور، خروفان يغيّران مكانهما). الأرباح تزيّن الشارع وتكبّر الشركة.

حفظها منفصل عن حفظ «وصلت المعونة»، والإعدادات واللغة مشتركة. ملفاتها في `src/build/`: الشوارع والطلبيات في `lines.ts`، والكلام في `text.ts`، والقواعد في `rules.ts`، ومواقع القطع في `streets.json` ويولّدها `node tools/streets.mjs`. اختبار شارع كامل: `LINE=shati npm run e2e:nammerha` مع تشغيل `npm run dev`.

## التحكم

| | كمبيوتر | يد تحكم | جوال |
|---|---|---|---|
| توجيه | الأسهم أو A و D | العصا اليسرى | سهمان |
| بنزين ورجوع | ↑ و ↓ | RT و LT | زر البنزين وزر الرجوع |
| فرامل | Space | A | زر الفرامل |
| زمور، كاميرا، نظرة للخلف | H، C، B | X، Y، LB | أزرار الشاشة |
| إيقاف، رجوع للطريق | Esc، R | Start، Select | قائمة الإيقاف |

الجودة خمسة خيارات: تلقائي، ومنخفضة، ومتوسطة، وعالية، وفائقة. اللعبة تخفّضها وحدها إذا هبط عدد الإطارات.

## الهيكل

```
src/config    الهوية (brand.ts) وأرقام اللعب (balance.ts)
src/core      الصوت، الإدخال، الحفظ، الجودة
src/world     الشوارع، المباني، الأدوات، الناس، الخامات
src/vehicles  الفيزياء والنماذج
src/gameplay  المهمة، الحمولة، التوزيع، السير، النقاط
src/data      المراحل والخرائط والحوار والأصناف
src/ui        الشاشات والأنماط
tools         استخراج OpenStreetMap، الأيقونات، اللقطات، قالب sw.js
```

## إضافة مرحلة

1. أضف وصف المرحلة في `tools/levels.mjs` ثم `npm run plan -- <خط>`، أو اكتب `src/data/levels/<id>.json` بيدك على نمط `shati-1.json`. الإحداثيات بالمتر من `origin` الخريطة: x شرق، z جنوب.
2. لمنطقة جديدة أضف حدودها في `MAPS` داخل `tools/osm.mjs`، وطابعها في `src/data/lines.ts`، ثم شغّل `npm run map -- <خط>`.
3. أضف عنوان المهمة وأسماء المحطات (خيالية) في `src/data/strings.ar.ts` و`strings.en.ts`؛ الاختبارات ترفض أي نص بلا ترجمة. نوع المعونة `aid` والمقطورة المعارة `trailer` من `aid.ts` و`vehicles.ts`.
4. شغّل `npm run test`: يتأكد أن المسار ممكن وأن كل نقطة قابلة للوصول.

## النشر

كل push يمر بالفحص والاختبارات والبناء في `.github/workflows/site.yml`، وما يصل إلى `main` يُنشر على GitHub Pages، ثم يُفتح الرابط المنشور ويُختبر دون شبكة. يلزم مرة واحدة: Settings ثم Pages ثم Source: **GitHub Actions**. المسار الأساسي يُؤخذ من اسم المستودع، فتغيير الاسم لا يحتاج تعديلًا في الكود، بل في الرابط أعلى هذا الملف فقط.

## دفتر الأيام الصعبة

الحقائق في `src/data/diary.ts`، وكل صفحة لها تاريخ ومصدر. لا تُضف رقمًا بلا مصدر منشور، ولا أسماء جهات أو سياسة داخل النص.

## الرخصة

لم تُحدَّد رخصة الكود بعد. اسم بي هيومان وشعارها غير مشمولين بأي رخصة. المصادر في [CREDITS.md](CREDITS.md).

---

## The Aid Has Arrived (وصلت المعونة)

A browser 3D driving game for **Be Human**: load the trailer, drive Gaza's streets without wrecking the cargo, and hand each family the right parcel. Depots, distribution points and families are fictional.

```bash
npm install
npm run dev
```

Then open <http://localhost:5173/play/>. Play it at <https://mahmoudabuaisha.github.io/GameGaza/>. Built with TypeScript, Vite and three.js; models and sounds are generated in code, over CC0 photo textures and skies and a Copernicus Sentinel satellite map. Street geometry © OpenStreetMap contributors (ODbL). Ten lines from Rimal to the Mawasi tents are playable: 30 levels, 6 quick missions and 6 "hard days" missions about documented hardships (each with a dated source), with rain, night, mud, closed roads and convoys. Plays with keyboard, touch or a gamepad. The interface is in Arabic and English, and the game is an installable PWA that works offline after the first visit. The roadmap is in [PLAN.md](PLAN.md). No code license has been chosen yet, and the Be Human name and logo are not covered by any.
