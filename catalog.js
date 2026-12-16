    const STORAGE_KEY = 'org_office_gamification_v1';

    const COMPANY_OFFERS = [
      {
        id: 'cafe-breakfast',
        category: 'food',
        title: 'بن صبحانه و قهوه تخصصی کافه سازمان',
        desc: 'یک وعده صبحانه ویژه یا لاته دست‌ساز در کافی‌شاپ مجموعه بدون کسر از کیف پول.',
        cost: 150,
        tag: 'محبوب‌ترین',
        accent: 'from-amber-400 to-orange-500',
        badge: 'کافه و رستوران'
      },
      {
        id: 'chef-lunch',
        category: 'food',
        title: 'کوپن ناهار ویژه سرآشپز (۲ وعده)',
        desc: 'دو وعده غذای ویژه منوی VIP سامانه غذا با ۱۰۰٪ یارانه سازمانی.',
        cost: 240,
        tag: 'پیشنهاد روز',
        accent: 'from-emerald-400 to-teal-500',
        badge: 'کافه و رستوران'
      },
      {
        id: 'book-voucher',
        category: 'growth',
        title: 'کارت هدیه ۳۰۰ هزار تومانی کتاب و آموزش',
        desc: 'قابل استفاده برای خرید کتاب فنی، دوره آنلاین یا اشتراک ابزارهای یادگیری.',
        cost: 350,
        tag: 'رشد فردی',
        accent: 'from-sky-400 to-indigo-500',
        badge: 'آموزش و ورزش'
      },
      {
        id: 'gym-pass',
        category: 'growth',
        title: 'بن تخفیف ۵۰٪ مجموعه ورزشی و استخر',
        desc: 'اعتبار یک‌ماهه استفاده از استخر، سونا و باشگاه ورزشی طرف قرارداد.',
        cost: 420,
        tag: 'سلامت',
        accent: 'from-cyan-400 to-blue-500',
        badge: 'آموزش و ورزش'
      },
      {
        id: 'remote-day',
        category: 'leave',
        title: 'مجوز ۱ روز دورکاری شناور اضافی',
        desc: 'درخواست خودکار به کارتابل پرتال بدون نیاز به کسر از سقف مرخصی ماهانه.',
        cost: 500,
        tag: 'انعطاف کاری',
        accent: 'from-violet-400 to-purple-500',
        badge: 'مرخصی و زمان'
      },
      {
        id: 'vip-parking',
        category: 'vip',
        title: 'جایگاه پارک VIP سرپوشیده (۱ ماه)',
        desc: 'رزرو پارکینگ طبقه اول نزدیک ورودی اصلی برای یک ماه تقویمی.',
        cost: 650,
        tag: 'محدود',
        accent: 'from-rose-400 to-pink-500',
        badge: 'امکانات ویژه'
      },
      {
        id: 'bonus-leave',
        category: 'leave',
        title: '۱ روز مرخصی تشویقی با حقوق',
        desc: 'افزوده شدن یک روز به مانده مرخصی استحقاقی شما در سامانه منابع انسانی.',
        cost: 950,
        tag: 'پاداش طلایی',
        accent: 'from-amber-300 to-yellow-500',
        badge: 'مرخصی و زمان'
      },
      {
        id: 'desk-gear',
        category: 'vip',
        title: 'بسته ارتقای میز کار (کیبورد/هدست)',
        desc: 'بودجه تجهیز ارگونومیک ایستگاه کاری شما با هماهنگی واحد پشتیبانی.',
        cost: 1400,
        tag: 'VIP سازمانی',
        accent: 'from-fuchsia-400 to-rose-500',
        badge: 'امکانات ویژه'
      }
    ];

    const QUEST_DEFINITIONS = [
      { id: 'q_pargar', title: 'تنظیم یا خلاصه‌سازی یک نامه در پرگار', reward: 30 },
      { id: 'q_didehban', title: 'گرفتن گزارش یا پایش داده در دیده‌بان', reward: 25 },
      { id: 'q_hitl', title: 'تأیید یک عملیات حساس (HITL)', reward: 40 },
      { id: 'q_scenario', title: 'اجرای کامل چرخه یکپارچه سازمان', reward: 80 }
    ];

    function loadGameState() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          return {
            coins: typeof parsed.coins === 'number' ? parsed.coins : 180,
            xp: typeof parsed.xp === 'number' ? parsed.xp : 140,
            completedQuests: Array.isArray(parsed.completedQuests) ? parsed.completedQuests : [],
            redeemed: Array.isArray(parsed.redeemed) ? parsed.redeemed : []
          };
        }
      } catch {}
      return { coins: 180, xp: 140, completedQuests: [], redeemed: [] };
    }

    let gameState = loadGameState();
    function saveGameState() {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(gameState)); } catch {}
    }

    function getLevelInfo(xp) {
      const level = Math.floor(xp / 250) + 1;
      const pct = Math.round(((xp % 250) / 250) * 100);
      const ranks = ['همکار تازه‌وارد', 'کاربر پیشرو', 'متخصص هوشمند', 'هماهنگ‌کننده ارشد', 'معمار سازمان'];
      return { level, pct, rank: ranks[Math.min(level - 1, ranks.length - 1)] };
    }

    // =========================================================================
    // 2. ORG SYSTEMS & HOLOGRAPHIC ISLAND CONFIGS (NO HUMANOID DOLLS)
    //    5 spatial islands arranged symmetrically around Central Nexus (0,0,0)
    // =========================================================================
    const SYSTEM_CONFIGS = [
      {
        id: 'pargar',
        name: 'دستیار پرگار',
        shortTitle: 'پرگار • نامه‌نگاری',
        subtitle: 'پلتفرم مکاتبات اداری، ارجاعات و خلاصه‌سازی اسناد',
        initials: 'پر',
        accentHex: '#38bdf8',
        accentColor: 0x38bdf8,
        avatarBg: 'bg-gradient-to-br from-sky-400 to-blue-600',
        pillStyle: 'bg-sky-400/15 text-sky-300 border-sky-400/30',
        islandPos: [-4.55, 0, 0.25],
        initialRuns: 48,
        initialLatency: 310,
        quickPrompts: [
          {
            label: 'پیش‌نویس پاسخ استعلام',
            reward: 25,
            questId: 'q_pargar',
            prompt: 'پیش‌نویس نامه رسمی پاسخ به استعلام واحد مالی را آماده کن.',
            tool: 'pargar.draft_letter',
            writes: true,
            handoffTo: 'portal',
            handoffMsg: 'ارسال پیش‌نویس نامه به کارتابل پرتال',
            reply: 'پیش‌نویس نامه رسمی آماده و به کارتابل پرتال ارجاع داده شد.',
            richCard: {
              type: 'letter',
              title: 'پیش‌نویس نامه #PRG-1405-882',
              meta: 'از: معاونت فناوری • به: امور مالی',
              body: 'احتراماً، عطف به استعلام شماره ۴۴۱۲، گزارش تطبیق بودجه سه‌ماهه به پیوست تقدیم می‌گردد.'
            },
            preview: {
              title: 'ثبت پیش‌نویس نامه اداری در پرگار',
              desc: 'نامه آماده ثبت در دبیرخانه و ارجاع به کارتابل امور مالی است.',
              rows: [
                ['موضوع', 'پاسخ استعلام تخصیص بودجه'],
                ['گیرنده', 'مدیریت امور مالی و پشتیبانی'],
                ['پاداش تکمیل', '+۲۵ سکه (+۲۰ سکه تأیید HITL)']
              ]
            }
          },
          {
            label: 'خلاصه‌سازی قرارداد و پیوست‌ها',
            reward: 20,
            questId: 'q_pargar',
            prompt: 'نامه قرارداد شماره ۲۱۴ و پیوست‌هایش را خلاصه کن و بندهای ریسک را درآور.',
            tool: 'cn.contract_summary',
            writes: false,
            reply: 'استخراج بندهای کلیدی و مغایرت‌های زمانی قرارداد ۲۱۴ با موفقیت انجام شد.',
            richCard: {
              type: 'kv',
              title: 'خلاصه هوشمند قرارداد #۲۱۴',
              items: [
                ['مبلغ کل', '۴.۲ میلیارد ریال'],
                ['زمان تحویل', '۲ فاز (۳۰ و ۶۰ روزه)'],
                ['هشدار ریسک', 'عدم تطابق تاریخ الحاقیه با پیوست ب']
              ]
            }
          },
          {
            label: 'پیشنهاد مسیر ارجاع با آمار دیده‌بان',
            reward: 25,
            questId: 'q_pargar',
            prompt: 'این مکاتبه به کدام واحد برود و چه آماری ضمیمه‌اش شود؟',
            tool: 'pargar.suggest_referral',
            writes: false,
            handoffTo: 'didehban',
            handoffMsg: 'استعلام آمار عملکرد از دیده‌بان',
            reply: 'مسیر ارجاع موازی به واحد حقوقی و دریافت جدول عملکرد از دیده‌بان تنظیم شد.'
          }
        ],
        tools: [
          { name: 'pargar.draft_letter', label: 'نگارش پیش‌نویس نامه رسمی', writes: true, desc: 'تولید متن اداری با قالب سازمانی و پیش‌نمایش تأیید قبل از ثبت.' },
          { name: 'cn.contract_summary', label: 'خلاصه‌سازی قرارداد و پیوست', writes: false, desc: 'استخراج مبالغ، تعهدات و ریسک‌های متنی از اسناد.' },
          { name: 'pargar.suggest_referral', label: 'پیشنهاد هوشمند ارجاع', writes: false, desc: 'انتخاب واحد مسئول بر اساس سابقه مکاتبات.' }
        ]
      },
      {
        id: 'didehban',
        name: 'دستیار دیده‌بان',
        shortTitle: 'دیده‌بان • تحلیل داده',
        subtitle: 'پلتفرم گزارش‌ساز SQL امن، پایش KPI و کشف ناهنجاری',
        initials: 'دب',
        accentHex: '#818cf8',
        accentColor: 0x818cf8,
        avatarBg: 'bg-gradient-to-br from-indigo-400 to-violet-600',
        pillStyle: 'bg-indigo-400/15 text-indigo-300 border-indigo-400/30',
        islandPos: [0.35, 0, -4.55],
        initialRuns: 73,
        initialLatency: 390,
        quickPrompts: [
          {
            label: 'تحلیل انحراف بودجه واحدها',
            reward: 25,
            questId: 'q_didehban',
            prompt: 'انحراف بودجه واحدها در این ماه را تحلیل کن.',
            tool: 'didehban.run_sql_report',
            writes: false,
            reply: 'کوئری امن روی دیتامارت مالی اجرا شد. میانگین تحقق بودجه ۹۱.۴٪ ثبت شده است.',
            richCard: {
              type: 'bars',
              title: 'مصرف بودجه واحدها (درصد تحقق)',
              bars: [
                { name: 'زیرساخت ابری', pct: 114, tone: 'bg-rose-400' },
                { name: 'تدارکات و پشتیبانی', pct: 96, tone: 'bg-amber-400' },
                { name: 'فناوری و توسعه', pct: 84, tone: 'bg-indigo-400' }
              ]
            }
          },
          {
            label: 'پایش ناهنجاری تردد و غذا',
            reward: 25,
            questId: 'q_didehban',
            prompt: 'ناهنجاری‌های هم‌زمانی مرخصی و رزرو غذا را بررسی کن.',
            tool: 'didehban.anomaly_scan',
            writes: false,
            handoffTo: 'hr',
            handoffMsg: 'ارسال گزارش ناهنجاری به منابع انسانی',
            reply: '۱۴ مورد هم‌زمانی مرخصی و رزرو فعال در سه‌شنبه شناسایی و به بخش منابع انسانی ارسال شد.'
          },
          {
            label: 'انتشار بسته تحلیلی به پرگار',
            reward: 30,
            questId: 'q_didehban',
            prompt: 'خروجی شاخص‌های کلیدی را برای ضمیمه نامه در پرگار آماده کن.',
            tool: 'didehban.export_brief',
            writes: true,
            handoffTo: 'pargar',
            handoffMsg: 'ارسال جدول آمار به پرگار',
            reply: 'بسته داده با فرمت رسمی صادر و در اختیار دستیار پرگار قرار گرفت.',
            preview: {
              title: 'انتشار بسته آمار از دیده‌بان به پرگار',
              desc: 'گزارش تأییدشده برای پیوست نامه رسمی ارسال می‌شود.',
              rows: [
                ['منبع داده', 'دیتامارت مالی + تردد'],
                ['بازه', 'آذر ۱۴۰۵ (به‌روزرسانی زنده)'],
                ['مقصد', 'پیش‌نویس نامه در پرگار']
              ]
            }
          }
        ],
        tools: [
          { name: 'didehban.run_sql_report', label: 'گزارش‌ساز SQL امن (Read-Only)', writes: false, desc: 'تبدیل سؤال فارسی به کوئری کنترل‌شده بدون دسترسی تغییر.' },
          { name: 'didehban.anomaly_scan', label: 'کشف ناهنجاری شاخص‌ها', writes: false, desc: 'تشخیص رفتارهای غیرعادی و نقاط پرت در داده‌های سازمانی.' },
          { name: 'didehban.export_brief', label: 'انتشار گزارش بین‌سامانه‌ای', writes: true, desc: 'ارسال بسته داده رسمی به پرگار یا کارتابل.' }
        ]
      },
      {
        id: 'hr',
        name: 'دستیار منابع انسانی',
        shortTitle: 'منابع انسانی • HR',
        subtitle: 'مساعده، مرخصی، کارکرد و رفاهی کارکنان',
        initials: 'ما',
        accentHex: '#34d399',
        accentColor: 0x34d399,
        avatarBg: 'bg-gradient-to-br from-emerald-400 to-teal-600',
        pillStyle: 'bg-emerald-400/15 text-emerald-300 border-emerald-400/30',
        islandPos: [-4.35, 0, 4.35],
        initialRuns: 64,
        initialLatency: 245,
        quickPrompts: [
          {
            label: 'محاسبه سقف مساعده',
            reward: 20,
            prompt: 'سقف مساعده قابل دریافت و اقساط من را محاسبه کن.',
            tool: 'hr.assess_advance',
            writes: false,
            reply: 'محاسبه طبق آیین‌نامه رفاهی و وضعیت بدهی فعلی شما انجام شد:',
            richCard: {
              type: 'kv',
              title: 'برآورد سقف مساعده پرسنلی',
              items: [
                ['سقف مجاز', '۲۵۰,۰۰۰,۰۰۰ ریال'],
                ['بازپرداخت', '۱۰ قسط ماهی ۲۵ میلیون ریال'],
                ['وضعیت ضامن', 'تأییدشده (سابقه بالای ۳ سال)']
              ]
            }
          },
          {
            label: 'رزرو هوشمند غذای هفته',
            reward: 25,
            prompt: 'برای روزهای حضورم در هفته آینده ناهار رزرو کن.',
            tool: 'food.propose_reserve',
            writes: true,
            reply: 'رزرو ۳ وعده حضور با اعمال یارانه ماهانه در سامانه غذا ثبت شد.',
            preview: {
              title: 'تأیید رزرو غذای هفتگی',
              desc: 'رزرو با اعمال سقف یارانه کارکنان روی روزهای حضور شما:',
              rows: [
                ['شنبه / دوشنبه', 'چلوکباب کوبیده • زرشک‌پلو با مرغ'],
                ['چهارشنبه', 'خورش قیمه بادمجان'],
                ['سهم پرسنل', '۴۸۰,۰۰۰ ریال (کیف پول غذا)']
              ]
            }
          },
          {
            label: 'ثبت مرخصی ساعتی در پرتال',
            reward: 30,
            prompt: 'درخواست مرخصی ساعتی فردا صبح را به کارتابل مدیر بفرست.',
            tool: 'hr.submit_leave_to_abpm',
            writes: true,
            handoffTo: 'portal',
            handoffMsg: 'ارسال فرم مرخصی به کارتابل پرتال',
            reply: 'فرم مرخصی ساعتی فردا (۰۹:۰۰ تا ۱۲:۰۰) با موفقیت به کارتابل پرتال ارسال شد.',
            preview: {
              title: 'شروع فرآیند مرخصی در پرتال',
              desc: 'اطلاعات پرسنلی تکمیل و آماده ارجاع به سرپرست واحد است.',
              rows: [
                ['نوع درخواست', 'مرخصی ساعتی استحقاقی'],
                ['بازه زمانی', 'فردا ساعت ۰۹:۰۰ الی ۱۲:۰۰'],
                ['مقصد', 'کارتابل پرتال (ABPM)']
              ]
            }
          }
        ],
        tools: [
          { name: 'hr.assess_advance', label: 'محاسبه سقف و اقساط مساعده', writes: false, desc: 'محاسبه دقیق شرایط دریافت وام و مساعده طبق آیین‌نامه.' },
          { name: 'food.propose_reserve', label: 'پیشنهاد و رزرو غذای هفته', writes: true, desc: 'انتخاب هوشمند منو و اعمال یارانه ماهانه.' },
          { name: 'hr.submit_leave_to_abpm', label: 'ارسال درخواست مرخصی به پرتال', writes: true, desc: 'ساخت جریان فرآیند مرخصی با تأیید پیش‌نمایش.' }
        ]
      },
      {
        id: 'portal',
        name: 'دستیار پرتال',
        shortTitle: 'پرتال • کارتابل ABPM',
        subtitle: 'مدیریت کارتابل، فرآیندها و زمان‌بندی جلسات (PM)',
        initials: 'پت',
        accentHex: '#fbbf24',
        accentColor: 0xfbbf24,
        avatarBg: 'bg-gradient-to-br from-amber-400 to-orange-600',
        pillStyle: 'bg-amber-400/15 text-amber-300 border-amber-400/30',
        islandPos: [4.35, 0, -4.35],
        initialRuns: 91,
        initialLatency: 270,
        quickPrompts: [
          {
            label: 'خلاصه کارتابل امروز',
            reward: 20,
            prompt: 'کارتابل من را بخوان و موارد فوری را لیست کن.',
            tool: 'abpm.list_my_nodes',
            writes: false,
            reply: '۴ گره فعال در کارتابل شما منتظر تصمیم است:',
            richCard: {
              type: 'kv',
              title: 'موارد فوری کارتابل امروز',
              items: [
                ['#۴۸۱۰', 'تأیید مرخصی تیم فنی (فوری)'],
                ['#۴۸۱۲', 'بررسی پیش‌فاکتور خرید سرور'],
                ['#۴۸۱۵', 'امضای صورت‌جلسه هفتگی']
              ]
            }
          },
          {
            label: 'ثبت تصمیم در کارتابل',
            reward: 25,
            prompt: 'مورد #۴۸۱۰ را با یادداشت «موافقت شد» تأیید کن.',
            tool: 'abpm.propose_submit_node',
            writes: true,
            reply: 'گره #۴۸۱۰ ثبت و به مرحله بعدی در منابع انسانی ارسال شد.',
            preview: {
              title: 'ثبت اقدام نهایی در کارتابل',
              desc: 'پاسخ زیر روی فرآیند فعال ثبت و ارجاع داده می‌شود:',
              rows: [
                ['شناسه گره', 'ABPM-4810 (مرخصی ساعتی)'],
                ['تصمیم', 'تأیید و ارسال به مرحله بعد'],
                ['یادداشت', 'موافقت شد — با تیم هماهنگ شود']
              ]
            }
          },
          {
            label: 'بررسی تداخل جلسات PM',
            reward: 20,
            prompt: 'تداخل مدعوین را برای جلسه فردا ساعت ۱۰ چک کن.',
            tool: 'pm.check_conflicts',
            writes: false,
            reply: 'اتاق «سرو» ساعت ۱۰ آزاد است، اما ساعت ۱۱ برای همه مدعوین بدون تداخل است.'
          }
        ],
        tools: [
          { name: 'abpm.list_my_nodes', label: 'خواندن کارتابل جاری کاربر', writes: false, desc: 'دریافت گره‌های منتظر اقدام همراه با مهلت و اولویت.' },
          { name: 'abpm.propose_submit_node', label: 'ثبت و ارجاع فرم کارتابل', writes: true, desc: 'آماده‌سازی کارت ثبت برای امضای نهایی مدیر.' },
          { name: 'pm.check_conflicts', label: 'بررسی تداخل زمان جلسات', writes: false, desc: 'کنترل تقویم اتاق‌ها و اعضای جلسه در PM.' }
        ]
      },
      {
        id: 'agentic',
        name: 'ابزارهای ایجنتیک',
        shortTitle: 'هسته ایجنتیک • Rules',
        subtitle: 'قواعد خودکار فرآیند، Backtest و ارکستراسیون ابزارها',
        initials: 'اج',
        accentHex: '#fb7185',
        accentColor: 0xfb7185,
        avatarBg: 'bg-gradient-to-br from-rose-500 to-pink-600',
        pillStyle: 'bg-rose-400/15 text-rose-300 border-rose-400/30',
        islandPos: [-3.8, 0, -3.8],
        initialRuns: 37,
        initialLatency: 480,
        quickPrompts: [
          {
            label: 'تعریف قاعده هوشمند کارتابل',
            reward: 35,
            prompt: 'یک قاعده بساز که مرخصی زیر ۴ ساعت را در حالت Suggest پیشنهاد دهد.',
            tool: 'abpm.propose_rule',
            writes: true,
            handoffTo: 'portal',
            handoffMsg: 'اعمال قاعده جدید روی پرتال',
            reply: 'قاعده هوشمند جدید در حالت Suggest فعال شد و روی کارتابل پرتال نشست.',
            preview: {
              title: 'ایجاد قاعده ایجنتیک جدید (Rule)',
              desc: 'قاعده فقط پیشنهاد آماده می‌کند و بدون تأیید شما ثبت نمی‌شود:',
              rows: [
                ['فرآیند', 'درخواست مرخصی ساعتی'],
                ['شرط', 'مدت <= ۴ ساعت و مانده >= ۱ روز'],
                ['حالت اجرا', 'Suggest (پیشنهاد با کارت تأیید)']
              ]
            }
          },
          {
            label: 'آزمون قاعده روی سوابق (Backtest)',
            reward: 25,
            prompt: 'قاعده شماره ۱۲ را روی ۶ ماه گذشته آزمایش کن.',
            tool: 'abpm.backtest_rule',
            writes: false,
            reply: 'نتیجه آزمون روی ۳۴۰ پرونده تاریخی با موفقیت محاسبه شد:',
            richCard: {
              type: 'kv',
              title: 'نتیجه Backtest قاعده #۱۲',
              items: [
                ['دقت تطابق', '۹۶.۲٪ با تصمیم مدیر'],
                ['خطای بحرانی', '۰ مورد'],
                ['صرفه‌جویی زمانی', '~۱۴ ساعت در ماه']
              ]
            }
          },
          {
            label: 'شروع ارکستراسیون چنددستیاری',
            reward: 25,
            prompt: 'یک جریان هماهنگ بین دیده‌بان، پرگار و پرتال شروع کن.',
            tool: 'agent.run_chain',
            writes: false,
            handoffTo: 'didehban',
            handoffMsg: 'آغاز زنجیره ارکستراسیون از دیده‌بان',
            reply: 'ارکستراسیون چنددستیاری با موفقیت آغاز شد.'
          }
        ],
        tools: [
          { name: 'abpm.propose_rule', label: 'تعریف قاعده ایجنتیک', writes: true, desc: 'ساخت Rule با حالت‌های Shadow / Suggest / Auto.' },
          { name: 'abpm.backtest_rule', label: 'آزمون قاعده روی داده‌های گذشته', writes: false, desc: 'سنجش دقت و خطا قبل از فعال‌سازی در سازمان.' },
          { name: 'agent.run_chain', label: 'ارکستراسیون زنجیره ابزارها', writes: false, desc: 'هماهنگی انتقال داده بین همه دستیارهای سازمان.' }
        ]
      }
    ];

const keywords = {
    pargar: ['نامه استعلام مکاتبه پیش‌نویس', 'قرارداد پیوست سند', 'ارجاع مسیر'],
    didehban: ['بودجه گزارش مالی', 'ناهنجاری حضور تردد', 'انتشار بسته'],
    hr: ['مساعده وام اقساط', 'غذا ناهار نهار رزرو', 'مرخصی'],
    portal: ['کارتابل', 'تصمیم تایید موافقت', 'جلسه جلسات تداخل تقویم'],
    agentic: ['قاعده قانون اتوماسیون', 'آزمون تست سوابق', 'زنجیره هماهنگ ارکستراسیون'],
};
function normalize(text) {
    return text
        .toLowerCase()
        .replaceAll('ي', 'ی')
        .replaceAll('ك', 'ک')
        .replaceAll('أ', 'ا')
        .replace(/[‌\s،.؟!]/g, '');
}
function matchOfficeTasks(tasks, text, scope) {
    const query = normalize(text);
    return tasks
        .filter((t) => !scope || t.agent.id === scope)
        .map((t) => {
            const terms = t.keywords.split(' ');
            const exact = normalize(t.prompt) === query || normalize(t.label) === query;
            const score = exact
                ? 100
                : terms.reduce((sum, word) => sum + (query.includes(normalize(word)) ? 5 : 0), 0) +
                  Number(
                      normalize(t.label + t.agent.title + t.keywords + t.tool + t.info.label).includes(query),
                  );
            return { t, score };
        })
        .filter((item) => item.score)
        .sort((a, b) => b.score - a.score);
}
