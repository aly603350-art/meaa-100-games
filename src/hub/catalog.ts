import { CategoryMeta, Difficulty, GameDef } from './types';

export const DIFFICULTY_META: Record<Difficulty, { label: string; badge: string; desc: string }> = {
  normal: { label: 'عادي', badge: '×1', desc: 'مناسب للبداية' },
  hard: { label: 'متقدم', badge: '×1.5', desc: 'سرعة وتحدٍ متوازن' },
  pro: { label: 'محترف', badge: '×2', desc: 'ذكاء عالٍ وإثارة قصوى' },
};

export const CATEGORIES: CategoryMeta[] = [
  { id: 'all', label: 'الكل (58)', accent: '#E5C17B' },
  { id: 'sports', label: 'رياضة وواقعية', accent: '#10B981' },
  { id: 'multiplayer', label: 'جماعية (2–4)', accent: '#F472B6' },
  { id: 'action', label: 'أكشن وفيزياء', accent: '#E05A47' },
  { id: 'skill', label: 'مهارة وسرعة', accent: '#38BDF8' },
  { id: 'numbers', label: 'أرقام ومنطق', accent: '#E5C17B' },
  { id: 'puzzle', label: 'ألغاز وذاكرة', accent: '#A78BFA' },
  { id: 'classic', label: 'لوح وكلاسيكيات', accent: '#F59E0B' },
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
    id: 2, title: 'تقطيع الجواهر', subtitle: 'مرر إصبعك لقطع الجواهر الطائرة وتجنب القنابل',
    goal: 'اقطع أكبر عدد من الجواهر المتتالية دون لمس القنابل الحمراء',
    category: 'action', engine: 'slicer', accent: '#F472B6', symbol: '✦',
    hint: 'اسحب بسرعة عبر الجواهر لعمل كومبو', scoreLabel: 'النقاط', players: '1',
  },
  {
    id: 3, title: 'بينبول النحاس', subtitle: 'أطلق الكرة واضربها بالمضربين نحو المصدّات المضيئة',
    goal: 'اضرب المصدّات الذهبية لجمع النقاط ولا تدع الكرة تسقط بين المضربين',
    category: 'action', engine: 'pinball', accent: '#F59E0B', symbol: '◉',
    hint: 'انقر يسار/يمين أو الأسهم للمضارب', scoreLabel: 'النقاط', players: '1', isRealistic: true,
  },
  {
    id: 4, title: 'بلينكو الحظ', subtitle: 'أسقط الكرات عبر المسامير نحو خانات ×10 الذهبية',
    goal: 'اختر موضع الإسقاط لتصل كراتك إلى خانات المضاعفة ×10 في الأطراف',
    category: 'action', engine: 'plinko', accent: '#10B981', symbol: '∴',
    hint: 'انقر في الأعلى لإسقاط كرة', scoreLabel: 'النقاط', players: '1',
  },
  {
    id: 5, title: 'كاسر الطوب المطور', subtitle: 'حطّم الصفوف والتقط قوى التوسيع والكرة المزدوجة',
    goal: 'دمّر جميع قوالب الطوب وتجاوز الموجات المتصاعدة دون فقدان كراتك',
    category: 'action', engine: 'breakout', accent: '#E05A47', symbol: '▤',
    hint: 'حرك المؤشر أو الأسهم يمين/يسار', scoreLabel: 'النقاط', players: '1',
  },
  {
    id: 6, title: 'نفق الجاذبية', subtitle: 'اعكس الجاذبية بين السقف والأرض لتخطي الحواجز',
    goal: 'بدّل بين السقف والأرض قبل الاصطدام بالحواجز وتقدم لأبعد مسافة',
    category: 'action', engine: 'gravityFlip', accent: '#A78BFA', symbol: '⇅',
    hint: 'انقر أو مسافة لعكس الجاذبية', scoreLabel: 'المسافة', players: '1',
  },
  {
    id: 7, title: 'المذنب الدوار', subtitle: 'بدّل مدارك حول النجم وتفادَ النيازك المندفعة',
    goal: 'انقل مذنبك بين المدار الداخلي والخارجي للبقاء حياً أطول زمن',
    category: 'action', engine: 'orbitDash', accent: '#38BDF8', symbol: '◎',
    hint: 'انقر أو مسافة لتبديل المدار', scoreLabel: 'الثواني', players: '1',
  },
  {
    id: 8, title: 'دفاع القلعة', subtitle: 'فجّر موجات الكرات المدرعة قبل وصولها للبوابة',
    goal: 'اضغط على الأعداء قبل وصولهم لمركز القلعة لحماية حصنك',
    category: 'action', engine: 'towerDefend', accent: '#E05A47', symbol: '⛨',
    hint: 'انقر الكرات لتفجيرها بموجة صدمة', scoreLabel: 'النقاط', players: '1',
  },
  {
    id: 9, title: 'الثعبان الذهبي', subtitle: 'اجمع التفاح والثمار الذهبية وتجنب الاصطدام',
    goal: 'أطعم الثعبان للوصول لأطول حجم دون لمس جسمك أو الحواجز',
    category: 'action', engine: 'snake', accent: '#10B981', symbol: '∿',
    hint: 'الأسهم أو WASD أو السحب', scoreLabel: 'النقاط', players: '1',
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
    id: 14, title: 'هبوط المركبة', subtitle: 'تحكم بالدفع لتهبط بسلاسة فوق المنصة الذهبية',
    goal: 'اخفض سرعتك العمودية والأفقية لتلمس المنصة الذهبية بلطف قبل نفاد الوقود',
    category: 'skill', engine: 'lander', accent: '#F59E0B', symbol: '⟁',
    hint: 'اضغط مطولاً أو ↑ للدفع + الأسهم للتوجيه', scoreLabel: 'الوقود', players: '1', isRealistic: true,
  },
  {
    id: 15, title: 'سباق المسارات', subtitle: 'راوغ السيارات بسرعة عالية واجمع عملات النيترو',
    goal: 'غيّر مسارك لتفادي السيارات القادمة وجمع العملات لتسريع نتيجتك',
    category: 'skill', engine: 'laneRace', accent: '#38BDF8', symbol: '⫶',
    hint: 'انقر المسار أو الأسهم يمين/يسار', scoreLabel: 'المسافة', players: '1',
  },
  {
    id: 16, title: 'القفز اللانهائي', subtitle: 'اقفز فوق الحواجز مع تسارع الإيقاع واستخدم القفز المزدوج',
    goal: 'اقفز بالوقت المناسب (يدعم قفزتين بالهواء) لتجاوز أطول مسافة',
    category: 'skill', engine: 'runner', accent: '#10B981', symbol: '⌒',
    hint: 'انقر أو مسافة للقفز (قفزة مزدوجة)', scoreLabel: 'النقاط', players: '1',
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
    id: 20, title: 'قناص الحلقة', subtitle: 'أوقف المؤشر داخل القوس الذهبي مع تسارع الدوران',
    goal: 'اضغط في اللحظة التي يمر فيها المؤشر فوق القوس الذهبي الضيق',
    category: 'skill', engine: 'ringLock', accent: '#E05A47', symbol: '⊕',
    hint: 'انقر أو مسافة لحظة الإصابة', scoreLabel: 'الإصابات', players: '1',
  },

  // ================= NUMBERS & LOGIC (21–28) =================
  {
    id: 21, title: 'لوحة 100 الكلاسيكية', subtitle: 'اقفز مربعين أفقياً أو مربعاً قطرياً حتى 100',
    goal: 'املأ جميع خانات المربع 10×10 بالأرقام من 1 حتى 100 وفق قاعدة القفز',
    category: 'numbers', engine: 'grid100', accent: '#E5C17B', symbol: '100',
    hint: 'استخدم التلميح الذكي أو التراجع', scoreLabel: 'أفضل رقم', players: '1',
  },
  {
    id: 22, title: 'جولة الفارس', subtitle: 'تحرك كحصان الشطرنج واملأ رقعة 8×8 بالكامل',
    goal: 'زُر كل مربع في رقعة الشطرنج مرة واحدة فقط بحركة حرف L',
    category: 'numbers', engine: 'knightTour', accent: '#A78BFA', symbol: '♞',
    hint: 'اختر المربعات المضيئة المتاحة', scoreLabel: 'أفضل رقم', players: '1',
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
    id: 25, title: 'دمج 2048', subtitle: 'اسحب وادمج الأرقام المتماثلة لتصل إلى 2048',
    goal: 'ادمج المربعات المتشابهة لمضاعفة قيمتها والوصول إلى البلاطة 2048',
    category: 'numbers', engine: 'merge2048', accent: '#F59E0B', symbol: '2048',
    hint: 'الأسهم أو السحب لدمج المربعات', scoreLabel: 'النقاط', players: '1',
  },
  {
    id: 26, title: 'معركة المقاتلات', subtitle: 'اشتباك جوي فوق الغيوم عند الغروب ضد أسراب وقاذفات ضخمة',
    goal: 'أسقط المقاتلات المعادية والقاذفة العملاقة واستخدم الالتفاف لتفادي النيران',
    category: 'action', engine: 'jetFighter', accent: '#E05A47', symbol: '✈',
    hint: 'اسحب للمناورة · زر الالتفاف يحميك لحظياً', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 27, title: 'صمود الناجين', subtitle: 'قتال ليلي بضوء كشاف وبراميل وقود متفجرة ضد موجات الزومبي',
    goal: 'صوّب على الزومبي وفجّر براميل الوقود لإبادة المجموعات والبقاء حياً',
    category: 'action', engine: 'zombieSiege', accent: '#10B981', symbol: '☣',
    hint: 'المس لتوجيه الكشاف والإطلاق · WASD للحركة', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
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
    id: 30, title: 'كاسحة الألغام', subtitle: 'اكشف المربعات الآمنة وضع الأعلام فوق الألغام',
    goal: 'افتح جميع المربعات الخالية من الألغام بالاعتماد على أرقام الجوار',
    category: 'puzzle', engine: 'mines', accent: '#E05A47', symbol: '⚑',
    hint: 'بدّل بين وضع الكشف ووضع العلم', scoreLabel: 'انتصارات', players: '1',
  },
  {
    id: 31, title: 'إطفاء الأنوار', subtitle: 'أطفئ جميع المربعات المضيئة بأقل عدد من النقرات',
    goal: 'أغلق كل الأضواء الذهبية؛ كل نقرة تعكس حالة الخانة وجيرانها الأربعة',
    category: 'puzzle', engine: 'lights', accent: '#E5C17B', symbol: '☼',
    hint: 'الضغط يعكس الخانة وجيرانها', scoreLabel: 'حركات', lowerIsBetter: true, players: '1',
  },
  {
    id: 32, title: 'لغز ترتيب 15', subtitle: 'حرّك المربعات لترتيب الأرقام من 1 إلى 15',
    goal: 'أعد ترتيب الأرقام بالتسلسل 1–15 بترك الفراغ في الزاوية الأخيرة',
    category: 'puzzle', engine: 'sliding', accent: '#38BDF8', symbol: '15',
    hint: 'انقر المربع المجاور للفراغ', scoreLabel: 'حركات', lowerIsBetter: true, players: '1',
  },
  {
    id: 33, title: 'سيمون النغمات', subtitle: 'احفظ التسلسل اللوني والموسيقي وأعده بدقة',
    goal: 'كرّر نفس تسلسل الأضواء والنغمات الذي يزداد طولاً كل جولة',
    category: 'puzzle', engine: 'simon', accent: '#A78BFA', symbol: '♪',
    hint: 'شاهد النمط ثم كرره بدقة', scoreLabel: 'الجولات', players: '1',
  },
  {
    id: 34, title: 'تحدي الألوان', subtitle: 'هل يطابق معنى الكلمة لون الخط قبل انتهاء الوقت؟',
    goal: 'انتبه للون الخط المكتوب به الكلمة وليس معناها واضغط نعم أو لا',
    category: 'puzzle', engine: 'stroop', accent: '#F472B6', symbol: 'Aa',
    hint: 'تطابق المعنى مع لون الخط', scoreLabel: 'إجابات', players: '1',
  },

  // ================= BOARD & CLASSICS (35–40) =================
  {
    id: 35, title: 'إكس أو الذكية', subtitle: 'تحدَّ الجهاز أو صديقاً في مواجهة سريعة 3×3',
    goal: 'اصنع صفاً أو عموداً أو قطراً من 3 رموز متماثلة قبل خصمك',
    category: 'classic', engine: 'tictactoe', accent: '#E5C17B', symbol: '×○',
    hint: 'يدعم اللعب ضد الجهاز أو لاعبين', scoreLabel: 'انتصارات', players: '1-2',
  },
  {
    id: 36, title: 'أربعة على التوالي', subtitle: 'أسقط الأقراص واصنع صفاً من 4 ضد الجهاز أو صديق',
    goal: 'أسقط أقراصك في الأعمدة لتشكيل 4 متتالية أفقياً أو عمودياً أو قطرياً',
    category: 'classic', engine: 'connect4', accent: '#E05A47', symbol: '●4',
    hint: 'انقر العمود لإسقاط القرص', scoreLabel: 'انتصارات', players: '1-2',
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
    id: 39, title: 'سباق النرد إلى 100', subtitle: 'ارمِ النرد وقرّر متى تثبّت نقاطك قبل ظهور 1',
    goal: 'اجمع نقاط الجولة وثبّتها قبل أن يظهر رقم 1 فيصفّرها؛ أول من يبلغ 100 يفوز',
    category: 'classic', engine: 'dice', accent: '#E5C17B', symbol: '⚄',
    hint: 'ظهور 1 يصفّر نقاط الجولة الحالية', scoreLabel: 'انتصارات', players: '1',
  },
  {
    id: 40, title: 'كسر الشفرة السرية', subtitle: 'استنتج الرمز السري من 4 أرقام مختلفة بذكائك',
    goal: 'فك الرمز السري: الرقم الذهبي = رقم بمكانه الصحيح · الفضي = موجود بمكان آخر',
    category: 'classic', engine: 'codeBreaker', accent: '#10B981', symbol: '⚿',
    hint: 'ذهبي = موقع صحيح · فضي = رقم موجود', scoreLabel: 'محاولات', lowerIsBetter: true, players: '1',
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
    id: 45, title: 'رماية القوس والرياح', subtitle: 'صوّب مع حساب سرعة الرياح والجاذبية لإصابة المركز',
    goal: 'اضغط واسحب لشد الوتر ثم أفلت لإصابة الدائرة الذهبية (10 نقاط)',
    category: 'sports', engine: 'archery', accent: '#F59E0B', symbol: '🏹',
    hint: 'راقب اتجاه الرياح أعلى الشاشة قبل الإطلاق', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 46, title: 'كرة السلة', subtitle: 'قوس رمي فيزيائي مع ارتداد اللوح والشبكة المتحركة',
    goal: 'اسحب نحو السلة لتسديد الرمية واكسب نقاط إضافية للرميات الصافية (سويش)',
    category: 'sports', engine: 'basketball', accent: '#E05A47', symbol: '🏀',
    hint: 'اسحب الكرة للأعلى نحو الحلقة لتحديد القوس', scoreLabel: 'النقاط', players: '1', isNew: true, isRealistic: true,
  },
  {
    id: 47, title: 'دارتس 301', subtitle: 'لوح دارتس كلاسيكي بقطاعات المزدوج والثلاثي حتى الصفر',
    goal: 'انزل بنتيجتك من 301 إلى الصفر بإصابة القطاعات العالية بأقل رميات',
    category: 'sports', engine: 'darts', accent: '#E05A47', symbol: '◎',
    hint: 'اضغط لإيقاف التصويب وإطلاق السهم', scoreLabel: 'المتبقي', lowerIsBetter: true, players: '1-2', isNew: true, isRealistic: true,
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
    id: 50, title: 'مواجهة ردة الفعل (2–4)', subtitle: 'تدوير للطاولة و3 تحديات (إشارة · ألوان · حساب) وعداد مللي ثانية',
    goal: 'كن أول من يضغط منطقته عند الإشارة أو التطابق الصحيح لحصد 5 جولات',
    category: 'classic', engine: 'partyReflex', accent: '#38BDF8', symbol: '⚡',
    hint: 'فعّل «تدوير للطاولة» للعب وجهاً لوجه', scoreLabel: 'الجولات', players: '2-4', isRealistic: true,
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
