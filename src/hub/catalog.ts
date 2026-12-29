import { CategoryMeta, Difficulty, GameDef } from './types';

export const DIFFICULTY_META: Record<Difficulty, { label: string; badge: string; desc: string }> = {
  normal: { label: 'عادي', badge: '×1', desc: 'مناسب للبداية' },
  hard: { label: 'متقدم', badge: '×1.5', desc: 'سرعة وتحدٍ متوازن' },
  pro: { label: 'محترف', badge: '×2', desc: 'ذكاء عالٍ وإثارة قصوى' },
};

export const CATEGORIES: CategoryMeta[] = [
  { id: 'all', label: 'الكل (100)', accent: '#E5C17B' },
  { id: 'action', label: 'أكشن وقتال (37)', accent: '#E05A47' },
  { id: 'sports', label: 'رياضة وواقعية (30)', accent: '#10B981' },
  { id: 'multiplayer', label: 'جماعية (2–4)', accent: '#F472B6' },
  { id: 'skill', label: 'مهارة وسرعة (20)', accent: '#38BDF8' },
  { id: 'puzzle', label: 'ألغاز وذاكرة (7)', accent: '#A78BFA' },
  { id: 'classic', label: 'كلاسيكيات (6)', accent: '#F59E0B' },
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

// EXACTLY 100 completely unique games — ZERO duplicates, each with its own engine, 500 stages & clear Arabic goal!
export const GAMES_CATALOG: GameDef[] = [
  // ================= NEW ULTRA-REALISTIC SPORTS & MULTIPLAYER (1–10 Featured First? Keep logical IDs 41–50 or showcase featured row!) =================
  // Keeping IDs 1–40 intact so saved user scores remain valid, and adding 41–50 as the flagship realistic games!

  // ================= ACTION & PHYSICS (1–10) =================
  {
    id: 1, title: 'مدفع البلورات الملكية', subtitle: 'صوّب بالارتداد وفجّر عناقيد البلورات الملونة عبر 500 مرحلة فريدة',
    goal: 'طابق 3 بلورات أو أكثر من نفس اللون لإسقاط التشكيل قبل وصوله للخط الذهبي',
    category: 'action', engine: 'crystalBubble', accent: '#A855F7', symbol: '💎',
    hint: 'اسحب للتصويب بالارتداد وأفلت لإطلاق البلورة', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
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
    id: 6, title: 'مطاردة الشرطة 360°', subtitle: 'انزلق بحرية في ساحة المدينة واجعل الدوريات تصطدم ببعضها',
    goal: 'درفت في كل الاتجاهات حول الأعمدة لتدمير سيارات الشرطة بضربات متسلسلة',
    category: 'action', engine: 'policeChase', accent: '#38BDF8', symbol: '🚓',
    hint: 'اسحب في أي اتجاه داخل الساحة للانزلاق', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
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
    id: 9, title: 'سباق الدرون FPV ثلاثي الأبعاد', subtitle: 'تحليق فائق السرعة داخل بوابات نيون متقاربة بمنظور واقعي',
    goal: 'مرّر الدرون عبر البوابات الضوئية وتفادَ العوائق الكهربائية لتصل للخط النهائي',
    category: 'action', engine: 'cyberDroneRace', accent: '#38BDF8', symbol: '🛸',
    hint: 'اسحب للتوجيه الحر داخل المنظور ثلاثي الأبعاد', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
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
    id: 14, title: 'حرب الآليين 360°', subtitle: 'معركة بقاء حرة حول الأعمدة الفولاذية ضد أسراب الدرونز من كل جهة',
    goal: 'تحرك في جميع الاتجاهات وأطلق موجة صواريخ 360° عند المحاصرة',
    category: 'action', engine: 'mechArena', accent: '#38BDF8', symbol: '🤖',
    hint: 'اسحب في أي مكان للتحرك · تصويب تلقائي 360°', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 15, title: 'صائد السكاكين الملكي', subtitle: 'ارمِ الخناجر الدمشقية نحو الدرع الذهبي الدوار وتجنب التصادم',
    goal: 'أغرس جميع السكاكين واقطع الياقوت الأحمر لتحطيم الدرع عبر 500 مرحلة',
    category: 'skill', engine: 'knifeThrowMaster', accent: '#E5C17B', symbol: '🗡',
    hint: 'انقر الشاشة أو المسافة لرمي السكين في التوقيت الصحيح', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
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
    id: 19, title: 'مواجهة المصدّات النيون', subtitle: 'حلبة بينبول مزدوجة بـ3 مصدات مضيئة وارتداد فائق السرعة',
    goal: 'استغل المصدّات النيون في المنتصف لإرباك خصمك وتسجيل 7 أهداف',
    category: 'skill', engine: 'pong', accent: '#38BDF8', symbol: '⚡',
    hint: 'اسحب المضرب · مضاد لالتصاق الكرة', scoreLabel: 'النقاط', players: '1-2', isRealistic: true,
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
    id: 22, title: 'غواصة الأعماق النووية', subtitle: 'استكشاف خندق المحيط بكشاف سونار وتدمير الألغام والغواصات المعادية',
    goal: 'أطلق الطوربيدات بدقة واجمع الصناديق الذهبية مع مراقبة الأكسجين والعمق',
    category: 'action', engine: 'submarineAbyss', accent: '#0EA5E9', symbol: '🌊',
    hint: 'اسحب لقيادة الغواصة · انقر لإطلاق طوربيد', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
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
    id: 32, title: 'إنقاذ البركان الجوي', subtitle: 'مروحية إنقاذ وسط الرماد والحمم لإجلاء الناجين وتفادي الصخور المنصهرة',
    goal: 'اربط الناجين بالحبل الجوي وأوصلهم للمنصة الآمنة قبل نفاد الوقود',
    category: 'action', engine: 'volcanoHeliRescue', accent: '#F97316', symbol: '🚁',
    hint: 'اسحب للتحليق وتثبيت التوازن فوق الناجين', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 33, title: 'تزلج السماء المغناطيسي', subtitle: 'لوح طائر سريع فوق قضبان معلقة في الغيوم مع قفز وحركات بهلوانية',
    goal: 'انتقل بين المسارات المغناطيسية واجمع خلايا الطاقة وتفادَ الفجوات',
    category: 'skill', engine: 'hoverboardSky', accent: '#22D3EE', symbol: '🛹',
    hint: 'انقر واسحب يميناً أو يساراً وللأعلى للقفز', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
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
    id: 43, title: 'سنوكر الطاولة الملكية', subtitle: 'طاولة جوخ زمردية احترافية بفيزياء دوران دقيقة وكرات ملونة متسلسلة',
    goal: 'أسقط الكرات الحمراء ثم الملونة بالترتيب داخل الجيوب الستة لتجميع أعلى رصيد',
    category: 'sports', engine: 'snookerMaster', accent: '#10B981', symbol: '🎱',
    hint: 'اسحب بالعكس من الكرة البيضاء للتصويب والقوة', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 44, title: 'ميني غولف الحقول', subtitle: '4 ملاعب عشبية برمال وحواجز ومصائد ماء واقعية',
    goal: 'أسقط الكرة داخل الحفرة بأقل عدد من الضربات عبر 4 مراحل متدرجة',
    category: 'sports', engine: 'miniGolf', accent: '#10B981', symbol: '⛳',
    hint: 'اسحب بعكس اتجاه الضربة لتحديد القوة', scoreLabel: 'ضربات', lowerIsBetter: true, players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 45, title: 'قوس الرياح الأولمبي', subtitle: 'ميدان رماية خارجي مع حساب سرعة الرياح والجاذبية نحو الهدف الذهبي',
    goal: 'اسحب الوتر وصحّح الزاوية حسب اتجاه الرياح لإصابة مركز الهدف 10',
    category: 'sports', engine: 'archeryWindPro', accent: '#E5C17B', symbol: '🏹',
    hint: 'اسحب للخلف للتصويب وأفلت لإطلاق السهم', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 46, title: 'كرة السلة', subtitle: 'قوس رمي فيزيائي مع ارتداد اللوح والشبكة المتحركة',
    goal: 'اسحب نحو السلة لتسديد الرمية واكسب نقاط إضافية للرميات الصافية (سويش)',
    category: 'sports', engine: 'basketball', accent: '#E05A47', symbol: '🏀',
    hint: 'اسحب الكرة للأعلى نحو الحلقة لتحديد القوس', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 47, title: 'رميات السلة الثلاثية', subtitle: 'تحدي تسديدات ثلاثية من زوايا متعددة قبل انتهاء ساعة الملعب',
    goal: 'أدخل أكبر عدد من الكرات المتتالية عبر الحلقة لتفعيل كرة النار المضاعفة',
    category: 'sports', engine: 'freeThrowArena', accent: '#F97316', symbol: '🏀',
    hint: 'اسحب للأعلى بقوس متوازن نحو مركز الشبكة', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 48, title: 'حلبة الدبابات (2 لاعب)', subtitle: 'دبابات واقعية بآثار جنازير وصناديق ودروع وإطلاق سريع وليزر تصويب',
    goal: 'دمّر دبابة خصمك باستخدام القذائف المرتدة والقدرات الخاصة أول من يحقق 5 نقاط',
    category: 'action', engine: 'tankDuel', accent: '#F59E0B', symbol: '⚔',
    hint: 'أزرار لمس للاعبين أو أسهم+مسافة وWASD', scoreLabel: 'الانتصارات', players: '1-2', isNew: true, isRealistic: true,
  },
  {
    id: 49, title: 'سباق التاج الملكي (2–4)', subtitle: 'معركة حماسية لاختطاف التاج الذهبي وحمايته في ساحة الرخام',
    goal: 'امسك التاج الذهبي أطول مدة واخطفه من الخصوم باندفاعك القوي',
    category: 'action', engine: 'crownGrabParty', accent: '#FACC15', symbol: '👑',
    hint: 'اسحب للتحرك · اضغط أزرار الاندفاع لخطف التاج (1–4 لاعبين)', scoreLabel: 'النقاط', players: '2-4', isNew: true, isRealistic: true,
  },
  {
    id: 50, title: 'سباق القنبلة (2–4)', subtitle: 'مرّر القنبلة الموقوتة للخصوم قبل انتهاء العد التنازلي داخل المتاهة',
    goal: 'إذا كانت القنبلة معك المس أي خصم لتمريرها قبل أن تنفجر!',
    category: 'action', engine: 'brawlArena', accent: '#F472B6', symbol: '💣',
    hint: 'اسحب للتحرك واضغط زر الاندفاع السريع', scoreLabel: 'الجولات', players: '2-4', isNew: true, isRealistic: true,
  },

  // ================= 8 BRAND-NEW HIGH-GRAPHICS FEATURED GAMES (51–58) =================
  {
    id: 51, title: 'حفار الأعماق الماسية', subtitle: 'اخترق طبقات الأرض والصخور البركانية لجمع الماس والذهب والوقود',
    goal: 'اهبط بأمان إلى العمق المستهدف واجمع الكنوز قبل نفاد الوقود أو تحطم الدرع',
    category: 'action', engine: 'diamondDrill', accent: '#38BDF8', symbol: '⛏',
    hint: 'اسحب يميناً ويساراً لتوجيه الحفار الماسي', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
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
    id: 58, title: 'لو خيروك (+1250 سؤال)', subtitle: 'أكثر من 1,250 سؤال مضحك وخارق ومغامرة للعب الفردي أو الجماعي',
    goal: 'اختر الخيار الأقرب لك وشاهد نسب التصويت عبر 4 فئات ومئات الأسئلة المتجددة',
    category: 'classic', engine: 'wouldYouRather', accent: '#F472B6', symbol: '؟',
    hint: 'اضغط أحد البطاقتين للاختيار والتصويت · 1–4 لاعبين', scoreLabel: 'الجولات', players: '2-4', isNew: true, isRealistic: true,
  },

  // ================= 20 BRAND-NEW COMPLETELY DISTINCT GAMES (59–78) =================
  {
    id: 59, title: 'خطاف القفز الحر', subtitle: 'تأرجح بحبل الفولاذ بين الرافعات واجمع النجوم الزمردية',
    goal: 'اضغط مطولاً للتعلق بأقرب رافعة وأفلت في الأعلى للانطلاق بعيداً',
    category: 'action', engine: 'grapplingHook', accent: '#38BDF8', symbol: '🪝',
    hint: 'اضغط مطولاً للتعلق · أفلت للطيران', scoreLabel: 'المسافة', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 60, title: 'إبطال القنابل', subtitle: 'اقطع الأسلاك الملونة بالترتيب الدقيق قبل نفاد المؤقت الرقمي',
    goal: 'اقطع كل سلك وفق التسلسل الظاهر بالأعلى قبل انفجار الحقيبة',
    category: 'puzzle', engine: 'bombSquad', accent: '#EF4444', symbol: '✂',
    hint: 'انقر السلك المطابق للدائرة المضيئة', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 61, title: 'انكسار الليزر', subtitle: 'دوّر المرايا الذهبية لتوجيه شعاع الليزر نحو المنشور الزمردي',
    goal: 'انقر المربعات لتغيير اتجاه المرايا وإيصال الشعاع للهدف',
    category: 'puzzle', engine: 'laserBounce', accent: '#34D399', symbol: '🔦',
    hint: 'انقر المربع لتدوير المرآة ( / أو \\ )', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 62, title: 'برج القطار المدرع', subtitle: 'احمِ القطار المسرع باستخدام مدفع دوار بزاوية 360°',
    goal: 'صوّب باللمس نحو المغيرين من الجانبين قبل اصطدامهم بالقطار',
    category: 'action', engine: 'turretRail', accent: '#F59E0B', symbol: '🚂',
    hint: 'حرّك إصبعك لتدوير البرج الرشاش', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 63, title: 'قناص الصواريخ المضادة', subtitle: 'دافع عن قباب المدينة النيون باعتراض موجات الصواريخ والنيازك المتفجرة',
    goal: 'انقر في السماء لإطلاق صواريخ الاعتراض وتدمير الهجمات قبل سقوط القباب',
    category: 'action', engine: 'ironDomeDefense', accent: '#38BDF8', symbol: '🛡',
    hint: 'انقر مكان اعتراض الصاروخ لإطلاق قبة الانفجار', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 64, title: 'الهروب من الحمم', subtitle: 'اقفز سريعاً بين الصخور البركانية للهروب من الحمم المتصاعدة',
    goal: 'استمر بالصعود واستغل الصخور الذهبية للقفز الأعلى قبل أن تدركك الحمم',
    category: 'skill', engine: 'lavaFloorEscape', accent: '#EF4444', symbol: '🌋',
    hint: 'اسحب يميناً ويساراً للهبوط فوق المنصات', scoreLabel: 'الارتفاع', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 65, title: 'الدرع المداري', subtitle: 'درع بلازما يدور 360° لحماية كوكب الأرض من النيازك المشتعلة',
    goal: 'وجّه الدرع الذهبي نحو كل نيزك قادم والتقط النيازك الذهبية',
    category: 'action', engine: 'meteorShield', accent: '#38BDF8', symbol: '🛡',
    hint: 'حرّك حول الكوكب لتدوير الدرع', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 66, title: 'حارس المرمى العملاق', subtitle: 'العب بدور حارس المرمى وتصدَّ لركلات الجزاء السريعة بيديك',
    goal: 'اقرأ اتجاه التسديدة وحرّك القفازات لصد الكرة قبل دخولها الشباك',
    category: 'sports', engine: 'penaltyKeeper', accent: '#F97316', symbol: '🧤',
    hint: 'حرّك القفازين داخل المرمى بسرعة', scoreLabel: 'التصديات', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 67, title: 'فوسبول الطاولة (1–2)', subtitle: 'طاولة كرة قدم بقضبان فولاذية منزلقة وفيزياء مانعة للالتصاق',
    goal: 'حرّك القضبان لصد الكرة وتسجيل 5 أهداف في مرمى خصمك',
    category: 'sports', engine: 'tableFootball', accent: '#10B981', symbol: '⚽',
    hint: 'اسحب لتحريك القضبان · يدعم لاعبين', scoreLabel: 'الأهداف', players: '1-2', isNew: true, isRealistic: true,
  },
  {
    id: 68, title: 'سباق الحواجز الأولمبي', subtitle: 'انطلق في مضمار 110م ضد 3 متسابقين واقفز فوق الحواجز بإيقاع سريع',
    goal: 'وازن بين الضغط للتسريع والقفز لتجاوز الحواجز وإنهاء السباق أولاً',
    category: 'sports', engine: 'hurdleDashPro', accent: '#38BDF8', symbol: '🏃',
    hint: 'انقر يساراً للتسريع · انقر يميناً للقفز', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 69, title: 'شواهد الكريكيت السريعة', subtitle: 'دافع عن الأوتاد الثلاثة وسدد ضربات 4 و6 نحو المدرجات المضيئة',
    goal: 'اضرب الكرة داخل الحلقة الذهبية لجمع النقاط المطلوبة قبل نفاد الرميات',
    category: 'sports', engine: 'cricketBlitz', accent: '#34D399', symbol: '🏏',
    hint: 'انقر للتسديد لحظة وصول الكرة داخل الدائرة', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 70, title: 'ركلات المقص الذهبية', subtitle: 'عرضيات سينمائية فوق الملعب لتنفيذ ركلات مقصية رائعة في الشباك',
    goal: 'نفّذ الركلة المقصية داخل الدائرة الذهبية لتجاوز الحارس وتسجيل الأهداف',
    category: 'sports', engine: 'bicycleKickPro', accent: '#FACC15', symbol: '⚽',
    hint: 'انقر لحظة عبور الكرة العرضية وسط الحلقة', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 71, title: 'ركوب الأمواج العملاقة', subtitle: 'اركب الموجة الزمردية واجمع اللآلئ واقفز عالياً فوق القمم المضيئة',
    goal: 'ابقَ على قمة الموجة واجمع اللآلئ حتى انتهاء وقت المرحلة',
    category: 'sports', engine: 'megaWaveSurf', accent: '#06B6D4', symbol: '🏄',
    hint: 'اضغط مطولاً للصعود والقفز فوق الموجة', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 72, title: 'الكيرلنغ الجليدي', subtitle: 'أطلق أحجار الغرانيت عبر الجليد لاصطياد مركز الدائرة الأولمبية',
    goal: 'اسحب للخلف ثم أفلت لإدخال أحجارك في المركز الأحمر +100',
    category: 'sports', engine: 'curlingIce', accent: '#E5C17B', symbol: '🥌',
    hint: 'اسحب بعكس اتجاه الرمي وأفلت', scoreLabel: 'النقاط', players: '1-2', isNew: true, isRealistic: true,
  },
  {
    id: 73, title: 'رسّام المسارات السحري', subtitle: 'ارسم جسوراً ضوئية ذهبية بإصبعك لتوجيه كرة الطاقة نحو البوابة',
    goal: 'ارسم المسار لالتقاط النجوم الثلاث وتفادي المناشير حتى الوصول للهدف',
    category: 'skill', engine: 'neonPathDraw', accent: '#E5C17B', symbol: '✨',
    hint: 'اسحب إصبعك لرسم جسر ذهبي أسفل الكرة', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 74, title: 'فارس الرمح والدرع', subtitle: 'مبارزة فرسان ملكية في ساحة البطولة لتصويب الرمح نحو نقطة ضعف الخصم',
    goal: 'وجّه رأس رمحك نحو الحلقة الذهبية على درع الفارس المنافس قبل الاصطدام',
    category: 'action', engine: 'joustKnightDuel', accent: '#F97316', symbol: '🛡',
    hint: 'حرّك للأعلى/الأسفل لضبط ارتفاع الرمح ثم انقر للهجوم', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 75, title: 'صيد الأسماك العميقة', subtitle: 'أطلق خطاف القارب بالتوقيت الصحيح لصيد الأسماك الذهبية النادرة',
    goal: 'ارمِ الخطاف عندما يشير نحو الأسماك الكبيرة قبل نفاد الوقت',
    category: 'skill', engine: 'fishingMaster', accent: '#0284C7', symbol: '🎣',
    hint: 'انقر لإطلاق الخطاف وسحب الصيد', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 76, title: 'محوّل مسار القطارات', subtitle: 'وجّه القطارات الحمراء والزرقاء نحو محطاتها بتحويل المسار السريع',
    goal: 'انقر لتبديل التحويلة وإرسال كل قطار نحو المحطة المطابقة للونه',
    category: 'skill', engine: 'subwaySwitch', accent: '#38BDF8', symbol: '🚉',
    hint: 'انقر الشاشة لتبديل المسار يمين/يسار', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 77, title: 'مصفوفة الفخاخ (1–2)', subtitle: 'معركة ذكاء واستحواذ مباشر: سيطر على المربعات واقلب خلايا خصمك',
    goal: 'اجمع أكبر عدد من المربعات الملونة قبل امتلاء المصفوفة وتجنب الفخاخ',
    category: 'puzzle', engine: 'hexTerritoryDuel', accent: '#A78BFA', symbol: '◆',
    hint: 'انقر مربعاً فارغاً للاستحواذ على الخلايا المجاورة · 1–2 لاعب', scoreLabel: 'النقاط', players: '1-2', isNew: true, isRealistic: true,
  },
  {
    id: 78, title: 'حرب الأعلام (2 لاعب)', subtitle: 'تسلّل حول الجدران لخطف علم خصمك والعودة به إلى قاعدتك',
    goal: 'اخطف العلم الأحمر وأرجعه لقاعدتك الزرقاء 3 مرات للفوز',
    category: 'action', engine: 'captureFlag', accent: '#E05A47', symbol: '⚑',
    hint: 'اسحب للتحرك والالتفاف حول الجدران', scoreLabel: 'الأعلام', players: '1-2', isNew: true, isRealistic: true,
  },

  // ================= 22 BRAND-NEW ENGINE v3.0 ULTRA GAMES (79–100) =================
  {
    id: 79, title: 'رقاص الساعات الملكي', subtitle: 'تسلّق التروس الدوارة المضيئة بالقفز في الزاوية المثالية نحو القمة',
    goal: 'انقر لحظة محاذاة اللاعب مع الترس الأخضر التالي لمواصلة الصعود',
    category: 'skill', engine: 'pendulumJump', accent: '#E5C17B', symbol: '⚙',
    hint: 'انقر في التوقيت الصحيح للانطلاق نحو الترس التالي', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 80, title: 'أخطبوط الأعماق المضيئة', subtitle: 'احمِ عرين الأعماق بأذرعك المتوهجة واضرب الغواصات والتقط اللآلئ',
    goal: 'انقر الغواصات واللآلئ الذهبية وتجنب ضرب الألغام البحرية الحمراء',
    category: 'action', engine: 'krakenTentacle', accent: '#22D3EE', symbol: '🐙',
    hint: 'انقر فوق الهدف لضربه بذراع الأخطبوط المضيء', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 81, title: 'شفرة الإيقاع النيونية', subtitle: 'اقطع المكعبات الموسيقية المندفعة وفق السهم واللون الصحيحين',
    goal: 'حقق أطول سلسلة ضربات إيقاعية صحيحة لرفع المضاعف إلى ×8',
    category: 'skill', engine: 'rhythmBlade', accent: '#EC4899', symbol: '⚔',
    hint: 'انقر أو اسحب عبر المكعبات المضيئة عند الخط', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 82, title: 'رافعة ناطحات السحاب', subtitle: 'أسقط الكتل الخرسانية من الخطاف المتأرجح لبناء أعلى برج متوازن',
    goal: 'أطلق كل كتلة لحظة استقامتها تماماً فوق الطابق السابق',
    category: 'skill', engine: 'craneStackPro', accent: '#F59E0B', symbol: '🏗',
    hint: 'انقر لإسقاط الكتلة بدقة من الرافعة', scoreLabel: 'الطوابق', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 83, title: 'بوابة الأبعاد القتالية', subtitle: 'صوّب عبر البوابتين البرتقالية والزرقاء لاختراق دروع الطائرات من الخلف',
    goal: 'استغل انتقال القذائف بين البوابات لتدمير الأعداء المحصّنين بالدرع',
    category: 'action', engine: 'portalStrike', accent: '#38BDF8', symbol: '🌀',
    hint: 'حرّك للتصويب وانقر للإطلاق عبر البوابة', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 84, title: 'أفعى الضوء ثلاثية الحواف', subtitle: 'اقترب والتقط بلورات الطاقة داخل حلبة دائرية بشعاع أحمر دوار',
    goal: 'اجمع العدد المطلوب من البلورات دون لمس الجدار أو الشعاع الدوار',
    category: 'skill', engine: 'prismSerpent', accent: '#22D3EE', symbol: '🐍',
    hint: 'المس يسار/يمين الشاشة للالتفاف السلس', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 85, title: 'تسلل الليزر الأمني', subtitle: 'اخترق القبو المصفّح وتفادَ أشعة الليزر الدوارة للوصول للخزنة',
    goal: 'اعبر بين الحزم الضوئية في التوقيت الهادئ واسرق الماسة الملكية',
    category: 'action', engine: 'stealthLaser', accent: '#10B981', symbol: '🕵',
    hint: 'اسحب للتسلل ببطء حول الأشعة الدوارة', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 86, title: 'مدمر الحصن الحلزوني', subtitle: 'اهبط بالكرة المشتعلة وحطّم حلقات البرج الدوار مع تفادي القطاعات الحمراء',
    goal: 'اضغط مطولاً لاختراق الحلقات الذهبية وأفلت قبل الوصول للقطاع الأحمر',
    category: 'action', engine: 'helixDestroyer', accent: '#F97316', symbol: '🔥',
    hint: 'اضغط مطولاً للسحق · أفلت للحذر', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 87, title: 'سباق الدراجات الهوائية', subtitle: 'مضمار سباق احترافي مع توزيع طاقة الدواسات والانطلاق السريع',
    goal: 'وازن إيقاع الدوس لتجاوز المتنافسين والانفجار بسرعة نحو خط النهاية',
    category: 'sports', engine: 'cyclingSprint', accent: '#FACC15', symbol: '🚴',
    hint: 'انقر بالتناوب أو باستمرار لدفع الدراجة وتفادي الإجهاد', scoreLabel: 'الأمتار', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 88, title: 'تجديف الأولمبياد الملكي', subtitle: 'قارب تجديف انسيابي يحتاج تناغم المجاديف لعبور النهر أولاً',
    goal: 'اسحب المجاديف في اللحظة الخضراء للحفاظ على أعلى سرعة انزلاق',
    category: 'sports', engine: 'rowingRegatta', accent: '#0EA5E9', symbol: '🚣',
    hint: 'انقر مع نبض المؤشر الأخضر لدفع القارب', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 89, title: 'رمي الرمح الناري', subtitle: 'اضبط قوة الرمي وزاوية الإطلاق مع اتجاه الرياح لتجاوز العلم الذهبي',
    goal: 'أطلق الرمح الناري أبعد من مسافة الهدف خلال 3 محاولات',
    category: 'sports', engine: 'spearOlympiad', accent: '#F97316', symbol: '🏹',
    hint: 'انقر مرة للقوة ومرة لزاوية الإطلاق', scoreLabel: 'الأمتار', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 90, title: 'سباق الكاياك الجبلي', subtitle: 'شُقّ طريقك عبر النهر الجبلي الهادر بين الصخور والبوابات الخضراء',
    goal: 'اعبر جميع البوابات الخضراء وتفادَ الاصطدام بصخور النهر',
    category: 'sports', engine: 'rapidsKayak', accent: '#0EA5E9', symbol: '🛶',
    hint: 'اسحب يميناً ويساراً لتوجيه قارب الكاياك', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 91, title: 'تحدي البادمنتون السريع', subtitle: 'مباراة ريشة طائرة سريعة مع حساب الرياح وضربات الرد القاضية',
    goal: 'تغلّب على الخصم بالوصول للنقاط المطلوبة قبل سقوط الريشة في ملعبك',
    category: 'sports', engine: 'badmintonSmash', accent: '#10B981', symbol: '🏸',
    hint: 'اسحب لتحريك اللاعب وانقر للضربة الساحقة', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 92, title: 'سباق التزلج على الرمال', subtitle: 'تزلج فوق كثبان الصحراء الذهبية ونفّذ شقلبات 360° في الهواء',
    goal: 'اجمع أكبر رصيد عبر الشقلبات الهوائية المتتالية قبل انتهاء الوقت',
    category: 'sports', engine: 'sandboardDunes', accent: '#F59E0B', symbol: '🏂',
    hint: 'اضغط مطولاً للقفز والدوران الكامل في الجو', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 93, title: 'كرة اليد الصاروخية', subtitle: 'سدد كرات صاروخية بين المدافعين والحارس نحو الزوايا الذهبية',
    goal: 'سجّل الأهداف المطلوبة خلال 10 رميات لتجاوز المرحلة',
    category: 'sports', engine: 'handballBlitz', accent: '#FACC15', symbol: '🤾',
    hint: 'انقر نحو الزاوية المفتوحة في المرمى للتسديد', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 94, title: 'شبكة الأنابيب الذهبية', subtitle: 'دوّر الوصلات النحاسية لتوصيل تدفق المياه من المصدر إلى الخزان',
    goal: 'شكّل مساراً متصلاً وكاملاً دون تسريب قبل نفاد الوقت',
    category: 'puzzle', engine: 'pipeFlow', accent: '#38BDF8', symbol: '🔧',
    hint: 'انقر أي قطعة أنبوب لتدويرها 90 درجة', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 95, title: 'مختبر الكتل المغناطيسية', subtitle: 'اقلب قطبية المكعب (N/S) واستعمل أزرار الجذب والتنافر للوصول للنجمة',
    goal: 'أدخل المكعب المغناطيسي في خانة النجمة قبل نفاد عدد الحركات',
    category: 'puzzle', engine: 'magnetBlocks', accent: '#38BDF8', symbol: '🧲',
    hint: 'الأقطاب المختلفة تتجاذب والمتشابهة تتنافر', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 96, title: 'قاطع الحبال الفيزيائي', subtitle: 'اقطع الحبل الذهبي في أوج التأرجح لإسقاط الجوهرة داخل الصندوق الملكي',
    goal: 'أفلت الجوهرة في التوقيت والرياح الدقيقة لتستقر داخل الصندوق',
    category: 'skill', engine: 'ropeCutGold', accent: '#FACC15', symbol: '✂',
    hint: 'انقر لقطع الحبل وإسقاط الجوهرة', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 97, title: 'سداسي الأرقام المتفجر', subtitle: 'حوّل جميع الجواهر الـ6 في الحلقة السداسية إلى اللون المطلوب بالتفاعل',
    goal: 'كل نقرة تقلب لون الجوهرة وجارتيها لصناعة انفجارات متتالية',
    category: 'puzzle', engine: 'hexPulsePuzzle', accent: '#A855F7', symbol: '⬡',
    hint: 'انقر الجواهر لتوحيد ألوان الحلقة السداسية', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 98, title: 'راعي القطيع الذكي', subtitle: 'وجّه الأغنام البيضاء داخل الحظيرة الخشبية قبل حلول الظلام',
    goal: 'حرّك الكلب الراعي لتجميع جميع الخراف داخل السياج دون تشتيت',
    category: 'skill', engine: 'sheepHerder', accent: '#84CC16', symbol: '🐑',
    hint: 'اسحب لتحريك كلب الرعي وتوجيه حركة القطيع', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 99, title: 'رماية الأطباق الهوائية', subtitle: 'أصب الأطباق الطينية الطائرة من الجانبين والأطباق الذهبية المضاعفة',
    goal: 'حطّم أكثر من نصف الأطباق المنطلقة عبر السماء قبل سقوطها',
    category: 'skill', engine: 'skeetClayShoot', accent: '#FB923C', symbol: '🎯',
    hint: 'انقر بسرعة على الأطباق الطائرة لتفجيرها', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 100, title: 'بطولة الشطرنج الملكي', subtitle: 'رقعة خشبية فاخرة 8×8 ضد ذكاء اصطناعي متدرج عبر 10 مستويات',
    goal: 'احمِ ملكك ونفّذ خطط الهجوم لكش ملك الخصم والتتويج بالرقم 100',
    category: 'classic', engine: 'grandMasterChess', accent: '#E5C17B', symbol: '♛',
    hint: 'انقر القطعة ثم انقر المربع المضيء للتحريك', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
];
