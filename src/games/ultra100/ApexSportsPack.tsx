import React, { useEffect, useRef } from 'react';
import { soundEngine } from '../../game/sound';
import {
  diffFactor,
  drawArenaFrame,
  drawBloomOrb,
  drawGlossySphere,
  drawSpotlightVignette,
  fitViewport,
  getSurfacePattern,
  JuiceFX,
  effStage,
} from '../../game/realEngine';
import { GameRuntimeProps } from '../../hub/types';

// ================= #87 CYCLING SPRINT (VELODROME CADENCE) =================
const CyclingSprintGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, level: rawLevel = 1, onScoreChange, onFinish }) => {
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
    let dist = 0, rival = 0, speed = 0, ended = false, goal = 400 + level * 60;
    const pedal = () => { if (!ended) { soundEngine.unlock(); speed = Math.min(240, speed + 38); soundEngine.woodTap(0.7); } };
    canvas.addEventListener('pointerdown', pedal);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      if (!ended) {
        speed *= Math.pow(0.42, dt);
        dist += speed * dt;
        rival += (68 + level * 6) * df.ai * dt;
        onScoreRef.current(Math.round(dist));
        if (dist >= goal || rival >= goal) {
          ended = true;
          const won = dist >= goal;
          soundEngine.levelUp();
          onFinishRef.current({ won, score: Math.round(dist), subtitle: won ? 'فزت بسباق الدراجات!' : 'سبقك المنافس!' });
        }
        fx.step(dt);
      }
      drawArenaFrame(ctx, vp, VW, VH);
      ctx.fillStyle = getSurfacePattern(ctx, 'lane') ?? '#8A6238'; ctx.fillRect(0, 0, VW, VH);
      ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillRect(0, VH / 2 - 2, VW, 4);
      const px = 60 + Math.min(1, dist / goal) * (VW - 120);
      const rx = 60 + Math.min(1, rival / goal) * (VW - 120);
      drawGlossySphere(ctx, rx, VH * 0.36, 20, '#EF4444', { number: '2' });
      drawGlossySphere(ctx, px, VH * 0.64, 22, '#38BDF8', { number: '1' });
      ctx.fillStyle = '#FFF4DC'; ctx.font = '800 18px "Cairo", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`انقر بسرعة للتبديل! ${Math.round(dist)}/${goal}م`, VW / 2, 74);
      fx.render(ctx); ctx.restore(); raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', pedal); };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#1B120B]" />;
};

// ================= #88 ROWING REGATTA (TWIN-OAR RHYTHM) =================
const RowingRegattaGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, level: rawLevel = 1, onScoreChange, onFinish }) => {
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
    let dist = 0, rival = 0, spd = 0, lastSide = -1, ended = false, goal = 420 + level * 70;
    const toArena = (x: number, y: number) => { const r = canvas.getBoundingClientRect(); return { x: (x - r.left - vp.ox) / vp.scale, y: (y - r.top - vp.oy) / vp.scale }; };
    const onD = (e: PointerEvent) => {
      if (ended) return;
      soundEngine.unlock();
      const side = toArena(e.clientX, e.clientY).x < VW / 2 ? 0 : 1;
      spd = side !== lastSide ? Math.min(250, spd + 52) : spd * 0.7;
      lastSide = side; soundEngine.clink(side === 0 ? 0.5 : 0.7);
    };
    canvas.addEventListener('pointerdown', onD);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      if (!ended) {
        spd *= Math.pow(0.4, dt); dist += spd * dt; rival += (64 + level * 7) * df.ai * dt;
        onScoreRef.current(Math.round(dist));
        if (dist >= goal || rival >= goal) {
          ended = true; const won = dist >= goal;
          onFinishRef.current({ won, score: Math.round(dist), subtitle: won ? 'فزت بسباق التجديف!' : 'تقدم عليك القارب المنافس!' });
        }
        fx.step(dt);
      }
      drawArenaFrame(ctx, vp, VW, VH);
      const sea = ctx.createLinearGradient(0, 0, 0, VH); sea.addColorStop(0, '#0284C7'); sea.addColorStop(1, '#082F49');
      ctx.fillStyle = sea; ctx.fillRect(0, 0, VW, VH);
      const py = VH - 100 - Math.min(1, dist / goal) * (VH - 210);
      const ry = VH - 100 - Math.min(1, rival / goal) * (VH - 210);
      ctx.fillStyle = '#E5C17B'; ctx.beginPath(); ctx.roundRect(VW * 0.34 - 16, py - 38, 32, 76, 14); ctx.fill();
      ctx.fillStyle = '#EF4444'; ctx.beginPath(); ctx.roundRect(VW * 0.66 - 16, ry - 38, 32, 76, 14); ctx.fill();
      ctx.fillStyle = '#F8FAFC'; ctx.font = '800 16px "Cairo", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('انقر يساراً ثم يميناً بالتناوب للتجديف!', VW / 2, 54);
      fx.render(ctx); ctx.restore(); raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onD); };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#082F49]" />;
};

// ================= #89 FENCING DUEL (OLYMPIC LUNGE & PARRY) =================
const FencingDuelGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, level: rawLevel = 1, onScoreChange, onFinish }) => {
  const level = Math.round(effStage(rawLevel));
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const actionRef = useRef<'lunge' | 'parry' | null>(null);
  const onScoreRef = useRef(onScoreChange);
  const onFinishRef = useRef(onFinish);
  onScoreRef.current = onScoreChange;
  onFinishRef.current = onFinish;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;
    const VW = 540, VH = 660;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const df = diffFactor(difficulty, rawLevel);
    const fx = new JuiceFX();
    let pScore = 0, aScore = 0, aiState: 'idle' | 'telegraph' | 'attack' = 'idle', aiT = 1.4, parryT = 0, lungeT = 0, ended = false;
    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      if (!ended) {
        parryT = Math.max(0, parryT - dt); lungeT = Math.max(0, lungeT - dt);
        if (actionRef.current) {
          const act = actionRef.current; actionRef.current = null;
          if (act === 'parry') { parryT = 0.45; soundEngine.clink(0.7); }
          else {
            lungeT = 0.3; soundEngine.bowRelease();
            if (aiState !== 'attack') {
              pScore++; onScoreRef.current(pScore); fx.burst(VW / 2 + 80, VH / 2, '#34D399', 16, 220, 0); fx.text(VW / 2, 180, 'لمسة! نقطة لك', '#34D399', 22);
              if (pScore >= 5) { ended = true; soundEngine.levelUp(); onFinishRef.current({ won: true, score: pScore, subtitle: `فزت بالمبارزة ${pScore}-${aScore}` }); }
            }
          }
        }
        aiT -= dt;
        if (aiT <= 0) {
          if (aiState === 'idle') { aiState = 'telegraph'; aiT = Math.max(0.45, 0.85 / df.ai); }
          else if (aiState === 'telegraph') {
            aiState = 'attack'; aiT = 0.35;
            if (parryT > 0) { fx.text(VW / 2, 180, 'صدّ مثالي!', '#E5C17B', 22); soundEngine.clink(1); }
            else {
              aScore++; fx.kickShake(10); soundEngine.explosion(0.5);
              if (aScore >= 5) { ended = true; soundEngine.gameOver(); onFinishRef.current({ won: false, score: pScore, subtitle: `خسرت المبارزة ${pScore}-${aScore}` }); }
            }
          } else { aiState = 'idle'; aiT = 1.2 / df.ai; }
        }
        fx.step(dt);
      }
      drawArenaFrame(ctx, vp, VW, VH);
      ctx.fillStyle = getSurfacePattern(ctx, 'slate') ?? '#0F172A'; ctx.fillRect(0, 0, VW, VH);
      ctx.fillStyle = '#334155'; ctx.fillRect(40, VH - 140, VW - 80, 12);
      ctx.fillStyle = '#38BDF8'; ctx.fillRect(lungeT > 0 ? 190 : 120, VH - 230, 34, 90);
      ctx.fillStyle = aiState === 'telegraph' ? '#FDE047' : '#EF4444'; ctx.fillRect(aiState === 'attack' ? 305 : 386, VH - 230, 34, 90);
      ctx.strokeStyle = parryT > 0 ? '#E5C17B' : '#CBD5E1'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(lungeT > 0 ? 224 : 154, VH - 195); ctx.lineTo(lungeT > 0 ? 375 : 265, VH - 195); ctx.stroke();
      ctx.fillStyle = '#F4EFE6'; ctx.font = '800 26px "Cairo", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`${pScore} - ${aScore}`, VW / 2, 86);
      fx.render(ctx); ctx.restore(); raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); };
  }, [resetSignal, difficulty, rawLevel]);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#07111A]">
      <div className="relative min-h-0 flex-1"><canvas ref={canvasRef} className="block h-full w-full touch-none" /></div>
      <div className="grid shrink-0 grid-cols-2 gap-2 border-t border-[#E5C17B]/20 bg-[#081219] p-2">
        <button type="button" onClick={() => { soundEngine.unlock(); actionRef.current = 'lunge'; }} className="h-12 rounded-xl bg-[#34D399] text-sm font-extrabold text-[#0B161E] active:scale-95">طعنة سريعة ⚔</button>
        <button type="button" onClick={() => { soundEngine.unlock(); actionRef.current = 'parry'; }} className="h-12 rounded-xl bg-[#E5C17B] text-sm font-extrabold text-[#0B161E] active:scale-95">صدّ بالسيف 🛡</button>
      </div>
    </div>
  );
};

// ================= #90 WEIGHT LIFT PRO (BARBELL BALANCE & PRESS) =================
const WeightLiftProGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, level: rawLevel = 1, onScoreChange, onFinish }) => {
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
    let tilt = 0, height = 0, hold = 0, weight = 120 + level * 20, ended = false;
    const toArena = (x: number, y: number) => { const r = canvas.getBoundingClientRect(); return { x: (x - r.left - vp.ox) / vp.scale, y: (y - r.top - vp.oy) / vp.scale }; };
    const onD = (e: PointerEvent) => {
      if (ended) return; soundEngine.unlock();
      const x = toArena(e.clientX, e.clientY).x;
      tilt += x < VW / 2 ? 0.14 : -0.14;
      height = Math.min(1, height + 0.12); soundEngine.woodTap(0.8);
    };
    canvas.addEventListener('pointerdown', onD);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      if (!ended) {
        tilt += (Math.random() - 0.5) * 1.45 * df.speed * dt;
        height = Math.max(0, height - 0.14 * dt);
        if (Math.abs(tilt) > 0.72) {
          ended = true; fx.kickShake(14); soundEngine.explosion(0.7); onFinishRef.current({ won: false, score: 0, subtitle: 'اختل توازن البار!' });
        }
        if (height > 0.85) {
          hold += dt; onScoreRef.current(Math.round(weight * hold));
          if (hold >= 3) { ended = true; soundEngine.levelUp(); onFinishRef.current({ won: true, score: weight, subtitle: `رفعت ${weight} كجم بنجاح!` }); }
        }
        fx.step(dt);
      }
      drawArenaFrame(ctx, vp, VW, VH);
      ctx.fillStyle = getSurfacePattern(ctx, 'slate') ?? '#0F172A'; ctx.fillRect(0, 0, VW, VH);
      const barY = VH - 180 - height * 240;
      ctx.save(); ctx.translate(VW / 2, barY); ctx.rotate(tilt);
      ctx.fillStyle = '#CBD5E1'; ctx.fillRect(-170, -6, 340, 12);
      ctx.fillStyle = '#DC2626'; ctx.fillRect(-165, -44, 28, 88); ctx.fillRect(137, -44, 28, 88);
      ctx.restore();
      ctx.fillStyle = '#E5C17B'; ctx.font = '800 18px "Cairo", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`الوزن: ${weight} كجم · الثبات ${Math.min(3, hold).toFixed(1)}/3ث`, VW / 2, 74);
      fx.render(ctx); ctx.restore(); raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onD); };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#0F172A]" />;
};

// ================= #91 DISC THROW (SPIN & RELEASE STADIUM) =================
const DiscThrowGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, level: rawLevel = 1, onScoreChange, onFinish }) => {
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
    let ang = 0, power = 0, flying: { x: number; y: number; vx: number; vy: number } | null = null, best = 0, tries = 3, ended = false;
    const onD = () => {
      if (ended || flying) return;
      soundEngine.unlock();
      const s = 420 + Math.abs(Math.sin(power)) * 340;
      flying = { x: 80, y: VH - 140, vx: s * 0.72, vy: -s * 0.72 }; tries--; soundEngine.bowRelease();
    };
    canvas.addEventListener('pointerdown', onD);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      if (!ended) {
        ang += 5.5 * dt; power += 3.2 * dt;
        if (flying) {
          flying.vy += 460 * dt; flying.x += flying.vx * dt; flying.y += flying.vy * dt;
          if (flying.y >= VH - 120) {
            const m = Math.round(flying.x * 0.2);
            best = Math.max(best, m); onScoreRef.current(best);
            fx.text(VW / 2, 220, `${m} متر!`, '#FDE047', 26); flying = null;
            if (tries <= 0) { ended = true; onFinishRef.current({ won: best >= 65 + level * 5, score: best, subtitle: `أبعد رمية: ${best} متر` }); }
          }
        }
        fx.step(dt);
      }
      drawArenaFrame(ctx, vp, VW, VH);
      ctx.fillStyle = getSurfacePattern(ctx, 'grass') ?? '#1E5F34'; ctx.fillRect(0, 0, VW, VH);
      ctx.fillStyle = '#0284C7'; ctx.fillRect(0, 0, VW, VH - 180);
      drawGlossySphere(ctx, flying ? flying.x : 80, flying ? flying.y : VH - 140, 14, '#E5C17B');
      ctx.fillStyle = '#F8FAFC'; ctx.fillRect(60, 62, (VW - 120) * Math.abs(Math.sin(power)), 22);
      fx.render(ctx); ctx.restore(); raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onD); };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#0284C7]" />;
};

// ================= #92 WATER POLO STRIKE (SWIMMING GOALIE) =================
const WaterPoloStrikeGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, level: rawLevel = 1, onScoreChange, onFinish }) => {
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
    let gx = VW / 2, gvx = 180 * df.ai, shots = 7, score = 0, ended = false;
    let ball: { x: number; y: number; tx: number; t: number; active: boolean } | null = null;
    const toArena = (x: number, y: number) => { const r = canvas.getBoundingClientRect(); return { x: (x - r.left - vp.ox) / vp.scale, y: (y - r.top - vp.oy) / vp.scale }; };
    const onD = (e: PointerEvent) => {
      if (ended || ball?.active || shots <= 0) return;
      soundEngine.unlock();
      ball = { x: VW / 2, y: VH - 110, tx: Math.max(90, Math.min(VW - 90, toArena(e.clientX, e.clientY).x)), t: 0, active: true };
      shots--; soundEngine.bowRelease();
    };
    canvas.addEventListener('pointerdown', onD);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      if (!ended) {
        gx += gvx * dt; if (gx < 105 || gx > VW - 105) gvx *= -1;
        if (ball?.active) {
          ball.t += dt * 2.2;
          ball.x = VW / 2 + (ball.tx - VW / 2) * ball.t;
          ball.y = (VH - 110) + (210 - (VH - 110)) * ball.t;
          if (ball.t >= 1) {
            if (Math.abs(ball.tx - gx) > 46) { score += 100; onScoreRef.current(score); fx.text(ball.tx, 160, 'هدف!', '#34D399', 26); soundEngine.catchBall(3, 6); }
            else { fx.text(gx, 160, 'صدّ!', '#EF4444', 24); soundEngine.tick(false); }
            ball = null;
            if (shots <= 0) { ended = true; onFinishRef.current({ won: score >= 300, score, subtitle: `مجموع نقاط كرة الماء ${score}` }); }
          }
        }
        fx.step(dt);
      }
      drawArenaFrame(ctx, vp, VW, VH);
      const pool = ctx.createLinearGradient(0, 0, 0, VH); pool.addColorStop(0, '#0284C7'); pool.addColorStop(1, '#0369A1');
      ctx.fillStyle = pool; ctx.fillRect(0, 0, VW, VH);
      ctx.strokeStyle = '#F8FAFC'; ctx.lineWidth = 7; ctx.strokeRect(75, 130, VW - 150, 120);
      drawGlossySphere(ctx, gx, 210, 24, '#F97316');
      drawGlossySphere(ctx, ball ? ball.x : VW / 2, ball ? ball.y : VH - 110, 18, '#FDE047');
      fx.render(ctx); ctx.restore(); raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onD); };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#0369A1]" />;
};

// ================= #93 DARTBOARD 301 (PRECISION CROSSHAIR THROW) =================
const Dartboard301Game: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, level: rawLevel = 1, onScoreChange, onFinish }) => {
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
    let cx = VW / 2, cy = VH / 2, t = 0, score = 0, darts = 6, ended = false;
    const hits: Array<{ x: number; y: number }> = [];
    const throwDart = () => {
      if (ended || darts <= 0) return;
      soundEngine.unlock();
      hits.push({ x: cx, y: cy }); darts--;
      const d = Math.hypot(cx - VW / 2, cy - VH / 2);
      const pts = d < 24 ? 100 : d < 62 ? 60 : d < 110 ? 35 : d < 155 ? 15 : 0;
      score += pts; onScoreRef.current(score);
      fx.burst(cx, cy, pts >= 60 ? '#FDE047' : '#38BDF8', 12, 180, 0); fx.text(cx, cy - 28, `+${pts}`, '#FDE047', 22); soundEngine.woodTap(1.2);
      if (darts <= 0) { ended = true; onFinishRef.current({ won: score >= 240, score, subtitle: `مجموع نقاط الدارتس ${score}` }); }
    };
    canvas.addEventListener('pointerdown', throwDart);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      if (!ended) {
        t += dt * (1.8 + level * 0.25) * df.speed;
        cx = VW / 2 + Math.sin(t * 1.4) * 140;
        cy = VH / 2 + Math.cos(t * 1.9) * 135;
        fx.step(dt);
      }
      drawArenaFrame(ctx, vp, VW, VH);
      ctx.fillStyle = getSurfacePattern(ctx, 'wood') ?? '#3B2314'; ctx.fillRect(0, 0, VW, VH);
      for (const [r, c] of [[158, '#111827'], [115, '#F8FAFC'], [72, '#10B981'], [34, '#EF4444'], [14, '#FDE047']] as const) {
        ctx.fillStyle = c; ctx.beginPath(); ctx.arc(VW / 2, VH / 2, r, 0, Math.PI * 2); ctx.fill();
      }
      for (const h of hits) drawGlossySphere(ctx, h.x, h.y, 7, '#38BDF8');
      drawBloomOrb(ctx, cx, cy, 24, '#E5C17B', 0.4);
      ctx.strokeStyle = '#E5C17B'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, 20, 0, Math.PI * 2); ctx.stroke();
      drawSpotlightVignette(ctx, VW, VH, 0.3);
      ctx.fillStyle = '#E5C17B'; ctx.font = '800 18px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.fillText(`الأسهم المتبقية: ${darts}`, VW / 2, 64);
      fx.render(ctx); ctx.restore(); raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', throwDart); };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#1B120B]" />;
};

export const ApexSportsPack: React.FC<GameRuntimeProps> = (props) => {
  switch (props.game.engine) {
    case 'cyclingSprint': return <CyclingSprintGame {...props} />;
    case 'rowingRegatta': return <RowingRegattaGame {...props} />;
    case 'fencingDuel': return <FencingDuelGame {...props} />;
    case 'weightLiftPro': return <WeightLiftProGame {...props} />;
    case 'discThrow': return <DiscThrowGame {...props} />;
    case 'waterPoloStrike': return <WaterPoloStrikeGame {...props} />;
    case 'dartboard301':
    default: return <Dartboard301Game {...props} />;
  }
};
