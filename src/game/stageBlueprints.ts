// Deterministic 100-Unique-Stage Blueprint Generator
// Every (gameId, stage 1..100) yields:
// - Progressively rising difficulty, complexity, speed, and hazards from stage 1 -> 100
// - A genuinely unique 3D-feel Model Kit (entityShape + obstacleModel + frameStyle + surfacePattern)
// - A distinct visual biome palette, atmospheric weather, and layout seed

export interface StagePalette {
  id: string;
  name: string;
  bgTop: string;
  bgMid: string;
  bgBot: string;
  accent: string;
  secondary: string;
  hazard: string;
  surface: string;
}

export type StageAtmosphere =
  | 'clear'
  | 'rain'
  | 'snow'
  | 'embers'
  | 'sandstorm'
  | 'spotlight'
  | 'electric'
  | 'sakura'
  | 'golden'
  | 'boss';

export type StageEntityShape =
  | 'circle'
  | 'hex'
  | 'diamond'
  | 'octa'
  | 'star'
  | 'shield'
  | 'crystal'
  | 'gear'
  | 'triangle'
  | 'prism';

export type StageObstacleModel =
  | 'pillars'
  | 'spikes'
  | 'arches'
  | 'gears'
  | 'crystals'
  | 'barriers'
  | 'turrets'
  | 'runes'
  | 'totems'
  | 'pyramids';

export type StageFrameStyle =
  | 'classic'
  | 'beveled'
  | 'octagonal'
  | 'scalloped'
  | 'notched'
  | 'fortress'
  | 'cyber'
  | 'royal'
  | 'tribal'
  | 'crystal';

export type StageSurfaceKind =
  | 'felt'
  | 'wood'
  | 'grass'
  | 'slate'
  | 'sand'
  | 'lane'
  | 'carbon'
  | 'marble'
  | 'ice'
  | 'lava'
  | 'asphalt';

export type StageTwist =
  | 'goldenRain'
  | 'comboFever'
  | 'bossTarget'
  | 'timeOrbs'
  | 'meteorShower'
  | 'mysteryBox'
  | 'starRush'
  | 'emeraldShield'
  | 'crownChase'
  | 'prismBlast';

export interface StageBlueprint {
  gameId: number;
  level: number;
  seed: number;
  chapter: number; // 1..5 (20 stages per chapter)
  chapterName: string;
  palette: StagePalette;
  atmosphere: StageAtmosphere;
  atmosphereLabel: string;
  hueRotate: number;
  timed: boolean;
  scoreTarget: number;
  modifierId: string;
  modifierLabel: string;
  isBoss: boolean;
  isBonus: boolean;
  patternId: number; // 0..11
  obstacleCount: number; // 3..14 escalating with stage
  hazardCount: number; // 0..7 escalating with stage
  hazardLabel: string;
  complexityLevel: number; // 1..5 escalating with chapter
  targetCount: number; // 8..26 escalating with stage
  timeLimit: number; // EXACTLY 60 seconds (1 minute) per stage!
  speedMult: number; // 1.00 -> 1.66 progressive scaling
  gravityScale: number; // 0.80 -> 1.28 escalating variance
  wind: number; // scales progressively with stage
  hueShift: number;
  stageCode: string;
  // Unique per-stage 3D-feel Model Kit
  entityShape: StageEntityShape;
  entityShapeLabel: string;
  obstacleModel: StageObstacleModel;
  obstacleModelLabel: string;
  frameStyle: StageFrameStyle;
  frameStyleLabel: string;
  surfacePattern: StageSurfaceKind;
  modelName: string;
  modelIndex: number; // 1..100 unique index
  // Exciting per-stage interactive Fun Twist
  twist: StageTwist;
  twistLabel: string;
  twistIcon: string;
  twistDesc: string;
}

export const STAGE_TWISTS: Array<{ id: StageTwist; label: string; icon: string; desc: string }> = [
  { id: 'goldenRain', label: 'مطر الجواهر ×2', icon: '💎', desc: 'انقر الجواهر الذهبية لمضاعفة النقاط' },
  { id: 'comboFever', label: 'حمى الكومبو ×3', icon: '🔥', desc: 'مكافآت كومبو سريعة ومشتعلة' },
  { id: 'bossTarget', label: 'تحدي الدرع الملكي', icon: '🛡', desc: 'حطّم الدرع المتنقل لنقاط ضخمة' },
  { id: 'timeOrbs', label: 'أجرام الطاقة', icon: '💠', desc: 'التقط أجرام الطاقة لرفع نتيجتك' },
  { id: 'meteorShower', label: 'مطر النيازك', icon: '☄', desc: 'أوقف النيازك النارية بسرعة' },
  { id: 'mysteryBox', label: 'صندوق المفاجآت', icon: '🎁', desc: 'افتح الصناديق السحرية لمكافآت عشوائية' },
  { id: 'starRush', label: 'اندفاع النجوم', icon: '⭐', desc: 'اصطد النجوم السريعة لكسب كومبو' },
  { id: 'emeraldShield', label: 'طاقة الزمرد', icon: '💚', desc: 'اجمع الزمرد المتوهج لنقاط فورية' },
  { id: 'crownChase', label: 'مطاردة التاج', icon: '👑', desc: 'اقبض على التاج الذهبي الهارب' },
  { id: 'prismBlast', label: 'انفجار الموشور', icon: '🌈', desc: 'فجّر الموشورات لتسلسل مكافآت' },
];

export const STAGE_PALETTES: StagePalette[] = [
  { id: 'royal', name: 'الليل الملكي', bgTop: '#060F1C', bgMid: '#0F2540', bgBot: '#182C3F', accent: '#F4C44E', secondary: '#4FC3F7', hazard: '#EF4444', surface: '#122638' },
  { id: 'volcano', name: 'بركان الحمم', bgTop: '#1A0707', bgMid: '#3D100C', bgBot: '#5A1B10', accent: '#FB923C', secondary: '#FACC15', hazard: '#FF3B30', surface: '#2C0F0B' },
  { id: 'emerald', name: 'الواحة الزمردية', bgTop: '#041A14', bgMid: '#0B3A2C', bgBot: '#12533F', accent: '#34D399', secondary: '#FDE047', hazard: '#F43F5E', surface: '#0B2D22' },
  { id: 'arctic', name: 'الجليد السماوي', bgTop: '#051526', bgMid: '#0C2F52', bgBot: '#184A73', accent: '#7DD3FC', secondary: '#E0F2FE', hazard: '#FB7185', surface: '#0E2740' },
  { id: 'solar', name: 'كثبان الذهب', bgTop: '#1F1205', bgMid: '#4A2B0E', bgBot: '#6B3F14', accent: '#FBBF24', secondary: '#FEF08A', hazard: '#DC2626', surface: '#38210C' },
  { id: 'amethyst', name: 'سديم البنفسج', bgTop: '#140826', bgMid: '#2B114E', bgBot: '#3C1B68', accent: '#C084FC', secondary: '#22D3EE', hazard: '#F43F5E', surface: '#210E3C' },
  { id: 'abyss', name: 'أعماق المحيط', bgTop: '#02101A', bgMid: '#06263A', bgBot: '#093B52', accent: '#2DD4BF', secondary: '#60A5FA', hazard: '#F97316', surface: '#061F2E' },
  { id: 'citadel', name: 'القلعة الذهبية', bgTop: '#191408', bgMid: '#362A12', bgBot: '#4E3C19', accent: '#FDE68A', secondary: '#F59E0B', hazard: '#EF4444', surface: '#2B210E' },
  { id: 'sakura', name: 'غسق الكرز', bgTop: '#1C0A17', bgMid: '#3B1531', bgBot: '#532043', accent: '#F472B6', secondary: '#FDE68A', hazard: '#FB7185', surface: '#2D1026' },
  { id: 'storm', name: 'عاصفة النيازك', bgTop: '#0B0F17', bgMid: '#1E293B', bgBot: '#334155', accent: '#38BDF8', secondary: '#E2E8F0', hazard: '#F59E0B', surface: '#182230' },
  { id: 'jade', name: 'غابة الخيزران', bgTop: '#071B10', bgMid: '#113A22', bgBot: '#1B5A35', accent: '#84CC16', secondary: '#BEF264', hazard: '#F97316', surface: '#0E2E1B' },
  { id: 'copper', name: 'وادي النحاس', bgTop: '#1D0F0A', bgMid: '#432016', bgBot: '#6B3423', accent: '#FB923C', secondary: '#FDE68A', hazard: '#EF4444', surface: '#321810' },
  { id: 'coral', name: 'الشعاب المرجانية', bgTop: '#081822', bgMid: '#0F3B4C', bgBot: '#166078', accent: '#FB7185', secondary: '#2DD4BF', hazard: '#FACC15', surface: '#0C2B38' },
  { id: 'crimson', name: 'الوردة القرمزية', bgTop: '#1C0710', bgMid: '#441225', bgBot: '#691E3A', accent: '#F43F5E', secondary: '#FDA4AF', hazard: '#FACC15', surface: '#310D1B' },
  { id: 'mirage', name: 'سراب الصحراء', bgTop: '#1B140C', bgMid: '#3E2E1B', bgBot: '#5E4728', accent: '#FCD34D', secondary: '#38BDF8', hazard: '#EF4444', surface: '#2E2214' },
  { id: 'indigo', name: 'سماء النيلي', bgTop: '#0A0A22', bgMid: '#1A1A4C', bgBot: '#292972', accent: '#818CF8', secondary: '#38BDF8', hazard: '#F472B6', surface: '#141438' },
];

const CHAPTER_NAMES = [
  'بوابة الانطلاق',
  'ميدان التحدي',
  'وادي المخاطر',
  'حصن المحترفين',
  'عرش الأساطير',
];

const ENTITY_SHAPES: Array<{ id: StageEntityShape; label: string }> = [
  { id: 'circle', label: 'كرات ملكية' },
  { id: 'hex', label: 'سداسيات' },
  { id: 'diamond', label: 'ماسات' },
  { id: 'octa', label: 'ثمانيات' },
  { id: 'star', label: 'نجوم' },
  { id: 'shield', label: 'دروع' },
  { id: 'crystal', label: 'بلورات' },
  { id: 'gear', label: 'تروس' },
  { id: 'triangle', label: 'أهرامات' },
  { id: 'prism', label: 'موشورات' },
];

const OBSTACLE_MODELS: Array<{ id: StageObstacleModel; label: string }> = [
  { id: 'pillars', label: 'أعمدة' },
  { id: 'spikes', label: 'أشواك' },
  { id: 'arches', label: 'أقواس' },
  { id: 'gears', label: 'تروس دوّارة' },
  { id: 'crystals', label: 'مسلات بلورية' },
  { id: 'barriers', label: 'حواجز مدرعة' },
  { id: 'turrets', label: 'أبراج مراقبة' },
  { id: 'runes', label: 'أحجار رونية' },
  { id: 'totems', label: 'تماثيل حجرية' },
  { id: 'pyramids', label: 'بوابات هرمية' },
];

const FRAME_STYLES: Array<{ id: StageFrameStyle; label: string }> = [
  { id: 'classic', label: 'كلاسيكي' },
  { id: 'beveled', label: 'مشطوف' },
  { id: 'octagonal', label: 'ثماني' },
  { id: 'scalloped', label: 'مقوّس' },
  { id: 'notched', label: 'مُسنن' },
  { id: 'fortress', label: 'قلعة' },
  { id: 'cyber', label: 'نيون' },
  { id: 'royal', label: 'ملكي' },
  { id: 'tribal', label: 'منحوت' },
  { id: 'crystal', label: 'بلوري' },
];

const SURFACE_CYCLE: StageSurfaceKind[] = [
  'slate', 'marble', 'felt', 'carbon', 'ice', 'sand', 'wood', 'grass', 'asphalt', 'lane', 'lava',
];

const HAZARD_NAMES = [
  'آمنة نسبياً',
  'عوائق متحركة',
  'أشواك حادة',
  'مناشير دوّارة',
  'شعاع ليزر',
  'صخور متساقطة',
  'ألغام متفجرة',
  'دوامات سحب',
  'نيازك نارية',
  'أبراج زعيم',
];

const MODIFIERS: Array<{ id: string; label: string; grav?: number; spd?: number; wind?: number }> = [
  { id: 'classic', label: 'تشكيل متوازن' },
  { id: 'tailwind', label: 'رياح جانبية', wind: 0.52 },
  { id: 'headwind', label: 'رياح معاكسة', wind: -0.62 },
  { id: 'lowgrav', label: 'جاذبية منخفضة', grav: 0.84 },
  { id: 'heavy', label: 'جاذبية ثقيلة', grav: 1.22 },
  { id: 'turbo', label: 'سرعة توربو', spd: 1.12 },
  { id: 'mirror', label: 'تشكيل معكوس' },
  { id: 'dense', label: 'عوائق كثيفة' },
  { id: 'precision', label: 'مناطق ضيقة' },
  { id: 'chaos', label: 'مخاطر متقلبة', wind: 0.48, spd: 1.10 },
  { id: 'golden', label: 'مرحلة ذهبية ×2' },
  { id: 'endurance', label: 'مواجهة زعيم' },
];

// Fast deterministic PRNG (Mulberry32)
export function createStageRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const ATMOSPHERE_META: Record<StageAtmosphere, { label: string; icon: string }> = {
  clear: { label: 'سماء صافية', icon: '☀' },
  rain: { label: 'عاصفة مطرية', icon: '🌧' },
  snow: { label: 'عاصفة ثلجية', icon: '❄' },
  embers: { label: 'جمر بركاني', icon: '🔥' },
  sandstorm: { label: 'عاصفة رملية', icon: '🏜' },
  spotlight: { label: 'كشاف الليل', icon: '🔦' },
  electric: { label: 'برق نيون', icon: '⚡' },
  sakura: { label: 'أزهار الكرز', icon: '🌸' },
  golden: { label: 'مطر ذهبي ×2', icon: '✨' },
  boss: { label: 'ساحة الزعيم', icon: '👑' },
};

const ATMOSPHERE_CYCLE: StageAtmosphere[] = [
  'clear',
  'rain',
  'spotlight',
  'embers',
  'snow',
  'sandstorm',
  'electric',
  'sakura',
];

// Deterministic bijection across 100 unique stages
export function getJourneyGameId(journeyStage: number): number {
  const s = Math.max(1, Math.min(100, Math.floor(journeyStage) || 1));
  const pos = s - 1; // 0..99
  return ((pos * 37) % 100) + 1;
}

export function getStageBlueprint(gameId: number, rawLevel = 1): StageBlueprint {
  const level = Math.max(1, Math.min(100, Math.floor(rawLevel) || 1));
  const tier = (level - 1) / 99; // 0.0 (stage 1) -> 1.0 (stage 100)
  const seed = Math.imul((gameId * 2654435761) ^ (level * 40503), 2246822519) >>> 0;
  const rng = createStageRng(seed);

  const chapter = Math.min(5, Math.ceil(level / 20)); // 5 chapters × 20 stages = 100
  const chapterName = CHAPTER_NAMES[chapter - 1];
  const isBoss = level % 10 === 0;
  const isBonus = !isBoss && level % 7 === 0;

  // Prime-stride palette selection so adjacent stages NEVER share a palette
  const palIdx = ((level - 1) * 5 + gameId * 3) % STAGE_PALETTES.length;
  const basePal = STAGE_PALETTES[palIdx];
  const hueShift = Math.round((rng() - 0.5) * 32);
  const palette: StagePalette = {
    ...basePal,
    bgTop: shiftHexLight(basePal.bgTop, hueShift * 0.14),
    bgMid: shiftHexLight(basePal.bgMid, hueShift * 0.18),
    bgBot: shiftHexLight(basePal.bgBot, hueShift * 0.14),
  };

  // Mathematically bijective 100-combo Model Kit: ALL 10×10 = 100 unique (entityShape, obstacleModel) pairs!
  // Using det=1 mod 10 (a=1,b=1,c=1,d=2): guarantees ZERO repeats AND ZERO adjacent same shape, obstacle, or frame!
  const modelZero = (level - 1 + gameId * 37) % 100;
  const mq = Math.floor(modelZero / 10);
  const mr = modelZero % 10;
  const entityIdx = (mq + mr) % ENTITY_SHAPES.length;
  const obstacleIdx = (mq + mr * 2) % OBSTACLE_MODELS.length;
  const frameIdx = ((level - 1) * 3 + gameId * 7) % FRAME_STYLES.length;
  const twistIdx = ((level - 1) * 3 + gameId * 7) % STAGE_TWISTS.length;
  const twistDef = STAGE_TWISTS[twistIdx];
  const surfacePattern = SURFACE_CYCLE[((level - 1) * 4 + gameId * 2) % SURFACE_CYCLE.length];

  const entityDef = ENTITY_SHAPES[entityIdx];
  const obstacleDef = OBSTACLE_MODELS[obstacleIdx];
  const frameDef = FRAME_STYLES[frameIdx];
  const modelName = `${entityDef.label} · ${obstacleDef.label}`;

  const atmosphere: StageAtmosphere = isBoss
    ? 'boss'
    : isBonus
    ? 'golden'
    : ATMOSPHERE_CYCLE[(level - 1 + gameId) % ATMOSPHERE_CYCLE.length];
  const atmosphereLabel = ATMOSPHERE_META[atmosphere].label;
  // Vivid golden-angle hue rotation so every stage looks visually unmistakable
  const hueRotate = level === 1 ? 0 : Math.round((((level - 1) * 137.5 + gameId * 31) % 300) - 150);

  const modIdx = isBoss ? 11 : isBonus ? 10 : Math.floor(rng() * (MODIFIERS.length - 2));
  const mod = MODIFIERS[modIdx];

  // Progressive difficulty, speed, complexity, and hazards from stage 1 -> 100!
  const speedBase = 1.07 + tier * 0.62 + (isBoss ? 0.1 : 0);
  const speedMult = Number(Math.min(1.82, speedBase * (mod.spd ?? 1.0)).toFixed(2));
  const gravSpread = 0.06 + tier * 0.25;
  const gravityScale = Number(
    (mod.grav ? (1 + (mod.grav - 1) * (0.55 + tier * 0.5)) : 1 + (rng() * 2 - 1) * gravSpread).toFixed(2)
  );
  const windAmp = 0.1 + tier * 0.86;
  const wind = Number(
    (mod.wind ? mod.wind * (0.45 + tier * 0.68) : (rng() * 2 - 1) * windAmp).toFixed(2)
  );

  const patternId = (level * 5 + gameId * 3) % 12;
  const obstacleCount = Math.min(16, 4 + Math.floor(tier * 11) + (isBoss ? 1 : 0));
  const hazardCount = level <= 1 ? 0 : Math.min(8, 1 + Math.floor(tier * 6.4) + (isBoss ? 1 : 0));
  const targetCount = Math.min(30, 9 + Math.floor(tier * 17) + (isBoss ? 3 : 0));
  const timeLimit = 60;
  const timed = false;
  const complexityLevel = Math.min(5, Math.ceil((level + (isBoss ? 8 : 0)) / 20));
  const scoreTarget = Math.round(60 + tier * 270 + (isBoss ? 55 : isBonus ? 30 : 0));

  const hazardLabel =
    hazardCount === 0
      ? HAZARD_NAMES[0]
      : isBoss
      ? HAZARD_NAMES[9]
      : HAZARD_NAMES[1 + ((level * 3 + chapter) % (HAZARD_NAMES.length - 2))];

  const modifierLabel = isBoss
    ? `زعيم · ${twistDef.label}`
    : isBonus
    ? `ذهبية ×2 · ${twistDef.label}`
    : `${twistDef.label} · ${hazardLabel}`;

  return {
    gameId,
    level,
    seed,
    chapter,
    chapterName,
    palette,
    atmosphere,
    atmosphereLabel,
    hueRotate,
    timed,
    scoreTarget,
    modifierId: isBoss ? 'boss' : isBonus ? 'bonus' : mod.id,
    modifierLabel,
    isBoss,
    isBonus,
    patternId,
    obstacleCount,
    hazardCount,
    hazardLabel,
    complexityLevel,
    targetCount,
    timeLimit,
    speedMult,
    gravityScale,
    wind,
    hueShift,
    stageCode: `C${chapter}-M${String(modelZero + 1).padStart(2, '0')}-${String(level).padStart(3, '0')}`,
    entityShape: entityDef.id,
    entityShapeLabel: entityDef.label,
    obstacleModel: obstacleDef.id,
    obstacleModelLabel: obstacleDef.label,
    frameStyle: frameDef.id,
    frameStyleLabel: frameDef.label,
    surfacePattern,
    modelName,
    modelIndex: modelZero + 1,
    twist: twistDef.id,
    twistLabel: twistDef.label,
    twistIcon: twistDef.icon,
    twistDesc: twistDef.desc,
  };
}

function shiftHexLight(hex: string, delta: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const n = parseInt(clean, 16);
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const r = clamp(((n >> 16) & 255) + delta);
  const g = clamp(((n >> 8) & 255) + delta * 0.8);
  const b = clamp((n & 255) + delta * 1.1);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

// Reusable geometry path builder for all 10 unique stage entity shapes (zero allocations)
export function traceStageShapePath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  shape: StageEntityShape,
  rot = 0
): void {
  ctx.beginPath();
  if (shape === 'circle') {
    ctx.arc(x, y, r, 0, Math.PI * 2);
    return;
  }
  if (shape === 'hex' || shape === 'octa' || shape === 'triangle') {
    const sides = shape === 'hex' ? 6 : shape === 'octa' ? 8 : 3;
    const base = shape === 'triangle' ? -Math.PI / 2 : shape === 'octa' ? Math.PI / 8 : 0;
    for (let i = 0; i < sides; i++) {
      const a = base + rot + (i * Math.PI * 2) / sides;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    return;
  }
  if (shape === 'diamond') {
    const cos = Math.cos(rot), sin = Math.sin(rot);
    const pts: Array<[number, number]> = [[0, -r * 1.08], [r * 0.92, 0], [0, r * 1.08], [-r * 0.92, 0]];
    pts.forEach(([px, py], i) => {
      const rx = x + px * cos - py * sin;
      const ry = y + px * sin + py * cos;
      if (i === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    });
    ctx.closePath();
    return;
  }
  if (shape === 'star') {
    const spikes = 5;
    for (let i = 0; i < spikes * 2; i++) {
      const rad = i % 2 === 0 ? r * 1.05 : r * 0.56;
      const a = -Math.PI / 2 + rot + (i * Math.PI) / spikes;
      const px = x + Math.cos(a) * rad;
      const py = y + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    return;
  }
  if (shape === 'shield') {
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + r * 0.88, y - r * 0.62);
    ctx.lineTo(x + r * 0.72, y + r * 0.34);
    ctx.quadraticCurveTo(x + r * 0.32, y + r * 0.86, x, y + r * 1.02);
    ctx.quadraticCurveTo(x - r * 0.32, y + r * 0.86, x - r * 0.72, y + r * 0.34);
    ctx.lineTo(x - r * 0.88, y - r * 0.62);
    ctx.closePath();
    return;
  }
  if (shape === 'crystal') {
    const cos = Math.cos(rot), sin = Math.sin(rot);
    const pts: Array<[number, number]> = [
      [0, -r * 1.06],
      [r * 0.66, -r * 0.44],
      [r * 0.82, r * 0.28],
      [0, r * 1.04],
      [-r * 0.82, r * 0.28],
      [-r * 0.66, -r * 0.44],
    ];
    pts.forEach(([px, py], i) => {
      const rx = x + px * cos - py * sin;
      const ry = y + px * sin + py * cos;
      if (i === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    });
    ctx.closePath();
    return;
  }
  if (shape === 'gear') {
    const teeth = 8;
    for (let i = 0; i < teeth * 2; i++) {
      const a0 = rot + (i * Math.PI) / teeth;
      const a1 = rot + ((i + 0.75) * Math.PI) / teeth;
      const rad = i % 2 === 0 ? r * 1.02 : r * 0.76;
      const px0 = x + Math.cos(a0) * rad;
      const py0 = y + Math.sin(a0) * rad;
      const px1 = x + Math.cos(a1) * rad;
      const py1 = y + Math.sin(a1) * rad;
      if (i === 0) ctx.moveTo(px0, py0);
      else ctx.lineTo(px0, py0);
      ctx.lineTo(px1, py1);
    }
    ctx.closePath();
    return;
  }
  // prism (beveled rounded square)
  ctx.roundRect(x - r * 0.88, y - r * 0.88, r * 1.76, r * 1.76, r * 0.34);
}

// Helper for crisp atmospheric stage background rendering shared across games
export function drawStageBackdrop(
  ctx: CanvasRenderingContext2D,
  vw: number,
  vh: number,
  bp: StageBlueprint,
  timeSec: number,
  opts?: { stars?: boolean; grid?: boolean; sunY?: number }
): void {
  const g = ctx.createLinearGradient(0, 0, 0, vh);
  g.addColorStop(0, bp.palette.bgTop);
  g.addColorStop(0.55, bp.palette.bgMid);
  g.addColorStop(1, bp.palette.bgBot);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, vw, vh);

  // Ambient seeded horizon glow orb unique to stage
  const rng = createStageRng(bp.seed ^ 0x9e3779b9);
  const sunX = vw * (0.2 + rng() * 0.6);
  const sunY = opts?.sunY ?? vh * (0.16 + rng() * 0.22);
  const sg = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 210);
  sg.addColorStop(0, `${bp.palette.accent}44`);
  sg.addColorStop(0.5, `${bp.palette.secondary}18`);
  sg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sg;
  ctx.fillRect(0, 0, vw, vh);

  // Subtle background silhouette matching the stage's unique model shape!
  ctx.save();
  ctx.globalAlpha = 0.08;
  ctx.strokeStyle = bp.palette.accent;
  ctx.lineWidth = 2;
  const motifCount = 3 + (bp.complexityLevel);
  for (let i = 0; i < motifCount; i++) {
    const mx = rng() * vw;
    const my = rng() * vh * 0.72;
    const mr = 24 + rng() * 44;
    traceStageShapePath(ctx, mx, my, mr, bp.entityShape, timeSec * 0.14 * (i % 2 === 0 ? 1 : -1) + i);
    ctx.stroke();
  }
  ctx.restore();

  if (opts?.stars !== false) {
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    const starCount = 18 + (bp.patternId % 8) * 3;
    for (let i = 0; i < starCount; i++) {
      const sx = rng() * vw;
      const sy = rng() * vh * 0.68;
      const sr = 0.8 + rng() * 1.5;
      const tw = 0.45 + 0.55 * Math.sin(timeSec * (1.2 + rng() * 2) + i);
      ctx.globalAlpha = tw * 0.55;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  if (opts?.grid) {
    ctx.strokeStyle = `${bp.palette.secondary}14`;
    ctx.lineWidth = 1;
    const step = 36 + (bp.patternId % 3) * 10;
    for (let x = 0; x < vw; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, vh);
      ctx.stroke();
    }
    for (let y = 0; y < vh; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(vw, y);
      ctx.stroke();
    }
  }
}

// Compact in-canvas stage pill showing exact stage number, model & hazard level
export function drawStageBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  bp: StageBlueprint
): void {
  const txt = bp.isBoss
    ? `★ زعيم م${bp.level} · ${bp.entityShapeLabel}`
    : bp.isBonus
    ? `◆ ذهبية م${bp.level} · ${bp.entityShapeLabel}`
    : `م${bp.level}/100 · ${bp.entityShapeLabel}`;
  ctx.save();
  ctx.font = '800 11px "Cairo", sans-serif';
  const tw = Math.max(92, ctx.measureText(txt).width + 18);
  ctx.fillStyle = bp.isBoss ? 'rgba(185,28,28,0.82)' : bp.isBonus ? 'rgba(180,120,10,0.82)' : 'rgba(6,14,24,0.74)';
  ctx.strokeStyle = bp.isBoss ? '#FCA5A5' : bp.palette.accent;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(x - tw * 0.5, y - 11, tw, 22, 9);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFFDF5';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(txt, x, y + 0.5);
  ctx.restore();
}
