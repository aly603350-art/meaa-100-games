import { soundEngine } from './sound';
import { BallsHudSnapshot } from './types';

export interface BallsVariantConfig {
  balls?: number;
  speed?: number;
  pegAmp?: number;
  boost?: number;
}

export interface BallsEngineCallbacks {
  onHudUpdate: (snapshot: BallsHudSnapshot) => void;
  onGameOver: (snapshot: BallsHudSnapshot) => void;
}

type EngineMode = 'attract' | 'playing' | 'paused' | 'gameover';

interface Ball {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  tier: number; // 1=Ivory, 2=Jade, 3=Cerulean, 4=Amber, 5=Ruby
  state: 'hopper' | 'falling' | 'caught_hold' | 'returning' | 'lost';
  caughtCupId: number;
  caughtOffsetX: number;
  caughtOffsetY: number;
  holdTimer: number;
  returnProgress: number; // 0..1
  returnSide: -1 | 1;
  returnStartX: number;
  returnStartY: number;
  hitFlash: number;
}

interface Cup {
  id: number;
  angle: number; // parametric angle on ellipse
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  tier: number; // multiplier 1..5
  widthTop: number;
  widthBot: number;
  depth: number;
  pulse: number; // visual bounce on catch
  highlight: number;
}

interface Peg {
  x: number;
  y: number;
  baseX: number;
  r: number;
  moveAmp: number;
  moveSpeed: number;
  phase: number;
  flash: number;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  text: string;
  color: string;
  scale: number;
}

interface TierStyle {
  fill: string;
  rim: string;
  glow: string;
  dark: string;
  spec: string;
  label: string;
}

const WORLD_W = 540;
const WORLD_H = 820;
const BALL_RADIUS = 7.4;
const TOTAL_START_BALLS = 100;
const GRAVITY = 1060;
const SUBSTEPS = 4;

const HOPPER_TOP_Y = 76;
const HOPPER_NECK_Y = 232;
const HOPPER_TOP_HALF = 132;
const HOPPER_NECK_HALF = 28;
const CENTER_X = WORLD_W / 2;

const TRACK_CY = 578;
const TRACK_RX = 188;
const TRACK_RY = 98;
const CUP_COUNT = 9;

const TIER_STYLES: Record<number, TierStyle> = {
  1: {
    fill: '#F4EFE6',
    rim: '#E5C17B',
    glow: 'rgba(229, 193, 123, 0.35)',
    dark: '#ABA292',
    spec: '#FFFFFF',
    label: '×1',
  },
  2: {
    fill: '#34D399',
    rim: '#10B981',
    glow: 'rgba(16, 185, 129, 0.45)',
    dark: '#065F46',
    spec: '#D1FAE5',
    label: '×2',
  },
  3: {
    fill: '#38BDF8',
    rim: '#0EA5E9',
    glow: 'rgba(56, 189, 248, 0.45)',
    dark: '#0C4A6E',
    spec: '#E0F2FE',
    label: '×3',
  },
  4: {
    fill: '#F59E0B',
    rim: '#D97706',
    glow: 'rgba(245, 158, 11, 0.5)',
    dark: '#78350F',
    spec: '#FEF3C7',
    label: '×4',
  },
  5: {
    fill: '#F87171',
    rim: '#E05A47',
    glow: 'rgba(224, 90, 71, 0.55)',
    dark: '#7F1D1D',
    spec: '#FEE2E2',
    label: '×5',
  },
};

export class BallsPhysicsEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: BallsEngineCallbacks;

  private rafId: number | null = null;
  private lastTime = 0;
  private mode: EngineMode = 'attract';
  private elapsed = 0;

  // Viewport mapping
  private viewW = 1;
  private viewH = 1;
  private dpr = 1;
  private scale = 1;
  private offsetX = 0;
  private offsetY = 0;

  // Cached subtle grain pattern canvas
  private grainCanvas: HTMLCanvasElement | null = null;
  private grainPattern: CanvasPattern | null = null;

  // Entities
  private balls: Ball[] = [];
  private cups: Cup[] = [];
  private pegs: Peg[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private gridBuckets: Map<number, Ball[]> = new Map();

  // Simulation state
  private gateHeld = false;
  private gateOpenAmount = 0; // 0 closed .. 1 open
  private prevGateOpen = false;
  private attractTimer = 0;
  private trackAngle = 0;
  private trackSpeed = 0.68; // rad/s

  // Game feel
  private shakeMag = 0;
  private hitstopTimer = 0;
  private levelBannerText = '';
  private levelBannerTimer = 0;

  // Scores & Progression
  private score = 0;
  private bestScore = 0;
  private level = 1;
  private caughtInLevel = 0;
  private caughtGoal = 36;
  private caughtTotal = 0;
  private streak = 0;
  private maxStreak = 0;
  private lastMultiplier = 1;
  private lastHudKey = '';
  private hudEmitTimer = 0;
  private variant: Required<BallsVariantConfig> = {
    balls: TOTAL_START_BALLS,
    speed: 0.64,
    pegAmp: 22,
    boost: 1,
  };

  // Bound handlers
  private handleResizeBound: () => void;
  private handleBlurBound: () => void;

  constructor(
    canvas: HTMLCanvasElement,
    callbacks: BallsEngineCallbacks,
    initialBestScore = 0,
    variant?: BallsVariantConfig
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    this.ctx = ctx;
    this.callbacks = callbacks;
    this.bestScore = initialBestScore;
    if (variant) {
      this.variant = {
        balls: variant.balls ?? TOTAL_START_BALLS,
        speed: variant.speed ?? 0.64,
        pegAmp: variant.pegAmp ?? 22,
        boost: variant.boost ?? 1,
      };
    }

    // Pre-allocate pooled particles & floating text
    for (let i = 0; i < 160; i++) {
      this.particles.push({
        active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 0.5, size: 2, color: '#E5C17B',
      });
    }
    for (let i = 0; i < 32; i++) {
      this.floatingTexts.push({
        active: false, x: 0, y: 0, vy: -50, life: 0, maxLife: 0.75, text: '', color: '#F4EFE6', scale: 1,
      });
    }

    this.initGrainPattern();
    this.resetWorld('attract');

    this.handleResizeBound = () => this.resize();
    this.handleBlurBound = () => {
      this.gateHeld = false;
    };

    window.addEventListener('resize', this.handleResizeBound);
    window.addEventListener('blur', this.handleBlurBound);
    this.resize();
    this.startLoop();
  }

  private initGrainPattern(): void {
    const gc = document.createElement('canvas');
    gc.width = 96;
    gc.height = 96;
    const gctx = gc.getContext('2d');
    if (!gctx) return;
    const img = gctx.createImageData(96, 96);
    const data = img.data;
    for (let i = 0; i < data.length; i += 4) {
      const v = Math.random() > 0.5 ? 255 : 0;
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = Math.floor(Math.random() * 9);
    }
    gctx.putImageData(img, 0, 0);
    this.grainCanvas = gc;
    this.grainPattern = this.ctx.createPattern(gc, 'repeat');
  }

  setBestScore(best: number): void {
    this.bestScore = Math.max(this.bestScore, best);
    this.emitHud(true);
  }

  setGateHeld(held: boolean): void {
    if (this.mode !== 'playing') {
      this.gateHeld = false;
      return;
    }
    if (held && !this.gateHeld) {
      soundEngine.unlock();
      soundEngine.gate(true);
    } else if (!held && this.gateHeld) {
      soundEngine.gate(false);
    }
    this.gateHeld = held;
  }

  startGame(): void {
    soundEngine.unlock();
    this.resetWorld('playing');
    soundEngine.tile(3);
    this.emitHud(true);
  }

  setAttract(): void {
    this.resetWorld('attract');
    this.emitHud(true);
  }

  pause(): void {
    if (this.mode === 'playing') {
      this.mode = 'paused';
      this.gateHeld = false;
    }
  }

  resume(): void {
    if (this.mode === 'paused') {
      this.mode = 'playing';
      this.lastTime = performance.now();
    }
  }

  resize(): void {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    this.viewW = Math.max(1, rect.width);
    this.viewH = Math.max(1, rect.height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.round(this.viewW * this.dpr);
    this.canvas.height = Math.round(this.viewH * this.dpr);
    this.canvas.style.width = `${this.viewW}px`;
    this.canvas.style.height = `${this.viewH}px`;

    // Fit virtual world cleanly with comfortable breathing room on desktop & mobile
    const scaleX = this.viewW / WORLD_W;
    const scaleY = this.viewH / WORLD_H;
    this.scale = Math.min(scaleX, scaleY);
    this.offsetX = (this.viewW - WORLD_W * this.scale) * 0.5;
    this.offsetY = (this.viewH - WORLD_H * this.scale) * 0.5;
  }

  private resetWorld(nextMode: EngineMode): void {
    this.mode = nextMode;
    this.gateHeld = false;
    this.gateOpenAmount = 0;
    this.prevGateOpen = false;
    this.attractTimer = 0.6;
    this.trackAngle = 0;
    this.trackSpeed = this.variant.speed;
    this.shakeMag = 0;
    this.hitstopTimer = 0;
    this.levelBannerText = '';
    this.levelBannerTimer = 0;

    this.score = 0;
    this.level = 1;
    this.caughtInLevel = 0;
    this.caughtGoal = 36;
    this.caughtTotal = 0;
    this.streak = 0;
    this.maxStreak = 0;
    this.lastMultiplier = 1;

    // Reset particles & texts
    for (const p of this.particles) p.active = false;
    for (const ft of this.floatingTexts) ft.active = false;

    // Create marbles packed neatly inside the brass hopper
    this.balls = [];
    let id = 0;
    const cols = 12;
    const totalBalls = this.variant.balls;
    for (let i = 0; i < totalBalls; i++) {
      const row = Math.floor(i / cols);
      const col = i % cols;
      const spread = Math.max(0.45, Math.min(1, 0.52 + row * 0.055));
      const rowHalf = (HOPPER_TOP_HALF - 18) * spread;
      const x = CENTER_X - rowHalf + ((col + (row % 2) * 0.5) / cols) * (rowHalf * 2) + (Math.random() - 0.5) * 3;
      const y = HOPPER_NECK_Y - 18 - row * (BALL_RADIUS * 2.04) + (Math.random() - 0.5) * 2;
      this.balls.push({
        id: id++,
        x,
        y,
        vx: (Math.random() - 0.5) * 18,
        vy: 0,
        r: BALL_RADIUS,
        tier: 1,
        state: 'hopper',
        caughtCupId: -1,
        caughtOffsetX: 0,
        caughtOffsetY: 0,
        holdTimer: 0,
        returnProgress: 0,
        returnSide: i % 2 === 0 ? -1 : 1,
        returnStartX: CENTER_X,
        returnStartY: TRACK_CY,
        hitFlash: 0,
      });
    }

    // Create 9 rotating collector cups
    this.cups = [];
    for (let i = 0; i < CUP_COUNT; i++) {
      const angle = (i / CUP_COUNT) * Math.PI * 2;
      const pos = this.cupPosition(angle);
      const tier = this.initialCupTier(i);
      this.cups.push({
        id: i,
        angle,
        x: pos.x,
        y: pos.y,
        prevX: pos.x,
        prevY: pos.y,
        vx: 0,
        vy: 0,
        tier,
        widthTop: 64,
        widthBot: 46,
        depth: 42,
        pulse: 0,
        highlight: 0,
      });
    }

    // Symmetrical brass pegs (spaced generously so balls never jam)
    this.pegs = [
      { x: CENTER_X - 78, y: 332, baseX: CENTER_X - 78, r: 8, moveAmp: 0, moveSpeed: 1.5, phase: 0, flash: 0 },
      { x: CENTER_X + 78, y: 332, baseX: CENTER_X + 78, r: 8, moveAmp: 0, moveSpeed: 1.5, phase: Math.PI, flash: 0 },
      { x: CENTER_X - 134, y: 400, baseX: CENTER_X - 134, r: 7.5, moveAmp: 0, moveSpeed: 1.2, phase: 0.7, flash: 0 },
      { x: CENTER_X + 134, y: 400, baseX: CENTER_X + 134, r: 7.5, moveAmp: 0, moveSpeed: 1.2, phase: 2.3, flash: 0 },
      { x: CENTER_X, y: 408, baseX: CENTER_X, r: 9.5, moveAmp: this.variant.pegAmp, moveSpeed: 1.35, phase: 0, flash: 0 },
    ];
  }

  private initialCupTier(index: number): number {
    const b = this.variant.boost;
    if (b >= 3) {
      if (index % 3 === 0) return 5;
      if (index % 3 === 1) return 4;
      return 3;
    }
    if (b >= 2) {
      if (index === 0 || index === 4) return 4;
      if (index % 2 === 0) return 3;
      return 2;
    }
    if (index === 0) return 3;
    if (index === 3) return 2;
    if (index === 6) return 2;
    return 1;
  }

  private cupPosition(angle: number): { x: number; y: number } {
    return {
      x: CENTER_X + Math.cos(angle) * TRACK_RX,
      y: TRACK_CY + Math.sin(angle) * TRACK_RY,
    };
  }

  private startLoop(): void {
    this.lastTime = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      this.update(dt);
      this.render();

      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  private update(dt: number): void {
    this.elapsed += dt;

    if (this.levelBannerTimer > 0) {
      this.levelBannerTimer = Math.max(0, this.levelBannerTimer - dt);
    }

    if (this.shakeMag > 0.1) {
      this.shakeMag *= Math.pow(0.0015, dt);
    } else {
      this.shakeMag = 0;
    }

    if (this.mode === 'paused') {
      return;
    }

    // Brief celebratory hitstop on level milestones
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.updateParticles(dt * 0.35);
      return;
    }

    // Autonomous attract sequence on Title Screen
    let wantGateOpen = this.gateHeld;
    if (this.mode === 'attract') {
      this.attractTimer -= dt;
      if (this.attractTimer <= 0) {
        this.attractTimer = 2.8;
      }
      wantGateOpen = this.attractTimer > 1.85;
    }

    const gateTarget = wantGateOpen ? 1 : 0;
    this.gateOpenAmount += (gateTarget - this.gateOpenAmount) * Math.min(1, dt * 16);
    if (this.mode === 'playing' && wantGateOpen !== this.prevGateOpen) {
      this.prevGateOpen = wantGateOpen;
    }

    // Update moving pegs
    for (const peg of this.pegs) {
      if (peg.moveAmp > 0) {
        const activeAmp = this.mode === 'attract' ? 16 : Math.min(72, this.variant.pegAmp + (this.level - 1) * 10);
        peg.x = peg.baseX + Math.sin(this.elapsed * peg.moveSpeed + peg.phase) * activeAmp;
      }
      if (peg.flash > 0) peg.flash = Math.max(0, peg.flash - dt * 5);
    }

    // Advance physics with fixed sub-steps for crisp zero-tunneling collisions
    const subDt = dt / SUBSTEPS;
    for (let s = 0; s < SUBSTEPS; s++) {
      this.stepPhysics(subDt);
    }

    this.updateParticles(dt);
    this.updateFloatingTexts(dt);

    // Throttled HUD emission
    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.08) {
      this.hudEmitTimer = 0;
      this.emitHud(false);
    }

    // Check Game Over in active play
    if (this.mode === 'playing') {
      let alive = 0;
      for (const b of this.balls) {
        if (b.state !== 'lost') alive++;
      }
      if (alive === 0) {
        this.mode = 'gameover';
        this.gateHeld = false;
        soundEngine.gameOver();
        const snap = this.getHudSnapshot();
        this.callbacks.onHudUpdate(snap);
        this.callbacks.onGameOver(snap);
      }
    }
  }

  private stepPhysics(dt: number): void {
    // 1. Advance rotating collector cups and compute instantaneous velocity
    this.trackAngle += this.trackSpeed * dt;
    for (const cup of this.cups) {
      cup.prevX = cup.x;
      cup.prevY = cup.y;
      const pos = this.cupPosition(this.trackAngle + (cup.id / CUP_COUNT) * Math.PI * 2);
      cup.x = pos.x;
      cup.y = pos.y;
      cup.vx = (cup.x - cup.prevX) / dt;
      cup.vy = (cup.y - cup.prevY) / dt;
      if (cup.pulse > 0) cup.pulse = Math.max(0, cup.pulse - dt * 4.5);
      if (cup.highlight > 0) cup.highlight = Math.max(0, cup.highlight - dt * 3);
    }

    // Hopper geometry segments
    const wallTopLeft = { x: CENTER_X - HOPPER_TOP_HALF, y: HOPPER_TOP_Y };
    const wallNeckLeft = { x: CENTER_X - HOPPER_NECK_HALF, y: HOPPER_NECK_Y };
    const wallTopRight = { x: CENTER_X + HOPPER_TOP_HALF, y: HOPPER_TOP_Y };
    const wallNeckRight = { x: CENTER_X + HOPPER_NECK_HALF, y: HOPPER_NECK_Y };

    // Hinged brass gates at bottom of hopper neck
    const gateSwing = this.gateOpenAmount * 1.18;
    const gateLen = HOPPER_NECK_HALF + 2;
    const leftGateEnd = {
      x: wallNeckLeft.x + Math.cos(gateSwing) * gateLen,
      y: wallNeckLeft.y + Math.sin(gateSwing) * gateLen,
    };
    const rightGateEnd = {
      x: wallNeckRight.x - Math.cos(gateSwing) * gateLen,
      y: wallNeckRight.y + Math.sin(gateSwing) * gateLen,
    };

    // 2. Integrate free balls
    for (const b of this.balls) {
      if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt * 6);

      if (b.state === 'lost') continue;

      if (b.state === 'caught_hold') {
        const cup = this.cups[b.caughtCupId];
        b.x = cup.x + b.caughtOffsetX;
        b.y = cup.y + b.caughtOffsetY;
        b.holdTimer -= dt;
        if (b.holdTimer <= 0) {
          b.state = 'returning';
          b.returnProgress = 0;
          b.returnStartX = b.x;
          b.returnStartY = b.y;
          b.returnSide = b.x < CENTER_X ? -1 : 1;
        }
        continue;
      }

      if (b.state === 'returning') {
        b.returnProgress += dt * 1.55;
        const t = Math.min(1, b.returnProgress);
        const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

        // Smooth cubic bezier up the side conduit back into the top hopper
        const p0x = b.returnStartX;
        const p0y = b.returnStartY;
        const sideX = CENTER_X + b.returnSide * (WORLD_W * 0.44);
        const p1x = sideX;
        const p1y = b.returnStartY - 30;
        const p2x = sideX;
        const p2y = HOPPER_TOP_Y - 34;
        const p3x = CENTER_X + b.returnSide * (40 + (b.id % 5) * 9);
        const p3y = HOPPER_TOP_Y + 6;

        const u = 1 - ease;
        b.x = u * u * u * p0x + 3 * u * u * ease * p1x + 3 * u * ease * ease * p2x + ease * ease * ease * p3x;
        b.y = u * u * u * p0y + 3 * u * u * ease * p1y + 3 * u * ease * ease * p2y + ease * ease * ease * p3y;

        if (t >= 1) {
          b.state = 'hopper';
          b.vx = -b.returnSide * (40 + Math.random() * 55);
          b.vy = 20 + Math.random() * 40;
          b.hitFlash = 0.7;
        }
        continue;
      }

      // Gravity & light air drag
      b.vy += GRAVITY * dt;
      b.vx *= 0.9992;
      b.vy *= 0.9996;
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      // Transition from hopper to falling once past the neck
      if (b.state === 'hopper' && b.y > HOPPER_NECK_Y + 14) {
        b.state = 'falling';
      }

      // Outer side arena bumpers
      const minX = 24 + b.r;
      const maxX = WORLD_W - 24 - b.r;
      if (b.x < minX) {
        b.x = minX;
        b.vx = Math.abs(b.vx) * 0.65;
      } else if (b.x > maxX) {
        b.x = maxX;
        b.vx = -Math.abs(b.vx) * 0.65;
      }

      // Hopper funnel walls + top containment
      this.collideBallSegment(b, wallTopLeft.x, wallTopLeft.y, wallNeckLeft.x, wallNeckLeft.y, 0, 0, 0.32, 3.5);
      this.collideBallSegment(b, wallTopRight.x, wallTopRight.y, wallNeckRight.x, wallNeckRight.y, 0, 0, 0.32, 3.5);
      this.collideBallSegment(b, wallTopLeft.x, HOPPER_TOP_Y - 120, wallTopLeft.x, wallTopLeft.y, 0, 0, 0.25, 3.5);
      this.collideBallSegment(b, wallTopRight.x, HOPPER_TOP_Y - 120, wallTopRight.x, wallTopRight.y, 0, 0, 0.25, 3.5);

      // Hinged gates
      if (this.gateOpenAmount < 0.92) {
        this.collideBallSegment(b, wallNeckLeft.x, wallNeckLeft.y, leftGateEnd.x, leftGateEnd.y, 0, 0, 0.28, 3.5);
        this.collideBallSegment(b, wallNeckRight.x, wallNeckRight.y, rightGateEnd.x, rightGateEnd.y, 0, 0, 0.28, 3.5);
      }

      // Subtle damping inside hopper so stacked marbles rest stably
      if (b.state === 'hopper' && b.y < HOPPER_NECK_Y && this.gateOpenAmount < 0.15) {
        b.vx *= 0.985;
        b.vy *= 0.985;
      }

      // Deflector pegs
      if (b.y > HOPPER_NECK_Y) {
        for (const peg of this.pegs) {
          const dx = b.x - peg.x;
          const dy = b.y - peg.y;
          const minDist = b.r + peg.r;
          const d2 = dx * dx + dy * dy;
          if (d2 < minDist * minDist && d2 > 0.0001) {
            const d = Math.sqrt(d2);
            const nx = dx / d;
            const ny = dy / d;
            const overlap = minDist - d;
            b.x += nx * overlap;
            b.y += ny * overlap;
            const vn = b.vx * nx + b.vy * ny;
            if (vn < 0) {
              const restitution = 0.68;
              b.vx -= (1 + restitution) * vn * nx;
              b.vy -= (1 + restitution) * vn * ny;
              b.vx += (Math.random() - 0.5) * 14;
              if (Math.abs(vn) > 90) {
                peg.flash = 1;
                b.hitFlash = 0.45;
                if (this.mode === 'playing') {
                  soundEngine.clink(Math.min(1, Math.abs(vn) / 420));
                }
              }
            }
          }
        }
      }

      // Collector cups (U-shape collision + catch sensor)
      if (b.state === 'falling' && b.y > TRACK_CY - TRACK_RY - 60 && b.y < WORLD_H - 12) {
        for (const cup of this.cups) {
          const halfTop = cup.widthTop * 0.5;
          const halfBot = cup.widthBot * 0.5;
          const topY = cup.y - cup.depth * 0.5;
          const botY = cup.y + cup.depth * 0.5;

          if (Math.abs(b.x - cup.x) > halfTop + b.r + 12) continue;
          if (b.y < topY - b.r - 12 || b.y > botY + b.r + 12) continue;

          // Left, Right, and Bottom segments of cup
          const hitL = this.collideBallSegment(b, cup.x - halfTop, topY, cup.x - halfBot, botY, cup.vx, cup.vy, 0.42, 3.2);
          const hitR = this.collideBallSegment(b, cup.x + halfTop, topY, cup.x + halfBot, botY, cup.vx, cup.vy, 0.42, 3.2);
          const hitB = this.collideBallSegment(b, cup.x - halfBot, botY, cup.x + halfBot, botY, cup.vx, cup.vy, 0.25, 3.2);
          if ((hitL || hitR || hitB) && this.mode === 'playing') {
            soundEngine.clink(0.32);
          }

          // Interior catch sensor
          if (
            b.x > cup.x - halfBot + 3 &&
            b.x < cup.x + halfBot - 3 &&
            b.y > topY + 12 &&
            b.y < botY + 2 &&
            b.vy >= -40
          ) {
            this.handleBallCaught(b, cup);
            break;
          }
        }
      }

      // Lost past bottom lip
      if (b.y > WORLD_H + 22) {
        if (this.mode === 'attract') {
          // Seamless recycle during Title Screen attract mode
          b.state = 'returning';
          b.returnProgress = 0;
          b.returnStartX = Math.max(40, Math.min(WORLD_W - 40, b.x));
          b.returnStartY = WORLD_H - 30;
          b.returnSide = b.x < CENTER_X ? -1 : 1;
        } else {
          b.state = 'lost';
          this.streak = 0;
          this.spawnBurst(Math.max(40, Math.min(WORLD_W - 40, b.x)), WORLD_H - 8, '#E05A47', 6);
        }
      }
    }

    // 3. Spatial-hashed circle-vs-circle collisions for buttery 100-ball stacking
    this.resolveBallCollisions();
  }

  private collideBallSegment(
    b: Ball,
    ax: number,
    ay: number,
    bx: number,
    by: number,
    svx: number,
    svy: number,
    restitution: number,
    thickness: number
  ): boolean {
    const abx = bx - ax;
    const aby = by - ay;
    const abLenSq = abx * abx + aby * aby;
    if (abLenSq < 0.0001) return false;
    const apx = b.x - ax;
    const apy = b.y - ay;
    const t = Math.max(0, Math.min(1, (apx * abx + apy * aby) / abLenSq));
    const cx = ax + abx * t;
    const cy = ay + aby * t;
    const dx = b.x - cx;
    const dy = b.y - cy;
    const minDist = b.r + thickness;
    const d2 = dx * dx + dy * dy;
    if (d2 >= minDist * minDist || d2 < 0.00001) return false;

    const d = Math.sqrt(d2);
    const nx = dx / d;
    const ny = dy / d;
    const overlap = minDist - d;
    b.x += nx * overlap;
    b.y += ny * overlap;

    const rvx = b.vx - svx;
    const rvy = b.vy - svy;
    const vn = rvx * nx + rvy * ny;
    if (vn < 0) {
      b.vx -= (1 + restitution) * vn * nx;
      b.vy -= (1 + restitution) * vn * ny;
      // Subtle rim friction
      const tx = -ny;
      const ty = nx;
      const vt = rvx * tx + rvy * ty;
      b.vx -= vt * 0.04 * tx;
      b.vy -= vt * 0.04 * ty;
      return Math.abs(vn) > 65;
    }
    return false;
  }

  private resolveBallCollisions(): void {
    const cellSize = 22;
    this.gridBuckets.clear();

    for (const b of this.balls) {
      if (b.state !== 'hopper' && b.state !== 'falling') continue;
      const cx = Math.floor(b.x / cellSize);
      const cy = Math.floor(b.y / cellSize);
      const key = (cx + 100) * 1000 + (cy + 100);
      let bucket = this.gridBuckets.get(key);
      if (!bucket) {
        bucket = [];
        this.gridBuckets.set(key, bucket);
      }
      bucket.push(b);
    }

    const minDist = BALL_RADIUS * 2;
    const minDistSq = minDist * minDist;

    for (const b of this.balls) {
      if (b.state !== 'hopper' && b.state !== 'falling') continue;
      const cx = Math.floor(b.x / cellSize);
      const cy = Math.floor(b.y / cellSize);

      for (let ox = -1; ox <= 1; ox++) {
        for (let oy = -1; oy <= 1; oy++) {
          const key = (cx + ox + 100) * 1000 + (cy + oy + 100);
          const bucket = this.gridBuckets.get(key);
          if (!bucket) continue;

          for (const other of bucket) {
            if (other.id <= b.id) continue;
            const dx = other.x - b.x;
            const dy = other.y - b.y;
            const d2 = dx * dx + dy * dy;
            if (d2 >= minDistSq || d2 < 0.00001) continue;

            const d = Math.sqrt(d2);
            const nx = dx / d;
            const ny = dy / d;
            const overlap = (minDist - d) * 0.5;
            b.x -= nx * overlap;
            b.y -= ny * overlap;
            other.x += nx * overlap;
            other.y += ny * overlap;

            const rvx = other.vx - b.vx;
            const rvy = other.vy - b.vy;
            const vn = rvx * nx + rvy * ny;
            if (vn < 0) {
              const restitution = b.state === 'hopper' ? 0.22 : 0.42;
              const j = -(1 + restitution) * vn * 0.5;
              b.vx -= j * nx;
              b.vy -= j * ny;
              other.vx += j * nx;
              other.vy += j * ny;
            }
          }
        }
      }
    }
  }

  private handleBallCaught(b: Ball, cup: Cup): void {
    b.state = 'caught_hold';
    b.caughtCupId = cup.id;
    b.caughtOffsetX = Math.max(-16, Math.min(16, b.x - cup.x));
    b.caughtOffsetY = 5;
    b.holdTimer = 0.14;
    b.hitFlash = 1;

    cup.pulse = 1;
    cup.highlight = 1;

    const style = TIER_STYLES[cup.tier] || TIER_STYLES[1];
    this.spawnBurst(b.x, b.y, style.fill, this.mode === 'playing' ? 7 + cup.tier : 4);

    if (cup.tier > b.tier) {
      b.tier = cup.tier;
    }

    if (this.mode !== 'playing') return;

    const pts = b.tier * cup.tier;
    this.score += pts;
    this.caughtTotal++;
    this.caughtInLevel++;
    this.streak++;
    if (this.streak > this.maxStreak) this.maxStreak = this.streak;
    this.lastMultiplier = cup.tier;

    if (this.score > this.bestScore) {
      this.bestScore = this.score;
    }

    soundEngine.catchBall(cup.tier, this.streak);
    this.spawnFloatingText(cup.x, cup.y - 26, `+${pts}`, style.fill, cup.tier >= 3 ? 1.15 : 0.95);

    if (cup.tier >= 4) {
      this.shakeMag = Math.min(6, this.shakeMag + 1.8);
    }

    // Check level up
    if (this.caughtInLevel >= this.caughtGoal) {
      this.caughtInLevel -= this.caughtGoal;
      this.level++;
      this.caughtGoal = Math.round(36 + this.level * 10);
      this.trackSpeed = Math.min(1.55, 0.64 + (this.level - 1) * 0.1);
      this.upgradeCupsForLevel(this.level);

      soundEngine.levelUp();
      this.hitstopTimer = 0.04;
      this.shakeMag = 7;
      this.levelBannerText = `المستوى ${this.level}`;
      this.levelBannerTimer = 1.6;
      this.spawnBurst(CENTER_X, TRACK_CY, '#E5C17B', 22);
      this.emitHud(true);
    }
  }

  private upgradeCupsForLevel(lvl: number): void {
    // Upgrade 2 lowest-tier cups gracefully so higher levels feel richer and more rewarding
    const sorted = [...this.cups].sort((a, b) => a.tier - b.tier);
    const maxTier = Math.min(5, Math.floor(lvl / 2) + 2);
    for (let i = 0; i < 2; i++) {
      const target = sorted[i];
      if (target && target.tier < maxTier) {
        target.tier++;
        target.highlight = 1;
        target.pulse = 1;
      }
    }
  }

  private spawnBurst(x: number, y: number, color: string, count: number): void {
    let spawned = 0;
    for (const p of this.particles) {
      if (p.active) continue;
      const angle = Math.random() * Math.PI * 2;
      const speed = 55 + Math.random() * 195;
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed - 45;
      p.life = 0.35 + Math.random() * 0.25;
      p.maxLife = p.life;
      p.size = 2 + Math.random() * 2.6;
      p.color = color;
      spawned++;
      if (spawned >= count) break;
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string, scale = 1): void {
    for (const ft of this.floatingTexts) {
      if (ft.active) continue;
      ft.active = true;
      ft.x = x;
      ft.y = y;
      ft.vy = -58;
      ft.life = 0.65;
      ft.maxLife = 0.65;
      ft.text = text;
      ft.color = color;
      ft.scale = scale;
      break;
    }
  }

  private updateParticles(dt: number): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.vy += 420 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  private updateFloatingTexts(dt: number): void {
    for (const ft of this.floatingTexts) {
      if (!ft.active) continue;
      ft.life -= dt;
      if (ft.life <= 0) {
        ft.active = false;
        continue;
      }
      ft.y += ft.vy * dt;
      ft.vy *= 0.94;
    }
  }

  getHudSnapshot(): BallsHudSnapshot {
    let hopperCount = 0;
    let activeCount = 0;
    for (const b of this.balls) {
      if (b.state === 'hopper') hopperCount++;
      if (b.state !== 'lost') activeCount++;
    }
    return {
      score: this.score,
      bestScore: this.bestScore,
      ballsRemaining: activeCount,
      ballsActive: hopperCount,
      level: this.level,
      levelProgress: Math.min(1, this.caughtInLevel / Math.max(1, this.caughtGoal)),
      streak: this.streak,
      maxStreak: this.maxStreak,
      multiplier: this.lastMultiplier,
      caughtTotal: this.caughtTotal,
      isGateOpen: this.gateHeld,
    };
  }

  private emitHud(force: boolean): void {
    const snap = this.getHudSnapshot();
    const key = `${snap.score}|${snap.ballsRemaining}|${snap.level}|${snap.streak}|${snap.bestScore}|${snap.isGateOpen ? 1 : 0}`;
    if (force || key !== this.lastHudKey) {
      this.lastHudKey = key;
      this.callbacks.onHudUpdate(snap);
    }
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // 1. Rich Midnight Felt Background across entire viewport
    const bgGrad = ctx.createRadialGradient(
      this.viewW * 0.5, this.viewH * 0.22, this.viewW * 0.04,
      this.viewW * 0.5, this.viewH * 0.5, Math.max(this.viewW, this.viewH) * 0.78
    );
    bgGrad.addColorStop(0, '#1B3444');
    bgGrad.addColorStop(0.55, '#0E1B24');
    bgGrad.addColorStop(1, '#070F14');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    // Subtle procedural felt texture
    if (this.grainPattern) {
      ctx.fillStyle = this.grainPattern;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    }

    // Apply virtual-to-screen transform + decaying camera shake
    const sx = this.shakeMag > 0 ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;
    const sy = this.shakeMag > 0 ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;
    ctx.save();
    ctx.translate(this.offsetX + sx, this.offsetY + sy);
    ctx.scale(this.scale, this.scale);

    // 2. Pneumatic Return Conduits (subtle brushed glass arcs on left & right)
    this.drawReturnConduits(ctx);

    // 3. Rotating Carousel Track Rail
    this.drawTrackRail(ctx);

    // 4. Hopper Glass Backing & Diegetic Counter
    this.drawHopperBack(ctx);

    // 5. Collector Cups (back layer body)
    for (const cup of this.cups) {
      this.drawCupBack(ctx, cup);
    }

    // 6. Marbles (with depth ordering: returning glow on top)
    for (const b of this.balls) {
      if (b.state !== 'lost' && b.state !== 'returning') {
        this.drawBall(ctx, b);
      }
    }

    // 7. Collector Cup Front Rims & Multiplier Labels
    for (const cup of this.cups) {
      this.drawCupFront(ctx, cup);
    }

    // 8. Deflector Pegs
    for (const peg of this.pegs) {
      this.drawPeg(ctx, peg);
    }

    // 9. Returning glowing marbles along side rails
    for (const b of this.balls) {
      if (b.state === 'returning') {
        this.drawBall(ctx, b);
      }
    }

    // 10. Hopper Foreground Brass Frame & Hinged Gates
    this.drawHopperFrame(ctx);

    // 11. Subtle bottom hazard rim glow
    const abyssGrad = ctx.createLinearGradient(0, WORLD_H - 48, 0, WORLD_H + 10);
    abyssGrad.addColorStop(0, 'rgba(8, 17, 23, 0)');
    abyssGrad.addColorStop(1, 'rgba(224, 90, 71, 0.14)');
    ctx.fillStyle = abyssGrad;
    ctx.fillRect(0, WORLD_H - 48, WORLD_W, 58);

    // 12. Pooled particles
    for (const p of this.particles) {
      if (!p.active) continue;
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.4 + alpha * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 13. Floating score pops
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const ft of this.floatingTexts) {
      if (!ft.active) continue;
      const alpha = Math.max(0, ft.life / ft.maxLife);
      ctx.globalAlpha = alpha;
      ctx.font = `700 ${Math.round(18 * ft.scale)}px "Cairo", system-ui, sans-serif`;
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1.5);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;

    // 14. Brief Level Up banner inside canvas
    if (this.levelBannerTimer > 0 && this.mode === 'playing') {
      const alpha = Math.min(1, this.levelBannerTimer * 2.2) * Math.min(1, (1.6 - this.levelBannerTimer) * 5 + 0.2);
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.font = '800 30px "Cairo", system-ui, sans-serif';
      ctx.fillStyle = '#081117';
      ctx.fillText(this.levelBannerText, CENTER_X, 302);
      ctx.fillStyle = '#E5C17B';
      ctx.fillText(this.levelBannerText, CENTER_X, 300);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawReturnConduits(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(229, 193, 123, 0.055)';
    for (const side of [-1, 1] as const) {
      const sx = CENTER_X + side * (WORLD_W * 0.44);
      ctx.beginPath();
      ctx.moveTo(CENTER_X + side * (TRACK_RX + 4), TRACK_CY + 24);
      ctx.bezierCurveTo(sx, TRACK_CY, sx, HOPPER_TOP_Y - 34, CENTER_X + side * 62, HOPPER_TOP_Y + 6);
      ctx.stroke();

      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(229, 193, 123, 0.14)';
      ctx.stroke();
      ctx.lineWidth = 10;
      ctx.strokeStyle = 'rgba(229, 193, 123, 0.055)';
    }
    ctx.restore();
  }

  private drawTrackRail(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    // Soft outer ambient halo
    ctx.strokeStyle = 'rgba(229, 193, 123, 0.12)';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.ellipse(CENTER_X, TRACK_CY, TRACK_RX, TRACK_RY, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Fine brushed brass track rail
    ctx.strokeStyle = 'rgba(229, 193, 123, 0.32)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(CENTER_X, TRACK_CY, TRACK_RX, TRACK_RY, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Subtle geometric center dial medallion
    ctx.strokeStyle = 'rgba(229, 193, 123, 0.1)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(CENTER_X, TRACK_CY, 54, 0, Math.PI * 2);
    ctx.stroke();

    // Subtle direction tick dots rotating on center medallion
    for (let i = 0; i < 8; i++) {
      const a = this.trackAngle + (i / 8) * Math.PI * 2;
      ctx.fillStyle = 'rgba(229, 193, 123, 0.16)';
      ctx.beginPath();
      ctx.arc(CENTER_X + Math.cos(a) * 44, TRACK_CY + Math.sin(a) * 44, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Center level progress arc
    if (this.mode === 'playing') {
      const prog = Math.min(1, this.caughtInLevel / Math.max(1, this.caughtGoal));
      ctx.strokeStyle = 'rgba(229, 193, 123, 0.65)';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(CENTER_X, TRACK_CY, 54, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawHopperBack(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(CENTER_X - HOPPER_TOP_HALF, HOPPER_TOP_Y - 10);
    ctx.lineTo(CENTER_X + HOPPER_TOP_HALF, HOPPER_TOP_Y - 10);
    ctx.lineTo(CENTER_X + HOPPER_TOP_HALF, HOPPER_TOP_Y);
    ctx.lineTo(CENTER_X + HOPPER_NECK_HALF, HOPPER_NECK_Y);
    ctx.lineTo(CENTER_X - HOPPER_NECK_HALF, HOPPER_NECK_Y);
    ctx.lineTo(CENTER_X - HOPPER_TOP_HALF, HOPPER_TOP_Y);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, HOPPER_TOP_Y - 10, 0, HOPPER_NECK_Y);
    grad.addColorStop(0, 'rgba(10, 22, 30, 0.25)');
    grad.addColorStop(1, 'rgba(22, 42, 56, 0.65)');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();
  }

  private drawHopperFrame(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    const wl = { x: CENTER_X - HOPPER_TOP_HALF, y: HOPPER_TOP_Y };
    const nl = { x: CENTER_X - HOPPER_NECK_HALF, y: HOPPER_NECK_Y };
    const wr = { x: CENTER_X + HOPPER_TOP_HALF, y: HOPPER_TOP_Y };
    const nr = { x: CENTER_X + HOPPER_NECK_HALF, y: HOPPER_NECK_Y };

    // Glass wall brass edge
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(229, 193, 123, 0.65)';
    ctx.lineWidth = 4;

    ctx.beginPath();
    ctx.moveTo(wl.x, wl.y - 36);
    ctx.lineTo(wl.x, wl.y);
    ctx.lineTo(nl.x, nl.y);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(wr.x, wr.y - 36);
    ctx.lineTo(wr.x, wr.y);
    ctx.lineTo(nr.x, nr.y);
    ctx.stroke();

    // Inner specular hairline
    ctx.strokeStyle = 'rgba(244, 239, 230, 0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(wl.x + 3, wl.y);
    ctx.lineTo(nl.x + 2, nl.y - 2);
    ctx.moveTo(wr.x - 3, wr.y);
    ctx.lineTo(nr.x - 2, nr.y - 2);
    ctx.stroke();

    // Hinged gate doors
    const gateSwing = this.gateOpenAmount * 1.18;
    const gateLen = HOPPER_NECK_HALF + 2;
    const lEnd = { x: nl.x + Math.cos(gateSwing) * gateLen, y: nl.y + Math.sin(gateSwing) * gateLen };
    const rEnd = { x: nr.x - Math.cos(gateSwing) * gateLen, y: nr.y + Math.sin(gateSwing) * gateLen };

    ctx.strokeStyle = this.gateOpenAmount > 0.2 ? '#34D399' : '#E5C17B';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(nl.x, nl.y);
    ctx.lineTo(lEnd.x, lEnd.y);
    ctx.moveTo(nr.x, nr.y);
    ctx.lineTo(rEnd.x, rEnd.y);
    ctx.stroke();

    // Brass hinge pins
    for (const pt of [nl, nr]) {
      ctx.fillStyle = '#E5C17B';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0E1B24';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawCupBack(ctx: CanvasRenderingContext2D, cup: Cup): void {
    const style = TIER_STYLES[cup.tier] || TIER_STYLES[1];
    const pulseScale = 1 + cup.pulse * 0.08;

    ctx.save();
    ctx.translate(cup.x, cup.y);
    ctx.scale(pulseScale, pulseScale);

    const ht = cup.widthTop * 0.5;
    const hb = cup.widthBot * 0.5;
    const ty = -cup.depth * 0.5;
    const by = cup.depth * 0.5;

    // Interior shadow well
    ctx.beginPath();
    ctx.moveTo(-ht, ty);
    ctx.lineTo(ht, ty);
    ctx.lineTo(hb, by);
    ctx.lineTo(-hb, by);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, ty, 0, by);
    grad.addColorStop(0, 'rgba(8, 17, 23, 0.72)');
    grad.addColorStop(1, cup.tier === 1 ? 'rgba(22, 42, 56, 0.9)' : style.dark);
    ctx.fillStyle = grad;
    ctx.fill();

    // Track pin behind cup
    ctx.fillStyle = 'rgba(229, 193, 123, 0.45)';
    ctx.beginPath();
    ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawCupFront(ctx: CanvasRenderingContext2D, cup: Cup): void {
    const style = TIER_STYLES[cup.tier] || TIER_STYLES[1];
    const pulseScale = 1 + cup.pulse * 0.08;

    ctx.save();
    ctx.translate(cup.x, cup.y);
    ctx.scale(pulseScale, pulseScale);

    const ht = cup.widthTop * 0.5;
    const hb = cup.widthBot * 0.5;
    const ty = -cup.depth * 0.5;
    const by = cup.depth * 0.5;

    // Translucent front body wash
    ctx.beginPath();
    ctx.moveTo(-ht, ty + 14);
    ctx.lineTo(ht, ty + 14);
    ctx.lineTo(hb, by);
    ctx.lineTo(-hb, by);
    ctx.closePath();
    ctx.fillStyle = cup.tier === 1 ? 'rgba(244, 239, 230, 0.14)' : style.glow;
    ctx.fill();

    // Highlight border on catch
    ctx.strokeStyle = cup.highlight > 0.1 ? '#FFFFFF' : style.rim;
    ctx.lineWidth = cup.tier > 1 || cup.highlight > 0.1 ? 3 : 2.3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-ht, ty);
    ctx.lineTo(-hb, by);
    ctx.lineTo(hb, by);
    ctx.lineTo(ht, ty);
    ctx.stroke();

    // Rim lip dots
    ctx.fillStyle = style.fill;
    ctx.beginPath();
    ctx.arc(-ht, ty, 2.8, 0, Math.PI * 2);
    ctx.arc(ht, ty, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Multiplier readout inside cup
    ctx.font = '800 13px "Cairo", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = cup.tier === 1 ? 'rgba(244, 239, 230, 0.85)' : '#FFFFFF';
    ctx.fillText(style.label, 0, by - 13);

    ctx.restore();
  }

  private drawPeg(ctx: CanvasRenderingContext2D, peg: Peg): void {
    ctx.save();
    // Ambient brass glow on flash
    if (peg.flash > 0.05) {
      ctx.fillStyle = `rgba(229, 193, 123, ${peg.flash * 0.45})`;
      ctx.beginPath();
      ctx.arc(peg.x, peg.y, peg.r + 7, 0, Math.PI * 2);
      ctx.fill();
    }

    const grad = ctx.createRadialGradient(peg.x - 2.5, peg.y - 2.5, 1, peg.x, peg.y, peg.r);
    grad.addColorStop(0, peg.flash > 0.2 ? '#FFFFFF' : '#FFF4DC');
    grad.addColorStop(0.55, '#E5C17B');
    grad.addColorStop(1, '#7D5C25');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(peg.x, peg.y, peg.r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0E1B24';
    ctx.beginPath();
    ctx.arc(peg.x, peg.y, peg.r * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawBall(ctx: CanvasRenderingContext2D, b: Ball): void {
    const style = TIER_STYLES[b.tier] || TIER_STYLES[1];
    const r = b.state === 'returning' ? b.r * 0.78 : b.r;

    ctx.save();
    // Returning marble aura
    if (b.state === 'returning' || b.hitFlash > 0.25) {
      ctx.fillStyle = style.glow;
      ctx.beginPath();
      ctx.arc(b.x, b.y, r + 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    const grad = ctx.createRadialGradient(b.x - r * 0.34, b.y - r * 0.34, r * 0.12, b.x, b.y, r);
    grad.addColorStop(0, b.hitFlash > 0.4 ? '#FFFFFF' : style.spec);
    grad.addColorStop(0.52, style.fill);
    grad.addColorStop(1, style.dark);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  destroy(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('resize', this.handleResizeBound);
    window.removeEventListener('blur', this.handleBlurBound);
    this.grainCanvas = null;
    this.grainPattern = null;
  }
}
