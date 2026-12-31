import { CategoryMeta, Difficulty, GameDef } from './types';

export const DIFFICULTY_META: Record<Difficulty, { label: string; badge: string; desc: string }> = {
  normal: { label: 'عادي', badge: '×1', desc: 'تحدٍ متوازن وحماسي' },
  hard: { label: 'متقدم', badge: '×1.5', desc: 'سرعة وذكاء أعلى' },
  pro: { label: 'محترف', badge: '×2', desc: 'إثارة وتحدٍ أقصى' },
};

export const CATEGORIES: CategoryMeta[] = [
  { id: 'all', label: 'الكل (57)', accent: '#E5C17B' },
  { id: 'action', label: 'أكشن وقتال (28)', accent: '#E05A47' },
  { id: 'sports', label: 'رياضة وواقعية (7)', accent: '#10B981' },
  { id: 'multiplayer', label: 'جماعية (3)', accent: '#F472B6' },
  { id: 'skill', label: 'مهارة وسرعة (10)', accent: '#38BDF8' },
  { id: 'puzzle', label: 'ألغاز وذاكرة (8)', accent: '#A78BFA' },
  { id: 'classic', label: 'كلاسيكيات (4)', accent: '#F59E0B' },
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

// EXACTLY 57 completely unique games — ZERO duplicates, each with its own engine, 100 stages & clear Arabic goal!
export const GAMES_CATALOG: GameDef[] = [
  // ================= NEW ULTRA-REALISTIC SPORTS & MULTIPLAYER (1–10 Featured First? Keep logical IDs 41–50 or showcase featured row!) =================
  // Keeping IDs 1–40 intact so saved user scores remain valid, and adding 41–50 as the flagship realistic games!

  // ================= ACTION & PHYSICS (1–10) =================
  {
    id: 1, title: 'مدفع البلورات الملكية', subtitle: 'صوّب بالارتداد وفجّر عناقيد البلورات الملونة عبر 100 مرحلة فريدة',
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
    id: 6, title: 'تحكم بالحشد (Mob Control)', subtitle: 'أطلق جنودك عبر بوابات المضاعفة ×2 و×3 لتحطيم قلعة الخصم',
    goal: 'ضاعف جيشك الأزرق واخترق دفاعات العدو لتدمير القلعة الحمراء',
    category: 'action', engine: 'mobControl', accent: '#38BDF8', symbol: '👥',
    hint: 'اسحب المدفع يميناً ويساراً للتوجيه نحو أفضل بوابة', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 7, title: 'شاحنات أوروبا 3 (Truckers of Europe 3)', subtitle: 'قُد شاحنتك العملاقة عبر الطريق السريع الأوروبي وأوصل الحمولة بسلام',
    goal: 'تجنب السيارات والعوائق واجمع الوقود ومجموعات الإصلاح للوصول للنهاية',
    category: 'action', engine: 'truckersEurope3', accent: '#F59E0B', symbol: '🚚',
    hint: 'اسحب للتوجيه واضغط مطولاً لزيادة السرعة', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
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

  // ================= SKILL & ARCADE (11–20) =================
  {
    id: 14, title: 'حرب الآليين 360°', subtitle: 'معركة بقاء حرة حول الأعمدة الفولاذية ضد أسراب الدرونز من كل جهة',
    goal: 'تحرك في جميع الاتجاهات وأطلق موجة صواريخ 360° عند المحاصرة',
    category: 'action', engine: 'mechArena', accent: '#38BDF8', symbol: '🤖',
    hint: 'اسحب في أي مكان للتحرك · تصويب تلقائي 360°', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 15, title: 'صائد السكاكين الملكي', subtitle: 'ارمِ الخناجر الدمشقية نحو الدرع الذهبي الدوار وتجنب التصادم',
    goal: 'أغرس جميع السكاكين واقطع الياقوت الأحمر لتحطيم الدرع عبر 100 مرحلة',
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
    id: 20, title: 'معركة القراصنة', subtitle: 'سفينة شراعية تطلق مدافعها لإغراق أسطول الأعداء في المحيط',
    goal: 'حرّك سفينتك وأطلق المدافع لإغراق جميع سفن القراصنة قبل وصولها',
    category: 'action', engine: 'pirateCannons', accent: '#0284C7', symbol: '🏴‍☠️',
    hint: 'اسحب للتحريك وانقر لإطلاق المدافع', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },

  // ================= ULTRA COMBAT & ACTION (21–28) =================
  {
    id: 22, title: 'قناص الغرب المتوحش (Western Sniper)', subtitle: 'اقنص قطاع الطرق المختبئين خلف النوافذ والبراميل في صحراء الغرب',
    goal: 'أصب جميع الأهداف المطلوبة قبل أن يطلقوا النار عليك وأعد التعبئة بالوقت المناسب',
    category: 'action', engine: 'westernSniper', accent: '#F59E0B', symbol: '🤠',
    hint: 'حرّك المنظار وانقر للإطلاق · زر إعادة التعبئة بالأسفل', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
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
    id: 33, title: 'تزلج السماء المغناطيسي', subtitle: 'لوح طائر سريع فوق قضبان معلقة في الغيوم مع قفز وحركات بهلوانية',
    goal: 'انتقل بين المسارات المغناطيسية واجمع خلايا الطاقة وتفادَ الفجوات',
    category: 'skill', engine: 'hoverboardSky', accent: '#22D3EE', symbol: '🛹',
    hint: 'انقر واسحب يميناً أو يساراً وللأعلى للقفز', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },

  // ================= BOARD & CLASSICS (35–40) =================

  // ================= 10 BRAND-NEW ULTRA-REALISTIC SPORTS & 2–4P GAMES (41–50) =================
  {
    id: 44, title: 'ميني غولف الحقول', subtitle: '4 ملاعب عشبية برمال وحواجز ومصائد ماء واقعية',
    goal: 'أسقط الكرة داخل الحفرة بأقل عدد من الضربات عبر 4 مراحل متدرجة',
    category: 'sports', engine: 'miniGolf', accent: '#10B981', symbol: '⛳',
    hint: 'اسحب بعكس اتجاه الضربة لتحديد القوة', scoreLabel: 'ضربات', lowerIsBetter: true, players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 46, title: 'كرة السلة', subtitle: 'قوس رمي فيزيائي مع ارتداد اللوح والشبكة المتحركة',
    goal: 'اسحب نحو السلة لتسديد الرمية واكسب نقاط إضافية للرميات الصافية (سويش)',
    category: 'sports', engine: 'basketball', accent: '#E05A47', symbol: '🏀',
    hint: 'اسحب الكرة للأعلى نحو الحلقة لتحديد القوس', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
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
    id: 53, title: 'ساحة كرة السلة (Basketball Arena)', subtitle: 'مواجهة سلة سريعة 1 ضد 1 مع قفزات عالية وتسديدات ثلاثية مثيرة',
    goal: 'سجّل نقاطاً أكثر من خصمك قبل انتهاء وقت المباراة',
    category: 'sports', engine: 'basketballArena', accent: '#F97316', symbol: '🏀',
    hint: 'أزرار التحرك والقفز والتسديد أو الأسهم والمسافة', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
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
    id: 59, title: 'سباق الباركور المرح (Fun Race 3D)', subtitle: 'اركض وتوقف في اللحظة المناسبة لتجاوز العوائق المتحركة والوصول أولاً',
    goal: 'تفادَ الحواجز والبندولات واسبق المنافسين نحو خط النهاية',
    category: 'action', engine: 'funRace3d', accent: '#38BDF8', symbol: '🏃',
    hint: 'اضغط مطولاً للجري · ارفع إصبعك للتوقف أمام الخطر', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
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
    id: 62, title: 'محاربو الستيك مان (Stickman Warriors)', subtitle: 'قتال حركي سريع مع لكمات وركلات وموجات طاقة متفجرة',
    goal: 'استخدم الضربات والصد وكرات الطاقة لهزيمة خصمك بالضربة القاضية',
    category: 'action', engine: 'stickmanWarriors', accent: '#38BDF8', symbol: '🥋',
    hint: 'أزرار اللمس بالأسفل أو A/D/S/J/K/L', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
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
    id: 73, title: 'رسّام المسارات السحري', subtitle: 'ارسم جسوراً ضوئية ذهبية بإصبعك لتوجيه كرة الطاقة نحو البوابة',
    goal: 'ارسم المسار لالتقاط النجوم الثلاث وتفادي المناشير حتى الوصول للهدف',
    category: 'skill', engine: 'neonPathDraw', accent: '#E5C17B', symbol: '✨',
    hint: 'اسحب إصبعك لرسم جسر ذهبي أسفل الكرة', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },

  // ================= 22 BRAND-NEW ENGINE v3.0 ULTRA GAMES (79–100) =================
  {
    id: 79, title: 'رقاص الساعات الملكي', subtitle: 'تسلّق التروس الدوارة المضيئة بالقفز في الزاوية المثالية نحو القمة',
    goal: 'انقر لحظة محاذاة اللاعب مع الترس الأخضر التالي لمواصلة الصعود',
    category: 'skill', engine: 'pendulumJump', accent: '#E5C17B', symbol: '⚙',
    hint: 'انقر في التوقيت الصحيح للانطلاق نحو الترس التالي', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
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
    id: 91, title: 'تحدي البادمنتون السريع', subtitle: 'مباراة ريشة طائرة سريعة مع حساب الرياح وضربات الرد القاضية',
    goal: 'تغلّب على الخصم بالوصول للنقاط المطلوبة قبل سقوط الريشة في ملعبك',
    category: 'sports', engine: 'badmintonSmash', accent: '#10B981', symbol: '🏸',
    hint: 'اسحب لتحريك اللاعب وانقر للضربة الساحقة', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 92, title: 'تحدي المطرقة والتسلق (Getting Over It)', subtitle: 'تسلّق الجبل باستخدام مطرقتك الحديدية بدقة واتزان فوق الحواف الصخرية',
    goal: 'ادفع نفسك بالمطرقة نحو الأعلى حتى تصل للعلم الذهبي على القمة',
    category: 'skill', engine: 'gettingOverIt', accent: '#FACC15', symbol: '🔨',
    hint: 'حرّك الماوس أو إصبعك لتدوير المطرقة والدفع للأعلى', scoreLabel: 'الارتفاع', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 93, title: 'احتلال العالم (State.io)', subtitle: 'قُد جيوشك التكتيكية واحتل المناطق المحايدة والأعداء على الخريطة',
    goal: 'سيطر على جميع الأراضي الحمراء لتوحيد الخريطة تحت رايتك الزرقاء',
    category: 'puzzle', engine: 'stateIo', accent: '#38BDF8', symbol: '🗺',
    hint: 'اسحب من قاعدتك الزرقاء نحو أي منطقة لإرسال القوات', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 95, title: 'أنقذ الحيوان (Save the Pet)', subtitle: 'ارسم حاجزاً ذكياً حول الجرو الصغير لحمايته من هجوم سرب النحل',
    goal: 'امنع النحل من لمس الجرو طوال مدة العد التنازلي',
    category: 'puzzle', engine: 'saveThePet', accent: '#FACC15', symbol: '🐶',
    hint: 'ارسم خطاً مغلقاً حول الجرو ثم ارفع إصبعك لبدء التحدي', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 100, title: 'بطولة الشطرنج الملكي', subtitle: 'رقعة خشبية فاخرة 8×8 ضد ذكاء اصطناعي متدرج عبر 10 مستويات',
    goal: 'احمِ ملكك ونفّذ خطط الهجوم لكش ملك الخصم والتتويج بالرقم 100',
    category: 'classic', engine: 'grandMasterChess', accent: '#E5C17B', symbol: '♛',
    hint: 'انقر القطعة ثم انقر المربع المضيء للتحريك', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },

  // ================= 10 BRAND-NEW REQUESTED GAMES (#101–#110) =================
  {
    id: 101, title: 'تقطيع الفواكه الملكي', subtitle: 'Fruit Ninja — اسحب السيف لتقطيع الفواكه الطائرة وتجنب القنابل المتفجرة',
    goal: 'اقطع أكبر عدد من الفواكه وحقق ضربات كومبو متتالية دون لمس القنابل',
    category: 'action', engine: 'fruitNinjaPro', accent: '#EF4444', symbol: '🍉',
    hint: 'اسحب إصبعك بسرعة فوق الفواكه لتقطيعها وتفادَ القنابل', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 102, title: 'هروب الكرة', subtitle: 'Ball Escape — أدر الحلقات الدوارة لإخراج الكرة عبر الفتحات المضيئة',
    goal: 'أدر كل حلقة في التوقيت الدقيق لتمر الكرة وتهرب من الدائرة الكبرى',
    category: 'skill', engine: 'ballEscape', accent: '#38BDF8', symbol: '🫧',
    hint: 'اسحب يميناً أو يساراً لتدوير الحلقات وإخراج الكرة', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 103, title: 'المعركة الأخيرة: صياد الزومبي', subtitle: 'Last Combat: Z Shooter — دافع عن الحاجز وأوقف موجات الزومبي المتقدمة',
    goal: 'صوّب وأطلق النار على موجات الزومبي والبراميل المتفجرة لحماية خط الدفاع',
    category: 'action', engine: 'lastCombatZ', accent: '#84CC16', symbol: '🧟',
    hint: 'اسحب للتصويب والإطلاق التلقائي نحو الزومبي', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 104, title: 'باو باو - توصيل الأزواج', subtitle: 'PAO PAO ONET — طابق الرموز المتشابهة بمسار لا يتجاوز زاويتين',
    goal: 'أزل كل الأزواج المتماثلة قبل نفاد الوقت واستخدم التلميح أو الخلط عند الحاجة',
    category: 'puzzle', engine: 'paoPaoOnet', accent: '#F59E0B', symbol: '🧩',
    hint: 'انقر زوجاً متطابقاً متصلاً بخط مستقيم أو منعطفين كحد أقصى', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 105, title: 'سهم الانطلاق', subtitle: 'ARROW GO — أطلق الأسهم غير المحجوزة حتى تخلو اللوحة تماماً',
    goal: 'اختر الأسهم التي أمامها طريق مفتوح نحو الحافة لإخراج جميع الأسهم بأمان',
    category: 'puzzle', engine: 'arrowGo', accent: '#22D3EE', symbol: '↗',
    hint: 'انقر السهم ذا المسار المفتوح لينطلق خارج اللوحة', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 106, title: 'لغز الإخراج والانزلاق', subtitle: 'Slide Out Puzzle — حرّك الكتل الخشبية لفتح المخرج للقطعة الذهبية',
    goal: 'اسحب القطع الأفقية والعمودية لإفساح الطريق وإخراج القطعة الحمراء الذهبية',
    category: 'puzzle', engine: 'slideOutPuzzle', accent: '#FB923C', symbol: '🧱',
    hint: 'اسحب كل قطعة باتجاه محورها لإخراج الكتلة الذهبية من البوابة', scoreLabel: 'الحركات', players: '1', lowerIsBetter: true, isNew: true, isRealistic: true,
  },
  {
    id: 107, title: 'سباق الأسطوانة الرشيق', subtitle: 'Woman Roller — افتح قدميك أو ضمّهما لتفادي الحواجز وجمع الجواهر',
    goal: 'تحكم بعرض التزلج لتجاوز الحواجز الوسطى والجانبية وجمع النجوم الذهبية',
    category: 'skill', engine: 'womanRoller', accent: '#F472B6', symbol: '🛼',
    hint: 'اسحب يميناً للتوسيع ويساراً للضم لعبور الحواجز والسكك', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 108, title: 'هيرو الأهداف: تمريرة وتسديدة', subtitle: 'Score! Hero — ارسم مسار التمريرات والتسديدات المقوسة لتسجيل أهداف عالمية',
    goal: 'مرّر الكرة بين زملائك متجاوزاً المدافعين وسدّدها في الشباك لتجاوز الحارس',
    category: 'sports', engine: 'scoreHeroPro', accent: '#22C55E', symbol: '⚽',
    hint: 'اسحب من اللاعب لرسم تمريرة أو تسديدة مقوسة نحو المرمى', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 110, title: 'مستر شوت: القناص المرتد', subtitle: 'MR. SHOOT — استغل ارتداد الرصاص على الجدران لإصابة جميع الأهداف',
    goal: 'صوّب بالليزر وأطلق الرصاص المرتد للقضاء على كل الأهداف قبل نفاد الطلقات',
    category: 'action', engine: 'mrShoot', accent: '#E5C17B', symbol: '🕵',
    hint: 'اسحب لتوجيه شعاع الليزر المرتد وأفلت لإطلاق الرصاصة', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 121, title: 'من سيربح المليون', subtitle: 'أكثر من 1,000 سؤال متنوع وسلم المليون التلفزيوني و3 وسائل مساعدة',
    goal: 'تحدَّ نفسك عبر بنك يضم أكثر من 1,000 سؤال متدرج الصعوبة باستخدام 50:50 ورأي الجمهور واتصال بصديق',
    category: 'puzzle', engine: 'millionairePro', accent: '#FACC15', symbol: '💰',
    hint: 'اختر الإجابة الصحيحة · استعمل وسائل المساعدة عند الحاجة أو انسحب برصيدك', scoreLabel: 'الرصيد $', players: '1', isNew: true, isRealistic: true,
  },
];
