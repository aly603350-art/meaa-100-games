import React, { useEffect, useRef } from 'react';
import { soundEngine } from '../../game/sound';
import {
  diffFactor,
  drawArenaFrame,
  drawBloomOrb,
  drawGlossySphere,
  drawRadialGlow,
  drawSpotlightVignette,
  fitViewport,
  getSurfacePattern,
  JuiceFX,
  effStage,
} from '../../game/realEngine';
import { GameRuntimeProps } from '../../hub/types';

// ================= #79 GRAVITY MAZE (CHROME MERCURY BALL) =================
const GravityMazeGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, level: rawLevel = 1, onScoreChange, onFinish }) => {
  const level = Math.round(effStage(rawLevel));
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
    const VW = 540, VH = 700;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const fx = new JuiceFX();
    let bx = 90, by = VH - 110, vx = 0, vy = 0, tx = 0, ty = 0, score = 0, ended = false;
    const portal = { x: VW - 95, y: 110, r: 28 };
    const holes = [
      { x: 185, y: 240, r: 24 }, { x: 350, y: 350, r: 24 }, { x: 195, y: 470, r: 24 },
      { x: 380, y: 190, r: 22 }, { x: 145, y: 355, r: 20 },
    ].slice(0, Math.min(5, 2 + Math.ceil(level * 0.6)));
    const walls = [
      { x: 40, y: 185, w: 300, h: 18 },
      { x: 200, y: 410, w: 300, h: 18 },
    ];
    const toArena = (x: number, y: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: (x - r.left - vp.ox) / vp.scale, y: (y - r.top - vp.oy) / vp.scale };
    };
    const steer = (e: PointerEvent) => {
      const p = toArena(e.clientX, e.clientY);
      tx = Math.max(-1, Math.min(1, (p.x - VW / 2) / 180));
      ty = Math.max(-1, Math.min(1, (p.y - VH / 2) / 180));
    };
    const onDownSteer = (e: PointerEvent) => { soundEngine.unlock(); steer(e); };
    canvas.addEventListener('pointerdown', onDownSteer);
    window.addEventListener('pointermove', steer);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.035, (now - last) / 1000);
      last = now;
      if (!ended) {
        vx = (vx + tx * 490 * dt) * Math.pow(0.45, dt);
        vy = (vy + ty * 490 * dt) * Math.pow(0.45, dt);
        bx += vx * dt; by += vy * dt;
        if (bx < 46) { bx = 46; vx = Math.abs(vx) * 0.6; }
        if (bx > VW - 46) { bx = VW - 46; vx = -Math.abs(vx) * 0.6; }
        if (by < 46) { by = 46; vy = Math.abs(vy) * 0.6; }
        if (by > VH - 46) { by = VH - 46; vy = -Math.abs(vy) * 0.6; }
        for (const w of walls) {
          if (bx + 18 > w.x && bx - 18 < w.x + w.w && by + 18 > w.y && by - 18 < w.y + w.h) {
            if (Math.abs(by - w.y) < Math.abs(by - (w.y + w.h))) { by = w.y - 19; vy = -Math.abs(vy) * 0.5; }
            else { by = w.y + w.h + 19; vy = Math.abs(vy) * 0.5; }
          }
        }
        if (holes.some((h) => Math.hypot(bx - h.x, by - h.y) < h.r + 4)) {
          ended = true; fx.kickShake(10); soundEngine.explosion(0.5);
          onFinishRef.current({ won: false, score, subtitle: 'سقطت الكرة في الحفرة!' });
        }
        if (Math.hypot(bx - portal.x, by - portal.y) < portal.r + 14) {
          score = 150 + level * 40; onScoreRef.current(score); ended = true; soundEngine.levelUp();
          onFinishRef.current({ won: true, score, subtitle: `وصلت للبوابة الذهبية! المرحلة ${rawLevel}` });
        }
        fx.step(dt);
      }
      drawArenaFrame(ctx, vp, VW, VH);
      ctx.fillStyle = getSurfacePattern(ctx, 'wood') ?? '#3B2314'; ctx.fillRect(0, 0, VW, VH);
      ctx.fillStyle = getSurfacePattern(ctx, 'marble') ?? '#18222F'; ctx.fillRect(28, 28, VW - 56, VH - 56);
      for (const w of walls) { ctx.fillStyle = '#B45309'; ctx.fillRect(w.x, w.y, w.w, w.h); ctx.strokeStyle = '#FDE047'; ctx.lineWidth = 2; ctx.strokeRect(w.x, w.y, w.w, w.h); }
      for (const h of holes) { ctx.fillStyle = '#030712'; ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#EF4444'; ctx.lineWidth = 2; ctx.stroke(); }
      drawBloomOrb(ctx, portal.x, portal.y, 44, '#34D399', 0.6);
      drawGlossySphere(ctx, portal.x, portal.y, portal.r * 0.72, '#34D399');
      drawGlossySphere(ctx, bx, by, 18, '#CBD5E1', { rimColor: '#FFFFFF' });
      drawSpotlightVignette(ctx, VW, VH, 0.28);
      fx.render(ctx); ctx.restore(); raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onDownSteer); window.removeEventListener('pointermove', steer); };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#07111A]" />;
};

// ================= #80 ASTEROID MINER (DRILL GOLD ORE VEINS) =================
const AsteroidMinerGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, level: rawLevel = 1, onScoreChange, onFinish }) => {
  const level = Math.round(effStage(rawLevel));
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
    const VW = 540, VH = 700;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const df = diffFactor(difficulty, rawLevel);
    const fx = new JuiceFX();
    let score = 0, timer = 28, spin = 0, ang = -Math.PI / 2, ended = false;
    const cx = VW / 2, cy = VH / 2, rockR = 115;
    const veins = Array.from({ length: 6 + level }, (_, i) => ({ a: (i / (6 + level)) * Math.PI * 2, gold: i % 2 === 0, hit: false }));
    const mine = () => {
      if (ended) return;
      soundEngine.unlock();
      const target = veins.find((v) => !v.hit && Math.abs(Math.atan2(Math.sin((v.a + spin) - ang), Math.cos((v.a + spin) - ang))) < 0.28);
      if (target) {
        target.hit = true; score += target.gold ? 80 : 40; onScoreRef.current(score);
        const hx = cx + Math.cos(ang) * rockR, hy = cy + Math.sin(ang) * rockR;
        fx.burst(hx, hy, target.gold ? '#FDE047' : '#38BDF8', 16, 230, 0); soundEngine.clink(0.95);
        if (veins.every((v) => v.hit)) { ended = true; soundEngine.levelUp(); onFinishRef.current({ won: true, score, subtitle: 'استخرجت جميع المعادن النادرة!' }); }
      } else { fx.kickShake(6); soundEngine.tick(false); }
    };
    canvas.addEventListener('pointerdown', mine);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      if (!ended) {
        timer -= dt; spin += (0.85 + level * 0.14) * df.speed * dt;
        if (timer <= 0) { ended = true; onFinishRef.current({ won: score >= 200, score, subtitle: 'انتهى وقت التنقيب' }); }
        fx.step(dt);
      }
      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);
      ctx.fillStyle = '#050A14'; ctx.fillRect(0, 0, VW, VH);
      drawRadialGlow(ctx, cx, cy, 175, '#E5C17B', 0.2);
      ctx.fillStyle = '#334155'; ctx.beginPath(); ctx.arc(cx, cy, rockR, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#94A3B8'; ctx.lineWidth = 4; ctx.stroke();
      for (const v of veins) {
        if (v.hit) continue;
        const x = cx + Math.cos(v.a + spin) * rockR, y = cy + Math.sin(v.a + spin) * rockR;
        drawBloomOrb(ctx, x, y, 22, v.gold ? '#FDE047' : '#38BDF8', 0.55);
        drawGlossySphere(ctx, x, y, 12, v.gold ? '#FDE047' : '#38BDF8');
      }
      // Laser drill beam from top
      ctx.fillStyle = '#E5C17B'; ctx.beginPath(); ctx.roundRect(cx - 16, 110, 32, 48, 8); ctx.fill();
      ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(cx, 158); ctx.lineTo(cx, cy - rockR); ctx.stroke();
      ctx.fillStyle = '#FDE047'; ctx.font = '800 18px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.fillText(`انقر عند محاذاة الجوهرة · ⏱ ${Math.max(0, timer).toFixed(0)}s`, VW / 2, VH - 64);
      fx.render(ctx); ctx.restore(); raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', mine); };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#050A14]" />;
};

// ================= #81 RHYTHM BLADE (NEON BEAT CUBES L/R) =================
const RhythmBladeGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, level: rawLevel = 1, onScoreChange, onFinish }) => {
  const level = Math.round(effStage(rawLevel));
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
    const VW = 540, VH = 720;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const df = diffFactor(difficulty, rawLevel);
    const fx = new JuiceFX();
    const strikeY = VH - 145;
    let score = 0, combo = 0, misses = 0, spawnT = 0.5, ended = false;
    const cubes: Array<{ side: 0 | 1; y: number; hit?: boolean }> = [];
    const hit = (side: 0 | 1) => {
      if (ended) return;
      soundEngine.unlock();
      const idx = cubes.findIndex((c) => !c.hit && c.side === side && Math.abs(c.y - strikeY) < 62);
      if (idx >= 0) {
        cubes[idx].hit = true; combo++; score += 30 + combo * 5; onScoreRef.current(score);
        fx.burst(side === 0 ? 165 : VW - 165, strikeY, side === 0 ? '#38BDF8' : '#F472B6', 18, 260, 0);
        fx.text(side === 0 ? 165 : VW - 165, strikeY - 40, `×${combo}`, '#FDE047', 22); soundEngine.catchBall(2, 6);
        if (score >= 380 + level * 90) { ended = true; soundEngine.levelUp(); onFinishRef.current({ won: true, score, subtitle: `أداء إيقاعي مذهل المرحلة ${rawLevel}!` }); }
      } else { combo = 0; fx.kickShake(5); soundEngine.tick(false); }
    };
    const toArena = (x: number, y: number) => { const r = canvas.getBoundingClientRect(); return { x: (x - r.left - vp.ox) / vp.scale, y: (y - r.top - vp.oy) / vp.scale }; };
    const onD = (e: PointerEvent) => hit(toArena(e.clientX, e.clientY).x < VW / 2 ? 0 : 1);
    canvas.addEventListener('pointerdown', onD);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      if (!ended) {
        spawnT -= dt;
        if (spawnT <= 0) { spawnT = Math.max(0.36, 0.72 / df.speed); cubes.push({ side: Math.random() > 0.5 ? 1 : 0, y: -30 }); }
        for (let i = cubes.length - 1; i >= 0; i--) {
          cubes[i].y += (295 + level * 22) * df.speed * dt;
          if (!cubes[i].hit && cubes[i].y > strikeY + 68) {
            cubes[i].hit = true; misses++; combo = 0;
            if (misses >= 4) { ended = true; soundEngine.gameOver(); onFinishRef.current({ won: false, score, subtitle: 'فاتتك 4 مكعبات إيقاع!' }); }
          }
          if (cubes[i].y > VH + 60) cubes.splice(i, 1);
        }
        fx.step(dt);
      }
      const sh = fx.shakeOffset(); drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);
      ctx.fillStyle = getSurfacePattern(ctx, 'carbon') ?? '#070E1A'; ctx.fillRect(0, 0, VW, VH);
      ctx.strokeStyle = 'rgba(56,189,248,0.28)'; ctx.lineWidth = 4; ctx.strokeRect(120, strikeY - 26, 90, 52);
      ctx.strokeStyle = 'rgba(244,114,182,0.28)'; ctx.strokeRect(VW - 210, strikeY - 26, 90, 52);
      for (const c of cubes) {
        if (c.hit) continue;
        const x = c.side === 0 ? 165 : VW - 165, col = c.side === 0 ? '#38BDF8' : '#F472B6';
        drawBloomOrb(ctx, x, c.y, 40, col, 0.45);
        ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(x - 32, c.y - 24, 64, 48, 10); ctx.fill();
      }
      fx.render(ctx); ctx.restore(); raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onD); };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#070E1A]" />;
};

// ================= #82 CRANE STACK PRO (HARBOR CONTAINERS) =================
const CraneStackProGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, level: rawLevel = 1, onScoreChange, onFinish }) => {
  const level = Math.round(effStage(rawLevel));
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
    const VW = 540, VH = 720;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const df = diffFactor(difficulty, rawLevel);
    const fx = new JuiceFX();
    const stack: Array<{ x: number; y: number; color: string }> = [{ x: VW / 2, y: VH - 108, color: '#0284C7' }];
    let swingA = 0, dropped: { x: number; y: number; vy: number; color: string } | null = null, score = 0, ended = false;
    const palette = ['#DC2626', '#E5C17B', '#10B981', '#F97316'];
    const onD = () => {
      if (ended || dropped) return;
      soundEngine.unlock();
      dropped = { x: VW / 2 + Math.sin(swingA) * 145, y: 155, vy: 120, color: palette[stack.length % palette.length] };
      soundEngine.bowRelease();
    };
    canvas.addEventListener('pointerdown', onD);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      if (!ended) {
        swingA += (1.7 + level * 0.16) * df.speed * dt;
        if (dropped) {
          dropped.vy += 880 * dt; dropped.y += dropped.vy * dt;
          const top = stack[stack.length - 1];
          if (dropped.y >= top.y - 42) {
            if (Math.abs(dropped.x - top.x) < 62) {
              stack.push({ x: dropped.x, y: top.y - 42, color: dropped.color });
              score += 60; onScoreRef.current(score); fx.burst(dropped.x, top.y - 21, dropped.color, 12, 180, 120); soundEngine.woodTap(0.95);
              if (stack.length >= 6 + Math.min(4, Math.floor(level / 2))) { ended = true; soundEngine.levelUp(); onFinishRef.current({ won: true, score, subtitle: 'حمّلت السفينة بالكامل!' }); }
            } else {
              ended = true; fx.kickShake(14); soundEngine.explosion(0.7); onFinishRef.current({ won: false, score, subtitle: 'سقطت الحاوية في البحر!' });
            }
            dropped = null;
          }
        }
        fx.step(dt);
      }
      drawArenaFrame(ctx, vp, VW, VH);
      ctx.fillStyle = '#0C4A6E'; ctx.fillRect(0, 0, VW, VH);
      ctx.fillStyle = '#082F49'; ctx.fillRect(0, VH - 68, VW, 68);
      const camOff = Math.max(0, (stack.length - 5) * 42);
      for (const s of stack) { ctx.fillStyle = s.color; ctx.fillRect(s.x - 56, s.y + camOff - 20, 112, 40); ctx.strokeStyle = '#0F172A'; ctx.lineWidth = 2; ctx.strokeRect(s.x - 56, s.y + camOff - 20, 112, 40); }
      const hx = VW / 2 + Math.sin(swingA) * 145;
      ctx.strokeStyle = '#E5C17B'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(VW / 2, 0); ctx.lineTo(hx, 130); ctx.stroke();
      if (!dropped) { ctx.fillStyle = palette[stack.length % palette.length]; ctx.fillRect(hx - 56, 130, 112, 40); }
      else { ctx.fillStyle = dropped.color; ctx.fillRect(dropped.x - 56, dropped.y + camOff - 20, 112, 40); }
      fx.render(ctx); ctx.restore(); raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onD); };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#0C4A6E]" />;
};

// ================= #83 SHIELD WALL (DEFLECT PLASMA BOLTS BACK) =================
const ShieldWallGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, level: rawLevel = 1, onScoreChange, onFinish }) => {
  const level = Math.round(effStage(rawLevel));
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
    const VW = 540, VH = 720;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const df = diffFactor(difficulty, rawLevel);
    const fx = new JuiceFX();
    let px = VW / 2, bossHp = 5 + level, score = 0, hp = 3, fireT = 0.7, ended = false;
    const bolts: Array<{ x: number; y: number; vx: number; vy: number; friendly?: boolean }> = [];
    const toArena = (x: number, y: number) => { const r = canvas.getBoundingClientRect(); return { x: (x - r.left - vp.ox) / vp.scale, y: (y - r.top - vp.oy) / vp.scale }; };
    const onM = (e: PointerEvent) => { px = Math.max(70, Math.min(VW - 70, toArena(e.clientX, e.clientY).x)); };
    const onDownShield = (e: PointerEvent) => { soundEngine.unlock(); onM(e); };
    canvas.addEventListener('pointerdown', onDownShield);
    window.addEventListener('pointermove', onM);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      if (!ended) {
        fireT -= dt;
        if (fireT <= 0) { fireT = Math.max(0.65, 1.3 / df.speed); bolts.push({ x: VW / 2 + (Math.random() - 0.5) * 180, y: 120, vx: (Math.random() - 0.5) * 140, vy: 280 * df.speed }); }
        for (let i = bolts.length - 1; i >= 0; i--) {
          const b = bolts[i]; b.x += b.vx * dt; b.y += b.vy * dt;
          if (b.x < 24 || b.x > VW - 24) b.vx *= -1;
          if (!b.friendly && b.vy > 0 && Math.abs(b.y - (VH - 120)) < 22 && Math.abs(b.x - px) < 68) {
            b.friendly = true; b.vy = -420 * df.speed; b.vx = (b.x - px) * 5;
            fx.burst(b.x, b.y, '#38BDF8', 10, 200, 0); soundEngine.clink(0.95);
          } else if (b.friendly && b.y < 145 && Math.abs(b.x - VW / 2) < 92) {
            bossHp--; score += 100; onScoreRef.current(score); fx.burst(b.x, b.y, '#FDE047', 18, 260, 0); fx.kickShake(9); soundEngine.explosion(0.7);
            bolts.splice(i, 1);
            if (bossHp <= 0) { ended = true; soundEngine.levelUp(); onFinishRef.current({ won: true, score, subtitle: 'حطمت مولّد البلازما!' }); }
            continue;
          } else if (b.y > VH + 30) {
            hp--; fx.kickShake(12); soundEngine.explosion(0.5); bolts.splice(i, 1);
            if (hp <= 0) { ended = true; soundEngine.gameOver(); onFinishRef.current({ won: false, score, subtitle: 'انهار الدرع!' }); }
          }
        }
        fx.step(dt);
      }
      const sh = fx.shakeOffset(); drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);
      ctx.fillStyle = getSurfacePattern(ctx, 'carbon') ?? '#07111A'; ctx.fillRect(0, 0, VW, VH);
      drawBloomOrb(ctx, VW / 2, 110, 88, '#EF4444', 0.4);
      ctx.fillStyle = '#991B1B'; ctx.beginPath(); ctx.roundRect(VW / 2 - 84, 78, 168, 58, 16); ctx.fill();
      ctx.fillStyle = '#F8FAFC'; ctx.font = '800 16px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.fillText(`طاقة الزعيم: ${bossHp}`, VW / 2, 114);
      for (const b of bolts) { drawBloomOrb(ctx, b.x, b.y, 22, b.friendly ? '#38BDF8' : '#EF4444', 0.5); drawGlossySphere(ctx, b.x, b.y, 11, b.friendly ? '#38BDF8' : '#EF4444'); }
      ctx.fillStyle = '#38BDF8'; ctx.beginPath(); ctx.roundRect(px - 62, VH - 130, 124, 18, 9); ctx.fill();
      fx.render(ctx); ctx.restore(); raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onDownShield); window.removeEventListener('pointermove', onM); };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#07111A]" />;
};

// ================= #84 MAGMA BRIDGE (HOLD-TO-EXTEND STEEL SPAN) =================
const MagmaBridgeGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, level: rawLevel = 1, onScoreChange, onFinish }) => {
  const level = Math.round(effStage(rawLevel));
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
    const VW = 540, VH = 700;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const df = diffFactor(difficulty, rawLevel);
    const fx = new JuiceFX();
    let state: 'idle' | 'grow' | 'drop' | 'check' = 'idle', len = 0, ang = -Math.PI / 2;
    let gapStart = 120, gapEnd = 285, targetW = 72, score = 0, spans = 0, ended = false;
    const nextSpan = () => { gapEnd = 220 + Math.random() * 195; targetW = Math.max(46, 86 - level * 3); len = 0; ang = -Math.PI / 2; state = 'idle'; };
    const onD = () => { if (!ended && state === 'idle') { soundEngine.unlock(); state = 'grow'; } };
    const onU = () => { if (state === 'grow') { state = 'drop'; soundEngine.bowRelease(); } };
    canvas.addEventListener('pointerdown', onD); window.addEventListener('pointerup', onU);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      if (!ended) {
        if (state === 'grow') len += (240 + level * 14) * df.speed * dt;
        else if (state === 'drop') {
          ang += 5.2 * dt;
          if (ang >= 0) {
            ang = 0;
            const endX = gapStart + len;
            if (endX >= gapEnd && endX <= gapEnd + targetW) {
              spans++; score += 100; onScoreRef.current(score); fx.burst(endX, VH - 200, '#34D399', 16, 220, 120); soundEngine.catchBall(2, 6);
              if (spans >= 4 + Math.floor(level / 2)) { ended = true; soundEngine.levelUp(); onFinishRef.current({ won: true, score, subtitle: `عبرت جميع الجسور في المرحلة ${rawLevel}!` }); }
              else nextSpan();
            } else {
              ended = true; fx.kickShake(14); soundEngine.explosion(0.75); onFinishRef.current({ won: false, score, subtitle: 'الجسر قصير أو طويل أكثر من اللازم!' });
            }
          }
        }
        fx.step(dt);
      }
      drawArenaFrame(ctx, vp, VW, VH);
      ctx.fillStyle = getSurfacePattern(ctx, 'lava') ?? '#2A0806'; ctx.fillRect(0, 0, VW, VH);
      ctx.fillStyle = '#334155'; ctx.fillRect(0, VH - 200, gapStart, 200);
      ctx.fillRect(gapEnd, VH - 200, targetW, 200);
      ctx.fillStyle = '#E5C17B'; ctx.fillRect(gapEnd + targetW / 2 - 6, VH - 200, 12, 8);
      ctx.save(); ctx.translate(gapStart, VH - 200); ctx.rotate(ang); ctx.fillStyle = '#E5C17B'; ctx.fillRect(0, -6, len, 12); ctx.restore();
      ctx.fillStyle = '#FFF4DC'; ctx.font = '800 16px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('اضغط مطولاً لتمديد الجسر · أفلت لإسقاطه', VW / 2, 64);
      fx.render(ctx); ctx.restore(); raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onD); window.removeEventListener('pointerup', onU); };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#2A0806]" />;
};

// ================= #85 STEALTH LASER (DODGE SWEEPING BEAMS) =================
const StealthLaserGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, level: rawLevel = 1, onScoreChange, onFinish }) => {
  const level = Math.round(effStage(rawLevel));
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
    const VW = 540, VH = 720;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const df = diffFactor(difficulty, rawLevel);
    const fx = new JuiceFX();
    let px = VW / 2, py = VH - 80, tx = px, ty = py, t = 0, score = 0, ended = false;
    const lasers = [190, 315, 440, 560].map((y, i) => ({ y, phase: i * 1.3 }));
    const toArena = (x: number, y: number) => { const r = canvas.getBoundingClientRect(); return { x: (x - r.left - vp.ox) / vp.scale, y: (y - r.top - vp.oy) / vp.scale }; };
    let down = false;
    const onD = (e: PointerEvent) => { soundEngine.unlock(); down = true; const p = toArena(e.clientX, e.clientY); tx = p.x; ty = p.y; };
    const onM = (e: PointerEvent) => { if (down) { const p = toArena(e.clientX, e.clientY); tx = p.x; ty = p.y; } };
    const onU = () => { down = false; };
    canvas.addEventListener('pointerdown', onD); window.addEventListener('pointermove', onM); window.addEventListener('pointerup', onU);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      if (!ended) {
        t += dt * df.speed;
        px += (tx - px) * Math.min(1, dt * 8); py += (ty - py) * Math.min(1, dt * 8);
        for (const l of lasers) {
          const active = Math.sin(t * 2.2 + l.phase) > 0;
          if (active && Math.abs(py - l.y) < 16) {
            ended = true; fx.kickShake(14); soundEngine.explosion(0.7); onFinishRef.current({ won: false, score, subtitle: 'انكشفت بأشعة الليزر!' });
          }
        }
        if (py < 95) { score = 200 + level * 50; onScoreRef.current(score); ended = true; soundEngine.levelUp(); onFinishRef.current({ won: true, score, subtitle: `سرقت الماسة في المرحلة ${rawLevel}!` }); }
        fx.step(dt);
      }
      drawArenaFrame(ctx, vp, VW, VH);
      ctx.fillStyle = getSurfacePattern(ctx, 'carbon') ?? '#090F18'; ctx.fillRect(0, 0, VW, VH);
      drawBloomOrb(ctx, VW / 2, 74, 48, '#38BDF8', 0.65);
      drawGlossySphere(ctx, VW / 2, 74, 22, '#38BDF8');
      for (const l of lasers) {
        const active = Math.sin(t * 2.2 + l.phase) > 0;
        ctx.fillStyle = active ? '#EF4444' : 'rgba(239,68,68,0.16)';
        ctx.fillRect(20, l.y - (active ? 5 : 2), VW - 40, active ? 10 : 4);
      }
      drawGlossySphere(ctx, px, py, 16, '#E5C17B');
      fx.render(ctx); ctx.restore(); raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onD); window.removeEventListener('pointermove', onM); window.removeEventListener('pointerup', onU); };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#090F18]" />;
};

// ================= #86 ORBITAL SLING (GRAVITY PLANET SLINGSHOT) =================
const OrbitalSlingGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, level: rawLevel = 1, onScoreChange, onFinish }) => {
  const level = Math.round(effStage(rawLevel));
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
    const VW = 540, VH = 720;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const fx = new JuiceFX();
    const planet = { x: VW / 2, y: VH / 2, r: 44 };
    const station = { x: VW / 2, y: 120, r: 30 };
    let ship: { x: number; y: number; vx: number; vy: number; active: boolean } = { x: VW / 2, y: VH - 110, vx: 0, vy: 0, active: false };
    let drag: { x: number; y: number } | null = null, score = 0, tries = 4, ended = false;
    const toArena = (x: number, y: number) => { const r = canvas.getBoundingClientRect(); return { x: (x - r.left - vp.ox) / vp.scale, y: (y - r.top - vp.oy) / vp.scale }; };
    const onD = (e: PointerEvent) => { if (!ended && !ship.active) { soundEngine.unlock(); drag = toArena(e.clientX, e.clientY); } };
    const onM = (e: PointerEvent) => { if (drag) drag = toArena(e.clientX, e.clientY); };
    const onU = () => {
      if (!drag) return;
      ship = { x: VW / 2, y: VH - 110, vx: (VW / 2 - drag.x) * 3.2, vy: (VH - 110 - drag.y) * 3.2, active: true };
      drag = null; tries--; soundEngine.bowRelease();
    };
    canvas.addEventListener('pointerdown', onD); window.addEventListener('pointermove', onM); window.addEventListener('pointerup', onU);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.03, (now - last) / 1000);
      last = now;
      if (!ended && ship.active) {
        const dx = planet.x - ship.x, dy = planet.y - ship.y, d2 = Math.max(1200, dx * dx + dy * dy), d = Math.sqrt(d2);
        const pull = (320000 + level * 20000) / d2;
        ship.vx += (dx / d) * pull * dt; ship.vy += (dy / d) * pull * dt;
        ship.x += ship.vx * dt; ship.y += ship.vy * dt;
        if (Math.hypot(ship.x - station.x, ship.y - station.y) < station.r + 14) {
          score = 200 + tries * 50; onScoreRef.current(score); ended = true; soundEngine.levelUp();
          onFinishRef.current({ won: true, score, subtitle: 'التحام مداري ناجح!' });
        } else if (d < planet.r + 10 || ship.x < -40 || ship.x > VW + 40 || ship.y < -40 || ship.y > VH + 40) {
          fx.burst(ship.x, ship.y, '#EF4444', 18, 220, 0); soundEngine.explosion(0.6);
          ship = { x: VW / 2, y: VH - 110, vx: 0, vy: 0, active: false };
          if (tries <= 0) { ended = true; onFinishRef.current({ won: false, score, subtitle: 'نفدت محاولات الإطلاق' }); }
        }
      }
      fx.step(dt);
      drawArenaFrame(ctx, vp, VW, VH);
      ctx.fillStyle = '#040812'; ctx.fillRect(0, 0, VW, VH);
      drawBloomOrb(ctx, planet.x, planet.y, 125, '#38BDF8', 0.25);
      drawGlossySphere(ctx, planet.x, planet.y, planet.r, '#0284C7', { rimColor: '#6EE7B7' });
      drawBloomOrb(ctx, station.x, station.y, 44, '#E5C17B', 0.45);
      drawGlossySphere(ctx, station.x, station.y, 20, '#E5C17B', { number: '◎' });
      if (drag && !ship.active) {
        ctx.strokeStyle = '#E5C17B'; ctx.lineWidth = 3; ctx.setLineDash([6, 6]);
        ctx.beginPath(); ctx.moveTo(ship.x, ship.y); ctx.lineTo(ship.x + (ship.x - drag.x), ship.y + (ship.y - drag.y)); ctx.stroke(); ctx.setLineDash([]);
      }
      drawGlossySphere(ctx, ship.x, ship.y, 12, '#F4EFE6');
      fx.render(ctx); ctx.restore(); raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onD); window.removeEventListener('pointermove', onM); window.removeEventListener('pointerup', onU); };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#040812]" />;
};

export const ApexActionPack: React.FC<GameRuntimeProps> = (props) => {
  switch (props.game.engine) {
    case 'gravityMaze': return <GravityMazeGame {...props} />;
    case 'asteroidMiner': return <AsteroidMinerGame {...props} />;
    case 'rhythmBlade': return <RhythmBladeGame {...props} />;
    case 'craneStackPro': return <CraneStackProGame {...props} />;
    case 'shieldWall': return <ShieldWallGame {...props} />;
    case 'magmaBridge': return <MagmaBridgeGame {...props} />;
    case 'stealthLaser': return <StealthLaserGame {...props} />;
    case 'orbitalSling':
    default: return <OrbitalSlingGame {...props} />;
  }
};
