// High-precision realistic Canvas 2D rendering & physics toolkit (100% offline procedural PBR-feel)

import { Difficulty } from '../hub/types';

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

export const MAX_GAME_LEVEL = 500;

export function clampStage(stage = 1): number {
  return Math.max(1, Math.min(MAX_GAME_LEVEL, Math.floor(stage) || 1));
}

// Smoothly maps stage 1..500 onto balanced difficulty tier 1..10
export function effStage(stage = 1): number {
  const s = clampStage(stage);
  if (s <= 1) return 1;
  return 1 + (9 * Math.log1p((s - 1) * 0.04)) / Math.log1p((MAX_GAME_LEVEL - 1) * 0.04);
}

export function diffFactor(d: Difficulty, stage = 1): { speed: number; ai: number; mult: number; tight: number } {
  const s = effStage(stage);
  const raw = clampStage(stage);
  const isBoss = raw % 10 === 0;
  const wave = 1 + 0.09 * Math.sin(raw * 0.77) + (isBoss ? 0.08 : 0);
  const aiWave = 1 + 0.08 * Math.cos(raw * 0.61) + (isBoss ? 0.06 : 0);
  const stSpd = (1 + (s - 1) * 0.085) * wave;
  const stAi = (1 + (s - 1) * 0.075) * aiWave;
  const scoreBoost = (raw - 1) * 0.012 + (raw % 7 === 0 ? 0.5 : 0);
  if (d === 'pro') return { speed: 1.35 * stSpd, ai: 1.4 * stAi, mult: 2 + scoreBoost, tight: Math.max(0.56, 0.78 - (s - 1) * 0.02) };
  if (d === 'hard') return { speed: 1.16 * stSpd, ai: 1.2 * stAi, mult: 1.5 + scoreBoost, tight: Math.max(0.62, 0.89 - (s - 1) * 0.02) };
  return { speed: stSpd, ai: stAi, mult: 1 + scoreBoost, tight: Math.max(0.68, 1 - (s - 1) * 0.02) };
}

export function stageSpeedScale(stage?: number): number {
  const raw = clampStage(stage ?? 1);
  return (1 + (effStage(raw) - 1) * 0.09) * (1 + 0.075 * Math.sin(raw * 0.83));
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

// Cached procedural surface patterns (felt, hardwood, grass, slate, sand, lane, carbon, marble, ice, lava, asphalt)
const patternCache = new Map<string, CanvasPattern | null>();

export function getSurfacePattern(
  ctx: CanvasRenderingContext2D,
  kind: 'felt' | 'wood' | 'grass' | 'slate' | 'sand' | 'lane' | 'carbon' | 'marble' | 'ice' | 'lava' | 'asphalt'
): CanvasPattern | null {
  if (patternCache.has(kind)) return patternCache.get(kind) ?? null;
  if (typeof document === 'undefined') return null;

  const off = document.createElement('canvas');
  const octx = off.getContext('2d');
  if (!octx) return null;

  if (kind === 'felt') {
    off.width = 96; off.height = 96;
    octx.fillStyle = '#0F4C3A';
    octx.fillRect(0, 0, 96, 96);
    for (let i = 0; i < 900; i++) {
      const x = Math.random() * 96;
      const y = Math.random() * 96;
      octx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.032)' : 'rgba(0,0,0,0.055)';
      octx.fillRect(x, y, 1.5, 1.5);
    }
    octx.strokeStyle = 'rgba(255,255,255,0.015)';
    for (let y = 0; y < 96; y += 3) {
      octx.beginPath(); octx.moveTo(0, y); octx.lineTo(96, y); octx.stroke();
    }
  } else if (kind === 'wood' || kind === 'lane') {
    off.width = 128; off.height = 128;
    octx.fillStyle = kind === 'lane' ? '#B98752' : '#4A2B18';
    octx.fillRect(0, 0, 128, 128);
    const boards = kind === 'lane' ? 8 : 4;
    const bw = 128 / boards;
    for (let b = 0; b < boards; b++) {
      octx.fillStyle = b % 2 === 0 ? 'rgba(255,235,200,0.06)' : 'rgba(0,0,0,0.06)';
      octx.fillRect(b * bw, 0, bw, 128);
      for (let g = 0; g < 18; g++) {
        octx.strokeStyle = g % 2 === 0 ? 'rgba(55,30,12,0.12)' : 'rgba(255,230,190,0.06)';
        octx.beginPath();
        const gx = b * bw + Math.random() * bw;
        octx.moveTo(gx, 0);
        octx.bezierCurveTo(gx + (Math.random() - 0.5) * 4, 42, gx + (Math.random() - 0.5) * 4, 86, gx, 128);
        octx.stroke();
      }
      octx.fillStyle = 'rgba(30,15,6,0.22)';
      octx.fillRect(b * bw, 0, 1, 128);
    }
  } else if (kind === 'grass') {
    off.width = 64; off.height = 64;
    octx.fillStyle = '#1E5F34';
    octx.fillRect(0, 0, 64, 32);
    octx.fillStyle = '#256E3D';
    octx.fillRect(0, 32, 64, 32);
    for (let i = 0; i < 420; i++) {
      octx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.06)';
      octx.fillRect(Math.random() * 64, Math.random() * 64, 1.4, 2.2);
    }
  } else if (kind === 'sand') {
    off.width = 64; off.height = 64;
    octx.fillStyle = '#C9A86A';
    octx.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 380; i++) {
      octx.fillStyle = Math.random() > 0.5 ? 'rgba(255,250,220,0.22)' : 'rgba(90,65,25,0.16)';
      octx.fillRect(Math.random() * 64, Math.random() * 64, 1.5, 1.5);
    }
  } else if (kind === 'carbon') {
    off.width = 24; off.height = 24;
    octx.fillStyle = '#0B121B'; octx.fillRect(0, 0, 24, 24);
    octx.fillStyle = '#182433'; octx.fillRect(0, 0, 12, 12); octx.fillRect(12, 12, 12, 12);
    octx.fillStyle = 'rgba(255,255,255,0.04)'; octx.fillRect(0, 0, 12, 4); octx.fillRect(12, 12, 12, 4);
  } else if (kind === 'marble') {
    off.width = 128; off.height = 128;
    octx.fillStyle = '#18222F'; octx.fillRect(0, 0, 128, 128);
    octx.strokeStyle = 'rgba(229,193,123,0.12)'; octx.lineWidth = 1.5;
    for (let i = 0; i < 6; i++) {
      octx.beginPath(); octx.moveTo(Math.random() * 128, 0);
      octx.bezierCurveTo(Math.random() * 128, 42, Math.random() * 128, 86, Math.random() * 128, 128);
      octx.stroke();
    }
  } else if (kind === 'ice') {
    off.width = 96; off.height = 96;
    octx.fillStyle = '#D9F1FC'; octx.fillRect(0, 0, 96, 96);
    octx.strokeStyle = 'rgba(255,255,255,0.65)'; octx.lineWidth = 1;
    for (let i = 0; i < 16; i++) { octx.beginPath(); const x = Math.random() * 96, y = Math.random() * 96; octx.moveTo(x, y); octx.lineTo(x + 18, y + 6); octx.stroke(); }
  } else if (kind === 'lava') {
    off.width = 96; off.height = 96;
    octx.fillStyle = '#3B0A08'; octx.fillRect(0, 0, 96, 96);
    for (let i = 0; i < 20; i++) { octx.fillStyle = i % 2 === 0 ? 'rgba(249,115,22,0.34)' : 'rgba(253,224,71,0.18)'; octx.beginPath(); octx.arc(Math.random() * 96, Math.random() * 96, 4 + Math.random() * 10, 0, Math.PI * 2); octx.fill(); }
  } else if (kind === 'asphalt') {
    off.width = 64; off.height = 64;
    octx.fillStyle = '#1E2530'; octx.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 320; i++) { octx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.09)'; octx.fillRect(Math.random() * 64, Math.random() * 64, 1.5, 1.5); }
  } else {
    off.width = 96; off.height = 96;
    octx.fillStyle = '#12222C';
    octx.fillRect(0, 0, 96, 96);
    for (let i = 0; i < 550; i++) {
      octx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.024)' : 'rgba(0,0,0,0.045)';
      octx.fillRect(Math.random() * 96, Math.random() * 96, 2, 2);
    }
  }

  const pat = ctx.createPattern(off, 'repeat');
  patternCache.set(kind, pat);
  return pat;
}

// Draw a photorealistic glossy 3D-feel sphere with directional drop shadow, rim glow, specular highlight & optional stripe/number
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
  }
): void {
  const so = opts?.shadowOffset ?? r * 0.24;
  // Grounded contact shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.beginPath();
  ctx.ellipse(x + so * 0.65, y + so, r * 0.96, r * 0.86, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();

  // Base gradient sphere
  const g = ctx.createRadialGradient(x - r * 0.32, y - r * 0.34, r * 0.08, x, y, r * 1.05);
  g.addColorStop(0, '#FFFFFF');
  g.addColorStop(0.22, baseColor);
  g.addColorStop(0.84, shadeHex(baseColor, -42));
  g.addColorStop(1, '#080D12');
  ctx.fillStyle = opts?.stripe ? '#F7F2E7' : g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);

  if (opts?.stripe) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(opts.spin ?? 0);
    ctx.fillStyle = baseColor;
    ctx.fillRect(-r, -r * 0.56, r * 2, r * 1.12);
    ctx.restore();
    // Shade overlay on top of stripe for spherical curvature
    const sg = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r * 1.04);
    sg.addColorStop(0, 'rgba(255,255,255,0.42)');
    sg.addColorStop(0.45, 'rgba(255,255,255,0)');
    sg.addColorStop(0.88, 'rgba(0,0,0,0.42)');
    sg.addColorStop(1, 'rgba(0,0,0,0.68)');
    ctx.fillStyle = sg;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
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

  // Crisp dual studio specular reflections for realistic polish
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.beginPath();
  ctx.ellipse(x - r * 0.32, y - r * 0.34, r * 0.28, r * 0.16, -Math.PI / 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.ellipse(x + r * 0.3, y + r * 0.36, r * 0.18, r * 0.08, -Math.PI / 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  if (opts?.rimColor) {
    ctx.strokeStyle = opts.rimColor;
    ctx.lineWidth = Math.max(1, r * 0.08);
    ctx.beginPath();
    ctx.arc(x, y, r - 0.5, 0, Math.PI * 2);
    ctx.stroke();
  }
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

  burst(x: number, y: number, color: string, count = 12, speed = 220, gravity = 140): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.28 + Math.random() * 0.72);
      const maxLife = 0.28 + Math.random() * 0.34;
      this.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: maxLife, maxLife, r: 2 + Math.random() * 3.2, color, gravity,
      });
    }
    if (this.particles.length > 240) this.particles.splice(0, this.particles.length - 240);
  }

  ring(x: number, y: number, maxR: number, color: string): void {
    this.rings.push({ x, y, r: 6, maxR, life: 0.32, maxLife: 0.32, color });
    if (this.rings.length > 24) this.rings.splice(0, this.rings.length - 24);
  }

  text(x: number, y: number, text: string, color = '#E5C17B', size = 22): void {
    this.texts.push({ x, y, vy: -52, text, color, size, life: 0.85, maxLife: 0.85 });
    if (this.texts.length > 18) this.texts.splice(0, this.texts.length - 18);
  }

  kickShake(amount: number): void {
    this.shake = Math.min(18, Math.max(this.shake, amount));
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
  ctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0);

  ctx.fillStyle = '#050C12';
  ctx.fillRect(0, 0, vp.w, vp.h);

  ctx.save();
  ctx.translate(vp.ox + shakeX, vp.oy + shakeY);
  ctx.scale(vp.scale, vp.scale);

  // Engine v3.0 Ultra brushed gold beveled outer housing + deep ambient drop shadow + corner brass rivets
  ctx.fillStyle = '#04090E';
  ctx.beginPath();
  ctx.roundRect(2, 4, vw - 4, vh - 4, 22);
  ctx.fill();

  const rim = ctx.createLinearGradient(0, 0, vw, vh);
  rim.addColorStop(0, '#F6DDA2');
  rim.addColorStop(0.5, '#C59A4B');
  rim.addColorStop(1, '#F6DDA2');
  ctx.fillStyle = '#070F16';
  ctx.strokeStyle = rim;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.roundRect(6, 6, vw - 12, vh - 12, 18);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 248, 228, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(9, 9, vw - 18, vh - 18, 15);
  ctx.stroke();

  // Corner brass rivets for console-grade realism
  for (const [rx, ry] of [[18, 18], [vw - 18, 18], [18, vh - 18], [vw - 18, vh - 18]]) {
    ctx.fillStyle = 'rgba(229, 193, 123, 0.68)';
    ctx.beginPath(); ctx.arc(rx, ry, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath(); ctx.arc(rx - 0.8, ry - 0.8, 1, 0, Math.PI * 2); ctx.fill();
  }

  ctx.beginPath();
  ctx.roundRect(10, 10, vw - 20, vh - 20, 14);
  ctx.clip();
}
