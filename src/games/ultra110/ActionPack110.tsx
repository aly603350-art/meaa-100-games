import React, { useEffect, useRef } from 'react';
import { soundEngine } from '../../game/sound';
import {
  diffFactor,
  drawArenaFrame,
  drawBloomOrb,
  drawGlossySphere,
  effStage,
  fitViewport,
  JuiceFX,
} from '../../game/realEngine';
import { GameRuntimeProps } from '../../hub/types';

function segDistSq(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 0.0001) return (px - x1) * (px - x1) + (py - y1) * (py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  const cx = x1 + t * dx;
  const cy = y1 + t * dy;
  return (px - cx) * (px - cx) + (py - cy) * (py - cy);
}

// ================= #101 FRUIT NINJA PRO (تقطيع الفواكه الملكي) =================
const FruitNinjaProGame: React.FC<GameRuntimeProps> = ({
  resetSignal,
  difficulty,
  level: rawLevel = 1,
  onScoreChange,
  onFinish,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onScoreRef = useRef(onScoreChange);
  const onFinishRef = useRef(onFinish);
  onScoreRef.current = onScoreChange;
  onFinishRef.current = onFinish;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const VW = 540;
    const VH = 720;
    let vp = fitViewport(canvas, VW, VH);
    const fx = new JuiceFX();
    const df = diffFactor(difficulty, rawLevel);
    const st = effStage(rawLevel);
    const goalScore = Math.round((560 + st * 55) * (difficulty === 'pro' ? 1.2 : difficulty === 'hard' ? 1.1 : 1));

    interface FruitKind {
      name: string;
      outer: string;
      inner: string;
      seed: string;
      r: number;
      pts: number;
    }
    const KINDS: FruitKind[] = [
      { name: 'watermelon', outer: '#1B5E20', inner: '#EF4444', seed: '#1F2937', r: 36, pts: 15 },
      { name: 'orange', outer: '#EA580C', inner: '#FDBA74', seed: '#FFF7ED', r: 29, pts: 12 },
      { name: 'kiwi', outer: '#713F12', inner: '#84CC16', seed: '#111827', r: 26, pts: 14 },
      { name: 'dragon', outer: '#BE185D', inner: '#FCE7F3', seed: '#0F172A', r: 32, pts: 20 },
      { name: 'pineapple', outer: '#CA8A04', inner: '#FEF08A', seed: '#A16207', r: 34, pts: 18 },
      { name: 'star', outer: '#FACC15', inner: '#FEF9C3', seed: '#FFFFFF', r: 30, pts: 30 },
    ];

    interface Entity {
      x: number;
      y: number;
      vx: number;
      vy: number;
      rot: number;
      vrot: number;
      kind: FruitKind;
      bomb: boolean;
      sliced: boolean;
      missed: boolean;
    }
    interface Half {
      x: number;
      y: number;
      vx: number;
      vy: number;
      rot: number;
      vrot: number;
      angle: number;
      side: number;
      kind: FruitKind;
      life: number;
    }
    interface Stain {
      x: number;
      y: number;
      r: number;
      color: string;
      alpha: number;
    }
    interface TrailPt {
      x: number;
      y: number;
      life: number;
    }

    const entities: Entity[] = [];
    const halves: Half[] = [];
    const stains: Stain[] = [];
    const trail: TrailPt[] = [];

    let score = 0;
    let lives = 4;
    let slicedCount = 0;
    let waveTimer = 0.5;
    let timeElapsed = 0;
    let comboCount = 0;
    let comboTimer = 0;
    let ended = false;
    let pointerDown = false;
    let lastX = 0;
    let lastY = 0;

    onScoreRef.current(0);

    const toV = (cx: number, cy: number) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (cx - rect.left - vp.ox) / vp.scale,
        y: (cy - rect.top - vp.oy) / vp.scale,
      };
    };

    const spawnWave = () => {
      const count = Math.min(5, 2 + Math.floor(Math.random() * (2 + Math.min(2, Math.floor(st / 2)))));
      const bombChance = Math.min(0.28, 0.1 + st * 0.014 + (difficulty === 'pro' ? 0.05 : 0));
      for (let i = 0; i < count; i++) {
        const isBomb = i > 0 && Math.random() < bombChance;
        const kind = KINDS[Math.random() < 0.09 ? 5 : Math.floor(Math.random() * 5)];
        const x = 80 + Math.random() * (VW - 160);
        const dirToCenter = (VW * 0.5 - x) * (0.45 + Math.random() * 0.55);
        entities.push({
          x,
          y: VH + 46 + i * 28,
          vx: dirToCenter + (Math.random() - 0.5) * 90,
          vy: -(730 + Math.random() * 145) * Math.min(1.18, 0.94 + df.speed * 0.06),
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 5.2,
          kind,
          bomb: isBomb,
          sliced: false,
          missed: false,
        });
      }
      soundEngine.woodTap(0.75);
    };

    const triggerSlice = (x1: number, y1: number, x2: number, y2: number) => {
      if (ended) return;
      const moveLen = Math.hypot(x2 - x1, y2 - y1);
      if (moveLen < 4) return;
      const sliceAng = Math.atan2(y2 - y1, x2 - x1);
      let hitThisMove = 0;

      for (const e of entities) {
        if (e.sliced) continue;
        const hitR = e.bomb ? 28 : e.kind.r + 8;
        if (segDistSq(e.x, e.y, x1, y1, x2, y2) <= hitR * hitR) {
          e.sliced = true;
          if (e.bomb) {
            ended = true;
            fx.kickShake(16);
            fx.burst(e.x, e.y, '#F97316', 28, 340, 120);
            fx.burst(e.x, e.y, '#FEF08A', 16, 220, 60);
            fx.ring(e.x, e.y, 120, '#EF4444');
            soundEngine.explosion(1);
            onFinishRef.current({ won: false, score, subtitle: 'قطعت قنبلة متفجرة!' });
            return;
          }
          hitThisMove++;
          slicedCount++;
          comboCount++;
          comboTimer = 0.52;
          const bonus = comboCount >= 3 ? comboCount * 8 : 0;
          score += e.kind.pts + bonus;
          onScoreRef.current(score);

          // Split into two halves flying apart
          for (const side of [-1, 1]) {
            halves.push({
              x: e.x,
              y: e.y,
              vx: e.vx + Math.cos(sliceAng + (side * Math.PI) / 2) * (120 + Math.random() * 50),
              vy: e.vy - 65 + Math.sin(sliceAng + (side * Math.PI) / 2) * 85,
              rot: e.rot,
              vrot: e.vrot + side * 4.5,
              angle: sliceAng,
              side,
              kind: e.kind,
              life: 1.4,
            });
          }

          // Juice splatter + board stain
          fx.burst(e.x, e.y, e.kind.inner, 14, 240, 320);
          fx.burst(e.x, e.y, '#FFFBEB', 5, 160, 180);
          fx.ring(e.x, e.y, e.kind.r * 1.45, e.kind.inner);
          stains.push({
            x: e.x + (Math.random() - 0.5) * 18,
            y: e.y + (Math.random() - 0.5) * 18,
            r: e.kind.r * (0.65 + Math.random() * 0.4),
            color: e.kind.inner,
            alpha: 0.24,
          });
          if (stains.length > 26) stains.shift();

          if (comboCount >= 3) {
            fx.text(e.x, e.y - 26, `كومبو ×${comboCount}!`, '#FDE047', 24);
          } else {
            fx.text(e.x, e.y - 18, `+${e.kind.pts}`, '#FFFBEB', 18);
          }
          soundEngine.catchBall(Math.min(4, comboCount), slicedCount);
        }
      }

      if (hitThisMove > 0 && score >= goalScore && !ended) {
        ended = true;
        soundEngine.levelUp();
        onFinishRef.current({ won: true, score, subtitle: `أحسنت! قطعت ${slicedCount} فاكهة وتجاوزت الهدف (${goalScore})` });
      }
    };

    const onDown = (ev: PointerEvent) => {
      soundEngine.unlock();
      pointerDown = true;
      const p = toV(ev.clientX, ev.clientY);
      lastX = p.x;
      lastY = p.y;
      trail.push({ x: p.x, y: p.y, life: 0.16 });
      canvas.setPointerCapture?.(ev.pointerId);
    };
    const onMove = (ev: PointerEvent) => {
      if (!pointerDown || ended) return;
      const p = toV(ev.clientX, ev.clientY);
      trail.push({ x: p.x, y: p.y, life: 0.16 });
      if (trail.length > 20) trail.shift();
      triggerSlice(lastX, lastY, p.x, p.y);
      lastX = p.x;
      lastY = p.y;
    };
    const onUp = () => {
      pointerDown = false;
    };
    const onResize = () => {
      vp = fitViewport(canvas, VW, VH);
    };

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    window.addEventListener('resize', onResize);

    const drawWoodBackdrop = () => {
      const grad = ctx.createLinearGradient(0, 0, 0, VH);
      grad.addColorStop(0, '#3B2314');
      grad.addColorStop(0.5, '#4A2C19');
      grad.addColorStop(1, '#27160B');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, VW, VH);
      // Warm bamboo planks
      for (let i = 0; i < 6; i++) {
        const px = i * (VW / 6);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,220,160,0.04)' : 'rgba(0,0,0,0.08)';
        ctx.fillRect(px, 0, VW / 6, VH);
        ctx.strokeStyle = 'rgba(20,10,4,0.4)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px, 0);
        ctx.lineTo(px, VH);
        ctx.stroke();
      }
      // Subtle radial lantern spotlight
      const glow = ctx.createRadialGradient(VW * 0.5, VH * 0.36, 40, VW * 0.5, VH * 0.4, VW * 0.72);
      glow.addColorStop(0, 'rgba(255,214,130,0.14)');
      glow.addColorStop(1, 'rgba(0,0,0,0.28)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, VW, VH);
    };

    const drawFruit = (f: FruitKind, r: number, clipSide?: number, sliceAng = 0) => {
      ctx.save();
      if (clipSide !== undefined) {
        ctx.rotate(sliceAng);
        ctx.beginPath();
        if (clipSide > 0) ctx.rect(-r - 4, 0, r * 2 + 8, r + 6);
        else ctx.rect(-r - 4, -r - 6, r * 2 + 8, r + 6);
        ctx.clip();
        ctx.rotate(-sliceAng);
      }
      // Outer rind
      ctx.fillStyle = f.outer;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      // White pith ring
      ctx.fillStyle = 'rgba(255,250,240,0.85)';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.87, 0, Math.PI * 2);
      ctx.fill();
      // Juicy flesh
      ctx.fillStyle = f.inner;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2);
      ctx.fill();
      // Highlight gleam
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.25, -r * 0.28, r * 0.28, r * 0.14, -0.6, 0, Math.PI * 2);
      ctx.fill();
      // Seeds
      ctx.fillStyle = f.seed;
      const seedCount = f.name === 'orange' ? 8 : 6;
      for (let k = 0; k < seedCount; k++) {
        const a = (k / seedCount) * Math.PI * 2;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42, 2.5, 4.2, a, 0, Math.PI * 2);
        ctx.fill();
      }
      if (f.name === 'star') {
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.65, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    };

    const drawBomb = (x: number, y: number, t: number) => {
      ctx.save();
      ctx.translate(x, y);
      drawGlossySphere(ctx, 0, 0, 27, '#1F2937', { rimColor: '#6B7280' });
      // Fuse
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(8, -24);
      ctx.quadraticCurveTo(18, -36, 26, -32);
      ctx.stroke();
      // Spark
      const spR = 7 + Math.sin(t * 28) * 3;
      drawBloomOrb(ctx, 26, -32, spR, '#FDE047', 0.9);
      // Warning X emblem
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-9, -9);
      ctx.lineTo(9, 9);
      ctx.moveTo(9, -9);
      ctx.lineTo(-9, 9);
      ctx.stroke();
      ctx.restore();
    };

    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.033, Math.max(0.001, (now - last) / 1000));
      last = now;
      timeElapsed += dt;

      if (!ended) {
        waveTimer -= dt;
        if (waveTimer <= 0) {
          spawnWave();
          waveTimer = Math.max(1.05, 1.55 - Math.min(0.45, st * 0.038) - (difficulty === 'pro' ? 0.1 : 0));
        }
        if (comboTimer > 0) {
          comboTimer -= dt;
          if (comboTimer <= 0) comboCount = 0;
        }
      }

      const gravity = 760;
      for (let i = entities.length - 1; i >= 0; i--) {
        const e = entities[i];
        e.vy += gravity * dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.rot += e.vrot * dt;

        if (!ended && !e.sliced && !e.bomb && !e.missed && e.vy > 0 && e.y > VH + 52) {
          e.missed = true;
          lives--;
          fx.kickShake(7);
          fx.text(Math.max(60, Math.min(VW - 60, e.x)), VH - 48, 'فاتتك!', '#FCA5A5', 22);
          soundEngine.tick(false);
          if (lives <= 0) {
            ended = true;
            soundEngine.gameOver();
            onFinishRef.current({ won: false, score, subtitle: `انتهت الفرص! وصلت إلى ${score} نقطة` });
          }
        }
        if (e.y > VH + 110 || (e.sliced && e.y > VH + 60)) {
          entities.splice(i, 1);
        }
      }

      for (let i = halves.length - 1; i >= 0; i--) {
        const h = halves[i];
        h.life -= dt;
        h.vy += gravity * dt;
        h.x += h.vx * dt;
        h.y += h.vy * dt;
        h.rot += h.vrot * dt;
        if (h.life <= 0 || h.y > VH + 90) halves.splice(i, 1);
      }

      for (let i = stains.length - 1; i >= 0; i--) {
        stains[i].alpha -= dt * 0.035;
        if (stains[i].alpha <= 0.01) stains.splice(i, 1);
      }

      for (let i = trail.length - 1; i >= 0; i--) {
        trail[i].life -= dt;
        if (trail[i].life <= 0) trail.splice(i, 1);
      }

      fx.step(dt);

      const shake = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shake.x, shake.y);
      drawWoodBackdrop();

      // Juice stains
      for (const s of stains) {
        ctx.globalAlpha = s.alpha;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Sliced halves
      for (const h of halves) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, h.life * 1.4);
        ctx.translate(h.x, h.y);
        ctx.rotate(h.rot);
        drawFruit(h.kind, h.kind.r, h.side, h.angle - h.rot);
        ctx.restore();
      }

      // Active fruits & bombs
      for (const e of entities) {
        if (e.sliced) continue;
        if (e.bomb) {
          drawBomb(e.x, e.y, timeElapsed);
        } else {
          ctx.save();
          ctx.translate(e.x, e.y);
          ctx.rotate(e.rot);
          drawFruit(e.kind, e.kind.r);
          ctx.restore();
        }
      }

      // Katana slash trail
      if (trail.length >= 2) {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 1; i < trail.length; i++) {
          const p0 = trail[i - 1];
          const p1 = trail[i];
          const a = Math.max(0, p1.life / 0.16);
          ctx.strokeStyle = `rgba(253,224,71,${a * 0.45})`;
          ctx.lineWidth = a * 18;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();

          ctx.strokeStyle = `rgba(255,255,255,${a * 0.95})`;
          ctx.lineWidth = a * 6;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        }
      }

      fx.render(ctx);

      // Top HUD
      ctx.fillStyle = 'rgba(12,8,4,0.68)';
      ctx.beginPath();
      ctx.roundRect(14, 14, VW - 28, 44, 12);
      ctx.fill();
      ctx.font = '800 15px "Cairo", sans-serif';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'right';
      ctx.fillStyle = '#FDE047';
      ctx.fillText(`الهدف: ${score} / ${goalScore}`, VW - 28, 36);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#FCA5A5';
      ctx.fillText(`الفرص: ${'❤'.repeat(Math.max(0, lives))}${'♡'.repeat(Math.max(0, 3 - lives))}`, 28, 36);

      ctx.restore();
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      window.removeEventListener('resize', onResize);
    };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none select-none" />;
};

// ================= #102 BALL ESCAPE (هروب الكرة) =================
const BallEscapeGame: React.FC<GameRuntimeProps> = ({
  resetSignal,
  difficulty,
  level: rawLevel = 1,
  onScoreChange,
  onFinish,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onScoreRef = useRef(onScoreChange);
  const onFinishRef = useRef(onFinish);
  onScoreRef.current = onScoreChange;
  onFinishRef.current = onFinish;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const VW = 540;
    const VH = 720;
    let vp = fitViewport(canvas, VW, VH);
    const fx = new JuiceFX();
    const df = diffFactor(difficulty, rawLevel);
    const st = effStage(rawLevel);
    const ringCount = Math.min(8, 5 + Math.floor(st / 3));

    const cx = VW * 0.5;
    const cy = VH * 0.52;
    const ballR = 12;

    interface Ring {
      r: number;
      gapAngle: number;
      gapWidth: number;
      rotSpeed: number;
      color: string;
      escaped: boolean;
      alpha: number;
    }

    const COLORS = ['#38BDF8', '#A78BFA', '#34D399', '#FBBF24', '#FB7185', '#F97316', '#22D3EE'];
    const rings: Ring[] = [];
    const innerR = 86;
    const ringStep = Math.min(33, (238 - innerR) / Math.max(1, ringCount - 1));
    for (let i = 0; i < ringCount; i++) {
      rings.push({
        r: innerR + i * ringStep,
        gapAngle: (i * 1.45) % (Math.PI * 2),
        gapWidth: Math.max(0.54, 0.84 - st * 0.016),
        rotSpeed: (i % 2 === 0 ? 1 : -1) * (0.36 + i * 0.06) * Math.min(1.5, df.speed * 0.72),
        color: COLORS[i % COLORS.length],
        escaped: false,
        alpha: 1,
      });
    }

    let bx = cx;
    let by = cy - 22;
    let vx = (Math.random() < 0.5 ? -1 : 1) * 145;
    let vy = -120;
    let score = 0;
    let userOffset = 0;
    let dragging = false;
    let dragX = 0;
    let timeLeft = Math.max(58, 82 - st * 1.6);
    let ended = false;
    const ballTrail: { x: number; y: number }[] = [];

    onScoreRef.current(0);

    const normalize = (a: number) => {
      let res = a % (Math.PI * 2);
      if (res < 0) res += Math.PI * 2;
      return res;
    };
    const angleDiff = (a: number, b: number) => {
      const d = Math.abs(normalize(a) - normalize(b));
      return Math.min(d, Math.PI * 2 - d);
    };

    const onDown = (ev: PointerEvent) => {
      soundEngine.unlock();
      dragging = true;
      dragX = ev.clientX;
      canvas.setPointerCapture?.(ev.pointerId);
    };
    const onMove = (ev: PointerEvent) => {
      if (!dragging) return;
      const dx = ev.clientX - dragX;
      dragX = ev.clientX;
      userOffset += dx * 0.011;
    };
    const onUp = () => {
      dragging = false;
    };
    const keys = { left: false, right: false };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'ArrowLeft' || ev.key === 'a') keys.left = true;
      if (ev.key === 'ArrowRight' || ev.key === 'd') keys.right = true;
    };
    const onKeyUp = (ev: KeyboardEvent) => {
      if (ev.key === 'ArrowLeft' || ev.key === 'a') keys.left = false;
      if (ev.key === 'ArrowRight' || ev.key === 'd') keys.right = false;
    };
    const onResize = () => {
      vp = fitViewport(canvas, VW, VH);
    };

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', onResize);

    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.033, Math.max(0.001, (now - last) / 1000));
      last = now;

      if (!ended) {
        if (keys.left) userOffset -= dt * 2.8;
        if (keys.right) userOffset += dt * 2.8;

        timeLeft -= dt;
        if (timeLeft <= 0) {
          timeLeft = 0;
          ended = true;
          soundEngine.gameOver();
          onFinishRef.current({ won: false, score, subtitle: 'انتهى الوقت قبل هروب الكرة!' });
        }

        for (const rg of rings) {
          if (!rg.escaped) {
            rg.gapAngle = normalize(rg.gapAngle + rg.rotSpeed * dt);
          } else {
            rg.alpha = Math.max(0, rg.alpha - dt * 2.6);
          }
        }

        // Sub-step ball physics for zero tunneling
        const activeRing = rings.find((rg) => !rg.escaped);
        const steps = 4;
        const sdt = dt / steps;
        for (let s = 0; s < steps; s++) {
          vy += 520 * sdt;
          bx += vx * sdt;
          by += vy * sdt;

          if (activeRing) {
            const dx = bx - cx;
            const dy = by - cy;
            const dist = Math.hypot(dx, dy);
            const limitR = activeRing.r - ballR - 4;
            if (dist >= limitR) {
              const ang = Math.atan2(dy, dx);
              const curGap = normalize(activeRing.gapAngle + userOffset);
              if (angleDiff(ang, curGap) < activeRing.gapWidth * 0.5) {
                // Escape through the gate!
                activeRing.escaped = true;
                score += 100 + Math.round(timeLeft * 2);
                onScoreRef.current(score);
                fx.ring(cx, cy, activeRing.r + 22, activeRing.color);
                fx.burst(bx, by, activeRing.color, 18, 220, 80);
                fx.text(bx, by - 14, '+100!', '#FEF08A', 22);
                soundEngine.catchBall(2, score);

                // Check if all rings escaped
                if (rings.every((r) => r.escaped)) {
                  ended = true;
                  const finalBonus = Math.round(timeLeft * 12);
                  score += finalBonus;
                  onScoreRef.current(score);
                  soundEngine.levelUp();
                  onFinishRef.current({ won: true, score, subtitle: `هربت الكرة من جميع الحلقات (${ringCount})!` });
                  break;
                }
              } else {
                // Bounce smoothly off the inner rim
                const nx = dx / (dist || 1);
                const ny = dy / (dist || 1);
                bx = cx + nx * limitR;
                by = cy + ny * limitR;
                const dot = vx * nx + vy * ny;
                if (dot > 0) {
                  vx -= 2.02 * dot * nx;
                  vy -= 2.02 * dot * ny;
                  // Keep lively speed
                  const sp = Math.hypot(vx, vy);
                  if (sp < 230) {
                    vx *= 260 / (sp || 1);
                    vy *= 260 / (sp || 1);
                  }
                  if (sp > 540) {
                    vx *= 500 / sp;
                    vy *= 500 / sp;
                  }
                  vx += (Math.random() - 0.5) * 18;
                  soundEngine.clink(Math.min(1, sp / 450));
                }
              }
            }
          }
        }

        ballTrail.push({ x: bx, y: by });
        if (ballTrail.length > 14) ballTrail.shift();
      }

      fx.step(dt);
      drawArenaFrame(ctx, vp, VW, VH, 0, 0);

      // Deep slate background
      const bg = ctx.createRadialGradient(cx, cy, 20, cx, cy, 420);
      bg.addColorStop(0, '#122638');
      bg.addColorStop(1, '#060D15');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, VW, VH);

      // Subtle guide rings
      const remaining = rings.filter((r) => !r.escaped).length;
      for (const rg of rings) {
        if (rg.alpha <= 0.02) continue;
        const gAng = normalize(rg.gapAngle + userOffset);
        ctx.save();
        ctx.globalAlpha = rg.alpha;
        ctx.strokeStyle = rg.color;
        ctx.lineWidth = rg === rings.find((x) => !x.escaped) ? 10 : 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(cx, cy, rg.r, gAng + rg.gapWidth * 0.5, gAng + Math.PI * 2 - rg.gapWidth * 0.5);
        ctx.stroke();

        // Highlight opening edges
        for (const side of [-1, 1]) {
          const edgeA = gAng + side * rg.gapWidth * 0.5;
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(cx + Math.cos(edgeA) * rg.r, cy + Math.sin(edgeA) * rg.r, 5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Ball trail
      for (let i = 0; i < ballTrail.length; i++) {
        const pt = ballTrail[i];
        const a = (i / ballTrail.length) * 0.35;
        ctx.fillStyle = `rgba(253,224,71,${a})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, ballR * (i / ballTrail.length), 0, Math.PI * 2);
        ctx.fill();
      }

      drawGlossySphere(ctx, bx, by, ballR, '#FACC15', { rimColor: '#FEF9C3' });
      fx.render(ctx);

      // Top HUD
      ctx.fillStyle = 'rgba(6,12,20,0.72)';
      ctx.beginPath();
      ctx.roundRect(14, 14, VW - 28, 46, 12);
      ctx.fill();
      ctx.font = '800 15px "Cairo", sans-serif';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'right';
      ctx.fillStyle = '#38BDF8';
      ctx.fillText(`الحلقات المتبقية: ${remaining}/${ringCount}`, VW - 28, 37);
      ctx.textAlign = 'left';
      ctx.fillStyle = timeLeft < 8 ? '#FCA5A5' : '#FDE047';
      ctx.fillText(`⏱ ${Math.ceil(timeLeft)}ث`, 28, 37);

      // Subtle bottom control hint bar
      ctx.textAlign = 'center';
      ctx.font = '700 13px "Cairo", sans-serif';
      ctx.fillStyle = 'rgba(244,239,230,0.68)';
      ctx.fillText('اسحب يميناً أو يساراً لتدوير الفتحات المضيئة', VW * 0.5, VH - 26);

      ctx.restore();
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
    };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none select-none" />;
};

// ================= #103 LAST COMBAT: Z SHOOTER (المعركة الأخيرة: صياد الزومبي) =================
const LastCombatZGame: React.FC<GameRuntimeProps> = ({
  resetSignal,
  difficulty,
  level: rawLevel = 1,
  onScoreChange,
  onFinish,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onScoreRef = useRef(onScoreChange);
  const onFinishRef = useRef(onFinish);
  onScoreRef.current = onScoreChange;
  onFinishRef.current = onFinish;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const VW = 540;
    const VH = 720;
    let vp = fitViewport(canvas, VW, VH);
    const fx = new JuiceFX();
    const df = diffFactor(difficulty, rawLevel);
    const st = effStage(rawLevel);
    const targetKills = Math.min(78, 38 + Math.round(st * 4));

    const playerX = VW * 0.5;
    const playerY = VH - 76;
    const wallY = VH - 118;

    interface Zombie {
      x: number;
      y: number;
      hp: number;
      maxHp: number;
      speed: number;
      r: number;
      kind: 'normal' | 'runner' | 'brute';
      wobble: number;
    }
    interface Bullet {
      x: number;
      y: number;
      vx: number;
      vy: number;
      dmg: number;
      color: string;
    }
    interface Barrel {
      x: number;
      y: number;
      alive: boolean;
    }

    const zombies: Zombie[] = [];
    const bullets: Bullet[] = [];
    const barrels: Barrel[] = [
      { x: 115, y: 290, alive: true },
      { x: 425, y: 340, alive: true },
      { x: 270, y: 230, alive: true },
    ];

    let aimX = VW * 0.5;
    let aimY = 240;
    let firing = false;
    let fireCd = 0;
    let spawnCd = 0.5;
    let spawned = 0;
    let kills = 0;
    let score = 0;
    let baseHp = 100;
    let ended = false;
    let muzzleFlash = 0;

    onScoreRef.current(0);

    const toV = (cx: number, cy: number) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (cx - rect.left - vp.ox) / vp.scale,
        y: (cy - rect.top - vp.oy) / vp.scale,
      };
    };

    const onDown = (ev: PointerEvent) => {
      soundEngine.unlock();
      firing = true;
      const p = toV(ev.clientX, ev.clientY);
      aimX = p.x;
      aimY = Math.min(wallY - 20, p.y);
      canvas.setPointerCapture?.(ev.pointerId);
    };
    const onMove = (ev: PointerEvent) => {
      const p = toV(ev.clientX, ev.clientY);
      aimX = p.x;
      aimY = Math.min(wallY - 20, p.y);
    };
    const onUp = () => {
      firing = false;
    };
    const onResize = () => {
      vp = fitViewport(canvas, VW, VH);
    };

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    window.addEventListener('resize', onResize);

    const spawnZombie = () => {
      if (spawned >= targetKills) return;
      spawned++;
      const roll = Math.random();
      const kind: Zombie['kind'] = roll < 0.18 && st >= 2 ? 'brute' : roll < 0.42 ? 'runner' : 'normal';
      const maxHp = kind === 'brute' ? 5 : kind === 'runner' ? 1 : 2;
      const speed = (kind === 'runner' ? 88 : kind === 'brute' ? 40 : 58) * Math.min(1.5, 0.85 + df.speed * 0.25);
      const r = kind === 'brute' ? 28 : kind === 'runner' ? 17 : 21;
      zombies.push({
        x: 56 + Math.random() * (VW - 112),
        y: 54,
        hp: maxHp,
        maxHp,
        speed,
        r,
        kind,
        wobble: Math.random() * Math.PI * 2,
      });
    };

    const explodeBarrel = (b: Barrel) => {
      if (!b.alive) return;
      b.alive = false;
      fx.kickShake(14);
      fx.burst(b.x, b.y, '#F97316', 24, 300, 90);
      fx.burst(b.x, b.y, '#FEF08A', 12, 180, 40);
      fx.ring(b.x, b.y, 128, '#F97316');
      soundEngine.explosion(0.95);

      for (let i = zombies.length - 1; i >= 0; i--) {
        const z = zombies[i];
        if (Math.hypot(z.x - b.x, z.y - b.y) <= 135) {
          fx.burst(z.x, z.y, '#84CC16', 12, 200, 60);
          zombies.splice(i, 1);
          kills++;
          score += 50;
          onScoreRef.current(score);
        }
      }
    };

    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.033, Math.max(0.001, (now - last) / 1000));
      last = now;

      if (!ended) {
        spawnCd -= dt;
        if (spawnCd <= 0 && spawned < targetKills) {
          spawnZombie();
          spawnCd = Math.max(0.48, 0.9 - Math.min(0.38, st * 0.032));
        }

        muzzleFlash = Math.max(0, muzzleFlash - dt * 12);
        fireCd -= dt;
        if (firing && fireCd <= 0) {
          fireCd = 0.14;
          const ang = Math.atan2(aimY - playerY, aimX - playerX);
          bullets.push({
            x: playerX + Math.cos(ang) * 28,
            y: playerY + Math.sin(ang) * 28,
            vx: Math.cos(ang) * 760,
            vy: Math.sin(ang) * 760,
            dmg: 1,
            color: '#FDE047',
          });
          muzzleFlash = 1;
          soundEngine.woodTap(1.7);
        }

        for (let i = bullets.length - 1; i >= 0; i--) {
          const b = bullets[i];
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          if (b.x < -20 || b.x > VW + 20 || b.y < -20 || b.y > VH + 20) {
            bullets.splice(i, 1);
            continue;
          }
          let consumed = false;
          for (const br of barrels) {
            if (br.alive && Math.hypot(b.x - br.x, b.y - br.y) < 22) {
              explodeBarrel(br);
              consumed = true;
              break;
            }
          }
          if (consumed) {
            bullets.splice(i, 1);
            continue;
          }
          for (let j = zombies.length - 1; j >= 0; j--) {
            const z = zombies[j];
            if (Math.hypot(b.x - z.x, b.y - z.y) <= z.r + 6) {
              z.hp -= b.dmg;
              fx.burst(b.x, b.y, '#A3E635', 5, 140, 80);
              bullets.splice(i, 1);
              if (z.hp <= 0) {
                const pts = z.kind === 'brute' ? 45 : z.kind === 'runner' ? 30 : 20;
                score += pts;
                kills++;
                onScoreRef.current(score);
                fx.burst(z.x, z.y, '#65A30D', 10, 180, 100);
                fx.text(z.x, z.y - 12, `+${pts}`, '#BEF264', 16);
                zombies.splice(j, 1);
                soundEngine.clink(0.75);
              }
              consumed = true;
              break;
            }
          }
        }

        for (let i = zombies.length - 1; i >= 0; i--) {
          const z = zombies[i];
          z.wobble += dt * 7;
          z.y += z.speed * dt;
          z.x += Math.sin(z.wobble) * 14 * dt;
          if (z.y + z.r >= wallY) {
            baseHp -= z.kind === 'brute' ? 28 : 16;
            fx.kickShake(10);
            fx.burst(z.x, wallY, '#EF4444', 12, 160, 80);
            soundEngine.explosion(0.45);
            zombies.splice(i, 1);
            if (baseHp <= 0) {
              baseHp = 0;
              ended = true;
              soundEngine.gameOver();
              onFinishRef.current({ won: false, score, subtitle: `انهار الحاجز! قضيت على ${kills} من ${targetKills}` });
            }
          }
        }

        if (!ended && spawned >= targetKills && zombies.length === 0) {
          ended = true;
          score += Math.round(baseHp * 3);
          onScoreRef.current(score);
          soundEngine.levelUp();
          onFinishRef.current({ won: true, score, subtitle: `انتصرت! صدّيت كامل موجة الزومبي (${kills})` });
        }
      }

      fx.step(dt);
      const shake = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shake.x, shake.y);

      // Asphalt combat avenue
      ctx.fillStyle = '#1E242B';
      ctx.fillRect(0, 0, VW, VH);
      ctx.fillStyle = '#14191F';
      ctx.fillRect(0, 0, 34, VH);
      ctx.fillRect(VW - 34, 0, 34, VH);

      // Dashed highway stripes
      ctx.strokeStyle = 'rgba(229,193,123,0.28)';
      ctx.lineWidth = 4;
      ctx.setLineDash([28, 28]);
      ctx.beginPath();
      ctx.moveTo(VW * 0.5, 0);
      ctx.lineTo(VW * 0.5, wallY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Explosive red barrels
      for (const br of barrels) {
        if (!br.alive) continue;
        drawGlossySphere(ctx, br.x, br.y, 18, '#DC2626', { rimColor: '#FCA5A5' });
        ctx.fillStyle = '#FEF08A';
        ctx.font = '800 10px "Cairo", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('TNT', br.x, br.y + 1);
      }

      // Zombies
      for (const z of zombies) {
        const fill = z.kind === 'brute' ? '#365314' : z.kind === 'runner' ? '#4D7C0F' : '#65A30D';
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath();
        ctx.ellipse(z.x, z.y + z.r * 0.85, z.r * 0.9, z.r * 0.35, 0, 0, Math.PI * 2);
        ctx.fill();
        drawGlossySphere(ctx, z.x, z.y, z.r, fill, { rimColor: '#BEF264' });
        // Eyes
        ctx.fillStyle = z.kind === 'brute' ? '#EF4444' : '#FEF08A';
        ctx.beginPath();
        ctx.arc(z.x - z.r * 0.32, z.y + z.r * 0.12, 3.2, 0, Math.PI * 2);
        ctx.arc(z.x + z.r * 0.32, z.y + z.r * 0.12, 3.2, 0, Math.PI * 2);
        ctx.fill();
        if (z.maxHp > 1 && z.hp < z.maxHp) {
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(z.x - 16, z.y - z.r - 10, 32, 5);
          ctx.fillStyle = '#22C55E';
          ctx.fillRect(z.x - 16, z.y - z.r - 10, (32 * z.hp) / z.maxHp, 5);
        }
      }

      // Tracers
      for (const b of bullets) {
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.x - b.vx * 0.025, b.y - b.vy * 0.025);
        ctx.stroke();
      }

      // Concrete barricade
      ctx.fillStyle = '#475569';
      ctx.fillRect(0, wallY, VW, 16);
      ctx.fillStyle = '#F59E0B';
      for (let x = 0; x < VW; x += 48) {
        ctx.fillRect(x, wallY, 22, 6);
      }

      // Defender gunner
      const gunAng = Math.atan2(aimY - playerY, aimX - playerX);
      ctx.save();
      ctx.translate(playerX, playerY);
      ctx.rotate(gunAng);
      ctx.fillStyle = '#CBD5E1';
      ctx.fillRect(8, -5, 28, 10);
      if (muzzleFlash > 0.1) {
        drawBloomOrb(ctx, 40, 0, 14 * muzzleFlash, '#FEF08A', 0.85);
      }
      ctx.restore();
      drawGlossySphere(ctx, playerX, playerY, 22, '#2563EB', { rimColor: '#93C5FD' });

      // Reticle line
      ctx.strokeStyle = 'rgba(253,224,71,0.35)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      ctx.moveTo(playerX, playerY);
      ctx.lineTo(aimX, aimY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(aimX, aimY, 14, 0, Math.PI * 2);
      ctx.stroke();

      fx.render(ctx);

      // Top HUD
      ctx.fillStyle = 'rgba(8,14,20,0.75)';
      ctx.beginPath();
      ctx.roundRect(14, 14, VW - 28, 46, 12);
      ctx.fill();
      ctx.font = '800 14px "Cairo", sans-serif';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'right';
      ctx.fillStyle = '#BEF264';
      ctx.fillText(`القضاء: ${kills} / ${targetKills}`, VW - 28, 37);
      ctx.textAlign = 'left';
      ctx.fillStyle = baseHp < 35 ? '#FCA5A5' : '#38BDF8';
      ctx.fillText(`الحاجز: ${baseHp}%`, 28, 37);

      ctx.restore();
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      window.removeEventListener('resize', onResize);
    };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none select-none" />;
};

// ================= #107 WOMAN ROLLER (سباق الأسطوانة الرشيق) =================
const WomanRollerGame: React.FC<GameRuntimeProps> = ({
  resetSignal,
  difficulty,
  level: rawLevel = 1,
  onScoreChange,
  onFinish,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onScoreRef = useRef(onScoreChange);
  const onFinishRef = useRef(onFinish);
  onScoreRef.current = onScoreChange;
  onFinishRef.current = onFinish;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const VW = 540;
    const VH = 720;
    let vp = fitViewport(canvas, VW, VH);
    const fx = new JuiceFX();
    const df = diffFactor(difficulty, rawLevel);
    const st = effStage(rawLevel);
    const targetDist = Math.min(18500, 11500 + Math.round(st * 650));

    let spread = 0.25; // 0 = narrow together, 1 = wide split
    let targetSpread = 0.25;
    let dragging = false;
    let dragX = 0;

    interface Obs {
      z: number; // 0 horizon -> 1 player
      kind: 'centerBlock' | 'sideWalls' | 'gemCenter' | 'gemWide';
      hit: boolean;
    }

    const obstacles: Obs[] = [];
    let spawnCd = 0.6;
    let dist = 0;
    let score = 0;
    let speed = 310 * Math.min(1.42, 0.95 + df.speed * 0.14);
    let hearts = 3;
    let ended = false;
    let strideT = 0;

    onScoreRef.current(0);

    const onDown = (ev: PointerEvent) => {
      soundEngine.unlock();
      dragging = true;
      dragX = ev.clientX;
      canvas.setPointerCapture?.(ev.pointerId);
    };
    const onMove = (ev: PointerEvent) => {
      if (!dragging) return;
      const dx = ev.clientX - dragX;
      dragX = ev.clientX;
      targetSpread = Math.max(0, Math.min(1, targetSpread + dx * 0.008));
    };
    const onUp = () => {
      dragging = false;
    };
    const keys = { left: false, right: false };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'ArrowRight' || ev.key === 'd') keys.right = true;
      if (ev.key === 'ArrowLeft' || ev.key === 'a') keys.left = true;
    };
    const onKeyUp = (ev: KeyboardEvent) => {
      if (ev.key === 'ArrowRight' || ev.key === 'd') keys.right = false;
      if (ev.key === 'ArrowLeft' || ev.key === 'a') keys.left = false;
    };
    const onResize = () => {
      vp = fitViewport(canvas, VW, VH);
    };

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', onResize);

    const horizonY = 175;
    const playerY = 605;
    const project = (z: number) => {
      const p = Math.pow(z, 1.55);
      return {
        y: horizonY + (playerY - horizonY) * p,
        w: 58 + 380 * p,
        s: 0.22 + 0.88 * p,
      };
    };

    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.033, Math.max(0.001, (now - last) / 1000));
      last = now;

      if (!ended) {
        if (keys.right) targetSpread = Math.min(1, targetSpread + dt * 2.2);
        if (keys.left) targetSpread = Math.max(0, targetSpread - dt * 2.2);
        spread += (targetSpread - spread) * Math.min(1, dt * 14);
        strideT += dt * 7;

        dist += speed * dt;
        score = Math.max(score, Math.floor(dist * 0.1));
        onScoreRef.current(score);

        spawnCd -= dt;
        if (spawnCd <= 0) {
          const r = Math.random();
          const kind: Obs['kind'] =
            r < 0.34 ? 'centerBlock' : r < 0.64 ? 'sideWalls' : r < 0.82 ? 'gemWide' : 'gemCenter';
          obstacles.push({ z: 0.04, kind, hit: false });
          spawnCd = Math.max(0.76, 1.18 - st * 0.028);
        }

        for (let i = obstacles.length - 1; i >= 0; i--) {
          const o = obstacles[i];
          o.z += dt * (0.58 + st * 0.02);
          if (!o.hit && o.z >= 0.94 && o.z <= 1.05) {
            o.hit = true;
            if (o.kind === 'centerBlock') {
              if (spread < 0.56) {
                hearts--;
                fx.kickShake(11);
                fx.burst(VW * 0.5, playerY, '#EF4444', 14, 220, 90);
                soundEngine.explosion(0.45);
              } else {
                score += 40;
                fx.text(VW * 0.5, playerY - 75, 'تجاوز رائع! +40', '#6EE7B7', 18);
                soundEngine.catchBall(2, Math.floor(dist / 100));
              }
            } else if (o.kind === 'sideWalls') {
              if (spread > 0.44) {
                hearts--;
                fx.kickShake(11);
                fx.burst(VW * 0.5, playerY, '#EF4444', 14, 220, 90);
                soundEngine.explosion(0.45);
              } else {
                score += 40;
                fx.text(VW * 0.5, playerY - 75, 'انزلاق ذكي! +40', '#7DD3FC', 18);
                soundEngine.catchBall(2, Math.floor(dist / 100));
              }
            } else if (o.kind === 'gemWide' && spread >= 0.55) {
              score += 65;
              fx.burst(VW * 0.5 - 88, playerY - 12, '#FDE047', 8, 140, 40);
              fx.burst(VW * 0.5 + 88, playerY - 12, '#FDE047', 8, 140, 40);
              soundEngine.catchBall(3, score);
            } else if (o.kind === 'gemCenter' && spread <= 0.45) {
              score += 65;
              fx.burst(VW * 0.5, playerY - 12, '#F472B6', 12, 160, 40);
              soundEngine.catchBall(3, score);
            }
          }
          if (o.z > 1.15) obstacles.splice(i, 1);
        }

        if (hearts <= 0) {
          ended = true;
          soundEngine.gameOver();
          onFinishRef.current({ won: false, score, subtitle: `اصطدمت بالحواجز! المسافة ${Math.floor(dist)}م` });
        } else if (dist >= targetDist) {
          ended = true;
          score += hearts * 100;
          onScoreRef.current(score);
          soundEngine.levelUp();
          onFinishRef.current({ won: true, score, subtitle: `أكملت سباق الأسطوانة بنجاح!` });
        }
      }

      fx.step(dt);
      const shake = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shake.x, shake.y);

      // Sunset coastal sky
      const sky = ctx.createLinearGradient(0, 0, 0, horizonY + 10);
      sky.addColorStop(0, '#4C1D95');
      sky.addColorStop(0.55, '#EC4899');
      sky.addColorStop(1, '#FDBA74');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, VW, horizonY + 10);

      // Sun disc
      drawBloomOrb(ctx, VW * 0.5, horizonY - 22, 62, '#FEF08A', 0.72);

      // Track ground
      const ground = ctx.createLinearGradient(0, horizonY, 0, VH);
      ground.addColorStop(0, '#1E293B');
      ground.addColorStop(1, '#0F172A');
      ctx.fillStyle = ground;
      ctx.fillRect(0, horizonY, VW, VH - horizonY);

      // Track ribbon trapezoid
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(VW * 0.5 - 29, horizonY);
      ctx.lineTo(VW * 0.5 + 29, horizonY);
      ctx.lineTo(VW * 0.5 + 225, VH);
      ctx.lineTo(VW * 0.5 - 225, VH);
      ctx.closePath();
      ctx.fill();

      // Side pink/gold rails
      ctx.strokeStyle = '#F472B6';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(VW * 0.5 - 29, horizonY);
      ctx.lineTo(VW * 0.5 - 225, VH);
      ctx.moveTo(VW * 0.5 + 29, horizonY);
      ctx.lineTo(VW * 0.5 + 225, VH);
      ctx.stroke();

      // Moving speed stripes
      for (let i = 0; i < 8; i++) {
        const z = ((i / 8) + (dist * 0.0022)) % 1;
        const p = project(z);
        ctx.strokeStyle = `rgba(255,255,255,${0.08 + z * 0.25})`;
        ctx.lineWidth = 2 + z * 3;
        ctx.beginPath();
        ctx.moveTo(VW * 0.5 - p.w * 0.04, p.y);
        ctx.lineTo(VW * 0.5 + p.w * 0.04, p.y);
        ctx.stroke();
      }

      // Obstacles & gems sorted back-to-front
      const sorted = [...obstacles].sort((a, b) => a.z - b.z);
      for (const o of sorted) {
        const p = project(o.z);
        if (o.kind === 'centerBlock') {
          const bw = p.w * 0.34;
          const bh = 42 * p.s;
          ctx.fillStyle = '#EF4444';
          ctx.beginPath();
          ctx.roundRect(VW * 0.5 - bw * 0.5, p.y - bh, bw, bh, 6 * p.s);
          ctx.fill();
          ctx.fillStyle = '#FEF08A';
          ctx.fillRect(VW * 0.5 - bw * 0.42, p.y - bh * 0.62, bw * 0.84, bh * 0.2);
        } else if (o.kind === 'sideWalls') {
          const bw = p.w * 0.28;
          const bh = 52 * p.s;
          ctx.fillStyle = '#F97316';
          ctx.fillRect(VW * 0.5 - p.w * 0.5, p.y - bh, bw, bh);
          ctx.fillRect(VW * 0.5 + p.w * 0.5 - bw, p.y - bh, bw, bh);
          ctx.fillStyle = '#FFF7ED';
          ctx.fillRect(VW * 0.5 - p.w * 0.5 + 4 * p.s, p.y - bh * 0.6, bw - 8 * p.s, 7 * p.s);
          ctx.fillRect(VW * 0.5 + p.w * 0.5 - bw + 4 * p.s, p.y - bh * 0.6, bw - 8 * p.s, 7 * p.s);
        } else if (o.kind === 'gemWide') {
          for (const side of [-1, 1]) {
            drawBloomOrb(ctx, VW * 0.5 + side * p.w * 0.34, p.y - 16 * p.s, 13 * p.s, '#FEF08A', 0.85);
          }
        } else {
          drawBloomOrb(ctx, VW * 0.5, p.y - 16 * p.s, 14 * p.s, '#F472B6', 0.85);
        }
      }

      // Stylized roller skater (two legs spreading wide / narrow smoothly)
      const footOffset = 16 + spread * 82;
      const hipY = playerY - 62 + spread * 14;
      const headY = hipY - 56;
      const bob = Math.sin(strideT) * 2.5;

      // Skates & wheels
      for (const side of [-1, 1]) {
        const fxX = VW * 0.5 + side * footOffset;
        ctx.strokeStyle = '#FDE68A';
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(VW * 0.5 + side * 8, hipY + bob);
        ctx.lineTo(fxX, playerY - 8);
        ctx.stroke();

        ctx.fillStyle = '#EC4899';
        ctx.beginPath();
        ctx.roundRect(fxX - 13, playerY - 18, 26, 18, 6);
        ctx.fill();
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.arc(fxX - 7, playerY + 2, 5, 0, Math.PI * 2);
        ctx.arc(fxX + 7, playerY + 2, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Outfit torso
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.roundRect(VW * 0.5 - 16, headY + 18 + bob, 32, hipY - headY - 14, 12);
      ctx.fill();
      // Head & flowing ponytail
      ctx.fillStyle = '#7C2D12';
      ctx.beginPath();
      ctx.ellipse(VW * 0.5 + Math.sin(strideT * 0.7) * 5, headY + 12 + bob, 16, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      drawGlossySphere(ctx, VW * 0.5, headY + 4 + bob, 14, '#FDE68A', { rimColor: '#FEF3C7' });

      fx.render(ctx);

      // Top HUD
      ctx.fillStyle = 'rgba(10,14,26,0.72)';
      ctx.beginPath();
      ctx.roundRect(14, 14, VW - 28, 46, 12);
      ctx.fill();
      ctx.font = '800 14px "Cairo", sans-serif';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'right';
      ctx.fillStyle = '#FDE047';
      ctx.fillText(`التقدم: ${Math.min(100, Math.round((dist / targetDist) * 100))}%`, VW - 28, 37);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#FDA4AF';
      ctx.fillText(`${'❤'.repeat(Math.max(0, hearts))}${'♡'.repeat(Math.max(0, 3 - hearts))}`, 28, 37);

      // Progress bar
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(14, 68, VW - 28, 6);
      ctx.fillStyle = '#F472B6';
      ctx.fillRect(14, 68, (VW - 28) * Math.min(1, dist / targetDist), 6);

      ctx.textAlign = 'center';
      ctx.font = '700 12px "Cairo", sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.78)';
      ctx.fillText('اسحب يميناً للتوسيع · اسحب يساراً للضم', VW * 0.5, VH - 22);

      ctx.restore();
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
    };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none select-none" />;
};

// ================= #110 MR. SHOOT (مستر شوت: القناص المرتد) =================
const MrShootGame: React.FC<GameRuntimeProps> = ({
  resetSignal,
  difficulty,
  level: rawLevel = 1,
  onScoreChange,
  onFinish,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onScoreRef = useRef(onScoreChange);
  const onFinishRef = useRef(onFinish);
  onScoreRef.current = onScoreChange;
  onFinishRef.current = onFinish;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const VW = 540;
    const VH = 720;
    let vp = fitViewport(canvas, VW, VH);
    const fx = new JuiceFX();
    const st = effStage(rawLevel);
    const pad = 28;
    const topWall = 78;
    const botWall = VH - 36;

    const shooter = { x: 82, y: VH - 140 };
    const stageNum = Math.max(1, Math.round(rawLevel));
    const isBoss = stageNum % 10 === 0;
    const presetIdx = stageNum - 1;

    interface Target {
      x: number;
      y: number;
      r: number;
      alive: boolean;
    }
    interface Wall {
      x: number;
      y: number;
      w: number;
      h: number;
    }

    const targets: Target[] = [];
    const walls: Wall[] = [];

    if (presetIdx === 0) {
      targets.push(
        { x: 430, y: 170, r: 22, alive: true },
        { x: 440, y: 465, r: 22, alive: true },
        { x: 245, y: 205, r: 22, alive: true }
      );
      walls.push(
        { x: 220, y: 330, w: 150, h: 20 },
        { x: 330, y: 210, w: 20, h: 120 }
      );
    } else if (presetIdx === 1) {
      targets.push(
        { x: 455, y: 155, r: 21, alive: true },
        { x: 455, y: 345, r: 21, alive: true },
        { x: 455, y: 550, r: 21, alive: true },
        { x: 270, y: 145, r: 21, alive: true }
      );
      walls.push(
        { x: 280, y: 220, w: 22, h: 180 },
        { x: 190, y: 465, w: 160, h: 20 }
      );
    } else if (presetIdx === 2) {
      targets.push(
        { x: 165, y: 155, r: 21, alive: true },
        { x: 425, y: 155, r: 21, alive: true },
        { x: 350, y: 430, r: 21, alive: true },
        { x: 455, y: 560, r: 21, alive: true }
      );
      walls.push(
        { x: 120, y: 265, w: 190, h: 20 },
        { x: 345, y: 225, w: 20, h: 140 }
      );
    } else if (presetIdx === 3) {
      targets.push(
        { x: 445, y: 145, r: 21, alive: true },
        { x: 300, y: 280, r: 21, alive: true },
        { x: 445, y: 410, r: 21, alive: true },
        { x: 210, y: 145, r: 21, alive: true }
      );
      walls.push(
        { x: 240, y: 370, w: 140, h: 20 },
        { x: 165, y: 205, w: 120, h: 20 }
      );
    } else {
      // Deterministic unique tactical stage generator for stages 5..100
      let seed = (stageNum * 2654435761) >>> 0;
      const rand = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      const wallCount = isBoss ? 4 : Math.min(4, 2 + Math.floor((stageNum - 3) / 6));
      for (let i = 0; i < wallCount * 4 && walls.length < wallCount; i++) {
        const horiz = rand() < 0.55;
        const w = horiz ? 105 + Math.floor(rand() * 90) : 20;
        const h = horiz ? 20 : 105 + Math.floor(rand() * 90);
        const x = pad + 78 + Math.floor(rand() * (VW - pad * 2 - 110 - w));
        const y = topWall + 78 + Math.floor(rand() * (botWall - topWall - 170 - h));
        // Keep safe firing lane around shooter & no cramped overlap between walls
        if (x < 175 && y + h > shooter.y - 95) continue;
        if (walls.some((ow) => x < ow.x + ow.w + 38 && x + w + 38 > ow.x && y < ow.y + ow.h + 38 && y + h + 38 > ow.y)) {
          continue;
        }
        walls.push({ x, y, w, h });
      }
      const targetCount = isBoss ? 6 : Math.min(5, 3 + Math.floor(stageNum / 4));
      for (let i = 0; i < 80 && targets.length < targetCount; i++) {
        const r = Math.max(17, 21 - Math.floor(stageNum / 35));
        const x = pad + 95 + Math.floor(rand() * (VW - pad * 2 - 125));
        const y = topWall + 46 + Math.floor(rand() * (botWall - topWall - 110));
        if (Math.hypot(x - shooter.x, y - shooter.y) < 165) continue;
        if (walls.some((ow) => x + r + 14 > ow.x && x - r - 14 < ow.x + ow.w && y + r + 14 > ow.y && y - r - 14 < ow.y + ow.h)) {
          continue;
        }
        if (targets.some((ot) => Math.hypot(x - ot.x, y - ot.y) < 76)) continue;
        targets.push({ x, y, r, alive: true });
      }
      if (targets.length < 3) {
        targets.push(
          { x: 430, y: 155, r: 20, alive: true },
          { x: 430, y: 345, r: 20, alive: true },
          { x: 250, y: 155, r: 20, alive: true }
        );
      }
    }

    let ammo = targets.length + (difficulty === 'pro' ? 1 : 2);
    let score = 0;
    let aimAng = -0.65;
    let aiming = false;
    let ended = false;
    let bullet: { x: number; y: number; vx: number; vy: number; bounces: number; trail: { x: number; y: number }[] } | null = null;

    onScoreRef.current(0);

    const toV = (cx: number, cy: number) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (cx - rect.left - vp.ox) / vp.scale,
        y: (cy - rect.top - vp.oy) / vp.scale,
      };
    };

    const onDown = (ev: PointerEvent) => {
      if (ended || bullet) return;
      soundEngine.unlock();
      aiming = true;
      const p = toV(ev.clientX, ev.clientY);
      aimAng = Math.atan2(p.y - shooter.y, p.x - shooter.x);
      canvas.setPointerCapture?.(ev.pointerId);
    };
    const onMove = (ev: PointerEvent) => {
      if (!aiming || ended || bullet) return;
      const p = toV(ev.clientX, ev.clientY);
      aimAng = Math.atan2(p.y - shooter.y, p.x - shooter.x);
    };
    const onUp = () => {
      if (!aiming || ended || bullet) return;
      aiming = false;
      if (ammo <= 0) return;
      ammo--;
      const sp = 820;
      bullet = {
        x: shooter.x + Math.cos(aimAng) * 26,
        y: shooter.y + Math.sin(aimAng) * 26,
        vx: Math.cos(aimAng) * sp,
        vy: Math.sin(aimAng) * sp,
        bounces: 0,
        trail: [],
      };
      fx.kickShake(4);
      soundEngine.woodTap(1.9);
    };
    const onResize = () => {
      vp = fitViewport(canvas, VW, VH);
    };

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    window.addEventListener('resize', onResize);

    const stepRectBounce = (
      obj: { x: number; y: number; vx: number; vy: number },
      r: number,
      w: Wall
    ): boolean => {
      const cx = Math.max(w.x, Math.min(obj.x, w.x + w.w));
      const cy = Math.max(w.y, Math.min(obj.y, w.y + w.h));
      const dx = obj.x - cx;
      const dy = obj.y - cy;
      if (dx * dx + dy * dy > r * r) return false;
      if (Math.abs(dx) > Math.abs(dy)) {
        obj.vx = -obj.vx;
        obj.x = cx + (dx >= 0 ? r + 0.5 : -r - 0.5);
      } else {
        obj.vy = -obj.vy;
        obj.y = cy + (dy >= 0 ? r + 0.5 : -r - 0.5);
      }
      return true;
    };

    const tracePreview = (): { x: number; y: number }[] => {
      const pts: { x: number; y: number }[] = [{ x: shooter.x, y: shooter.y }];
      const sim = { x: shooter.x + Math.cos(aimAng) * 22, y: shooter.y + Math.sin(aimAng) * 22, vx: Math.cos(aimAng) * 9, vy: Math.sin(aimAng) * 9 };
      let bounces = 0;
      for (let i = 0; i < 120; i++) {
        sim.x += sim.vx;
        sim.y += sim.vy;
        let hit = false;
        if (sim.x <= pad + 4) { sim.vx = Math.abs(sim.vx); sim.x = pad + 5; hit = true; }
        if (sim.x >= VW - pad - 4) { sim.vx = -Math.abs(sim.vx); sim.x = VW - pad - 5; hit = true; }
        if (sim.y <= topWall + 4) { sim.vy = Math.abs(sim.vy); sim.y = topWall + 5; hit = true; }
        if (sim.y >= botWall - 4) { sim.vy = -Math.abs(sim.vy); sim.y = botWall - 5; hit = true; }
        for (const w of walls) {
          if (stepRectBounce(sim, 4, w)) { hit = true; break; }
        }
        if (hit) {
          pts.push({ x: sim.x, y: sim.y });
          bounces++;
          if (bounces >= 3) break;
        }
      }
      pts.push({ x: sim.x, y: sim.y });
      return pts;
    };

    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.033, Math.max(0.001, (now - last) / 1000));
      last = now;

      if (bullet && !ended) {
        const steps = 6;
        const sdt = dt / steps;
        for (let s = 0; s < steps; s++) {
          if (!bullet) break;
          bullet.x += bullet.vx * sdt;
          bullet.y += bullet.vy * sdt;

          let bounced = false;
          if (bullet.x <= pad + 6) { bullet.vx = Math.abs(bullet.vx); bullet.x = pad + 7; bounced = true; }
          if (bullet.x >= VW - pad - 6) { bullet.vx = -Math.abs(bullet.vx); bullet.x = VW - pad - 7; bounced = true; }
          if (bullet.y <= topWall + 6) { bullet.vy = Math.abs(bullet.vy); bullet.y = topWall + 7; bounced = true; }
          if (bullet.y >= botWall - 6) { bullet.vy = -Math.abs(bullet.vy); bullet.y = botWall - 7; bounced = true; }
          for (const w of walls) {
            if (stepRectBounce(bullet, 6, w)) { bounced = true; break; }
          }
          if (bounced) {
            bullet.bounces++;
            fx.burst(bullet.x, bullet.y, '#FDE047', 6, 150, 40);
            soundEngine.clink(0.8);
          }

          for (const t of targets) {
            if (t.alive && Math.hypot(bullet.x - t.x, bullet.y - t.y) <= t.r + 7) {
              t.alive = false;
              const pts = 100 + bullet.bounces * 45;
              score += pts;
              onScoreRef.current(score);
              fx.burst(t.x, t.y, '#EF4444', 16, 220, 120);
              fx.ring(t.x, t.y, 44, '#FDE047');
              fx.text(t.x, t.y - 18, `+${pts}`, '#FDE047', 20);
              soundEngine.explosion(0.5);
            }
          }

          if (bullet.bounces >= 7) {
            bullet = null;
            break;
          }
        }
        if (bullet) {
          bullet.trail.push({ x: bullet.x, y: bullet.y });
          if (bullet.trail.length > 14) bullet.trail.shift();
        }

        if (targets.every((t) => !t.alive)) {
          ended = true;
          score += ammo * 80;
          onScoreRef.current(score);
          soundEngine.levelUp();
          onFinishRef.current({ won: true, score, subtitle: `مهمة كاملة! أصبت جميع الأهداف وتبقى ${ammo} طلقات` });
        } else if (!bullet && ammo <= 0) {
          ended = true;
          soundEngine.gameOver();
          onFinishRef.current({ won: false, score, subtitle: 'نفدت الطلقات قبل القضاء على كل الأهداف!' });
        }
      }

      fx.step(dt);
      const shake = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shake.x, shake.y);

      // Noir architectural room
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, VW, VH);
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(pad, topWall, VW - pad * 2, botWall - topWall);
      ctx.strokeStyle = '#E5C17B';
      ctx.lineWidth = 4;
      ctx.strokeRect(pad, topWall, VW - pad * 2, botWall - topWall);

      // Ricochet walls
      for (const w of walls) {
        ctx.fillStyle = '#475569';
        ctx.fillRect(w.x, w.y, w.w, w.h);
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 2;
        ctx.strokeRect(w.x, w.y, w.w, w.h);
      }

      // Laser sight preview
      if (!bullet && !ended) {
        const preview = tracePreview();
        ctx.strokeStyle = aiming ? 'rgba(239,68,68,0.85)' : 'rgba(229,193,123,0.42)';
        ctx.lineWidth = aiming ? 2.5 : 1.5;
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        preview.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Targets
      for (const t of targets) {
        if (!t.alive) continue;
        drawGlossySphere(ctx, t.x, t.y, t.r, '#DC2626', { rimColor: '#FCA5A5' });
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.r * 0.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#DC2626';
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.r * 0.28, 0, Math.PI * 2);
        ctx.fill();
      }

      // Secret agent shooter
      ctx.save();
      ctx.translate(shooter.x, shooter.y);
      ctx.rotate(aimAng);
      ctx.fillStyle = '#E5C17B';
      ctx.fillRect(8, -4, 24, 8);
      ctx.restore();
      drawGlossySphere(ctx, shooter.x, shooter.y, 20, '#111827', { rimColor: '#6B7280' });
      ctx.fillStyle = '#E5C17B';
      ctx.beginPath();
      ctx.arc(shooter.x, shooter.y, 7, 0, Math.PI * 2);
      ctx.fill();

      // Active bullet
      if (bullet) {
        ctx.strokeStyle = 'rgba(253,224,71,0.55)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        bullet.trail.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
        ctx.stroke();
        drawBloomOrb(ctx, bullet.x, bullet.y, 7, '#FDE047', 0.95);
      }

      fx.render(ctx);

      // HUD
      ctx.fillStyle = 'rgba(8,14,24,0.82)';
      ctx.beginPath();
      ctx.roundRect(14, 14, VW - 28, 48, 12);
      ctx.fill();
      ctx.font = '800 14px "Cairo", sans-serif';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'right';
      ctx.fillStyle = '#FDE047';
      ctx.fillText(`الأهداف: ${targets.filter((t) => !t.alive).length}/${targets.length}`, VW - 28, 38);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#93C5FD';
      ctx.fillText(`الطلقات: ${'●'.repeat(Math.max(0, ammo))}`, 28, 38);

      ctx.restore();
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      window.removeEventListener('resize', onResize);
    };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none select-none" />;
};

export const ActionPack110: React.FC<GameRuntimeProps> = (props) => {
  switch (props.game.engine) {
    case 'fruitNinjaPro':
      return <FruitNinjaProGame {...props} />;
    case 'ballEscape':
      return <BallEscapeGame {...props} />;
    case 'lastCombatZ':
      return <LastCombatZGame {...props} />;
    case 'womanRoller':
      return <WomanRollerGame {...props} />;
    case 'mrShoot':
      return <MrShootGame {...props} />;
    default:
      return null;
  }
};
