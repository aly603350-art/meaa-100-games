import { CategoryMeta, Difficulty, GameDef } from './types';

export const DIFFICULTY_META: Record<Difficulty, { label: string; badge: string; desc: string }> = {
  normal: { label: 'عادي', badge: '×1', desc: 'مناسب للبداية' },
  hard: { label: 'متقدم', badge: '×1.5', desc: 'سرعة وتحدٍ متوازن' },
  pro: { label: 'محترف', badge: '×2', desc: 'ذكاء عالٍ وإثارة قصوى' },
};

export const CATEGORIES: CategoryMeta[] = [
  { id: 'all', label: 'الكل (58)', accent: '#E5C17B' },
  { id: 'action', label: 'أكشن وقتال (27)', accent: '#E05A47' },
  { id: 'sports', label: 'رياضة وواقعية (16)', accent: '#10B981' },
  { id: 'multiplayer', label: 'جماعية (2–4)', accent: '#F472B6' },
  { id: 'skill', label: 'مهارة وسرعة (9)', accent: '#38BDF8' },
  { id: 'classic', label: 'كلاسيكيات (5)', accent: '#F59E0B' },
  { id: 'puzzle', label: 'ذاكرة (1)', accent: '#A78BFA' },
  { id: 'favorites', label: 'المفضلة', accent: '#F472B6' },
];

export const CATEGORY_LABELS: Record<string, string> = {
  sports: 'واقعية',
  action: 'أكشن',
  skill: 'مهارة',
  numbers: 'أرقام',
  puzzle: 'ألغاز',
  classic: 'كلاسيكيات',
};

// EXACTLY 50 completely unique games — ZERO duplicates, each with its own engine & clear Arabic goal!
export const GAMES_CATALOG: GameDef[] = [
  // ================= NEW ULTRA-REALISTIC SPORTS & MULTIPLAYER (1–10 Featured First? Keep logical IDs 41–50 or showcase featured row!) =================
  // Keeping IDs 1–40 intact so saved user scores remain valid, and adding 41–50 as the flagship realistic games!

  // ================= ACTION & PHYSICS (1–10) =================
  {
    id: 1, title: 'كرات 100 الفيزيائية', subtitle: 'أطلق 100 كرة داخل الكؤوس الدوارة والمضاعفات',
    goal: 'افتح البوابة في التوقيت المثالي لإسقاط الكرات داخل الكؤوس الأعلى مضاعفة',
    category: 'action', engine: 'balls', accent: '#E5C17B', symbol: '●',
    hint: 'اضغط مطولاً أو مسافة لفتح البوابة', scoreLabel: 'النقاط', players: '1', isRealistic: true,
  },
  {
    id: 2, title: 'موتو الطريق السريع', subtitle: 'دراجة خارقة عند الغروب مع انزلاق ومناورات وتجاوز خاطف',
    goal: 'راوغ السيارات واجمع العملات واستخدم الويلي توربو لتحقيق أقصى سرعة',
    category: 'action', engine: 'motoHighway', accent: '#F97316', symbol: '🏍',
    hint: 'اسحب للتوجيه واضغط ويلـي توربو', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 3, title: 'رالي الكثبان 4×4', subtitle: 'سباق صحراوي واقعي فوق الكثبان والقفزات والغبار المتطاير',
    goal: 'اعبر البوابات واقفز من المنحدرات وتجنب الصخور والصبار في الرالي',
    category: 'action', engine: 'rallyDunes', accent: '#F59E0B', symbol: '🚙',
    hint: 'اسحب للتوجيه واضغط توربو الرمال', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 4, title: 'فورمولا القمة', subtitle: 'سباق الجائزة الكبرى مع منعطفات وحواف سباق وجناح DRS',
    goal: 'راوغ سيارات الفرق واجمع علامات DRS لتحقيق أسرع جولة',
    category: 'sports', engine: 'f1Apex', accent: '#E5C17B', symbol: '🏁',
    hint: 'اسحب للتوجيه واضغط جناح DRS', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 5, title: 'كاسر الطوب المطور', subtitle: 'حطّم الصفوف والتقط قوى التوسيع والكرة المزدوجة',
    goal: 'دمّر جميع قوالب الطوب وتجاوز الموجات المتصاعدة دون فقدان كراتك',
    category: 'action', engine: 'breakout', accent: '#E05A47', symbol: '▤',
    hint: 'حرك المؤشر أو الأسهم يمين/يسار', scoreLabel: 'النقاط', players: '1',
  },
  {
    id: 6, title: 'مطاردة الشرطة', subtitle: 'هروب ليلي مثير من دوريات الشرطة بين الحواجز والمسامير',
    goal: 'اجمع حقائب المال وتفادَ حواجز الشرطة والمسامير لإفلات السيارة',
    category: 'action', engine: 'policeChase', accent: '#38BDF8', symbol: '🚓',
    hint: 'اسحب يميناً ويساراً للمراوغة', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 7, title: 'شاحنات الوحش', subtitle: 'ساحة سحق السيارات والنيران بشاحنة عملاقة تقفز عالياً',
    goal: 'اقفز فوق النيران واسحق السيارات المتهالكة لجمع أعلى نقاط عرض',
    category: 'action', engine: 'monsterCrush', accent: '#EF4444', symbol: '🛻',
    hint: 'المس الشاشة أو زر القفز فوق العقبات', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 8, title: 'تزلج الجليد السريع', subtitle: 'انحدار جبلي ثلجي وسط أشجار الصنوبر وبوابات السباق',
    goal: 'اعبر بين البوابات الزرقاء والحمراء وتفادَ الأشجار والصخور الجليدية',
    category: 'sports', engine: 'snowSki', accent: '#38BDF8', symbol: '⛷',
    hint: 'اسحب يميناً ويساراً لتحديد المسار', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 9, title: 'القناص المحترف', subtitle: 'منظار قناص تكتيكي فوق الأسطح مع براميل متفجرة وأهداف متحركة',
    goal: 'أصب الأعداء والبراميل الحمراء بدقة وتجنب إصابة الرهينة الزرقاء',
    category: 'action', engine: 'sniperElite', accent: '#E05A47', symbol: '🎯',
    hint: 'حرّك المنظار وانقر لإطلاق النار', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 10, title: 'صائد الكنوز', subtitle: 'التقط الذهب والزمرد وتفادَ القنابل في وضع الحماس',
    goal: 'التقط 5 كنوز متتالية لتفعيل مضاعف ×2 وتجنب القنابل المتساقطة',
    category: 'action', engine: 'catcher', accent: '#E5C17B', symbol: '◆',
    hint: 'اسحب السلة أو اضغط الأسهم', scoreLabel: 'النقاط', players: '1',
  },

  // ================= SKILL & ARCADE (11–20) =================
  {
    id: 11, title: 'برج المكعبات', subtitle: 'صفّ الطوابق فوق بعضها بدقة عالية لصنع أعلى برج',
    goal: 'أوقف كل طابق فوق السابق تماماً وإلا سيُقص الجزء الزائد ويضيق البرج',
    category: 'skill', engine: 'stacker', accent: '#E5C17B', symbol: '▥',
    hint: 'انقر أو مسافة لإسقاط الطابق', scoreLabel: 'الطوابق', players: '1',
  },
  {
    id: 12, title: 'هوكي الهواء', subtitle: 'اسحب المضرب واسدد القرص بسرعة نحو مرمى الخصم',
    goal: 'سجّل 5 أهداف في المرمى العلوي ضد الجهاز أو صديقك على نفس الشاشة',
    category: 'skill', engine: 'airHockey', accent: '#38BDF8', symbol: '◐',
    hint: 'يدعم لاعباً واحداً أو لاعبين', scoreLabel: 'الأهداف', players: '1-2', isRealistic: true,
  },
  {
    id: 13, title: 'قفز المنصات الصاعد', subtitle: 'اصعد للأعلى باستخدام النوابض وتجاوز المنصات الهشة',
    goal: 'اقفز من منصة لأخرى واستفد من النوابض الذهبية لتحقيق أعلى ارتفاع',
    category: 'skill', engine: 'doodleJump', accent: '#10B981', symbol: '⇡',
    hint: 'حرك المؤشر/اللمس أو الأسهم يمين/يسار', scoreLabel: 'الارتفاع', players: '1',
  },
  {
    id: 14, title: 'حرب الآليين', subtitle: 'آلي فولاذي مدرع يواجه أسراب الطائرات والزعماء بوابل صواريخ',
    goal: 'دمّر الدرونز والزعماء المدرعين واستخدم وابل الصواريخ في اللحظة الحاسمة',
    category: 'action', engine: 'mechArena', accent: '#38BDF8', symbol: '🤖',
    hint: 'اسحب لتحريك الآلي واضغط وابل الصواريخ', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 15, title: 'سباق المسارات', subtitle: 'راوغ السيارات بسرعة عالية واجمع عملات النيترو',
    goal: 'غيّر مسارك لتفادي السيارات القادمة وجمع العملات لتسريع نتيجتك',
    category: 'skill', engine: 'laneRace', accent: '#38BDF8', symbol: '⫶',
    hint: 'انقر المسار أو الأسهم يمين/يسار', scoreLabel: 'المسافة', players: '1',
  },
  {
    id: 16, title: 'سيف النينجا', subtitle: 'مواجهة سريعة تحت ضوء القمر مع قطع الأعداء وصد الشوريكين',
    goal: 'اضرب يميناً أو يساراً بالتوقيت المثالي لإيقاف الأعداء قبل وصولهم إليك',
    category: 'action', engine: 'ninjaBlade', accent: '#E05A47', symbol: '⚔',
    hint: 'انقر نصف الشاشة الأيمن أو الأيسر للضرب', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 17, title: 'الطائر الذهبي', subtitle: 'اعبر بين الأعمدة بلمسات متزنة واجمع الحلقات',
    goal: 'مرّ من الفتحة بين كل عمودين وحاول جمع الحلقة الذهبية وسط كل فجوة',
    category: 'skill', engine: 'flappy', accent: '#E5C17B', symbol: '➤',
    hint: 'انقر أو مسافة للطيران', scoreLabel: 'النقاط', players: '1',
  },
  {
    id: 18, title: 'حامي المجرة', subtitle: 'دمّر موجات الأسطول الفضائي بمدفعك السريع',
    goal: 'أطلق النار باستمرار وأزِل كل الصفوف قبل وصولها إلى خط الدفاع',
    category: 'skill', engine: 'invaders', accent: '#A78BFA', symbol: '✹',
    hint: 'اسحب المدفع أو الأسهم · إطلاق تلقائي', scoreLabel: 'النقاط', players: '1',
  },
  {
    id: 19, title: 'تنس الطاولة', subtitle: 'مباراة سريعة أول من يصل لـ 7 نقاط',
    goal: 'اردد الكرة بزوايا ذكية لتجاوز مضرب الخصم وتسجيل 7 نقاط',
    category: 'skill', engine: 'pong', accent: '#38BDF8', symbol: '│',
    hint: 'اسحب المضرب أو الأسهم', scoreLabel: 'النقاط', players: '1-2',
  },
  {
    id: 20, title: 'معركة القراصنة', subtitle: 'سفينة شراعية تطلق مدافعها لإغراق أسطول الأعداء في المحيط',
    goal: 'حرّك سفينتك وأطلق المدافع لإغراق جميع سفن القراصنة قبل وصولها',
    category: 'action', engine: 'pirateCannons', accent: '#0284C7', symbol: '🏴‍☠️',
    hint: 'اسحب للتحريك وانقر لإطلاق المدافع', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },

  // ================= ULTRA COMBAT & ACTION (21–28) =================
  {
    id: 21, title: 'مبارزة الغرب', subtitle: 'تحدي سرعة التصويب وإطلاق النار في بلدة صحراوية عند الظهيرة',
    goal: 'أطلق النار على جميع قطاع الطرق قبل اكتمال الحلقة الحمراء حولهم',
    category: 'action', engine: 'wildWestDuel', accent: '#F59E0B', symbol: '🤠',
    hint: 'اضغط بسرعة فوق كل هدف قبل نفاد وقته', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 22, title: 'ساحة المصارع الروماني', subtitle: 'قتال ملحمي بالدرع والسيف وسط رمال الكولوسيوم الذهبية',
    goal: 'هاجم المحاربين المندفعين بضربات السيف الدوارة واصمد داخل الساحة',
    category: 'action', engine: 'gladiatorArena', accent: '#E5C17B', symbol: '🛡',
    hint: 'اسحب للحركة وانقر لضربة السيف', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 23, title: 'دريفت الشوارع GT', subtitle: 'سباق انزلاق ليلي واقعي بآثار إطارات ونيترو وتجاوز منافسين',
    goal: 'انزلق بالمنعطفات وتجاوز السيارات واستخدم النيترو لتحقيق أعلى سرعة ونقاط',
    category: 'action', engine: 'driftRacer', accent: '#38BDF8', symbol: '🏎',
    hint: 'اسحب للتحكم بالسيارة واضغط نيترو للانطلاق', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 24, title: 'مروحية الهجوم', subtitle: 'مهمة إسناد جوي فوق الوادي بصواريخ موجّهة ومشاعل حماية',
    goal: 'دمّر الشاحنات وأبراج الرادار والمروحيات المعادية وتفادَ القذائف بالمشاعل',
    category: 'action', engine: 'helicopterStrike', accent: '#F59E0B', symbol: '🚁',
    hint: 'اسحب لتحريك المروحية · إطلاق تلقائي + صواريخ', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 25, title: 'كتيبة الدبابات', subtitle: 'هجوم مدرع مع تصويب دوار وقصف مدفعي شامل للخطوط المعادية',
    goal: 'فجّر الدبابات المتقدمة واستخدم القصف المدفعي عند شحن العداد',
    category: 'action', engine: 'tankBattalion', accent: '#10B981', symbol: '🎖',
    hint: 'المس للتصويب والتحريك · قصف مدفعي عند 100%', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 26, title: 'معركة المقاتلات', subtitle: 'اشتباك جوي فوق الغيوم عند الغروب ضد أسراب وقاذفات ضخمة',
    goal: 'أسقط المقاتلات المعادية والقاذفة العملاقة واستخدم الالتفاف لتفادي النيران',
    category: 'action', engine: 'jetFighter', accent: '#E05A47', symbol: '✈',
    hint: 'اسحب للمناورة · زر الالتفاف يحميك لحظياً', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 27, title: 'غزو الفضائيين', subtitle: 'دفاع ليلي ضد صحون UFO وأشعة الليزر وموجة EMP الكهرومغناطيسية',
    goal: 'دمّر السفن الفضائية والزعيم الأرجواني وأطلق موجة EMP عند الخطر',
    category: 'action', engine: 'alienInvasion', accent: '#A78BFA', symbol: '🛸',
    hint: 'اسحب للتحريك · إطلاق تلقائي + موجة EMP', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 28, title: 'سباق الزوارق السريعة', subtitle: 'زورق سباق فوق أمواج المحيط مع منصات قفز وحلقات توربو',
    goal: 'اعبر الحلقات الذهبية واقفز من المنصات وتجنب الصخور والعوامات',
    category: 'sports', engine: 'speedBoat', accent: '#38BDF8', symbol: '🚤',
    hint: 'اسحب يميناً ويساراً واضغط دفع توربيني', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },

  // ================= PUZZLES & MEMORY (29–34) =================
  {
    id: 29, title: 'تطابق الذاكرة', subtitle: 'اقلب البطاقات واجمع الأزواج المتشابهة بأقل حركات',
    goal: 'اكشف جميع أزواج البطاقات المتطابقة بأقل عدد من المحاولات',
    category: 'puzzle', engine: 'memory', accent: '#10B981', symbol: '❐',
    hint: 'اقلب بطاقتين متطابقتين', scoreLabel: 'حركات', lowerIsBetter: true, players: '1',
  },
  {
    id: 30, title: 'عاصفة النيازك', subtitle: 'سفينة فضائية تشق النيازك المتفتتة بالليزر والدرع الكمي',
    goal: 'حطّم النيازك واجمع البلورات الزرقاء واستخدم الدرع عند الاصطدام',
    category: 'action', engine: 'spaceAsteroid', accent: '#38BDF8', symbol: '☄',
    hint: 'اسحب للتحريك واضغط تفعيل الدرع الكمي', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 31, title: 'صياد الأعماق', subtitle: 'تحكم بقرش أبيض عملاق في المحيط وتجنب الألغام البحرية',
    goal: 'التهم الأسماك والذهب وتجنب الألغام البحرية المتفجرة',
    category: 'action', engine: 'sharkHunt', accent: '#0284C7', symbol: '🦈',
    hint: 'اسحب لتوجيه القرش داخل الماء', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 32, title: 'رحلة التنين', subtitle: 'تنين بركاني يطير وينفث كرات النار ضد تنانين الجليد والصخور',
    goal: 'اعبر الحلقات الذهبية وأحرق تنانين الجليد بكرات النار',
    category: 'action', engine: 'dragonFlight', accent: '#F97316', symbol: '🐉',
    hint: 'اسحب للارتفاع والانخفاض · زر نفث النار', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 33, title: 'باركور الأسطح', subtitle: 'جري بهلواني فوق أسطح المدينة مع قفز مزدوج وانزلاق سريع',
    goal: 'اقفز فوق المكيفات وانزلق تحت اللافتات واجمع العملات الذهبية',
    category: 'skill', engine: 'parkourRun', accent: '#EA580C', symbol: '🏃',
    hint: 'زر القفز المزدوج وزر الانزلاق بالأسفل', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 34, title: 'القفز المظلي', subtitle: 'هبوط جوي مثير وسط الحلقات الذهبية والسحب الرعدية',
    goal: 'افتح المظلة وأغلقها لتوجيه هبوطك عبر الحلقات وتجنب الطيور والصواعق',
    category: 'skill', engine: 'parachuteDrop', accent: '#38BDF8', symbol: '🪂',
    hint: 'اسحب للتوجيه واضغط فتح/إغلاق المظلة', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },

  // ================= BOARD & CLASSICS (35–40) =================
  {
    id: 35, title: 'إكس أو الذكية', subtitle: 'تحدَّ الجهاز أو صديقاً في مواجهة سريعة 3×3',
    goal: 'اصنع صفاً أو عموداً أو قطراً من 3 رموز متماثلة قبل خصمك',
    category: 'classic', engine: 'tictactoe', accent: '#E5C17B', symbol: '×○',
    hint: 'يدعم اللعب ضد الجهاز أو لاعبين', scoreLabel: 'انتصارات', players: '1-2',
  },
  {
    id: 36, title: 'كرة الطائرة الشاطئية', subtitle: 'مواجهة شاطئية مشمسة على الرمال والشبكة ضد الجهاز أو صديق',
    goal: 'اضرب الكرة فوق الشبكة لتسجيل 5 نقاط قبل خصمك',
    category: 'sports', engine: 'volleyballMatch', accent: '#38BDF8', symbol: '🏐',
    hint: 'اسحب لاعبك في نصفك · يدعم لاعبين', scoreLabel: 'النقاط', players: '1-2', isNew: true, isRealistic: true,
  },
  {
    id: 37, title: 'حجر ورقة مقص', subtitle: 'مواجهة حماسية أول من يحصد 5 انتصارات',
    goal: 'تغلّب على خصمك: الحجر يكسر المقص · المقص يقص الورقة · الورقة تغطي الحجر',
    category: 'classic', engine: 'rps', accent: '#F59E0B', symbol: '✂',
    hint: 'اختر حركتك كل جولة', scoreLabel: 'انتصارات', players: '1',
  },
  {
    id: 38, title: 'ملاكمة الأبطال', subtitle: 'حلبة واقعية من منظور أمامي مع صد ومراوغة وضربة قاضية KO',
    goal: 'اقرأ إشارة خصمك وراوغ ثم وجّه اللكمات والضربة القاضية للفوز بالبطولة',
    category: 'sports', engine: 'boxingChampion', accent: '#E05A47', symbol: '🥊',
    hint: 'صد ومراوغة يمين/يسار ولكمات حتى شحن القاضية', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 39, title: 'تنس الملاعب الذهبي', subtitle: 'مباراة تنس سريعة فوق العشب الأخضر بزوايا وارتداد قوي',
    goal: 'أعد الكرة بزوايا ذكية لتجاوز مضرب الخصم وحصد 5 نقاط',
    category: 'sports', engine: 'tennisMaster', accent: '#10B981', symbol: '🎾',
    hint: 'اسحب مضربك يميناً ويساراً للرد', scoreLabel: 'النقاط', players: '1-2', isNew: true, isRealistic: true,
  },
  {
    id: 40, title: 'هوكي الجليد السريع', subtitle: 'انفراد مباشر ضد حارس الجليد السريع بعشرة تسديدات حاسمة',
    goal: 'وجّه القرص نحو الزوايا الخالية لتسجيل أكبر عدد من الأهداف',
    category: 'sports', engine: 'hockeyShootout', accent: '#38BDF8', symbol: '🏒',
    hint: 'انقر داخل المرمى بالاتجاه المطلوب', scoreLabel: 'الأهداف', players: '1', isNew: true, isRealistic: true,
  },

  // ================= 10 BRAND-NEW ULTRA-REALISTIC SPORTS & 2–4P GAMES (41–50) =================
  {
    id: 41, title: 'بلياردو 8-Ball واقعي', subtitle: 'طاولة جوخ أخضر بفيزياء تصادم دقيقة وعصا سحب وقوة',
    goal: 'اسحب بالعكس للتصويب والقوة وأسقط الكرات الملونة داخل الجيوب الستة',
    category: 'sports', engine: 'billiards', accent: '#10B981', symbol: '⑧',
    hint: 'اسحب من الكرة البيضاء للتصويب وأفلت للضرب', scoreLabel: 'النقاط', players: '1-2', isNew: true, isRealistic: true,
  },
  {
    id: 42, title: 'ضربات الجزاء', subtitle: 'مرمى عشبي واقعي وحارس يرتمي بذكاء مع انحناء الكرة',
    goal: 'اسحب من الكرة نحو الزاوية المطلوبة لتجاوز الحارس وتسجيل الأهداف',
    category: 'sports', engine: 'penalty', accent: '#34D399', symbol: '⚽',
    hint: 'اسحب للأعلى بالاتجاه والسرعة المطلوبة', scoreLabel: 'الأهداف', players: '1-2', isNew: true, isRealistic: true,
  },
  {
    id: 43, title: 'البولينج الذهبي', subtitle: 'مسار خشبي مصقول و10 قوارير بفيزياء ارتطام حقيقية',
    goal: 'اسقط جميع القوارير العشرة في رمية واحدة (سترايك) أو رميتين (سبير)',
    category: 'sports', engine: 'bowling', accent: '#E5C17B', symbol: '🎳',
    hint: 'اسحب للأعلى مع ميل بسيط لمنحنى الكرة', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 44, title: 'ميني غولف الحقول', subtitle: '4 ملاعب عشبية برمال وحواجز ومصائد ماء واقعية',
    goal: 'أسقط الكرة داخل الحفرة بأقل عدد من الضربات عبر 4 مراحل متدرجة',
    category: 'sports', engine: 'miniGolf', accent: '#10B981', symbol: '⛳',
    hint: 'اسحب بعكس اتجاه الضربة لتحديد القوة', scoreLabel: 'ضربات', lowerIsBetter: true, players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 45, title: 'بطولة الكاراتيه', subtitle: 'مواجهة فنون قتالية بين أزهار الكرز مع لكمات وركلات وصد',
    goal: 'هاجم باللكمات والركلات القاضية واصدّ ضربات خصمك للفوز بالبطولة',
    category: 'sports', engine: 'karateTournament', accent: '#E05A47', symbol: '🥋',
    hint: 'استخدم أزرار اللكمة والصد والركلة', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 46, title: 'كرة السلة', subtitle: 'قوس رمي فيزيائي مع ارتداد اللوح والشبكة المتحركة',
    goal: 'اسحب نحو السلة لتسديد الرمية واكسب نقاط إضافية للرميات الصافية (سويش)',
    category: 'sports', engine: 'basketball', accent: '#E05A47', symbol: '🏀',
    hint: 'اسحب الكرة للأعلى نحو الحلقة لتحديد القوس', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 47, title: 'مسابقة السحق الهوائي', subtitle: 'قفزات أسطورية نحو الحلقة لتنفيذ أقوى دانك في التوقيت الذهبي',
    goal: 'اضغط في المنطقة الذهبية بالوسط لتحقيق السحق الأسطوري +100',
    category: 'sports', engine: 'skyDunk', accent: '#F97316', symbol: '🔥',
    hint: 'أوقف المؤشر داخل الخط الذهبي', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 48, title: 'حلبة الدبابات (2 لاعب)', subtitle: 'دبابات واقعية بآثار جنازير وصناديق ودروع وإطلاق سريع وليزر تصويب',
    goal: 'دمّر دبابة خصمك باستخدام القذائف المرتدة والقدرات الخاصة أول من يحقق 5 نقاط',
    category: 'action', engine: 'tankDuel', accent: '#F59E0B', symbol: '⚔',
    hint: 'أزرار لمس للاعبين أو أسهم+مسافة وWASD', scoreLabel: 'الانتصارات', players: '1-2', isNew: true, isRealistic: true,
  },
  {
    id: 49, title: 'تصادم السومو (2–4)', subtitle: 'حلبة بركانية متقلصة وجولات بطولة ضد 3 بوت أو 2–4 لاعبين',
    goal: 'اضغط للاندفاع نحو الخصم ودفعه خارج الحلبة البركانية حتى 3 انتصارات',
    category: 'action', engine: 'sumoArena', accent: '#F472B6', symbol: '◉',
    hint: 'اختر ضد 3 بوت أو 2–4 لاعبين واضغط زاويتك', scoreLabel: 'الانتصارات', players: '2-4', isNew: true, isRealistic: true,
  },
  {
    id: 50, title: 'حلبة الأبطال (2–4)', subtitle: 'معركة تصادم متفجرة داخل حلبة متقلصة حتى يسقط جميع الخصوم',
    goal: 'اندفع نحو الخصوم لدفعهم خارج الحلبة المتقلصة والفوز بـ3 جولات',
    category: 'action', engine: 'brawlArena', accent: '#38BDF8', symbol: '💥',
    hint: 'اضغط زر الاندفاع لدفع الخصم خارج الدائرة', scoreLabel: 'الانتصارات', players: '2-4', isNew: true, isRealistic: true,
  },

  // ================= 8 BRAND-NEW HIGH-GRAPHICS FEATURED GAMES (51–58) =================
  {
    id: 51, title: 'سباق القضبان السريع', subtitle: 'جري ثلاثي المسارات بمنظور 3D وسط القطارات والعملات',
    goal: 'تفادَ القطارات والحواجز بالقفز أو الانخفاض واجمع العملات والمغناطيس لأبعد مسافة',
    category: 'action', engine: 'railDash', accent: '#F472B6', symbol: '🚄',
    hint: 'اسحب يمين/يسار/فوق/تحت أو استخدم الأسهم', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 52, title: 'عالم المكعبات', subtitle: 'عالم حر للتعدين وبناء القلاع مع دورة ليل ونهار وألماس',
    goal: 'كسّر الصخور لاكتشاف الألماس والذهب أو بدّل لوضع البناء لتصميم عالمك الخاص',
    category: 'action', engine: 'blockWorld', accent: '#10B981', symbol: '⛏',
    hint: 'انقر للتكسير أو البناء · الأسهم للحركة', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 53, title: 'حلبة المصارعة', subtitle: 'حلبة مضاءة وحبال متحركة ومواجهة حامية ضد الجهاز أو صديق',
    goal: 'وجّه اللكمات والضربات الساحقة واصدّ هجمات خصمك لتحقيق الضربة القاضية KO',
    category: 'sports', engine: 'ringWrestling', accent: '#E05A47', symbol: '🥊',
    hint: 'أزرار اللمس أو A/D/F/G/S للكم والصد', scoreLabel: 'الضرر', players: '1-2', isNew: true, isRealistic: true,
  },
  {
    id: 54, title: 'مباراة كرة القدم', subtitle: 'ملعب عشبي مخطط تحت الأضواء الكاشفة مع حارسين ومهاجمين',
    goal: 'راوغ خصمك وسجّل 5 أهداف داخل الشباك ضد الجهاز أو صديقك على نفس الشاشة',
    category: 'sports', engine: 'soccerMatch', accent: '#34D399', symbol: '🥅',
    hint: 'اسحب لتحريك اللاعب أو استخدم WASD/الأسهم', scoreLabel: 'الأهداف', players: '1-2', isNew: true, isRealistic: true,
  },
  {
    id: 55, title: 'جبهة المعركة', subtitle: 'خندق دفاعي ودبابات ومدفع رشاش مع قصفة جوية متجددة',
    goal: 'دافع عن قاعدتك ضد موجات الجنود والعربات المدرعة واستخدم القصفة الجوية عند الشحن',
    category: 'action', engine: 'frontlineWar', accent: '#F59E0B', symbol: '🎖',
    hint: 'اضغط واسحب للتصويب وإطلاق النار', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 56, title: 'الحية والدرج الملكية', subtitle: 'لوح خشبي فاخر مع سلالم وأفاعي منحنية لـ 1 حتى 4 لاعبين',
    goal: 'ارمِ النرد واصعد السلالم وتجنب لدغات الأفاعي لتصل إلى المربع 100 أولاً',
    category: 'classic', engine: 'snakesLadders', accent: '#10B981', symbol: '🐍',
    hint: 'اضغط على النرد للرمي · 1 ضد جهاز أو 2–4', scoreLabel: 'أعلى خانة', players: '2-4', isNew: true, isRealistic: true,
  },
  {
    id: 57, title: 'لودو العائلة', subtitle: 'لوحة لودو الكلاسيكية بـ4 ألوان ونجوم أمان لـ 1 حتى 4 لاعبين',
    goal: 'أخرج قطعك الـ4 برقم 6 ووصلها للمثلث الذهبي قبل خصومك',
    category: 'classic', engine: 'familyLudo', accent: '#38BDF8', symbol: '🎲',
    hint: 'ارمِ النرد ثم اضغط القطعة المضيئة للتحريك', scoreLabel: 'الواصلون', players: '2-4', isNew: true, isRealistic: true,
  },
  {
    id: 58, title: 'لو خيروك', subtitle: 'أسئلة ممتعة ومواقف طريفة وخارقة للعب الفردي أو الجماعي',
    goal: 'اختر الخيار الأقرب لك وشاهد نسب التصويت أو شارك التصويت مع 2–4 أصدقاء',
    category: 'classic', engine: 'wouldYouRather', accent: '#F472B6', symbol: '؟',
    hint: 'اضغط أحد البطاقتين للاختيار والتصويت', scoreLabel: 'الجولات', players: '2-4', isNew: true, isRealistic: true,
  },
];
