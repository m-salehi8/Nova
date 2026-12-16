// Offline tools are deterministic. Embedded workspaces use only their supplied profiles.
function validMemberName(name) {
    return typeof name === 'string' && /^[\p{L}\p{M}\p{N} ‌-]{1,14}$/u.test(name) && name.trim() !== '';
}

function studioLibrary(seats) {
    const fa = (n) => n.toLocaleString('fa-IR', { maximumFractionDigits: 3 });
    const subject = (s) => s.split(/[:：]/).slice(1).join(':').trim() || s;
    const group = (id, title, subtitle, tasks, slot) => {
        const tools = tasks.map(([name, label, desc]) => ({ name: id + '.' + name, label, desc }));
        const quickPrompts = tasks.map(([, label, , keywords, prompt, compute], i) => ({
            tool: tools[i].name, label, prompt, keywords, compute,
            validate: (text) => {
                const name = tools[i].name;
                if (name === 'planning.list' && !text.replace(/[,،\s]/g, '')) return 'موارد چک‌لیست را با ویرگول جدا کن.';
                if (id !== 'analysis') return '';
                const values = numbers(text);
                if (name === 'analysis.change' && (values.length !== 2 || !values[0])) {
                    return 'برای تحلیل، دو عدد با فاصله وارد کن. عدد اول نباید صفر باشد.';
                }
                return !values.length || !values.every(Number.isFinite) ? 'برای تحلیل، عددها را با فاصله بنویس.' : '';
            },
            reply: 'برای دیدن خروجی، ابزار را دوباره اجرا کن. متن درخواست ذخیره نمی‌شود.',
        }));
        return { ...seats[slot], slot, id, title, name: title, subtitle, initials: title.slice(0, 2),
            initialRuns: 0, initialLatency: 0, tools, quickPrompts };
    };
    return [
        group('research', 'پژوهش', 'پرسش‌های مصاحبه و ارزیابی منابع', [
            ['interview', 'پرسش‌های مصاحبه', 'موضوع را بعد از دو نقطه بنویس.', 'پژوهش مصاحبه تحقیق', 'مصاحبه: خرید آنلاین',
                (s) => 'مصاحبه دربارهٔ ' + subject(s) + '\n۱. آخرین بار چه اتفاقی افتاد؟\n۲. سخت‌ترین بخش چه بود؟\n۳. برای حلش چه راه‌هایی را امتحان کردی؟'],
            ['source', 'ارزیابی منبع', 'چک‌لیست بررسی اعتبار یک منبع', 'منبع اعتبار منابع', 'ارزیابی منبع: مقاله',
                (s) => 'بررسی «' + subject(s) + '»\n□ نویسنده و تاریخ انتشار مشخص است؟\n□ دادهٔ اصلی در دسترس است؟\n□ منبع مستقلی نتیجه را تأیید می‌کند؟'],
        ], 0),
        group('analysis', 'تحلیل', 'محاسبهٔ مجموع، میانگین و درصد تغییر', [
            ['stats', 'تحلیل عددها', 'عددها را با فاصله جدا کن.', 'عدد اعداد میانگین مجموع تحلیل', 'میانگین ۱۲ ۱۸ ۳۰',
                (s) => {
                    const a = numbers(s);
                    if (!a.length) return 'عددها را با فاصله بنویس، مثلاً «میانگین ۱۲ ۱۸ ۳۰».';
                    const sum = a.reduce((x, y) => x + y, 0);
                    return 'تعداد ' + fa(a.length) + ' · مجموع ' + fa(sum) + ' · میانگین ' + fa(sum / a.length);
                }],
            ['change', 'درصد تغییر', 'مقدار قبلی و جدید را وارد کن.', 'درصد تغییر رشد', 'درصد تغییر ۸۰ به ۱۲۰',
                (s) => {
                    const [a, b, extra] = numbers(s);
                    return a && b !== undefined && extra === undefined
                        ? 'تغییر نسبت به مقدار اولیه ' + fa(100 * (b - a) / Math.abs(a)) + '٪'
                        : 'دو مقدار لازم دارم. مقدار اول نباید صفر باشد.';
                }],
        ], 1),
        group('planning', 'برنامه‌ریزی', 'تقسیم زمان و ساخت چک‌لیست', [
            ['week', 'برنامهٔ هفتگی', 'الگوی پنج روز کاری برای یک هدف', 'هفته هفتگی برنامه', 'برنامه هفتگی: ساخت نمونهٔ اولیه',
                (s) => 'هدف هفته · ' + subject(s) + '\nشنبه · تعیین خروجی\nیکشنبه · آماده‌سازی منابع\nدوشنبه · ساخت نسخهٔ اول\nسه‌شنبه · دریافت بازخورد\nچهارشنبه · اصلاح و تحویل'],
            ['list', 'ساخت چک‌لیست', 'کارها را با ویرگول جدا کن.', 'لیست فهرست چک‌لیست', 'چک‌لیست: تحقیق، طراحی، آزمون',
                (s) => subject(s).split(/[,،]/).map((x) => x.trim()).filter(Boolean).map((x) => '□ ' + x).join('\n')],
        ], 2),
        group('design', 'طراحی', 'رنگ و ایده برای هویت بصری', [
            ['palette', 'پالت رنگ پروژه', 'از نام پروژه سه رنگ هماهنگ بساز.', 'رنگ پالت طراحی', 'پالت رنگ: نوا',
                (s) => {
                    const hue = Array.from(subject(s)).reduce((h, c) => (h * 31 + c.codePointAt(0)) % 360, 0);
                    return ['اصلی', 'مکمل', 'زمینه'].map((label, i) =>
                        label + '   hsl(' + ((hue + [0, 155, 20][i]) % 360) + ' 68% ' + [48, 62, 95][i] + '%)').join('\n');
                }],
            ['brief', 'بریف طراحی', 'قالب تعریف پروژه', 'بریف هویت', 'بریف طراحی: صفحهٔ اصلی',
                (s) => 'پروژه · ' + subject(s) + '\nمخاطب اصلی …\nپیام کلیدی …\nحس و لحن …\nخروجی و ابعاد …\nموعد تحویل …'],
        ], 3),
        group('writing', 'نگارش', 'ساختار مقاله و سنجش طول متن', [
            ['outline', 'طرح کلی مقاله', 'موضوع مقاله را بعد از دو نقطه وارد کن.', 'مقاله نوشتن نگارش', 'طرح مقاله: یادگیری مهارت تازه',
                (s) => 'طرح پیشنهادی برای «' + subject(s) + '»\n۱. با یک تجربهٔ واقعی شروع کن.\n۲. مسئله را در یک جمله توضیح بده.\n۳. دو رویکرد را با شواهد مقایسه کن.\n۴. یک قدم عملی به خواننده پیشنهاد بده.'],
            ['count', 'شمارش واژه‌ها', 'متن را بعد از دو نقطه بنویس.', 'تعداد کلمه واژه شمارش', 'شمارش: سلام به دنیای نوا',
                (s) => fa(subject(s).match(/[\p{L}\p{N}]+(?:‌[\p{L}\p{N}]+)*/gu)?.length || 0) + ' واژه'],
        ], 4),
    ];

    function numbers(text) {
        const latin = text.replace(/[۰-۹٠-٩]/g, (c) => String(c.charCodeAt(0) % 16)).replaceAll('٫', '.').replaceAll('٬', '');
        return (latin.match(/[+-]?(?:\d+\.?\d*|\.\d+)/g) || []).map(Number);
    }
}
