// Deterministic 500-Unique-Stage Blueprint Generator
// Every (gameId, stage 1..500) yields a genuinely distinct visual biome, layout seed,
// obstacle pattern, physics modifier (wind/gravity/tempo), objective target & boss/bonus tag.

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

export interface StageBlueprint {
  gameId: number;
  level: number;
  seed: number;
  chapter: number; // 1..10 (50 stages per chapter)
  chapterName: string;
  palette: StagePalette;
  modifierId: string;
  modifierLabel: string;
  isBoss: boolean;
  isBonus: boolean;
  patternId: number; // 0..11 distinct structural formation
  obstacleCount: number; // varies uniquely per stage
  targetCount: number; // unique mission target per stage
  timeLimit: number; // seconds, varied per stage
  speedMult: number; // fair progression 1.0..1.72
  gravityScale: number; // 0.78..1.28
  wind: number; // -1.0..1.0 normalized wind vector
  hueShift: number; // -24..24 subtle per-stage color identity
  stageCode: string; // e.g. "M-042-C1"
}

export const STAGE_PALETTES: StagePalette[] = [
  { id: 'royal', name: 'الليل الملكي', bgTop: '#060F1C', bgMid: '#0F2540', bgBot: '#182C3F', accent: '#F5C451', secondary: '#38BDF8', hazard: '#EF4444', surface: '#122638' },
  { id: 'volcano', name: 'بركان الحمم', bgTop: '#1A0707', bgMid: '#3D100C', bgBot: '#5A1B10', accent: '#FB923C', secondary: '#FACC15', hazard: '#FF3B30', surface: '#2C0F0B' },
  { id: 'emerald', name: 'الواحة الزمردية', bgTop: '#041A14', bgMid: '#0B3A2C', bgBot: '#12533F', accent: '#34D399', secondary: '#FDE047', hazard: '#F43F5E', surface: '#0B2D22' },
  { id: 'arctic', name: 'الجليد السماوي', bgTop: '#051526', bgMid: '#0C2F52', bgBot: '#184A73', accent: '#7DD3FC', secondary: '#FFFFFF', hazard: '#FB7185', surface: '#0E2740' },
  { id: 'solar', name: 'كثبان الذهب', bgTop: '#1F1205', bgMid: '#4A2B0E', bgBot: '#6B3F14', accent: '#FBBF24', secondary: '#FEF08A', hazard: '#DC2626', surface: '#38210C' },
  { id: 'amethyst', name: 'سديم البنفسج', bgTop: '#140826', bgMid: '#2B114E', bgBot: '#3C1B68', accent: '#C084FC', secondary: '#22D3EE', hazard: '#F43F5E', surface: '#210E3C' },
  { id: 'abyss', name: 'أعماق المحيط', bgTop: '#02101A', bgMid: '#06263A', bgBot: '#093B52', accent: '#2DD4BF', secondary: '#60A5FA', hazard: '#F97316', surface: '#061F2E' },
  { id: 'citadel', name: 'القلعة الذهبية', bgTop: '#191408', bgMid: '#362A12', bgBot: '#4E3C19', accent: '#FDE68A', secondary: '#F59E0B', hazard: '#EF4444', surface: '#2B210E' },
  { id: 'sakura', name: 'غسق الكرز', bgTop: '#1C0A17', bgMid: '#3B1531', bgBot: '#532043', accent: '#F472B6', secondary: '#FDE68A', hazard: '#FB7185', surface: '#2D1026' },
  { id: 'storm', name: 'عاصفة النيازك', bgTop: '#0B0F17', bgMid: '#1E293B', bgBot: '#334155', accent: '#38BDF8', secondary: '#E2E8F0', hazard: '#F59E0B', surface: '#182230' },
];

const CHAPTER_NAMES = [
  'بوابة الانطلاق',
  'ميدان التحدي',
  'وادي العواصف',
  'قمة المحترفين',
  'متاهة اللهب',
  'أفق النجوم',
  'حصن العمالقة',
  'معركة الأعماق',
  'عصر الأساطير',
  'عرش الأبطال',
];

const MODIFIERS: Array<{ id: string; label: string; grav?: number; spd?: number; wind?: number }> = [
  { id: 'classic', label: 'تشكيل متوازن' },
  { id: 'tailwind', label: 'رياح مساعدة', wind: 0.55 },
  { id: 'headwind', label: 'رياح معاكسة', wind: -0.65 },
  { id: 'lowgrav', label: 'جاذبية قمرية', grav: 0.8 },
  { id: 'heavy', label: 'جاذبية مضاعفة', grav: 1.24 },
  { id: 'turbo', label: 'إيقاع توربو', spd: 1.18 },
  { id: 'mirror', label: 'تشكيل معكوس' },
  { id: 'dense', label: 'موجات كثيفة' },
  { id: 'precision', label: 'دقة قنّاص' },
  { id: 'chaos', label: 'مناورة متقلبة', wind: 0.4, spd: 1.12 },
  { id: 'golden', label: 'مضاعف ذهبي' },
  { id: 'endurance', label: 'تحدي الصمود' },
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

export function getStageBlueprint(gameId: number, rawLevel = 1): StageBlueprint {
  const level = Math.max(1, Math.min(500, Math.floor(rawLevel) || 1));
  const seed = Math.imul(gameId * 2654435761 ^ level * 40503, 2246822519) >>> 0;
  const rng = createStageRng(seed);

  const chapter = Math.min(10, Math.ceil(level / 50));
  const chapterName = CHAPTER_NAMES[chapter - 1];
  const isBoss = level % 10 === 0;
  const isBonus = !isBoss && level % 7 === 0;

  // Palette shifts every stage band AND mixes with gameId so no two games/stages feel identical
  const palIdx = (level - 1 + gameId * 3 + Math.floor((level - 1) / 5) * 2) % STAGE_PALETTES.length;
  const basePal = STAGE_PALETTES[palIdx];
  const hueShift = Math.round((rng() - 0.5) * 34);
  const palette: StagePalette = {
    ...basePal,
    bgTop: shiftHexLight(basePal.bgTop, hueShift * 0.12),
    bgMid: shiftHexLight(basePal.bgMid, hueShift * 0.18),
    bgBot: shiftHexLight(basePal.bgBot, hueShift * 0.14),
  };

  const modIdx = isBoss ? 11 : isBonus ? 10 : Math.floor(rng() * (MODIFIERS.length - 2));
  const mod = MODIFIERS[modIdx];

  const progress = (level - 1) / 499; // 0..1 across all 500 stages
  const waveMod = 0.08 * Math.sin(level * 0.63 + gameId);
  const speedMult = Number(
    Math.min(1.85, (1 + progress * 0.62 + waveMod) * (mod.spd ?? 1) * (isBoss ? 1.08 : 1)).toFixed(3)
  );
  const gravityScale = Number(
    Math.max(0.75, Math.min(1.32, (mod.grav ?? (0.9 + rng() * 0.24)))).toFixed(2)
  );
  const rawWind = mod.wind !== undefined ? mod.wind + (rng() - 0.5) * 0.35 : (rng() - 0.5) * (0.3 + progress * 0.9);
  const wind = Number(Math.max(-1, Math.min(1, rawWind)).toFixed(2));

  const patternId = Math.floor(rng() * 12);
  const obstacleCount = Math.max(3, Math.min(28, 3 + Math.floor(progress * 11) + Math.floor(rng() * 6) + (isBoss ? 4 : 0)));
  const targetCount = Math.max(5, Math.min(40, 5 + Math.floor(progress * 14) + Math.floor(rng() * 6) + (isBoss ? 5 : 0)));
  const timeLimit = Math.max(25, Math.min(95, Math.round(35 + progress * 25 + (rng() * 18) + (isBoss ? 12 : 0))));

  const modifierLabel = isBoss
    ? `زعيم الفصل · ${mod.label}`
    : isBonus
    ? `مرحلة ذهبية · ×2`
    : mod.label;

  return {
    gameId,
    level,
    seed,
    chapter,
    chapterName,
    palette,
    modifierId: isBoss ? 'boss' : isBonus ? 'bonus' : mod.id,
    modifierLabel,
    isBoss,
    isBonus,
    patternId,
    obstacleCount,
    targetCount,
    timeLimit,
    speedMult,
    gravityScale,
    wind,
    hueShift,
    stageCode: `C${chapter}-P${patternId + 1}-${String(level).padStart(3, '0')}`,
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

// Helper for crisp atmospheric stage background rendering shared across all new games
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

// Compact in-canvas stage pill showing exact stage number + modifier badge
export function drawStageBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  bp: StageBlueprint
): void {
  const txt = bp.isBoss ? `★ زعيم م${bp.level}` : bp.isBonus ? `◆ ذهبية م${bp.level}` : `م${bp.level} · ${bp.modifierLabel}`;
  ctx.save();
  ctx.font = '800 11px "Cairo", sans-serif';
  const tw = Math.max(84, ctx.measureText(txt).width + 18);
  ctx.fillStyle = bp.isBoss ? 'rgba(185,28,28,0.82)' : bp.isBonus ? 'rgba(180,120,10,0.82)' : 'rgba(6,14,24,0.72)';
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
