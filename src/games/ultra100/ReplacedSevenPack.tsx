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

// ================= #9 CYBER DRONE RACE (FPV 3D GATE WEAVING) =================
const CyberDroneRaceGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, level: rawLevel = 1, onScoreChange, onFinish }) => {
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
    const VW = 540, VH = 740;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const df = diffFactor(difficulty, rawLevel);
    const fx = new JuiceFX();
    let dx = 0, dy = 0, tx = 0, ty = 0, score = 0, hp = 3, spawnT = 0.25, ended = false;
    const targetScore = 320 + level * 80;
    const gates: Array<{ z: number; gx: number; gy: number; passed?: boolean; color: string }> = [
      { z: 1.4, gx: 0, gy: 0, color: '#38BDF8' },
      { z: 2.1, gx: 0.4, gy: -0.25, color: '#E5C17B' },
    ];

    const toArena = (x: number, y: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: (x - r.left - vp.ox) / vp.scale, y: (y - r.top - vp.oy) / vp.scale };
    };
    const steer = (e: PointerEvent) => {
      const p = toArena(e.clientX, e.clientY);
      tx = Math.max(-0.85, Math.min(0.85, (p.x - VW / 2) / (VW * 0.4)));
      ty = Math.max(-0.65, Math.min(0.65, (p.y - VH / 2) / (VH * 0.36)));
    };
    const onD = (e: PointerEvent) => { soundEngine.unlock(); steer(e); };
    const onM = (e: PointerEvent) => steer(e);
    canvas.addEventListener('pointerdown', onD);
    window.addEventListener('pointermove', onM);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      if (!ended) {
        dx += (tx - dx) * Math.min(1, dt * 10);
        dy += (ty - dy) * Math.min(1, dt * 10);
        const spd = (0.72 + Math.min(0.55, score * 0.0005)) * df.speed;
        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = Math.max(0.75, 1.35 / spd);
          gates.push({ z: 2.6, gx: (Math.random() - 0.5) * 1.15, gy: (Math.random() - 0.5) * 0.78, color: Math.random() > 0.4 ? '#38BDF8' : '#F472B6' });
        }
        for (let i = gates.length - 1; i >= 0; i--) {
          const g = gates[i];
          g.z -= spd * dt;
          if (!g.passed && g.z <= 0.25 && g.z >= 0.05) {
            g.passed = true;
            const err = Math.hypot(dx - g.gx, dy - g.gy);
            if (err < 0.42) {
              score += 75; fx.text(VW / 2, VH / 2 - 45, 'مرور متقن +75', '#34D399', 22); fx.ring(VW / 2, VH / 2, 160, '#34D399'); soundEngine.catchBall(3, 6);
              if (score >= targetScore) { ended = true; soundEngine.levelUp(); onFinishRef.current({ won: true, score, subtitle: `اجتزت المرحلة ${rawLevel}!` }); }
            } else {
              hp--; fx.kickShake(14); fx.burst(VW / 2, VH / 2, '#EF4444', 20, 260, 0); soundEngine.explosion(0.7);
              if (hp <= 0) { ended = true; soundEngine.gameOver(); onFinishRef.current({ won: false, score, subtitle: 'تحطمت الطائرة المسيّرة' }); }
            }
            onScoreRef.current(score);
          }
          if (g.z < 0.01) gates.splice(i, 1);
        }
        fx.step(dt);
      }

      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);
      ctx.fillStyle = getSurfacePattern(ctx, 'carbon') ?? '#060D17'; ctx.fillRect(0, 0, VW, VH);
      const vpX = VW / 2 - dx * 90, vpY = VH / 2 - dy * 70;
      drawBloomOrb(ctx, vpX, vpY, 220, '#38BDF8', 0.26);

      // Perspective horizon grid
      ctx.strokeStyle = 'rgba(56,189,248,0.2)'; ctx.lineWidth = 1.5;
      for (let k = -4; k <= 4; k++) {
        ctx.beginPath(); ctx.moveTo(vpX, vpY); ctx.lineTo(VW / 2 + k * 150, VH); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(vpX, vpY); ctx.lineTo(VW / 2 + k * 150, 0); ctx.stroke();
      }

      const sorted = [...gates].sort((a, b) => b.z - a.z);
      for (const g of sorted) {
        const s = 1 / Math.max(0.18, g.z);
        const cx = vpX + (g.gx - dx) * 190 * s;
        const cy = vpY + (g.gy - dy) * 165 * s;
        const sz = Math.min(260, 74 * s);
        ctx.save();
        ctx.strokeStyle = g.color; ctx.lineWidth = Math.max(3, 6 * s * 0.6);
        ctx.beginPath(); ctx.roundRect(cx - sz, cy - sz * 0.68, sz * 2, sz * 1.36, 16); ctx.stroke();
        drawRadialGlow(ctx, cx, cy, sz * 0.9, g.color, 0.2);
        ctx.restore();
      }

      // Cockpit FPV reticle
      ctx.strokeStyle = '#E5C17B'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(VW / 2, VH / 2, 24, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#E5C17B'; ctx.beginPath(); ctx.arc(VW / 2, VH / 2, 4, 0, Math.PI * 2); ctx.fill();

      drawSpotlightVignette(ctx, VW, VH, 0.42);
      ctx.fillStyle = 'rgba(8,17,24,0.85)'; ctx.beginPath(); ctx.roundRect(16, 16, 146, 34, 10); ctx.fill();
      for (let i = 0; i < 3; i++) { ctx.fillStyle = i < hp ? '#34D399' : 'rgba(255,255,255,0.16)'; ctx.beginPath(); ctx.arc(38 + i * 28, 33, 8, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#E5C17B'; ctx.font = '800 13px "Cairo", sans-serif'; ctx.textAlign = 'right';
      ctx.fillText(`الهدف ${score}/${targetScore}`, VW - 22, 38);
      fx.render(ctx);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onD); window.removeEventListener('pointermove', onM); };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#050A12]" />;
};

// ================= #22 SUBMARINE ABYSS (VOLUMETRIC SONAR & TORPEDOES) =================
const SubmarineAbyssGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, level: rawLevel = 1, onScoreChange, onFinish }) => {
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
    let sy = VH / 2, ty = VH / 2, score = 0, hp = 3, fireT = 0, spawnT = 0.6, ended = false;
    const goal = 300 + level * 90;
    const torpedoes: Array<{ x: number; y: number }> = [];
    const foes: Array<{ x: number; y: number; kind: 'mine' | 'pearl' | 'squid'; sp: number }> = [];

    const toArena = (x: number, y: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: (x - r.left - vp.ox) / vp.scale, y: (y - r.top - vp.oy) / vp.scale };
    };
    const onD = (e: PointerEvent) => {
      soundEngine.unlock();
      ty = Math.max(70, Math.min(VH - 70, toArena(e.clientX, e.clientY).y));
      if (fireT <= 0 && !ended) { fireT = 0.28; torpedoes.push({ x: 145, y: sy }); soundEngine.bowRelease(); }
    };
    const onM = (e: PointerEvent) => { ty = Math.max(70, Math.min(VH - 70, toArena(e.clientX, e.clientY).y)); };
    canvas.addEventListener('pointerdown', onD);
    window.addEventListener('pointermove', onM);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      if (!ended) {
        sy += (ty - sy) * Math.min(1, dt * 8);
        fireT = Math.max(0, fireT - dt);
        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = Math.max(0.55, 1.15 / df.speed);
          const r = Math.random();
          foes.push({ x: VW + 40, y: 75 + Math.random() * (VH - 150), kind: r < 0.35 ? 'pearl' : r < 0.72 ? 'mine' : 'squid', sp: (145 + level * 14) * df.speed });
        }
        for (let i = torpedoes.length - 1; i >= 0; i--) {
          const t = torpedoes[i]; t.x += 520 * dt;
          if (t.x > VW + 30) { torpedoes.splice(i, 1); continue; }
          let hit = false;
          for (let j = foes.length - 1; j >= 0; j--) {
            const f = foes[j];
            if (f.kind !== 'pearl' && Math.hypot(t.x - f.x, t.y - f.y) < 30) {
              score += f.kind === 'squid' ? 75 : 40;
              fx.burst(f.x, f.y, '#F97316', 18, 250, 0); fx.ring(f.x, f.y, 58, '#38BDF8'); soundEngine.explosion(0.6);
              foes.splice(j, 1); hit = true; onScoreRef.current(score);
              if (score >= goal) { ended = true; soundEngine.levelUp(); onFinishRef.current({ won: true, score, subtitle: `أتممت مهمة الأعماق ${rawLevel}!` }); }
              break;
            }
          }
          if (hit) torpedoes.splice(i, 1);
        }
        for (let j = foes.length - 1; j >= 0; j--) {
          const f = foes[j]; f.x -= f.sp * dt;
          if (f.x < -50) { foes.splice(j, 1); continue; }
          if (Math.hypot(f.x - 108, f.y - sy) < 38) {
            if (f.kind === 'pearl') {
              score += 65; fx.burst(f.x, f.y, '#E5C17B', 14, 200, 0); soundEngine.catchBall(2, 6);
              onScoreRef.current(score);
              if (score >= goal) { ended = true; soundEngine.levelUp(); onFinishRef.current({ won: true, score, subtitle: `أتممت مهمة الأعماق ${rawLevel}!` }); }
            } else {
              hp--; fx.kickShake(14); fx.burst(f.x, f.y, '#EF4444', 20, 260, 0); soundEngine.explosion(0.75);
              if (hp <= 0) { ended = true; soundEngine.gameOver(); onFinishRef.current({ won: false, score, subtitle: 'تحطمت الغواصة في الأعماق' }); }
            }
            foes.splice(j, 1);
          }
        }
        fx.step(dt);
      }

      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);
      const sea = ctx.createLinearGradient(0, 0, 0, VH);
      sea.addColorStop(0, '#043B5C'); sea.addColorStop(1, '#02121F');
      ctx.fillStyle = sea; ctx.fillRect(0, 0, VW, VH);

      // Volumetric headlight cone
      ctx.save();
      const beam = ctx.createLinearGradient(135, sy, VW, sy);
      beam.addColorStop(0, 'rgba(186,230,253,0.34)'); beam.addColorStop(1, 'rgba(186,230,253,0)');
      ctx.fillStyle = beam;
      ctx.beginPath(); ctx.moveTo(135, sy - 8); ctx.lineTo(VW, sy - 140); ctx.lineTo(VW, sy + 140); ctx.lineTo(135, sy + 8); ctx.closePath(); ctx.fill();
      ctx.restore();

      for (const f of foes) {
        if (f.kind === 'pearl') drawBloomOrb(ctx, f.x, f.y, 26, '#E5C17B', 0.55);
        drawGlossySphere(ctx, f.x, f.y, f.kind === 'squid' ? 24 : f.kind === 'pearl' ? 14 : 20, f.kind === 'pearl' ? '#FDE047' : f.kind === 'squid' ? '#A855F7' : '#334155', { rimColor: f.kind === 'mine' ? '#EF4444' : undefined });
      }
      for (const t of torpedoes) {
        drawBloomOrb(ctx, t.x, t.y, 18, '#38BDF8', 0.55);
        ctx.fillStyle = '#E5C17B'; ctx.beginPath(); ctx.roundRect(t.x - 14, t.y - 4, 28, 8, 4); ctx.fill();
      }

      // Metallic golden submarine hull
      ctx.fillStyle = '#D97706'; ctx.beginPath(); ctx.ellipse(105, sy, 46, 22, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#FEF08A'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = '#38BDF8'; ctx.beginPath(); ctx.arc(124, sy, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#B45309'; ctx.fillRect(92, sy - 34, 18, 16);

      drawSpotlightVignette(ctx, VW, VH, 0.36);
      ctx.fillStyle = 'rgba(8,17,24,0.85)'; ctx.beginPath(); ctx.roundRect(16, 16, 130, 34, 10); ctx.fill();
      for (let i = 0; i < 3; i++) { ctx.fillStyle = i < hp ? '#38BDF8' : 'rgba(255,255,255,0.16)'; ctx.beginPath(); ctx.arc(38 + i * 28, 33, 8, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#E5C17B'; ctx.font = '800 13px "Cairo", sans-serif'; ctx.textAlign = 'right'; ctx.fillText(`الهدف ${score}/${goal}`, VW - 22, 38);
      fx.render(ctx);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onD); window.removeEventListener('pointermove', onM); };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#02121F]" />;
};

// ================= #32 VOLCANO HELI RESCUE (MAGMA WINCH RESCUE) =================
const VolcanoHeliRescueGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, level: rawLevel = 1, onScoreChange, onFinish }) => {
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
    let hx = VW / 2, hy = 180, tx = hx, ty = hy, score = 0, hp = 3, saved = 0, need = 4 + Math.floor(level / 2), spawnT = 0.7, ended = false;
    let survivor = { x: 140 + Math.random() * (VW - 280), y: VH - 108 };
    const rocks: Array<{ x: number; y: number; vx: number; vy: number; r: number }> = [];

    const toArena = (x: number, y: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: (x - r.left - vp.ox) / vp.scale, y: (y - r.top - vp.oy) / vp.scale };
    };
    const steer = (e: PointerEvent) => { const p = toArena(e.clientX, e.clientY); tx = Math.max(54, Math.min(VW - 54, p.x)); ty = Math.max(80, Math.min(VH - 150, p.y)); };
    const onDownSteer = (e: PointerEvent) => { soundEngine.unlock(); steer(e); };
    canvas.addEventListener('pointerdown', onDownSteer);
    window.addEventListener('pointermove', steer);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      if (!ended) {
        hx += (tx - hx) * Math.min(1, dt * 6);
        hy += (ty - hy) * Math.min(1, dt * 6);
        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = Math.max(0.55, 1.25 / df.speed);
          rocks.push({ x: 40 + Math.random() * (VW - 80), y: VH - 20, vx: (Math.random() - 0.5) * 140, vy: -(480 + Math.random() * 140) * Math.sqrt(df.speed), r: 16 });
        }
        for (let i = rocks.length - 1; i >= 0; i--) {
          const rk = rocks[i]; rk.vy += 420 * dt; rk.x += rk.vx * dt; rk.y += rk.vy * dt;
          if (rk.y > VH + 50) { rocks.splice(i, 1); continue; }
          if (Math.hypot(rk.x - hx, rk.y - hy) < 38) {
            hp--; fx.kickShake(14); fx.burst(hx, hy, '#EF4444', 22, 280, 0); soundEngine.explosion(0.8); rocks.splice(i, 1);
            if (hp <= 0) { ended = true; soundEngine.gameOver(); onFinishRef.current({ won: false, score, subtitle: 'أصابتك الصخور البركانية!' }); }
          }
        }
        if (Math.hypot(hx - survivor.x, hy - (survivor.y - 68)) < 68) {
          saved++; score += 120; onScoreRef.current(score);
          fx.burst(survivor.x, survivor.y, '#34D399', 18, 220, 0); fx.text(hx, hy - 44, `إنقاذ ${saved}/${need}!`, '#34D399', 20); soundEngine.catchBall(3, 6);
          survivor = { x: 80 + Math.random() * (VW - 160), y: VH - 108 };
          if (saved >= need) { ended = true; soundEngine.levelUp(); onFinishRef.current({ won: true, score, subtitle: `أنقذت الجميع في المرحلة ${rawLevel}!` }); }
        }
        fx.step(dt);
      }

      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);
      ctx.fillStyle = getSurfacePattern(ctx, 'lava') ?? '#2A0806'; ctx.fillRect(0, 0, VW, VH);
      const glow = ctx.createLinearGradient(0, VH - 160, 0, VH);
      glow.addColorStop(0, 'rgba(249,115,22,0)'); glow.addColorStop(1, 'rgba(239,68,68,0.85)');
      ctx.fillStyle = glow; ctx.fillRect(0, VH - 160, VW, 160);

      // Rescue island & survivor beacon
      ctx.fillStyle = '#334155'; ctx.beginPath(); ctx.roundRect(survivor.x - 42, survivor.y + 10, 84, 34, 10); ctx.fill();
      drawBloomOrb(ctx, survivor.x, survivor.y - 10, 36, '#34D399', 0.45);
      drawGlossySphere(ctx, survivor.x, survivor.y - 8, 15, '#34D399', { number: '!' });

      for (const rk of rocks) {
        drawBloomOrb(ctx, rk.x, rk.y, rk.r * 1.9, '#F97316', 0.45);
        drawGlossySphere(ctx, rk.x, rk.y, rk.r, '#7F1D1D', { rimColor: '#FDE047' });
      }

      // Rescue helicopter with animated rotor
      ctx.fillStyle = '#0F172A'; ctx.fillRect(hx - 48, hy - 26, 96, 5);
      ctx.fillStyle = '#E5C17B'; ctx.beginPath(); ctx.roundRect(hx - 32, hy - 14, 64, 28, 12); ctx.fill();
      ctx.fillStyle = '#38BDF8'; ctx.beginPath(); ctx.arc(hx + 16, hy - 2, 10, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(52,211,153,0.5)'; ctx.lineWidth = 2; ctx.setLineDash([6, 6]);
      ctx.beginPath(); ctx.moveTo(hx, hy + 14); ctx.lineTo(hx, hy + 82); ctx.stroke(); ctx.setLineDash([]);

      drawSpotlightVignette(ctx, VW, VH, 0.3);
      ctx.fillStyle = 'rgba(8,17,24,0.85)'; ctx.beginPath(); ctx.roundRect(16, 16, 126, 34, 10); ctx.fill();
      for (let i = 0; i < 3; i++) { ctx.fillStyle = i < hp ? '#F97316' : 'rgba(255,255,255,0.16)'; ctx.beginPath(); ctx.arc(38 + i * 28, 33, 8, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#34D399'; ctx.font = '800 14px "Cairo", sans-serif'; ctx.textAlign = 'right'; ctx.fillText(`الإنقاذ ${saved}/${need}`, VW - 22, 38);
      fx.render(ctx);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onDownSteer); window.removeEventListener('pointermove', steer); };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#1B0605]" />;
};

// ================= #33 HOVERBOARD SKY (MAGNETIC RAIL GRINDING) =================
const HoverboardSkyGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, level: rawLevel = 1, onScoreChange, onFinish }) => {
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
    const VW = 540, VH = 740;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const df = diffFactor(difficulty, rawLevel);
    const fx = new JuiceFX();
    const railsX = [125, VW / 2, VW - 125];
    let rail = 1, px = railsX[1], score = 0, hp = 3, invuln = 0, spawnT = 0.55, scroll = 0, ended = false;
    const goal = 450 + level * 110;
    const items: Array<{ rail: number; y: number; kind: 'ring' | 'barrier' | 'orb'; hit?: boolean }> = [];

    const toArena = (x: number, y: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: (x - r.left - vp.ox) / vp.scale, y: (y - r.top - vp.oy) / vp.scale };
    };
    const onD = (e: PointerEvent) => {
      soundEngine.unlock();
      const x = toArena(e.clientX, e.clientY).x;
      rail = x < VW / 3 ? 0 : x > (VW * 2) / 3 ? 2 : 1;
      soundEngine.clink(0.45);
    };
    canvas.addEventListener('pointerdown', onD);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      if (!ended) {
        px += (railsX[rail] - px) * Math.min(1, dt * 16);
        invuln = Math.max(0, invuln - dt);
        const sp = (335 + level * 22) * df.speed;
        scroll += sp * dt;
        score += dt * 18;
        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = Math.max(0.44, 0.9 / df.speed);
          const rl = Math.floor(Math.random() * 3);
          const r = Math.random();
          items.push({ rail: rl, y: -40, kind: r < 0.35 ? 'ring' : r < 0.72 ? 'barrier' : 'orb' });
        }
        for (let i = items.length - 1; i >= 0; i--) {
          const it = items[i]; it.y += sp * dt;
          if (it.y > VH + 60) { items.splice(i, 1); continue; }
          if (!it.hit && Math.abs(railsX[it.rail] - px) < 38 && Math.abs(it.y - (VH - 138)) < 38) {
            it.hit = true;
            if (it.kind === 'barrier' && invuln <= 0) {
              hp--; invuln = 1.1; fx.kickShake(14); fx.burst(px, VH - 138, '#EF4444', 18, 260, 0); soundEngine.explosion(0.65);
              if (hp <= 0) { ended = true; soundEngine.gameOver(); onFinishRef.current({ won: false, score: Math.round(score), subtitle: 'سقطت من سكة السماء!' }); }
            } else if (it.kind !== 'barrier') {
              const pts = it.kind === 'ring' ? 60 : 40; score += pts;
              fx.burst(px, VH - 138, '#34D399', 12, 210, 0); fx.text(px, VH - 180, `+${pts}`, '#FDE047', 19); soundEngine.catchBall(2, 6);
            }
          }
        }
        onScoreRef.current(Math.round(score));
        if (score >= goal) { ended = true; soundEngine.levelUp(); onFinishRef.current({ won: true, score: Math.round(score), subtitle: `أكملت مسار المرحلة ${rawLevel}!` }); }
        fx.step(dt);
      }

      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);
      const sky = ctx.createLinearGradient(0, 0, 0, VH);
      sky.addColorStop(0, '#0F172A'); sky.addColorStop(1, '#1E1B4B');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, VW, VH);

      // 3 glowing magnetic sky rails
      for (const rx of railsX) {
        ctx.fillStyle = 'rgba(56,189,248,0.16)'; ctx.fillRect(rx - 14, 0, 28, VH);
        ctx.fillStyle = '#38BDF8'; ctx.fillRect(rx - 4, 0, 8, VH);
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        for (let yy = -40 + (scroll % 60); yy < VH + 40; yy += 60) ctx.fillRect(rx - 2, yy, 4, 24);
      }

      for (const it of items) {
        if (it.hit) continue;
        const ix = railsX[it.rail];
        if (it.kind === 'barrier') {
          drawBloomOrb(ctx, ix, it.y, 34, '#EF4444', 0.45);
          ctx.fillStyle = '#DC2626'; ctx.beginPath(); ctx.roundRect(ix - 34, it.y - 12, 68, 24, 6); ctx.fill();
        } else {
          drawBloomOrb(ctx, ix, it.y, 28, it.kind === 'ring' ? '#E5C17B' : '#34D399', 0.45);
          drawGlossySphere(ctx, ix, it.y, 15, it.kind === 'ring' ? '#E5C17B' : '#34D399');
        }
      }

      // Hoverboard rider
      if (invuln <= 0 || Math.floor(invuln * 12) % 2 === 0) {
        drawBloomOrb(ctx, px, VH - 128, 38, '#38BDF8', 0.55);
        ctx.fillStyle = '#E5C17B'; ctx.beginPath(); ctx.roundRect(px - 22, VH - 154, 44, 58, 16); ctx.fill();
        ctx.fillStyle = '#0F172A'; ctx.beginPath(); ctx.arc(px, VH - 134, 12, 0, Math.PI * 2); ctx.fill();
      }
      drawSpotlightVignette(ctx, VW, VH, 0.34);
      ctx.fillStyle = 'rgba(8,17,24,0.85)'; ctx.beginPath(); ctx.roundRect(16, 16, 126, 34, 10); ctx.fill();
      for (let i = 0; i < 3; i++) { ctx.fillStyle = i < hp ? '#38BDF8' : 'rgba(255,255,255,0.16)'; ctx.beginPath(); ctx.arc(38 + i * 28, 33, 8, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#E5C17B'; ctx.font = '800 13px "Cairo", sans-serif'; ctx.textAlign = 'right'; ctx.fillText(`الهدف ${Math.round(score)}/${goal}`, VW - 22, 38);
      fx.render(ctx);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onD); };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#0F172A]" />;
};

// ================= #43 SNOOKER MASTER (TOURNAMENT MAHOGANY TABLE) =================
const SnookerMasterGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, level: rawLevel = 1, onScoreChange, onFinish }) => {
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
    const VW = 540, VH = 740;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const fx = new JuiceFX();
    const L = 44, R = VW - 44, T = 44, B = VH - 44;
    const pockets = [[L, T], [R, T], [L, VH / 2], [R, VH / 2], [L, B], [R, B]];
    const cue = { x: VW / 2, y: VH - 165, vx: 0, vy: 0, r: 12 };
    const balls = [
      { x: VW / 2, y: 240, vx: 0, vy: 0, r: 12, color: '#DC2626', pts: 20, potted: false },
      { x: VW / 2 - 28, y: 210, vx: 0, vy: 0, r: 12, color: '#DC2626', pts: 20, potted: false },
      { x: VW / 2 + 28, y: 210, vx: 0, vy: 0, r: 12, color: '#DC2626', pts: 20, potted: false },
      { x: VW / 2, y: 176, vx: 0, vy: 0, r: 12, color: '#111827', pts: 70, potted: false },
      { x: VW / 2 - 64, y: 290, vx: 0, vy: 0, r: 12, color: '#E5C17B', pts: 40, potted: false },
      { x: VW / 2 + 64, y: 290, vx: 0, vy: 0, r: 12, color: '#38BDF8', pts: 50, potted: false },
    ];
    let drag: { x: number; y: number } | null = null, score = 0, shots = Math.max(6, 11 - Math.floor(level / 2)), ended = false;

    const toArena = (x: number, y: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: (x - r.left - vp.ox) / vp.scale, y: (y - r.top - vp.oy) / vp.scale };
    };
    const allStill = () => Math.hypot(cue.vx, cue.vy) < 6 && balls.every((b) => b.potted || Math.hypot(b.vx, b.vy) < 6);
    const onD = (e: PointerEvent) => { if (!ended && allStill() && shots > 0) { soundEngine.unlock(); drag = toArena(e.clientX, e.clientY); } };
    const onM = (e: PointerEvent) => { if (drag) drag = toArena(e.clientX, e.clientY); };
    const onU = () => {
      if (!drag) return;
      const dx = cue.x - drag.x, dy = cue.y - drag.y;
      const mag = Math.min(240, Math.hypot(dx, dy));
      if (mag > 14) {
        const ang = Math.atan2(dy, dx);
        cue.vx = Math.cos(ang) * mag * 4.2; cue.vy = Math.sin(ang) * mag * 4.2;
        shots--; soundEngine.billiardHit(0.95);
      }
      drag = null;
    };
    canvas.addEventListener('pointerdown', onD); window.addEventListener('pointermove', onM); window.addEventListener('pointerup', onU);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.03, (now - last) / 1000);
      last = now;
      if (!ended) {
        const all = [cue, ...balls.filter((b) => !b.potted)];
        for (const b of all) {
          b.x += b.vx * dt; b.y += b.vy * dt;
          b.vx *= Math.pow(0.28, dt); b.vy *= Math.pow(0.28, dt);
          if (Math.hypot(b.vx, b.vy) < 6) { b.vx = 0; b.vy = 0; }
          if (b.x < L + b.r) { b.x = L + b.r; b.vx = Math.abs(b.vx) * 0.88; soundEngine.clink(0.3); }
          if (b.x > R - b.r) { b.x = R - b.r; b.vx = -Math.abs(b.vx) * 0.88; soundEngine.clink(0.3); }
          if (b.y < T + b.r) { b.y = T + b.r; b.vy = Math.abs(b.vy) * 0.88; soundEngine.clink(0.3); }
          if (b.y > B - b.r) { b.y = B - b.r; b.vy = -Math.abs(b.vy) * 0.88; soundEngine.clink(0.3); }
        }
        // Pairwise elastic collisions
        for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
          const a = all[i], b = all[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
          if (d < a.r + b.r && d > 0.01) {
            const nx = dx / d, ny = dy / d, ov = (a.r + b.r - d) * 0.5;
            a.x -= nx * ov; a.y -= ny * ov; b.x += nx * ov; b.y += ny * ov;
            const dv = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
            if (dv > 0) {
              a.vx -= dv * nx * 0.94; a.vy -= dv * ny * 0.94;
              b.vx += dv * nx * 0.94; b.vy += dv * ny * 0.94;
              soundEngine.billiardHit(0.5);
            }
          }
        }
        for (const b of balls) {
          if (b.potted) continue;
          if (pockets.some(([px, py]) => Math.hypot(b.x - px, b.y - py) < 25)) {
            b.potted = true; b.vx = 0; b.vy = 0; score += b.pts; onScoreRef.current(score);
            fx.burst(b.x, b.y, b.color, 16, 220, 0); soundEngine.catchBall(2, 6);
          }
        }
        if (allStill() && (balls.every((b) => b.potted) || shots <= 0)) {
          ended = true; onFinishRef.current({ won: score >= 120 || balls.every((b) => b.potted), score, subtitle: `مجموع نقاط السنوكر ${score}` });
        }
        fx.step(dt);
      }

      drawArenaFrame(ctx, vp, VW, VH);
      ctx.fillStyle = getSurfacePattern(ctx, 'wood') ?? '#4A2B18'; ctx.fillRect(0, 0, VW, VH);
      ctx.fillStyle = getSurfacePattern(ctx, 'felt') ?? '#0F4C3A'; ctx.fillRect(L, T, R - L, B - T);
      for (const [px, py] of pockets) { ctx.fillStyle = '#04090E'; ctx.beginPath(); ctx.arc(px, py, 21, 0, Math.PI * 2); ctx.fill(); }
      if (drag && allStill()) {
        ctx.strokeStyle = 'rgba(255,244,214,0.68)'; ctx.lineWidth = 3; ctx.setLineDash([8, 8]);
        ctx.beginPath(); ctx.moveTo(cue.x, cue.y); ctx.lineTo(cue.x + (cue.x - drag.x) * 1.4, cue.y + (cue.y - drag.y) * 1.4); ctx.stroke(); ctx.setLineDash([]);
      }
      for (const b of balls) if (!b.potted) drawGlossySphere(ctx, b.x, b.y, b.r, b.color, { rimColor: 'rgba(255,255,255,0.22)' });
      drawGlossySphere(ctx, cue.x, cue.y, cue.r, '#F8F4EC');
      ctx.fillStyle = 'rgba(8,17,24,0.82)'; ctx.beginPath(); ctx.roundRect(VW / 2 - 74, 14, 148, 28, 10); ctx.fill();
      ctx.fillStyle = '#E5C17B'; ctx.font = '800 13px "Cairo", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`الضربات المتبقية: ${shots}`, VW / 2, 33);
      fx.render(ctx);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onD); window.removeEventListener('pointermove', onM); window.removeEventListener('pointerup', onU); };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#1B100A]" />;
};

// ================= #45 ARCHERY WIND PRO (OLYMPIC WIND & GRAVITY RANGE) =================
const ArcheryWindProGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, level: rawLevel = 1, onScoreChange, onFinish }) => {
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
    let wind = (Math.random() - 0.5) * (60 + level * 20), arrows = 6, score = 0, ended = false;
    let drag: { x: number; y: number } | null = null;
    let flying: { x: number; y: number; vx: number; vy: number } | null = null;
    const target = { x: VW / 2, y: 175, vx: (level > 1 ? 60 + level * 15 : 0) };

    const toArena = (x: number, y: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: (x - r.left - vp.ox) / vp.scale, y: (y - r.top - vp.oy) / vp.scale };
    };
    const onD = (e: PointerEvent) => { if (!ended && !flying && arrows > 0) { soundEngine.unlock(); drag = toArena(e.clientX, e.clientY); } };
    const onM = (e: PointerEvent) => { if (drag) drag = toArena(e.clientX, e.clientY); };
    const onU = () => {
      if (!drag) return;
      flying = { x: VW / 2, y: VH - 135, vx: (VW / 2 - drag.x) * 4.5, vy: Math.min(-420, (VH - 135 - drag.y) * 5.2) };
      drag = null; arrows--; soundEngine.bowRelease();
    };
    canvas.addEventListener('pointerdown', onD); window.addEventListener('pointermove', onM); window.addEventListener('pointerup', onU);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      if (!ended) {
        if (target.vx) {
          target.x += target.vx * dt;
          if (target.x < 105 || target.x > VW - 105) target.vx *= -1;
        }
        if (flying) {
          flying.vx += wind * dt;
          flying.vy += 260 * dt;
          flying.x += flying.vx * dt;
          flying.y += flying.vy * dt;
          if (flying.y <= target.y + 18) {
            const dist = Math.abs(flying.x - target.x);
            const pts = dist < 18 ? 100 : dist < 44 ? 65 : dist < 74 ? 35 : 0;
            score += pts; onScoreRef.current(score);
            fx.text(flying.x, target.y - 36, pts === 100 ? 'وسط الهدف +100!' : pts > 0 ? `+${pts}` : 'خارج!', pts === 100 ? '#FDE047' : pts > 0 ? '#34D399' : '#EF4444', 22);
            fx.burst(flying.x, target.y, pts > 0 ? '#FDE047' : '#94A3B8', 16, 220, 0);
            soundEngine.catchBall(pts >= 65 ? 3 : 1, 5);
            flying = null;
            wind = (Math.random() - 0.5) * (80 + level * 22);
            if (arrows <= 0) { ended = true; onFinishRef.current({ won: score >= 200, score, subtitle: `مجموع نقاط الرماية ${score}` }); }
          }
        }
        fx.step(dt);
      }

      drawArenaFrame(ctx, vp, VW, VH);
      const sky = ctx.createLinearGradient(0, 0, 0, VH);
      sky.addColorStop(0, '#0C4A6E'); sky.addColorStop(0.55, '#0284C7'); sky.addColorStop(0.56, '#15803D'); sky.addColorStop(1, '#14532D');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, VW, VH);

      for (const [r, c] of [[74, '#F8FAFC'], [54, '#38BDF8'], [34, '#EF4444'], [16, '#FDE047']] as const) {
        ctx.fillStyle = c; ctx.beginPath(); ctx.arc(target.x, target.y, r, 0, Math.PI * 2); ctx.fill();
      }
      if (drag) {
        ctx.strokeStyle = '#E5C17B'; ctx.lineWidth = 4; ctx.setLineDash([7, 7]);
        ctx.beginPath(); ctx.moveTo(VW / 2, VH - 135); ctx.lineTo(VW / 2 + (VW / 2 - drag.x), VH - 135 + (VH - 135 - drag.y)); ctx.stroke(); ctx.setLineDash([]);
      }
      // Bow curve
      ctx.strokeStyle = '#78350F'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(VW / 2, VH - 110, 56, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      if (flying) {
        ctx.fillStyle = '#F8FAFC'; ctx.beginPath(); ctx.roundRect(flying.x - 3, flying.y - 24, 6, 36, 3); ctx.fill();
      }
      ctx.fillStyle = 'rgba(8,17,24,0.84)'; ctx.beginPath(); ctx.roundRect(VW / 2 - 125, 16, 250, 34, 10); ctx.fill();
      ctx.fillStyle = '#E5C17B'; ctx.font = '800 13px "Cairo", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`الرياح: ${wind > 0 ? '←' : '→'} ${Math.abs(Math.round(wind / 10))} · الأسهم: ${arrows}`, VW / 2, 38);
      fx.render(ctx);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onD); window.removeEventListener('pointermove', onM); window.removeEventListener('pointerup', onU); };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#0C4A6E]" />;
};

// ================= #47 FREE THROW ARENA (STADIUM 3-POINT SHOOTOUT) =================
const FreeThrowArenaGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, level: rawLevel = 1, onScoreChange, onFinish }) => {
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
    const VW = 540, VH = 740;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const fx = new JuiceFX();
    let hoopX = VW / 2, hoopVx = level > 1 ? 75 + level * 16 : 0;
    let ball: { x: number; y: number; vx: number; vy: number; active: boolean; scored?: boolean } = { x: VW / 2, y: VH - 140, vx: 0, vy: 0, active: false };
    let drag: { x: number; y: number } | null = null, score = 0, shots = 8, streak = 0, ended = false;

    const toArena = (x: number, y: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: (x - r.left - vp.ox) / vp.scale, y: (y - r.top - vp.oy) / vp.scale };
    };
    const onD = (e: PointerEvent) => { if (!ended && !ball.active && shots > 0) { soundEngine.unlock(); drag = toArena(e.clientX, e.clientY); } };
    const onM = (e: PointerEvent) => { if (drag) drag = toArena(e.clientX, e.clientY); };
    const onU = () => {
      if (!drag) return;
      ball = { x: VW / 2, y: VH - 140, vx: (drag.x - VW / 2) * 2.4, vy: Math.min(-640, (drag.y - (VH - 140)) * 3.8), active: true };
      drag = null; shots--; soundEngine.bowRelease();
    };
    canvas.addEventListener('pointerdown', onD); window.addEventListener('pointermove', onM); window.addEventListener('pointerup', onU);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.035, (now - last) / 1000);
      last = now;
      if (!ended) {
        if (hoopVx) { hoopX += hoopVx * dt; if (hoopX < 120 || hoopX > VW - 120) hoopVx *= -1; }
        if (ball.active) {
          ball.vy += 880 * dt; ball.x += ball.vx * dt; ball.y += ball.vy * dt;
          if (!ball.scored && ball.vy > 0 && Math.abs(ball.y - 230) < 22 && Math.abs(ball.x - hoopX) < 38) {
            ball.scored = true; streak++;
            const pts = 30 + streak * 15; score += pts; onScoreRef.current(score);
            fx.burst(hoopX, 230, '#FDE047', 18, 250, 120); fx.text(hoopX, 185, `سويش ×${streak}! +${pts}`, '#34D399', 22); soundEngine.catchBall(3, 6);
          }
          if (ball.y > VH + 40) {
            if (!ball.scored) streak = 0;
            ball = { x: VW / 2, y: VH - 140, vx: 0, vy: 0, active: false };
            if (shots <= 0) { ended = true; onFinishRef.current({ won: score >= 140, score, subtitle: `مجموع رميات السلة ${score}` }); }
          }
        }
        fx.step(dt);
      }

      drawArenaFrame(ctx, vp, VW, VH);
      const bg = ctx.createLinearGradient(0, 0, 0, VH);
      bg.addColorStop(0, '#102138'); bg.addColorStop(1, '#26170D');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, VW, VH);
      // Backboard & hoop
      ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.roundRect(hoopX - 68, 130, 136, 98, 10); ctx.fill();
      ctx.strokeStyle = '#E05A47'; ctx.lineWidth = 4; ctx.strokeRect(hoopX - 24, 175, 48, 42);
      ctx.strokeStyle = '#F97316'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(hoopX - 42, 230); ctx.lineTo(hoopX + 42, 230); ctx.stroke();

      if (drag && !ball.active) {
        ctx.strokeStyle = 'rgba(229,193,123,0.7)'; ctx.lineWidth = 4; ctx.setLineDash([7, 7]);
        ctx.beginPath(); ctx.moveTo(VW / 2, VH - 140); ctx.lineTo(drag.x, drag.y); ctx.stroke(); ctx.setLineDash([]);
      }
      drawBloomOrb(ctx, ball.x, ball.y, 38, '#F97316', 0.35);
      drawGlossySphere(ctx, ball.x, ball.y, 22, '#EA580C', { rimColor: '#111827' });
      ctx.fillStyle = 'rgba(8,17,24,0.85)'; ctx.beginPath(); ctx.roundRect(VW / 2 - 74, 16, 148, 30, 10); ctx.fill();
      ctx.fillStyle = '#E5C17B'; ctx.font = '800 13px "Cairo", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`الكرات المتبقية: ${shots}`, VW / 2, 36);
      fx.render(ctx);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onD); window.removeEventListener('pointermove', onM); window.removeEventListener('pointerup', onU); };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#102138]" />;
};

export const ReplacedSevenPack: React.FC<GameRuntimeProps> = (props) => {
  switch (props.game.engine) {
    case 'cyberDroneRace': return <CyberDroneRaceGame {...props} />;
    case 'submarineAbyss': return <SubmarineAbyssGame {...props} />;
    case 'volcanoHeliRescue': return <VolcanoHeliRescueGame {...props} />;
    case 'hoverboardSky': return <HoverboardSkyGame {...props} />;
    case 'snookerMaster': return <SnookerMasterGame {...props} />;
    case 'archeryWindPro': return <ArcheryWindProGame {...props} />;
    case 'freeThrowArena':
    default: return <FreeThrowArenaGame {...props} />;
  }
};
