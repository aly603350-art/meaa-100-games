import React, { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../../game/sound';
import {
  applyAntiStickBall,
  diffFactor,
  drawArenaFrame,
  drawGlossySphere,
  drawRadialGlow,
  fitViewport,
  getSurfacePattern,
  JuiceFX,
} from '../../game/realEngine';
import { GameRuntimeProps } from '../../hub/types';

// ================= #66 PENALTY KEEPER (PLAY AS THE GOALKEEPER) =================
const PenaltyKeeperGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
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

    const df = diffFactor(difficulty);
    const fx = new JuiceFX();
    let gx = VW / 2, gy = 250, saves = 0, goalsAllowed = 0, waitT = 0.9, ended = false;
    let ball: { x: number; y: number; tx: number; ty: number; t: number; dur: number; active: boolean } | null = null;

    const toArena = (x: number, y: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: (x - r.left - vp.ox) / vp.scale, y: (y - r.top - vp.oy) / vp.scale };
    };
    const moveGloves = (e: PointerEvent) => {
      const p = toArena(e.clientX, e.clientY);
      gx = Math.max(85, Math.min(VW - 85, p.x));
      gy = Math.max(150, Math.min(310, p.y));
    };
    const onDownGloves = (e: PointerEvent) => { soundEngine.unlock(); moveGloves(e); };
    canvas.addEventListener('pointerdown', onDownGloves);
    window.addEventListener('pointermove', moveGloves);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!ended) {
        if (!ball || !ball.active) {
          waitT -= dt;
          if (waitT <= 0) {
            const tx = 100 + Math.random() * (VW - 200), ty = 160 + Math.random() * 140;
            ball = { x: VW / 2, y: VH - 90, tx, ty, t: 0, dur: Math.max(0.55, 0.98 / df.speed), active: true };
            soundEngine.bowRelease();
          }
        } else {
          ball.t += dt / ball.dur;
          ball.x = VW / 2 + (ball.tx - VW / 2) * ball.t;
          ball.y = (VH - 90) + (ball.ty - (VH - 90)) * ball.t;
          if (ball.t >= 1) {
            ball.active = false;
            waitT = 0.75;
            if (Math.hypot(ball.tx - gx, ball.ty - gy) < 62) {
              saves++; fx.burst(gx, gy, '#34D399', 16, 220, 0); fx.text(gx, gy - 32, 'تصدٍ رائع!', '#34D399', 22); fx.kickShake(5); soundEngine.catchBall(2, 6);
              onScoreRef.current(saves);
            } else {
              goalsAllowed++; fx.burst(ball.tx, ball.ty, '#EF4444', 18, 230, 0); fx.text(ball.tx, ball.ty - 32, 'هدف!', '#EF4444', 22); fx.kickShake(10); soundEngine.explosion(0.6);
              if (goalsAllowed >= 3) { ended = true; soundEngine.gameOver(); onFinishRef.current({ won: saves >= 6, score: saves, subtitle: `تصديت لـ ${saves} ركلات` }); }
            }
          }
        }
        fx.step(dt);
      }

      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);
      ctx.fillStyle = '#0F172A'; ctx.fillRect(0, 0, VW, 220);
      ctx.fillStyle = getSurfacePattern(ctx, 'grass') ?? '#1E5F34'; ctx.fillRect(0, 220, VW, VH - 220);

      // Goal net frame
      ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(60, 125, VW - 120, 185);
      ctx.strokeStyle = '#F8FAFC'; ctx.lineWidth = 7; ctx.strokeRect(60, 125, VW - 120, 185);

      // Telegraph target dot briefly before ball hits
      if (ball && ball.active) {
        ctx.strokeStyle = 'rgba(253,224,71,0.55)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(ball.tx, ball.ty, 24 * (1 - ball.t * 0.4), 0, Math.PI * 2); ctx.stroke();
      }

      // Goalkeeper gloves
      ctx.fillStyle = '#F97316'; ctx.beginPath(); ctx.arc(gx - 22, gy, 20, 0, Math.PI * 2); ctx.arc(gx + 22, gy, 20, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#FFF4DC'; ctx.lineWidth = 3; ctx.stroke();

      if (ball && ball.active) {
        const br = 26 - ball.t * 11;
        drawGlossySphere(ctx, ball.x, ball.y, br, '#F8FAFC', { number: '⚽' });
      } else {
        drawGlossySphere(ctx, VW / 2, VH - 90, 26, '#F8FAFC', { number: '⚽' });
      }

      ctx.fillStyle = 'rgba(8,17,24,0.85)'; ctx.beginPath(); ctx.roundRect(16, 16, 154, 34, 10); ctx.fill();
      ctx.fillStyle = '#EF4444'; ctx.font = '800 14px "Cairo", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`أهداف استقبلت: ${goalsAllowed}/3`, 93, 38);
      fx.render(ctx);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onDownGloves); window.removeEventListener('pointermove', moveGloves); };
  }, [resetSignal, difficulty]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#07111A]" />;
};

// ================= #67 TABLE FOOTBALL (FOOSBALL 1–2P, ANTI-STICK) =================
const TableFootballGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [twoP, setTwoP] = useState(false);
  const twoPRef = useRef(twoP);
  twoPRef.current = twoP;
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

    const df = diffFactor(difficulty);
    const fx = new JuiceFX();
    const bounds = { left: 26, right: VW - 26, top: 26, bottom: VH - 26 };
    const goalW = 190;
    let pOff = 0, aiOff = 0, pScore = 0, aScore = 0, ended = false;
    const ball = { x: VW / 2, y: VH / 2, vx: 190, vy: 280, r: 12 };
    const pRodsY = [VH - 120, VH - 280], aRodsY = [120, 280];

    const resetBall = (dir: number) => { ball.x = VW / 2; ball.y = VH / 2; ball.vx = (Math.random() > 0.5 ? 1 : -1) * 190 * df.speed; ball.vy = dir * 285 * df.speed; };

    const toArena = (x: number, y: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: (x - r.left - vp.ox) / vp.scale, y: (y - r.top - vp.oy) / vp.scale };
    };
    const onM = (e: PointerEvent) => {
      const p = toArena(e.clientX, e.clientY);
      if (twoPRef.current && p.y < VH / 2) aiOff = Math.max(-95, Math.min(95, p.x - VW / 2));
      else pOff = Math.max(-95, Math.min(95, p.x - VW / 2));
    };
    const onDownRod = (e: PointerEvent) => { soundEngine.unlock(); onM(e); };
    canvas.addEventListener('pointerdown', onDownRod);
    window.addEventListener('pointermove', onM);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.035, (now - last) / 1000);
      last = now;
      if (!ended) {
        if (!twoPRef.current) aiOff += Math.max(-240 * df.ai * dt, Math.min(240 * df.ai * dt, (ball.x - VW / 2) - aiOff));
        ball.x += ball.vx * dt; ball.y += ball.vy * dt;

        const inGoalX = Math.abs(ball.x - VW / 2) < goalW / 2;
        const res = applyAntiStickBall(ball, bounds, { restitution: 0.96, minSpeed: 195, cornerRadius: 52, inGoalX, onWallHit: () => soundEngine.clink(0.35) });
        if (res.hitTopGoal) {
          pScore++; onScoreRef.current(pScore); fx.ring(VW / 2, 40, 90, '#34D399'); soundEngine.levelUp();
          if (pScore >= 5) { ended = true; onFinishRef.current({ won: true, score: pScore, subtitle: `فزت ${pScore} - ${aScore}` }); } else resetBall(1);
        } else if (res.hitBotGoal) {
          aScore++; fx.kickShake(6); soundEngine.explosion(0.45);
          if (aScore >= 5) { ended = true; onFinishRef.current({ won: false, score: pScore, subtitle: `انتهت ${pScore} - ${aScore}` }); } else resetBall(-1);
        }

        const hitMen = (ry: number, off: number, dir: number, color: string) => {
          for (const mx of [VW / 2 - 115 + off, VW / 2 + off, VW / 2 + 115 + off]) {
            if (Math.hypot(ball.x - mx, ball.y - ry) < 26) {
              ball.y = ry + dir * 27;
              ball.vy = dir * Math.max(300, Math.min(580, Math.abs(ball.vy) * 1.08));
              ball.vx += (ball.x - mx) * 11;
              fx.burst(mx, ry, color, 5, 130, 0); soundEngine.woodTap(0.95);
            }
          }
        };
        pRodsY.forEach((ry) => hitMen(ry, pOff, -1, '#38BDF8'));
        aRodsY.forEach((ry) => hitMen(ry, aiOff, 1, '#EF4444'));
        fx.step(dt);
      }

      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);
      ctx.fillStyle = getSurfacePattern(ctx, 'grass') ?? '#1E5F34'; ctx.fillRect(0, 0, VW, VH);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 3;
      ctx.strokeRect(bounds.left, bounds.top, bounds.right - bounds.left, bounds.bottom - bounds.top);
      ctx.beginPath(); ctx.moveTo(bounds.left, VH / 2); ctx.lineTo(bounds.right, VH / 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(VW / 2, VH / 2, 54, 0, Math.PI * 2); ctx.stroke();
      // Goals
      ctx.fillStyle = 'rgba(52,211,153,0.28)'; ctx.fillRect(VW / 2 - goalW / 2, 10, goalW, 22);
      ctx.fillStyle = 'rgba(239,68,68,0.28)'; ctx.fillRect(VW / 2 - goalW / 2, VH - 32, goalW, 22);

      // Steel rods & players
      const drawRod = (ry: number, off: number, col: string) => {
        ctx.strokeStyle = '#CBD5E1'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(14, ry); ctx.lineTo(VW - 14, ry); ctx.stroke();
        for (const mx of [VW / 2 - 115 + off, VW / 2 + off, VW / 2 + 115 + off]) drawGlossySphere(ctx, mx, ry, 14, col);
      };
      pRodsY.forEach((ry) => drawRod(ry, pOff, '#38BDF8'));
      aRodsY.forEach((ry) => drawRod(ry, aiOff, '#EF4444'));

      drawGlossySphere(ctx, ball.x, ball.y, ball.r, '#F8FAFC');
      ctx.font = '800 28px "Cairo", sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(239,68,68,0.85)'; ctx.fillText(`${aScore}`, VW / 2, VH / 2 - 22);
      ctx.fillStyle = 'rgba(56,189,248,0.92)'; ctx.fillText(`${pScore}`, VW / 2, VH / 2 + 38);
      fx.render(ctx);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onDownRod); window.removeEventListener('pointermove', onM); };
  }, [resetSignal, difficulty]);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#07111A]">
      <div className="relative min-h-0 flex-1"><canvas ref={canvasRef} className="block h-full w-full touch-none" /></div>
      <div className="flex shrink-0 items-center justify-center gap-2 border-t border-[#E5C17B]/20 bg-[#081219] p-2">
        <button type="button" onClick={() => setTwoP((v) => !v)} className="h-9 rounded-xl border border-[#E5C17B]/35 bg-[#122430] px-4 text-xs font-extrabold text-[#F4EFE6]">
          {twoP ? 'الوضع: لاعبين على نفس الشاشة' : 'الوضع: ضد الذكاء الاصطناعي'}
        </button>
      </div>
    </div>
  );
};

// ================= #68 BASEBALL HOME RUN (TIMING BATTING DERBY) =================
const BaseballHomeRunGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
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

    const df = diffFactor(difficulty);
    const fx = new JuiceFX();
    let score = 0, strikes = 0, swingT = 0, pitchT = 0.9, ended = false;
    let ball: { t: number; dur: number; curve: number; active: boolean; hit?: boolean; hx?: number; hy?: number } | null = null;

    const swing = () => {
      if (ended || swingT > 0) return;
      soundEngine.unlock();
      swingT = 0.25;
      if (ball && ball.active && !ball.hit) {
        const err = Math.abs(ball.t - 0.88);
        if (err < 0.14) {
          ball.hit = true; ball.active = false;
          const pts = err < 0.05 ? 100 : 50;
          score += pts; onScoreRef.current(score);
          fx.burst(VW / 2, VH - 145, '#FDE047', 22, 300, 120);
          fx.text(VW / 2, VH - 230, err < 0.05 ? 'هوم ران! +100' : 'ضربة قوية +50', '#34D399', 26);
          fx.kickShake(8); soundEngine.woodTap(1.3);
        } else {
          strikes++; fx.text(VW / 2, VH - 220, 'مبكر/متأخر!', '#EF4444', 20); soundEngine.tick(false);
          if (strikes >= 3) { ended = true; soundEngine.gameOver(); onFinishRef.current({ won: score >= 300, score, subtitle: 'انتهت الضربات الثلاث!' }); }
        }
      }
    };
    canvas.addEventListener('pointerdown', swing);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!ended) {
        swingT = Math.max(0, swingT - dt);
        if (!ball || !ball.active) {
          pitchT -= dt;
          if (pitchT <= 0) {
            ball = { t: 0, dur: Math.max(0.55, 1.05 / df.speed), curve: (Math.random() - 0.5) * 80, active: true };
            soundEngine.bowRelease();
          }
        } else {
          ball.t += dt / ball.dur;
          if (ball.t >= 1.1) {
            ball.active = false; pitchT = 0.85; strikes++;
            fx.text(VW / 2, VH - 220, 'سترايك!', '#EF4444', 20); soundEngine.tick(false);
            if (strikes >= 3) { ended = true; soundEngine.gameOver(); onFinishRef.current({ won: score >= 300, score, subtitle: 'فاتتك ثلاث كرات!' }); }
          }
        }
        fx.step(dt);
      }

      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);
      ctx.fillStyle = getSurfacePattern(ctx, 'grass') ?? '#1E5F34'; ctx.fillRect(0, 0, VW, VH);
      ctx.fillStyle = '#B48453'; ctx.beginPath(); ctx.moveTo(VW / 2, 160); ctx.lineTo(VW - 40, VH); ctx.lineTo(40, VH); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#F8FAFC'; ctx.beginPath(); ctx.roundRect(VW / 2 - 48, VH - 165, 96, 26, 6); ctx.fill();
      // Sweet spot timing ring
      ctx.strokeStyle = 'rgba(253,224,71,0.5)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(VW / 2, VH - 150, 42, 0, Math.PI * 2); ctx.stroke();

      // Bat swing graphic
      ctx.save(); ctx.translate(VW / 2 + 88, VH - 140); ctx.rotate(swingT > 0 ? -2.2 + swingT * 6 : 0.45);
      ctx.fillStyle = '#D97706'; ctx.beginPath(); ctx.roundRect(-140, -9, 145, 18, 9); ctx.fill(); ctx.restore();

      if (ball && ball.active) {
        const bx = VW / 2 + Math.sin(ball.t * Math.PI) * ball.curve;
        const by = 180 + ball.t * (VH - 310);
        const br = 8 + ball.t * 16;
        drawGlossySphere(ctx, bx, by, br, '#F8FAFC', { rimColor: '#EF4444' });
      }
      ctx.fillStyle = 'rgba(8,17,24,0.85)'; ctx.beginPath(); ctx.roundRect(16, 16, 130, 34, 10); ctx.fill();
      for (let i = 0; i < 3; i++) { ctx.fillStyle = i < (3 - strikes) ? '#34D399' : '#EF4444'; ctx.beginPath(); ctx.arc(40 + i * 32, 33, 9, 0, Math.PI * 2); ctx.fill(); }
      fx.render(ctx);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', swing); };
  }, [resetSignal, difficulty]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#07111A]" />;
};

// ================= #69 GOLF DRIVE (LONG DRIVE WATER HAZARD) =================
const GolfDriveGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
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

    const df = diffFactor(difficulty);
    const fx = new JuiceFX();
    let score = 0, shotsLeft = 5, meter = 0, mDir = 1, flying = false, ended = false;
    let bx = 90, by = VH - 140, bvx = 0, bvy = 0, targetX = 390;

    const launch = () => {
      if (ended || flying) return;
      soundEngine.unlock();
      flying = true;
      const power = 320 + meter * 420;
      bvx = power * 0.72; bvy = -power * 0.85;
      soundEngine.woodTap(1.2);
    };
    canvas.addEventListener('pointerdown', launch);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      if (!ended) {
        if (!flying) {
          meter += mDir * 1.4 * df.speed * dt;
          if (meter >= 1) { meter = 1; mDir = -1; }
          if (meter <= 0) { meter = 0; mDir = 1; }
        } else {
          bvy += 580 * dt; bx += bvx * dt; by += bvy * dt;
          if (by >= VH - 140) {
            flying = false; shotsLeft--;
            const dist = Math.abs(bx - targetX);
            const pts = dist < 35 ? 120 : dist < 95 ? 70 : bx > 200 && bx < 310 ? 0 : 30;
            score += pts; onScoreRef.current(score);
            if (pts === 0) { fx.text(bx, VH - 190, 'في الماء!', '#38BDF8', 22); soundEngine.explosion(0.4); }
            else { fx.text(bx, VH - 190, `+${pts}`, '#34D399', 22); fx.burst(bx, VH - 140, '#E5C17B', 14, 180, 120); soundEngine.catchBall(2, 6); }
            bx = 90; by = VH - 140; targetX = 330 + Math.random() * 140;
            if (shotsLeft <= 0) { ended = true; onFinishRef.current({ won: score >= 280, score, subtitle: `مجموع نقاطك ${score}` }); }
          }
        }
        fx.step(dt);
      }

      drawArenaFrame(ctx, vp, VW, VH);
      const sky = ctx.createLinearGradient(0, 0, 0, VH - 140);
      sky.addColorStop(0, '#0284C7'); sky.addColorStop(1, '#BAE6FD');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, VW, VH - 140);
      ctx.fillStyle = '#15803D'; ctx.fillRect(0, VH - 140, VW, 140);
      // Water hazard pond
      ctx.fillStyle = '#0369A1'; ctx.fillRect(200, VH - 140, 110, 34);
      // Target flag
      ctx.fillStyle = '#F8FAFC'; ctx.fillRect(targetX - 2, VH - 220, 4, 80);
      ctx.fillStyle = '#EF4444'; ctx.beginPath(); ctx.moveTo(targetX, VH - 220); ctx.lineTo(targetX + 34, VH - 205); ctx.lineTo(targetX, VH - 190); ctx.fill();
      drawGlossySphere(ctx, bx, by, 12, '#F8FAFC');

      // Power meter
      ctx.fillStyle = 'rgba(8,17,24,0.8)'; ctx.beginPath(); ctx.roundRect(70, 56, VW - 140, 28, 12); ctx.fill();
      ctx.fillStyle = meter > 0.7 ? '#34D399' : '#E5C17B'; ctx.beginPath(); ctx.roundRect(74, 60, (VW - 148) * meter, 20, 10); ctx.fill();
      ctx.fillStyle = '#081219'; ctx.font = '800 14px "Cairo", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`الضربات المتبقية: ${shotsLeft}`, VW / 2, 110);
      fx.render(ctx);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', launch); };
  }, [resetSignal, difficulty]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#07111A]" />;
};

// ================= #70 BOXING BAG (RHYTHM POWER PUNCH MACHINE) =================
const BoxingBagGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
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
    let power = 0, bagAng = 0, bagVel = 0, timer = 15, punches = 0, ended = false;

    const punch = () => {
      if (ended) return;
      soundEngine.unlock();
      punches++;
      power = Math.min(999, power + 18 + Math.round(Math.random() * 14));
      bagVel = Math.max(-12, bagVel - 5.2);
      fx.kickShake(6); fx.burst(VW / 2, 290, '#E5C17B', 10, 220, 120); soundEngine.woodTap(1.1);
      onScoreRef.current(power);
    };
    canvas.addEventListener('pointerdown', punch);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      if (!ended) {
        timer -= dt;
        bagVel = (bagVel - 12 * Math.sin(bagAng) * dt) * Math.pow(0.18, dt);
        bagAng += bagVel * dt;
        if (timer <= 0) { ended = true; soundEngine.levelUp(); onFinishRef.current({ won: power >= 650, score: power, subtitle: `${punches} لكمة بقوة ${power}` }); }
        fx.step(dt);
      }

      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);
      ctx.fillStyle = '#120F1C'; ctx.fillRect(0, 0, VW, VH);
      drawRadialGlow(ctx, VW / 2, 270, 200, '#E05A47', 0.22);

      // LED force display
      ctx.fillStyle = '#020617'; ctx.beginPath(); ctx.roundRect(110, 56, VW - 220, 90, 16); ctx.fill();
      ctx.strokeStyle = '#E5C17B'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#FDE047'; ctx.font = '900 44px "Cairo", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`${power}`, VW / 2, 114);

      // Swinging heavy bag
      ctx.save(); ctx.translate(VW / 2, 170); ctx.rotate(bagAng);
      ctx.strokeStyle = '#94A3B8'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 80); ctx.stroke();
      ctx.fillStyle = '#DC2626'; ctx.beginPath(); ctx.roundRect(-48, 80, 96, 175, 28); ctx.fill();
      ctx.strokeStyle = '#E5C17B'; ctx.lineWidth = 4; ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#F4EFE6'; ctx.font = '800 20px "Cairo", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`انقر بسرعة! ⏱ ${Math.max(0, timer).toFixed(1)}s`, VW / 2, VH - 90);
      fx.render(ctx);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', punch); };
  }, [resetSignal, difficulty]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#07111A]" />;
};

// ================= #71 SKI JUMP (OLYMPIC RAMP & AIR BALANCE) =================
const SkiJumpGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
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
    let phase: 'ready' | 'air' = 'ready', x = 80, y = 260, vx = 0, vy = 0, tilt = 0, holding = false, jumps = 0, total = 0, ended = false;
    const onD = () => {
      soundEngine.unlock();
      if (phase === 'ready') { phase = 'air'; vx = 250; vy = -290; tilt = -0.3; soundEngine.bowRelease(); }
      holding = true;
    };
    const onU = () => { holding = false; };
    canvas.addEventListener('pointerdown', onD);
    window.addEventListener('pointerup', onU);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      if (!ended && phase === 'air') {
        tilt += (holding ? -1.8 : 1.35) * dt;
        vy += 390 * dt;
        x += vx * dt;
        y += vy * dt;
        const groundY = 310 + x * 0.62;
        if (y >= groundY) {
          jumps++;
          const good = Math.abs(tilt) < 0.55;
          const pts = good ? Math.round(x * 0.45) : Math.round(x * 0.16);
          total += pts; onScoreRef.current(total);
          fx.text(VW / 2, 220, good ? `هبوط مثالي! +${pts}م` : `هبوط غير متزن +${pts}م`, good ? '#34D399' : '#F59E0B', 22);
          fx.burst(x, groundY, '#FFFFFF', 18, 220, 140);
          soundEngine.catchBall(good ? 3 : 1, 5);
          phase = 'ready'; x = 80; y = 260; tilt = 0;
          if (jumps >= 3) { ended = true; onFinishRef.current({ won: total >= 380, score: total, subtitle: `مجموع قفزاتك ${total} متر` }); }
        }
      }
      fx.step(dt);

      drawArenaFrame(ctx, vp, VW, VH);
      const sky = ctx.createLinearGradient(0, 0, 0, VH);
      sky.addColorStop(0, '#0EA5E9'); sky.addColorStop(1, '#E0F2FE');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, VW, VH);
      // Snowy mountain slope
      ctx.fillStyle = '#F8FAFC'; ctx.beginPath(); ctx.moveTo(0, 260); ctx.lineTo(VW, 310 + VW * 0.62); ctx.lineTo(VW, VH); ctx.lineTo(0, VH); ctx.closePath(); ctx.fill();

      // Skier
      ctx.save(); ctx.translate(x, y); ctx.rotate(tilt);
      ctx.fillStyle = '#0F172A'; ctx.fillRect(-26, 10, 52, 6);
      ctx.fillStyle = '#DC2626'; ctx.beginPath(); ctx.roundRect(-12, -20, 24, 30, 8); ctx.fill();
      ctx.fillStyle = '#FDE047'; ctx.beginPath(); ctx.arc(0, -26, 9, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      ctx.fillStyle = '#0F172A'; ctx.font = '800 18px "Cairo", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(phase === 'ready' ? `اضغط للقفز · محاولة ${jumps + 1}/3` : 'اضغط مطولاً للتوازن في الهواء', VW / 2, 64);
      fx.render(ctx);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onD); window.removeEventListener('pointerup', onU); };
  }, [resetSignal, difficulty]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#07111A]" />;
};

// ================= #72 CURLING ICE (SWEEP & SLIDE STONE INTO HOUSE) =================
const CurlingIceGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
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
    const house = { x: VW / 2, y: 180 };
    const stones: Array<{ x: number; y: number; vx: number; vy: number; color: string; active?: boolean }> = [];
    let drag: { x: number; y: number } | null = null, shot = 0, score = 0, ended = false;

    const toArena = (x: number, y: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: (x - r.left - vp.ox) / vp.scale, y: (y - r.top - vp.oy) / vp.scale };
    };
    const onD = (e: PointerEvent) => { if (ended || shot >= 4) return; soundEngine.unlock(); drag = toArena(e.clientX, e.clientY); };
    const onM = (e: PointerEvent) => { if (drag) drag = toArena(e.clientX, e.clientY); };
    const onU = () => {
      if (!drag) return;
      const sx = VW / 2, sy = VH - 100;
      const vx = Math.max(-240, Math.min(240, (sx - drag.x) * 2.5));
      const vy = Math.max(-520, Math.min(-210, (sy - drag.y) * 3.1));
      stones.push({ x: sx, y: sy, vx, vy, color: shot % 2 === 0 ? '#E5C17B' : '#38BDF8', active: true });
      drag = null; shot++; soundEngine.billiardHit(0.9);
    };
    canvas.addEventListener('pointerdown', onD);
    window.addEventListener('pointermove', onM);
    window.addEventListener('pointerup', onU);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      if (!ended) {
        let moving = false;
        for (const s of stones) {
          s.x += s.vx * dt; s.y += s.vy * dt;
          s.vx *= Math.pow(0.45, dt); s.vy *= Math.pow(0.45, dt);
          if (Math.hypot(s.vx, s.vy) > 12) moving = true;
          else { s.vx = 0; s.vy = 0; }
          if (s.x < 42) { s.x = 43; s.vx = Math.abs(s.vx) * 0.7; }
          if (s.x > VW - 42) { s.x = VW - 43; s.vx = -Math.abs(s.vx) * 0.7; }
        }
        // Stone-stone elastic collisions
        for (let i = 0; i < stones.length; i++) for (let j = i + 1; j < stones.length; j++) {
          const a = stones[i], b = stones[j], d = Math.hypot(b.x - a.x, b.y - a.y);
          if (d < 40 && d > 0.1) {
            const nx = (b.x - a.x) / d, ny = (b.y - a.y) / d;
            const tvx = a.vx, tvy = a.vy; a.vx = b.vx * 0.9; a.vy = b.vy * 0.9; b.vx = tvx * 0.9; b.vy = tvy * 0.9;
            a.x -= nx * 2; a.y -= ny * 2; b.x += nx * 2; b.y += ny * 2;
            soundEngine.clink(0.8);
          }
        }
        score = stones.reduce((sum, s) => {
          const d = Math.hypot(s.x - house.x, s.y - house.y);
          return sum + (d < 34 ? 100 : d < 78 ? 60 : d < 122 ? 30 : 0);
        }, 0);
        onScoreRef.current(score);
        if (shot >= 4 && !moving) { ended = true; soundEngine.levelUp(); onFinishRef.current({ won: score >= 180, score, subtitle: `مجموع نقاط الكيرلنغ ${score}` }); }
        fx.step(dt);
      }

      drawArenaFrame(ctx, vp, VW, VH);
      ctx.fillStyle = '#E0F2FE'; ctx.fillRect(0, 0, VW, VH);
      // Bullseye house rings
      for (const [r, c] of [[122, '#0284C7'], [78, '#F8FAFC'], [34, '#EF4444']] as const) {
        ctx.fillStyle = c; ctx.beginPath(); ctx.arc(house.x, house.y, r, 0, Math.PI * 2); ctx.fill();
      }
      if (drag) {
        ctx.strokeStyle = '#0F172A'; ctx.lineWidth = 4; ctx.setLineDash([8, 8]);
        ctx.beginPath(); ctx.moveTo(VW / 2, VH - 100); ctx.lineTo(VW - drag.x, VH - 100 - (drag.y - (VH - 100))); ctx.stroke(); ctx.setLineDash([]);
      }
      for (const s of stones) drawGlossySphere(ctx, s.x, s.y, 20, s.color, { rimColor: '#0F172A' });
      if (shot < 4) drawGlossySphere(ctx, VW / 2, VH - 100, 20, shot % 2 === 0 ? '#E5C17B' : '#38BDF8', { rimColor: '#0F172A' });
      fx.render(ctx);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onD); window.removeEventListener('pointermove', onM); window.removeEventListener('pointerup', onU); };
  }, [resetSignal, difficulty]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#07111A]" />;
};

export const MegaSportsSkills: React.FC<GameRuntimeProps> = (props) => {
  switch (props.game.engine) {
    case 'penaltyKeeper': return <PenaltyKeeperGame {...props} />;
    case 'tableFootball': return <TableFootballGame {...props} />;
    case 'baseballHomeRun': return <BaseballHomeRunGame {...props} />;
    case 'golfDrive': return <GolfDriveGame {...props} />;
    case 'boxingBag': return <BoxingBagGame {...props} />;
    case 'skiJump': return <SkiJumpGame {...props} />;
    case 'curlingIce':
    default: return <CurlingIceGame {...props} />;
  }
};
