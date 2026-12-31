// High-precision realistic Canvas 2D rendering & physics toolkit (100% offline procedural PBR-feel)

import { Difficulty } from '../hub/types';
import { getStageBlueprint, traceStageShapePath } from './stageBlueprints';

export interface Viewport {
  scale: number;
  ox: number;
  oy: number;
  dpr: number;
  w: number;
  h: number;
}

export function fitViewport(canvas: HTMLCanvasElement, vw: number, vh: number): Viewport {
  const parent = canvas.parentElement;
  if (!parent) return { scale: 1, ox: 0, oy: 0, dpr: 1, w: vw, h: vh };
  const rect = parent.getBoundingClientRect();
  const w = Math.max(1, rect.width);
  const h = Math.max(1, rect.height);
  const maxDpr = w < 480 ? 1.75 : 2;
  const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
  }
  const scale = Math.min(w / vw, h / vh);
  return { scale, ox: (w - vw * scale) * 0.5, oy: (h - vh * scale) * 0.5, dpr, w, h };
}

export const MAX_GAME_LEVEL = 100;

let activeStageGlobal = 1;
let activeGameIdGlobal = 1;

export function setActiveStage(stage = 1, gameId = 1): void {
  activeStageGlobal = clampStage(stage);
  activeGameIdGlobal = Math.max(1, Math.floor(gameId) || 1);
}

export function getActiveStage(): number {
  return activeStageGlobal;
}

export function getActiveGameId(): number {
  return activeGameIdGlobal;
}

export function clampStage(stage = 1): number {
  return Math.max(1, Math.min(MAX_GAME_LEVEL, Math.floor(stage) || 1));
}

// Progressive tier across stages 1..100 (rises unmistakably from 1.0 to 5.7 with Boss spikes!)
export function effStage(stage?: number): number {
  const s = clampStage(stage ?? activeStageGlobal);
  const t = (s - 1) / (MAX_GAME_LEVEL - 1);
  return 1 + t * 4.7 + (s % 10 === 0 ? 0.55 : 0);
}

export function diffFactor(d: Difficulty, stage?: number): { speed: number; ai: number; mult: number; tight: number } {
  const raw = clampStage(stage ?? activeStageGlobal);
  const tier = (raw - 1) / (MAX_GAME_LEVEL - 1);
  const isBoss = raw % 10 === 0;
  // Enhanced challenge baseline + crisp escalating speed, AI, tightness & score multiplier across 1..100
  const stSpd = 1.16 + tier * 0.94 + (isBoss ? 0.16 : 0);
  const stAi = 1.15 + tier * 1.04 + (isBoss ? 0.18 : 0);
  const stTight = Math.max(0.52, 0.9 - tier * 0.34 - (isBoss ? 0.07 : 0));
  const scoreBoost = tier * 3.4 + (raw % 7 === 0 ? 0.55 : 0) + (isBoss ? 0.9 : 0);
  if (d === 'pro') {
    return {
      speed: 1.35 * stSpd,
      ai: 1.36 * stAi,
      mult: 2 + scoreBoost,
      tight: 0.74 * stTight,
    };
  }
  if (d === 'hard') {
    return {
      speed: 1.24 * stSpd,
      ai: 1.22 * stAi,
      mult: 1.5 + scoreBoost,
      tight: 0.82 * stTight,
    };
  }
  return {
    speed: stSpd,
    ai: stAi,
    mult: 1 + scoreBoost,
    tight: 0.9 * stTight,
  };
}

export function stageSpeedScale(stage?: number): number {
  const raw = clampStage(stage ?? activeStageGlobal);
  const tier = (raw - 1) / (MAX_GAME_LEVEL - 1);
  return Number((1.14 + tier * 0.82 + (raw % 10 === 0 ? 0.14 : 0)).toFixed(3));
}

// Engine v2.0 Anti-Stick Physics Solver: prevents pucks/balls from ever sticking in corners or under paddles
export function applyAntiStickBall(
  ball: { x: number; y: number; vx: number; vy: number; r: number },
  bounds: { left: number; right: number; top: number; bottom: number },
  opts?: {
    restitution?: number;
    cornerRadius?: number;
    minSpeed?: number;
    inGoalX?: boolean;
    onWallHit?: (speed: number) => void;
  }
): { hitWall: boolean; hitTopGoal: boolean; hitBotGoal: boolean } {
  const rest = opts?.restitution ?? 0.92;
  const corner = opts?.cornerRadius ?? 42;
  const minSpd = opts?.minSpeed ?? 120;
  let hitWall = false;
  let hitTopGoal = false;
  let hitBotGoal = false;

  const l = bounds.left + ball.r;
  const r = bounds.right - ball.r;
  const t = bounds.top + ball.r;
  const b = bounds.bottom - ball.r;

  if (ball.x < l) {
    ball.x = l + 0.5;
    ball.vx = Math.max(Math.abs(ball.vx) * rest, 95);
    hitWall = true;
  } else if (ball.x > r) {
    ball.x = r - 0.5;
    ball.vx = -Math.max(Math.abs(ball.vx) * rest, 95);
    hitWall = true;
  }

  if (ball.y < t) {
    if (opts?.inGoalX) {
      hitTopGoal = true;
    } else {
      ball.y = t + 0.5;
      ball.vy = Math.max(Math.abs(ball.vy) * rest, 95);
      hitWall = true;
    }
  } else if (ball.y > b) {
    if (opts?.inGoalX) {
      hitBotGoal = true;
    } else {
      ball.y = b - 0.5;
      ball.vy = -Math.max(Math.abs(ball.vy) * rest, 95);
      hitWall = true;
    }
  }

  // Diagonal rounded corner bevel deflection (eliminates corner trapping forever!)
  const cx = (bounds.left + bounds.right) * 0.5;
  const cy = (bounds.top + bounds.bottom) * 0.5;
  const inCornerZone =
    (ball.x < l + corner || ball.x > r - corner) &&
    (ball.y < t + corner || ball.y > b - corner);
  if (inCornerZone && !hitTopGoal && !hitBotGoal) {
    const dx = cx - ball.x;
    const dy = cy - ball.y;
    const d = Math.hypot(dx, dy) || 1;
    const spd = Math.hypot(ball.vx, ball.vy);
    if (spd < minSpd) {
      ball.vx += (dx / d) * (minSpd + 90);
      ball.vy += (dy / d) * (minSpd + 90);
    } else {
      // Gentle inward deflection away from dead corner
      ball.vx += (dx / d) * 42;
      ball.vy += (dy / d) * 42;
    }
  }

  if (hitWall && opts?.onWallHit) {
    opts.onWallHit(Math.hypot(ball.vx, ball.vy));
  }
  return { hitWall, hitTopGoal, hitBotGoal };
}

export function drawRadialGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  alpha = 0.28
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  const g = ctx.createRadialGradient(x, y, r * 0.08, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Engine v3.0 Ultra additive bloom orb for plasma, fire, neon & headlights
export function drawBloomOrb(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  alpha = 0.45
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, '#FFFFFF');
  g.addColorStop(0.28, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Engine v3.0 Ultra atmospheric vignette / cinematic lighting overlay
export function drawSpotlightVignette(
  ctx: CanvasRenderingContext2D,
  vw: number,
  vh: number,
  alpha = 0.34
): void {
  const g = ctx.createRadialGradient(vw * 0.5, vh * 0.46, vw * 0.18, vw * 0.5, vh * 0.5, Math.max(vw, vh) * 0.72);
  g.addColorStop(0, 'rgba(255,255,255,0.03)');
  g.addColorStop(0.65, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(2,6,12,${alpha})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, vw, vh);
}

// Stage-reactive gameplay twist modes shared across ALL games (1..100)
export type StageGameplayMode =
  | 'steady'
  | 'reverse'
  | 'surge'
  | 'bobbing'
  | 'pendulum'
  | 'armored'
  | 'boss';

export function getStageMode(
  stage = activeStageGlobal,
  gameId = activeGameIdGlobal
): { mode: StageGameplayMode; label: string; icon: string; isBoss: boolean } {
  const s = clampStage(stage);
  if (s % 10 === 0) {
    return { mode: 'boss', label: 'زعيم مدرّع', icon: '👑', isBoss: true };
  }
  const cycle: Array<{ mode: StageGameplayMode; label: string; icon: string }> = [
    { mode: 'steady', label: 'ثابت ومتدرج', icon: '⚔️' },
    { mode: 'reverse', label: 'انعكاس مفاجئ', icon: '🔄' },
    { mode: 'surge', label: 'تسارع وتباطؤ', icon: '⚡' },
    { mode: 'bobbing', label: 'هدف متحرك', icon: '↔️' },
    { mode: 'pendulum', label: 'تأرجح البندول', icon: '⏱️' },
    { mode: 'armored', label: 'حواجز مصفّحة', icon: '🛡️' },
  ];
  const idx = (s - 1 + (gameId === 15 ? 0 : gameId % cycle.length)) % cycle.length;
  return { ...cycle[idx], isBoss: false };
}

function mixHexColor(a: string, b: string, t: number): string {
  const pa = a.replace('#', '');
  const pb = b.replace('#', '');
  if (pa.length !== 6 || pb.length !== 6) return a;
  const na = parseInt(pa, 16);
  const nb = parseInt(pb, 16);
  const r = Math.round(((na >> 16) & 255) * (1 - t) + ((nb >> 16) & 255) * t);
  const g = Math.round(((na >> 8) & 255) * (1 - t) + ((nb >> 8) & 255) * t);
  const bl = Math.round((na & 255) * (1 - t) + (nb & 255) * t);
  return `#${((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1)}`;
}

// Cached stage-aware procedural surface patterns: EVERY game's floor/arena transforms per stage!
const patternCache = new Map<string, CanvasPattern | null>();

export function getSurfacePattern(
  ctx: CanvasRenderingContext2D,
  kind: 'felt' | 'wood' | 'grass' | 'slate' | 'sand' | 'lane' | 'carbon' | 'marble' | 'ice' | 'lava' | 'asphalt'
): CanvasPattern | null {
  const bp = getStageBlueprint(activeGameIdGlobal, activeStageGlobal);
  const patVariant = bp.patternId % 6;
  const worldBucket = Math.floor((activeStageGlobal - 1) / 1) % 12;
  const cacheKey = `${kind}|${activeGameIdGlobal}|${worldBucket}|${patVariant}`;
  if (patternCache.has(cacheKey)) return patternCache.get(cacheKey) ?? null;
  if (typeof document === 'undefined') return null;

  // Keep memory bounded while switching rapidly across 100 stages
  if (patternCache.size > 60) {
    patternCache.clear();
  }

  const off = document.createElement('canvas');
  const octx = off.getContext('2d');
  if (!octx) return null;

  const accent = bp.palette.accent;
  const bgMid = bp.palette.bgMid;
  const secondary = bp.palette.secondary;
  const isWoodLike = kind === 'wood' || kind === 'lane' || kind === 'sand';

  if (kind === 'felt') {
    off.width = 96; off.height = 96;
    octx.fillStyle = mixHexColor('#0F4C3A', bgMid, 0.42);
    octx.fillRect(0, 0, 96, 96);
    for (let i = 0; i < 650; i++) {
      octx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.036)' : 'rgba(0,0,0,0.06)';
      octx.fillRect((i * 37) % 96, (i * 53) % 96, 1.5, 1.5);
    }
  } else if (kind === 'wood' || kind === 'lane') {
    off.width = 128; off.height = 128;
    const base = kind === 'lane' ? '#B98752' : '#4A2B18';
    octx.fillStyle = mixHexColor(base, bgMid, kind === 'lane' ? 0.24 : 0.36);
    octx.fillRect(0, 0, 128, 128);
    const boards = kind === 'lane' ? 8 : 4;
    const bw = 128 / boards;
    for (let b = 0; b < boards; b++) {
      octx.fillStyle = b % 2 === 0 ? 'rgba(255,235,200,0.06)' : 'rgba(0,0,0,0.06)';
      octx.fillRect(b * bw, 0, bw, 128);
      for (let g = 0; g < 14; g++) {
        octx.strokeStyle = g % 2 === 0 ? 'rgba(55,30,12,0.12)' : 'rgba(255,230,190,0.07)';
        octx.beginPath();
        const gx = b * bw + ((g * 19 + b * 7) % Math.max(4, bw));
        octx.moveTo(gx, 0);
        octx.bezierCurveTo(gx + 3, 42, gx - 3, 86, gx, 128);
        octx.stroke();
      }
      octx.fillStyle = 'rgba(20,10,4,0.22)';
      octx.fillRect(b * bw, 0, 1, 128);
    }
  } else if (kind === 'grass') {
    off.width = 64; off.height = 64;
    octx.fillStyle = mixHexColor('#1E5F34', bgMid, 0.28);
    octx.fillRect(0, 0, 64, 32);
    octx.fillStyle = mixHexColor('#256E3D', bgMid, 0.28);
    octx.fillRect(0, 32, 64, 32);
    for (let i = 0; i < 320; i++) {
      octx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.065)';
      octx.fillRect((i * 29) % 64, (i * 47) % 64, 1.4, 2.2);
    }
  } else if (kind === 'sand') {
    off.width = 64; off.height = 64;
    octx.fillStyle = mixHexColor('#C9A86A', accent, 0.22);
    octx.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 280; i++) {
      octx.fillStyle = i % 2 === 0 ? 'rgba(255,250,220,0.22)' : 'rgba(90,65,25,0.16)';
      octx.fillRect((i * 41) % 64, (i * 23) % 64, 1.5, 1.5);
    }
  } else if (kind === 'carbon') {
    off.width = 64; off.height = 64;
    octx.fillStyle = mixHexColor('#0B121B', bgMid, 0.52);
    octx.fillRect(0, 0, 64, 64);
    octx.fillStyle = mixHexColor('#182433', secondary, 0.16);
    for (let y = 0; y < 64; y += 16) {
      for (let x = 0; x < 64; x += 16) {
        octx.fillRect(x, y, 8, 8);
        octx.fillRect(x + 8, y + 8, 8, 8);
      }
    }
  } else if (kind === 'marble') {
    off.width = 128; off.height = 128;
    octx.fillStyle = mixHexColor('#18222F', bgMid, 0.65);
    octx.fillRect(0, 0, 128, 128);
    octx.strokeStyle = `${accent}2B`;
    octx.lineWidth = 1.6;
    for (let i = 0; i < 6; i++) {
      const sx = (i * 23 + worldBucket * 11) % 128;
      octx.beginPath();
      octx.moveTo(sx, 0);
      octx.bezierCurveTo((sx + 38) % 128, 42, (sx + 92) % 128, 86, (sx + 18) % 128, 128);
      octx.stroke();
    }
  } else if (kind === 'ice') {
    off.width = 96; off.height = 96;
    octx.fillStyle = mixHexColor('#D9F1FC', secondary, 0.18);
    octx.fillRect(0, 0, 96, 96);
    octx.strokeStyle = 'rgba(255,255,255,0.68)';
    octx.lineWidth = 1.2;
    for (let i = 0; i < 14; i++) {
      const x = (i * 31) % 96;
      const y = (i * 43) % 96;
      octx.beginPath(); octx.moveTo(x, y); octx.lineTo(x + 18, y + 6); octx.stroke();
    }
  } else if (kind === 'lava') {
    off.width = 96; off.height = 96;
    octx.fillStyle = mixHexColor('#3B0A08', bgMid, 0.35);
    octx.fillRect(0, 0, 96, 96);
    for (let i = 0; i < 16; i++) {
      octx.fillStyle = i % 2 === 0 ? `${accent}44` : 'rgba(253,224,71,0.18)';
      octx.beginPath();
      octx.arc((i * 29) % 96, (i * 47) % 96, 5 + (i % 7), 0, Math.PI * 2);
      octx.fill();
    }
  } else if (kind === 'asphalt') {
    off.width = 64; off.height = 64;
    octx.fillStyle = mixHexColor('#1E2530', bgMid, 0.44);
    octx.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 260; i++) {
      octx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.048)' : 'rgba(0,0,0,0.095)';
      octx.fillRect((i * 37) % 64, (i * 19) % 64, 1.5, 1.5);
    }
  } else {
    off.width = 96; off.height = 96;
    octx.fillStyle = mixHexColor('#12222C', bgMid, 0.58);
    octx.fillRect(0, 0, 96, 96);
    for (let i = 0; i < 380; i++) {
      octx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.028)' : 'rgba(0,0,0,0.048)';
      octx.fillRect((i * 41) % 96, (i * 29) % 96, 2, 2);
    }
  }

  // Distinct stage-architectural watermark tile etched right into the playfield floor!
  if (!isWoodLike) {
    const w = off.width;
    const h = off.height;
    octx.save();
    octx.globalAlpha = patVariant % 2 === 0 ? 0.14 : 0.11;
    octx.strokeStyle = patVariant % 3 === 0 ? accent : secondary;
    octx.lineWidth = 1.25;
    if (patVariant === 0) {
      // Diagonal diamond tile
      octx.beginPath();
      octx.moveTo(w * 0.5, 0); octx.lineTo(w, h * 0.5);
      octx.lineTo(w * 0.5, h); octx.lineTo(0, h * 0.5);
      octx.closePath();
      octx.stroke();
    } else if (patVariant === 1) {
      // Concentric target ring
      octx.beginPath(); octx.arc(w * 0.5, h * 0.5, w * 0.34, 0, Math.PI * 2); octx.stroke();
      octx.beginPath(); octx.arc(w * 0.5, h * 0.5, w * 0.14, 0, Math.PI * 2); octx.stroke();
    } else if (patVariant === 2) {
      // Angled chevron stripes
      octx.beginPath();
      octx.moveTo(0, h * 0.65); octx.lineTo(w * 0.5, h * 0.22); octx.lineTo(w, h * 0.65);
      octx.stroke();
    } else if (patVariant === 3) {
      // Hexagon / crystal etched grid
      traceStageShapePath(octx, w * 0.5, h * 0.5, w * 0.32, 'hex', 0);
      octx.stroke();
    } else if (patVariant === 4) {
      // Blueprint tech cross-grid
      octx.beginPath();
      octx.moveTo(0, h * 0.5); octx.lineTo(w, h * 0.5);
      octx.moveTo(w * 0.5, 0); octx.lineTo(w * 0.5, h);
      octx.stroke();
    } else {
      // Star relic tile
      traceStageShapePath(octx, w * 0.5, h * 0.5, w * 0.28, bp.entityShape, activeStageGlobal * 0.3);
      octx.stroke();
    }
    octx.restore();
  }

  const pat = ctx.createPattern(off, 'repeat');
  patternCache.set(cacheKey, pat);
  return pat;
}

// Draw a photorealistic 3D-feel entity that automatically morphs its silhouette per stage model kit!
export function drawGlossySphere(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  baseColor: string,
  opts?: {
    shadowOffset?: number;
    stripe?: boolean;
    number?: string;
    rimColor?: string;
    spin?: number;
    forceCircle?: boolean;
  }
): void {
  const bp = getStageBlueprint(activeGameIdGlobal, activeStageGlobal);
  const shape = opts?.forceCircle ? 'circle' : bp.entityShape;
  const rot = opts?.spin ?? (shape === 'circle' ? 0 : (activeStageGlobal * 0.37) % (Math.PI * 2));
  const so = opts?.shadowOffset ?? r * 0.24;

  // Grounded contact shadow matching the stage's unique silhouette
  ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
  traceStageShapePath(ctx, x + so * 0.6, y + so, r * 0.95, shape, rot);
  ctx.fill();

  ctx.save();
  traceStageShapePath(ctx, x, y, r, shape, rot);
  ctx.clip();

  // Base 3D shaded gradient fill
  const g = ctx.createRadialGradient(x - r * 0.32, y - r * 0.34, r * 0.08, x, y, r * 1.08);
  g.addColorStop(0, '#FFFFFF');
  g.addColorStop(0.24, baseColor);
  g.addColorStop(0.84, shadeHex(baseColor, -46));
  g.addColorStop(1, '#080D12');
  ctx.fillStyle = opts?.stripe ? '#F7F2E7' : g;
  ctx.fillRect(x - r * 1.2, y - r * 1.2, r * 2.4, r * 2.4);

  if (opts?.stripe) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(opts.spin ?? 0);
    ctx.fillStyle = baseColor;
    ctx.fillRect(-r * 1.15, -r * 0.56, r * 2.3, r * 1.12);
    ctx.restore();
    const sg = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r * 1.05);
    sg.addColorStop(0, 'rgba(255,255,255,0.42)');
    sg.addColorStop(0.45, 'rgba(255,255,255,0)');
    sg.addColorStop(0.88, 'rgba(0,0,0,0.42)');
    sg.addColorStop(1, 'rgba(0,0,0,0.68)');
    ctx.fillStyle = sg;
    ctx.fillRect(x - r * 1.2, y - r * 1.2, r * 2.4, r * 2.4);
  }

  // Subtle inner facet ring for non-circle models so each shape reads clearly as a 3D crafted object
  if (shape !== 'circle' && !opts?.number) {
    ctx.strokeStyle = 'rgba(255,255,255,0.34)';
    ctx.lineWidth = Math.max(1, r * 0.08);
    traceStageShapePath(ctx, x, y, r * 0.58, shape, rot);
    ctx.stroke();
  }

  if (opts?.number) {
    ctx.fillStyle = '#F8F4EC';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111820';
    ctx.font = `800 ${Math.max(8, Math.round(r * 0.58))}px "Cairo", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(opts.number, x, y + 0.5);
  }

  // Crisp dual studio specular reflections
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.beginPath();
  ctx.ellipse(x - r * 0.30, y - r * 0.32, r * 0.26, r * 0.14, -Math.PI / 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.ellipse(x + r * 0.28, y + r * 0.34, r * 0.17, r * 0.08, -Math.PI / 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Outer silhouette bevel stroke so custom shapes pop sharply against every arena backdrop
  ctx.strokeStyle = opts?.rimColor ?? (shape === 'circle' ? 'rgba(255,255,255,0.18)' : `${bp.palette.accent}AA`);
  ctx.lineWidth = Math.max(1, r * (shape === 'circle' ? 0.06 : 0.095));
  traceStageShapePath(ctx, x, y, r - 0.5, shape, rot);
  ctx.stroke();
}

export function shadeHex(hex: string, amt: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  const r = Math.max(0, Math.min(255, (num >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 0x00ff) + amt));
  const b = Math.max(0, Math.min(255, (num & 0x0000ff) + amt));
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

// Lightweight pooled FX system: particles, shockwave rings, floating text, screen shake
export interface Particle {
  x: number; y: number; vx: number; vy: number; life: number; maxLife: number;
  r: number; color: string; gravity: number;
}
export interface ShockRing {
  x: number; y: number; r: number; maxR: number; life: number; maxLife: number; color: string;
}
export interface FloatText {
  x: number; y: number; vy: number; text: string; color: string; size: number; life: number; maxLife: number;
}

export class JuiceFX {
  particles: Particle[] = [];
  rings: ShockRing[] = [];
  texts: FloatText[] = [];
  shake = 0;

  burst(x: number, y: number, color: string, count = 14, speed = 250, gravity = 145): void {
    const total = Math.min(26, Math.round(count * 1.25));
    for (let i = 0; i < total; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.34 + Math.random() * 0.76);
      const maxLife = 0.32 + Math.random() * 0.36;
      this.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: maxLife, maxLife, r: 2.3 + Math.random() * 3.6, color, gravity,
      });
    }
    if (this.particles.length > 260) this.particles.splice(0, this.particles.length - 260);
  }

  ring(x: number, y: number, maxR: number, color: string): void {
    this.rings.push({ x, y, r: 8, maxR: maxR * 1.18, life: 0.36, maxLife: 0.36, color });
    if (this.rings.length > 28) this.rings.splice(0, this.rings.length - 28);
  }

  text(x: number, y: number, text: string, color = '#E5C17B', size = 24): void {
    this.texts.push({ x, y, vy: -64, text, color, size, life: 0.92, maxLife: 0.92 });
    if (this.texts.length > 20) this.texts.splice(0, this.texts.length - 20);
  }

  kickShake(amount: number): void {
    this.shake = Math.min(20, Math.max(this.shake, amount * 1.18));
  }

  step(dt: number): void {
    this.shake = Math.max(0, this.shake - dt * 36);
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) { this.particles.splice(i, 1); continue; }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const rg = this.rings[i];
      rg.life -= dt;
      if (rg.life <= 0) { this.rings.splice(i, 1); continue; }
      rg.r = rg.maxR * (1 - rg.life / rg.maxLife);
    }
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt;
      if (t.life <= 0) { this.texts.splice(i, 1); continue; }
      t.y += t.vy * dt;
      t.vy *= 0.94;
    }
  }

  render(ctx: CanvasRenderingContext2D): void {
    for (const rg of this.rings) {
      const a = Math.max(0, rg.life / rg.maxLife);
      ctx.save();
      ctx.globalAlpha = a * 0.85;
      ctx.strokeStyle = rg.color;
      ctx.lineWidth = 3 * a + 1;
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    for (const p of this.particles) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * (0.4 + 0.6 * a), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const t of this.texts) {
      const a = Math.max(0, t.life / t.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = `800 ${t.size}px "Cairo", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(8,17,23,0.85)';
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
      ctx.restore();
    }
  }

  shakeOffset(): { x: number; y: number } {
    if (this.shake <= 0.2) return { x: 0, y: 0 };
    return {
      x: (Math.random() - 0.5) * this.shake * 2,
      y: (Math.random() - 0.5) * this.shake * 2,
    };
  }
}

export function drawArenaFrame(ctx: CanvasRenderingContext2D, vp: Viewport, vw: number, vh: number, shakeX = 0, shakeY = 0): void {
  const bp = getStageBlueprint(activeGameIdGlobal, activeStageGlobal);
  const fStyle = bp.frameStyle;
  const stageNum = activeStageGlobal;

  ctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0);
  ctx.fillStyle = bp.palette.bgTop;
  ctx.fillRect(0, 0, vp.w, vp.h);

  ctx.save();
  ctx.translate(vp.ox + shakeX, vp.oy + shakeY);
  ctx.scale(vp.scale, vp.scale);

  // Outer drop shadow housing matched to stage silhouette
  const cornerRad =
    fStyle === 'octagonal' || fStyle === 'crystal'
      ? 6
      : fStyle === 'cyber' || fStyle === 'notched' || fStyle === 'tribal'
      ? 4
      : fStyle === 'scalloped' || fStyle === 'royal'
      ? 26
      : fStyle === 'fortress'
      ? 10
      : 18;

  ctx.fillStyle = 'rgba(2,6,14,0.78)';
  ctx.beginPath();
  ctx.roundRect(1, 4, vw - 2, vh - 4, cornerRad + 4);
  ctx.fill();

  const rim = ctx.createLinearGradient(0, 0, vw, vh);
  rim.addColorStop(0, bp.palette.accent);
  rim.addColorStop(0.5, bp.palette.secondary);
  rim.addColorStop(1, bp.palette.accent);

  const traceOuterShape = (inset: number, extraCut = 0) => {
    ctx.beginPath();
    if (fStyle === 'octagonal' || fStyle === 'crystal') {
      const c = (fStyle === 'crystal' ? 38 : 26) + extraCut;
      ctx.moveTo(inset + c, inset);
      ctx.lineTo(vw - inset - c, inset);
      ctx.lineTo(vw - inset, inset + c);
      ctx.lineTo(vw - inset, vh - inset - c);
      ctx.lineTo(vw - inset - c, vh - inset);
      ctx.lineTo(inset + c, vh - inset);
      ctx.lineTo(inset, vh - inset - c);
      ctx.lineTo(inset, inset + c);
      ctx.closePath();
    } else if (fStyle === 'beveled') {
      const c = 18 + extraCut;
      ctx.moveTo(inset + c, inset);
      ctx.lineTo(vw - inset - c, inset);
      ctx.lineTo(vw - inset, inset + c * 0.8);
      ctx.lineTo(vw - inset, vh - inset - c * 0.8);
      ctx.lineTo(vw - inset - c, vh - inset);
      ctx.lineTo(inset + c, vh - inset);
      ctx.lineTo(inset, vh - inset - c * 0.8);
      ctx.lineTo(inset, inset + c * 0.8);
      ctx.closePath();
    } else {
      ctx.roundRect(inset, inset, vw - inset * 2, vh - inset * 2, Math.max(4, cornerRad - inset * 0.35));
    }
  };

  // Outer sculpted frame plate
  ctx.fillStyle = bp.palette.bgTop;
  ctx.strokeStyle = rim;
  ctx.lineWidth = bp.isBoss ? 6.5 : 5;
  traceOuterShape(5);
  ctx.fill();
  ctx.stroke();

  // Distinct Architectural Details per frameStyle (10 unmistakable silhouettes!)
  if (fStyle === 'fortress') {
    // Castle battlements & merlons along top and bottom borders
    ctx.fillStyle = bp.palette.accent;
    const step = 42;
    for (let x = 26; x < vw - 36; x += step) {
      ctx.fillRect(x, 2, 20, 7);
      ctx.fillRect(x, vh - 9, 20, 7);
    }
    for (let y = 44; y < vh - 44; y += 54) {
      ctx.fillRect(2, y, 7, 22);
      ctx.fillRect(vw - 9, y, 7, 22);
    }
  } else if (fStyle === 'cyber') {
    // Segmented neon sci-fi brackets & double corner circuit traces
    ctx.strokeStyle = bp.palette.secondary;
    ctx.lineWidth = 3;
    const seg = Math.min(82, vw * 0.16);
    ctx.beginPath();
    ctx.moveTo(vw * 0.5 - seg, 6); ctx.lineTo(vw * 0.5 + seg, 6);
    ctx.moveTo(vw * 0.5 - seg, vh - 6); ctx.lineTo(vw * 0.5 + seg, vh - 6);
    ctx.moveTo(6, vh * 0.5 - 52); ctx.lineTo(6, vh * 0.5 + 52);
    ctx.moveTo(vw - 6, vh * 0.5 - 52); ctx.lineTo(vw - 6, vh * 0.5 + 52);
    ctx.stroke();
    ctx.strokeStyle = bp.palette.accent;
    ctx.lineWidth = 2;
    for (const [bx, by, sx, sy] of [[12, 12, 1, 1], [vw - 12, 12, -1, 1], [12, vh - 12, 1, -1], [vw - 12, vh - 12, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(bx, by + sy * 28); ctx.lineTo(bx + sx * 12, by + sy * 12); ctx.lineTo(bx + sx * 36, by + sy * 12);
      ctx.stroke();
    }
  } else if (fStyle === 'royal' || fStyle === 'scalloped') {
    // Palace arches & crown crests along sides
    ctx.strokeStyle = `${bp.palette.accent}DD`;
    ctx.lineWidth = 2.4;
    const archCount = 5;
    for (let i = 0; i < archCount; i++) {
      const ax = (vw * (i + 0.5)) / archCount;
      ctx.beginPath();
      ctx.arc(ax, 10, 14, 0, Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ax, vh - 10, 14, Math.PI, Math.PI * 2);
      ctx.stroke();
    }
    // Royal top center crown diamond
    ctx.fillStyle = bp.palette.accent;
    traceStageShapePath(ctx, vw * 0.5, 9, 9.5, 'diamond', 0);
    ctx.fill();
    traceStageShapePath(ctx, vw * 0.5, vh - 9, 9.5, 'diamond', 0);
    ctx.fill();
  } else if (fStyle === 'tribal') {
    // Stepped pyramid chevron teeth on edges
    ctx.fillStyle = bp.palette.secondary;
    for (let x = 28; x < vw - 30; x += 30) {
      ctx.beginPath();
      ctx.moveTo(x - 8, 4); ctx.lineTo(x, 12); ctx.lineTo(x + 8, 4); ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x - 8, vh - 4); ctx.lineTo(x, vh - 12); ctx.lineTo(x + 8, vh - 4); ctx.closePath();
      ctx.fill();
    }
  } else if (fStyle === 'notched' || fStyle === 'beveled') {
    // Armored bolts & diagonal hangar stripes
    ctx.fillStyle = bp.palette.accent;
    for (let i = 1; i <= 4; i++) {
      const y = (vh * i) / 5;
      ctx.fillRect(3, y - 9, 6, 18);
      ctx.fillRect(vw - 9, y - 9, 6, 18);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    for (const [rx, ry] of [[24, 10], [vw - 24, 10], [24, vh - 10], [vw - 24, vh - 10]]) {
      ctx.beginPath();
      ctx.arc(rx, ry, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (fStyle === 'crystal') {
    // Crystalline prism facet spikes along corners
    ctx.fillStyle = `${bp.palette.secondary}CC`;
    for (const [cx, cy, a] of [[26, 26, -0.78], [vw - 26, 26, 0.78], [26, vh - 26, -2.35], [vw - 26, vh - 26, 2.35]]) {
      traceStageShapePath(ctx, cx, cy, 11, 'crystal', a);
      ctx.fill();
    }
  }

  // Inner metallic highlight bevel line
  ctx.strokeStyle = `${bp.palette.accent}55`;
  ctx.lineWidth = 1.6;
  traceOuterShape(10, -4);
  ctx.stroke();

  // Four corner sculpted entity relics matching the stage's unique entityShape
  for (const [rx, ry] of [[22, 22], [vw - 22, 22], [22, vh - 22], [vw - 22, vh - 22]]) {
    ctx.fillStyle = bp.palette.accent;
    traceStageShapePath(ctx, rx, ry, bp.isBoss ? 8 : 6.2, bp.entityShape, stageNum * 0.45);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Clip playfield cleanly inside the stage frame
  traceOuterShape(10, -4);
  ctx.clip();

  // Stage-unique subtle architectural base motif drawn BEFORE each game's content
  // (Games with opaque backgrounds still get the sculpted frame & StageAtmosphereLayer!)
  ctx.fillStyle = bp.palette.bgMid;
  ctx.fillRect(0, 0, vw, vh);
  ctx.save();
  ctx.globalAlpha = 0.085;
  ctx.strokeStyle = bp.palette.accent;
  ctx.lineWidth = 1.4;
  const patKind = bp.patternId % 6;
  const cell = 42 + (bp.patternId % 3) * 14;
  if (patKind === 0) {
    // Radial mandala crest
    for (let r = 48; r <= Math.max(vw, vh) * 0.55; r += cell) {
      traceStageShapePath(ctx, vw * 0.5, vh * 0.5, r, bp.entityShape, stageNum * 0.25);
      ctx.stroke();
    }
  } else if (patKind === 1) {
    // Tiled stage-shape lattice
    for (let y = cell * 0.5; y < vh; y += cell * 1.15) {
      for (let x = cell * 0.5; x < vw; x += cell * 1.15) {
        traceStageShapePath(ctx, x, y, cell * 0.28, bp.entityShape, stageNum * 0.3);
        ctx.stroke();
      }
    }
  } else if (patKind === 2) {
    // Diagonal diamond mesh
    for (let i = -vh; i < vw + vh; i += cell) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + vh, vh); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(i, vh); ctx.lineTo(i + vh, 0); ctx.stroke();
    }
  } else if (patKind === 3) {
    // Concentric angled chevron bands
    for (let y = 0; y < vh; y += cell) {
      ctx.beginPath();
      ctx.moveTo(0, y + 20);
      ctx.lineTo(vw * 0.5, y - 16);
      ctx.lineTo(vw, y + 20);
      ctx.stroke();
    }
  } else if (patKind === 4) {
    // Blueprint architectural grid with corner markers
    for (let x = cell; x < vw; x += cell) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, vh); ctx.stroke();
    }
    for (let y = cell; y < vh; y += cell) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(vw, y); ctx.stroke();
    }
  } else {
    // Giant central sculpted emblem watermark
    traceStageShapePath(ctx, vw * 0.5, vh * 0.5, Math.min(vw, vh) * 0.36, bp.entityShape, stageNum * 0.5);
    ctx.lineWidth = 5;
    ctx.stroke();
    traceStageShapePath(ctx, vw * 0.5, vh * 0.5, Math.min(vw, vh) * 0.22, bp.entityShape, -stageNum * 0.35);
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}
