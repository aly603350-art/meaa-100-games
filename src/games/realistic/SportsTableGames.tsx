import React, { useEffect, useRef, useState } from 'react';
import {
  diffFactor,
  drawArenaFrame,
  drawGlossySphere,
  fitViewport,
  getSurfacePattern,
  JuiceFX,
} from '../../game/realEngine';
import { soundEngine } from '../../game/sound';
import { GameRuntimeProps } from '../../hub/types';

// ================= 41. REALISTIC 8-BALL BILLIARDS (1P / 2P) =================
interface PoolBall {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  stripe: boolean;
  sunk: boolean;
  spin: number;
}

const BilliardsGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [twoPlayer, setTwoPlayer] = useState(false);
  const onScoreRef = useRef(onScoreChange);
  const onFinishRef = useRef(onFinish);
  onScoreRef.current = onScoreChange;
  onFinishRef.current = onFinish;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const VW = 520; const VH = 700;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const rail = 46;
    const tx = rail; const ty = 86; const tw = VW - rail * 2; const th = 548;
    const pocketR = 23;
    const pockets = [
      { x: tx + 4, y: ty + 4 }, { x: tx + tw - 4, y: ty + 4 },
      { x: tx - 2, y: ty + th / 2 }, { x: tx + tw + 2, y: ty + th / 2 },
      { x: tx + 4, y: ty + th - 4 }, { x: tx + tw - 4, y: ty + th - 4 },
    ];
    const R = 13.5;

    const colors = [
      { c: '#F4CE42', st: false }, { c: '#2563EB', st: false }, { c: '#DC2626', st: false },
      { c: '#7C3AED', st: false }, { c: '#EA580C', st: false }, { c: '#16A34A', st: false },
      { c: '#991B1B', st: false }, { c: '#111827', st: false },
      { c: '#F4CE42', st: true }, { c: '#2563EB', st: true },
    ];

    const balls: PoolBall[] = [];
    // Cue ball
    balls.push({ id: 0, x: VW / 2, y: ty + th * 0.77, vx: 0, vy: 0, r: R, color: '#F8F4EC', stripe: false, sunk: false, spin: 0 });
    // Tight triangle rack (10 object balls for brisk arcade-realism match)
    const rackOrder = [1, 2, 3, 4, 8, 5, 6, 7, 9, 10];
    let idx = 0;
    const apexX = VW / 2; const apexY = ty + th * 0.27;
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col <= row; col++) {
        const id = rackOrder[idx++];
        const meta = colors[id - 1];
        const bx = apexX + (col - row * 0.5) * (R * 2.08);
        const by = apexY - row * (R * 1.82);
        balls.push({ id, x: bx, y: by, vx: 0, vy: 0, r: R, color: meta.c, stripe: meta.st, sunk: false, spin: Math.random() * Math.PI });
      }
    }

    const fx = new JuiceFX();
    const df = diffFactor(difficulty);
    let score = 0;
    let p1 = 0; let p2 = 0;
    let turn: 1 | 2 = 1;
    let shotsLeft = difficulty === 'pro' ? 14 : difficulty === 'hard' ? 18 : 24;
    let ended = false;
    let pottedThisTurn = false;
    let wasMoving = false;
    let dragging = false;
    let dragX = 0; let dragY = 0;

    onScoreRef.current(0);

    const toWorld = (cx: number, cy: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: (cx - r.left - vp.ox) / vp.scale, y: (cy - r.top - vp.oy) / vp.scale };
    };
    const isMoving = () => balls.some((b) => !b.sunk && (Math.abs(b.vx) > 2 || Math.abs(b.vy) > 2));

    const onPD = (e: PointerEvent) => {
      if (ended || isMoving()) return;
      soundEngine.unlock();
      const pt = toWorld(e.clientX, e.clientY);
      const cue = balls[0];
      if (Math.hypot(pt.x - cue.x, pt.y - cue.y) < 95) {
        dragging = true; dragX = pt.x; dragY = pt.y;
      }
    };
    const onPM = (e: PointerEvent) => {
      if (!dragging) return;
      const pt = toWorld(e.clientX, e.clientY);
      dragX = pt.x; dragY = pt.y;
    };
    const onPU = () => {
      if (!dragging) return;
      dragging = false;
      const cue = balls[0];
      const dx = cue.x - dragX;
      const dy = cue.y - dragY;
      const dist = Math.hypot(dx, dy);
      if (dist < 10) return;
      const power = Math.min(1, dist / 145);
      const spd = 240 + power * 820;
      cue.vx = (dx / dist) * spd;
      cue.vy = (dy / dist) * spd;
      pottedThisTurn = false;
      wasMoving = true;
      if (!twoPlayer) shotsLeft--;
      soundEngine.woodTap(0.95 + power * 0.45);
      fx.kickShake(power * 4.5);
    };

    canvas.addEventListener('pointerdown', onPD);
    window.addEventListener('pointermove', onPM);
    window.addEventListener('pointerup', onPU);

    let rafId = 0; let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - last) / 1000)); last = now;

      // Sub-stepped rigid body ball physics (5 substeps for rock-solid elastic collisions)
      const subs = 5;
      const sdt = dt / subs;
      for (let s = 0; s < subs; s++) {
        for (const b of balls) {
          if (b.sunk) continue;
          b.x += b.vx * sdt;
          b.y += b.vy * sdt;
          b.spin += Math.hypot(b.vx, b.vy) * sdt * 0.04;
          const damp = Math.pow(0.28, sdt);
          b.vx *= damp; b.vy *= damp;
          if (Math.hypot(b.vx, b.vy) < 7) { b.vx = 0; b.vy = 0; }

          // Pocket check
          let dropped = false;
          for (const pk of pockets) {
            if (Math.hypot(b.x - pk.x, b.y - pk.y) < pocketR) {
              dropped = true;
              soundEngine.pocketDrop();
              fx.ring(pk.x, pk.y, 32, b.id === 8 ? '#E5C17B' : '#34D399');
              if (b.id === 0) {
                // Scratch — respawn cue ball safely
                b.x = VW / 2; b.y = ty + th * 0.77; b.vx = 0; b.vy = 0;
                fx.text(VW / 2, ty + th * 0.72, 'خطأ! أعيدت الكرة البيضاء', '#E05A47', 17);
              } else {
                b.sunk = true; b.vx = 0; b.vy = 0;
                pottedThisTurn = true;
                const pts = b.id === 8 ? 50 : 15;
                if (twoPlayer) {
                  if (turn === 1) p1 += pts; else p2 += pts;
                  score = Math.max(p1, p2);
                  onScoreRef.current(score);
                  fx.text(pk.x, pk.y, `لاعب ${turn} +${pts}`, '#E5C17B', 18);
                } else {
                  score += Math.round(pts * df.mult);
                  onScoreRef.current(score);
                  fx.text(pk.x, pk.y, b.id === 8 ? 'كرة 8 الذهبية!' : `+${Math.round(pts * df.mult)}`, '#E5C17B', 20);
                }
                fx.burst(pk.x, pk.y, b.color, 14, 190, 60);
              }
              break;
            }
          }
          if (dropped) continue;

          // Cushions with realistic restitution
          if (b.x - b.r < tx) { b.x = tx + b.r; b.vx = Math.abs(b.vx) * 0.84; soundEngine.clink(Math.abs(b.vx) / 600); }
          if (b.x + b.r > tx + tw) { b.x = tx + tw - b.r; b.vx = -Math.abs(b.vx) * 0.84; soundEngine.clink(Math.abs(b.vx) / 600); }
          if (b.y - b.r < ty) { b.y = ty + b.r; b.vy = Math.abs(b.vy) * 0.84; soundEngine.clink(Math.abs(b.vy) / 600); }
          if (b.y + b.r > ty + th) { b.y = ty + th - b.r; b.vy = -Math.abs(b.vy) * 0.84; soundEngine.clink(Math.abs(b.vy) / 600); }
        }

        // Elastic ball-ball collisions
        for (let i = 0; i < balls.length; i++) {
          const a = balls[i]; if (a.sunk) continue;
          for (let j = i + 1; j < balls.length; j++) {
            const b = balls[j]; if (b.sunk) continue;
            const dx = b.x - a.x; const dy = b.y - a.y;
            const dist = Math.hypot(dx, dy);
            const minD = a.r + b.r;
            if (dist > 0.0001 && dist < minD) {
              const nx = dx / dist; const ny = dy / dist;
              const overlap = (minD - dist) * 0.5;
              a.x -= nx * overlap; a.y -= ny * overlap;
              b.x += nx * overlap; b.y += ny * overlap;
              const dvx = b.vx - a.vx; const dvy = b.vy - a.vy;
              const vn = dvx * nx + dvy * ny;
              if (vn < 0) {
                const imp = -vn * 0.96;
                a.vx -= imp * nx; a.vy -= imp * ny;
                b.vx += imp * nx; b.vy += imp * ny;
                const intensity = Math.min(1, Math.abs(vn) / 560);
                if (intensity > 0.08) soundEngine.billiardHit(intensity);
                if (intensity > 0.45) {
                  fx.burst((a.x + b.x) / 2, (a.y + b.y) / 2, '#FFF4D6', 4, 110, 0);
                  fx.kickShake(intensity * 2.5);
                }
              }
            }
          }
        }
      }

      if (wasMoving && !isMoving() && !ended) {
        wasMoving = false;
        const remaining = balls.filter((b) => b.id !== 0 && !b.sunk).length;
        if (remaining === 0) {
          ended = true;
          soundEngine.levelUp();
          const msg = twoPlayer ? (p1 === p2 ? `تعادل ${p1}-${p2}` : `فاز اللاعب ${p1 > p2 ? 1 : 2} (${p1}-${p2})`) : `نظّفت الطاولة بالكامل!`;
          onFinishRef.current({ won: true, score, subtitle: msg });
        } else if (!twoPlayer && shotsLeft <= 0) {
          ended = true;
          soundEngine.gameOver();
          onFinishRef.current({ won: false, score, subtitle: `نفدت الضربات · تبقّى ${remaining} كرات` });
        } else if (twoPlayer && !pottedThisTurn) {
          turn = turn === 1 ? 2 : 1;
        }
      }

      fx.step(dt);
      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);

      // Mahogany frame around billiard table
      const woodPat = getSurfacePattern(ctx, 'wood');
      ctx.fillStyle = woodPat ?? '#4A2B18';
      ctx.beginPath(); ctx.roundRect(tx - 24, ty - 24, tw + 48, th + 48, 22); ctx.fill();
      ctx.strokeStyle = '#E5C17B'; ctx.lineWidth = 2; ctx.stroke();

      // Emerald felt surface
      const feltPat = getSurfacePattern(ctx, 'felt');
      ctx.fillStyle = feltPat ?? '#0F4C3A';
      ctx.beginPath(); ctx.roundRect(tx, ty, tw, th, 8); ctx.fill();

      // Subtle inner shadow on felt cushions
      ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.roundRect(tx + 2, ty + 2, tw - 4, th - 4, 8); ctx.stroke();

      // Baulk line & rack spot
      ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(tx + 12, ty + th * 0.77); ctx.lineTo(tx + tw - 12, ty + th * 0.77); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath(); ctx.arc(apexX, apexY, 4, 0, Math.PI * 2); ctx.fill();

      // Brass corner diamonds
      ctx.fillStyle = '#E5C17B';
      for (let i = 1; i <= 3; i++) {
        ctx.beginPath(); ctx.arc(tx + (tw * i) / 4, ty - 12, 2.5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(tx + (tw * i) / 4, ty + th + 12, 2.5, 0, Math.PI * 2); ctx.fill();
      }

      // Pockets
      for (const pk of pockets) {
        ctx.fillStyle = '#05080B';
        ctx.beginPath(); ctx.arc(pk.x, pk.y, pocketR - 2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(229,193,123,0.45)'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(pk.x, pk.y, pocketR - 1, 0, Math.PI * 2); ctx.stroke();
      }

      // Draw HUD at top
      ctx.font = '800 14px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#E5C17B';
      if (twoPlayer) {
        ctx.fillText(`دور اللاعب ${turn}  ·  ل1: ${p1}  |  ل2: ${p2}`, VW / 2, 56);
      } else {
        ctx.fillText(`الضربات المتبقية: ${shotsLeft}  ·  الكرات: ${balls.filter((b) => b.id !== 0 && !b.sunk).length}`, VW / 2, 56);
      }

      // Aim guide & wooden cue stick when dragging
      const cue = balls[0];
      if (dragging && !isMoving()) {
        const dx = cue.x - dragX; const dy = cue.y - dragY;
        const dist = Math.hypot(dx, dy);
        if (dist > 8) {
          const ux = dx / dist; const uy = dy / dist;
          const power = Math.min(1, dist / 145);
          // Trajectory ray
          ctx.strokeStyle = 'rgba(244,239,230,0.68)'; ctx.lineWidth = 2; ctx.setLineDash([7, 7]);
          ctx.beginPath(); ctx.moveTo(cue.x, cue.y); ctx.lineTo(cue.x + ux * (150 + power * 180), cue.y + uy * (150 + power * 180)); ctx.stroke();
          ctx.setLineDash([]);
          // Cue stick
          const pull = 20 + power * 58;
          ctx.strokeStyle = '#C68B59'; ctx.lineWidth = 7; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(cue.x - ux * pull, cue.y - uy * pull); ctx.lineTo(cue.x - ux * (pull + 165), cue.y - uy * (pull + 165)); ctx.stroke();
          ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 7;
          ctx.beginPath(); ctx.moveTo(cue.x - ux * pull, cue.y - uy * pull); ctx.lineTo(cue.x - ux * (pull + 8), cue.y - uy * (pull + 8)); ctx.stroke();
          // Power arc ring
          ctx.strokeStyle = power > 0.75 ? '#E05A47' : power > 0.4 ? '#F59E0B' : '#34D399';
          ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(cue.x, cue.y, R + 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * power); ctx.stroke();
        }
      } else if (!isMoving() && !ended) {
        // Gentle pull hint ring
        const pulse = 0.5 + 0.5 * Math.sin(now * 0.005);
        ctx.strokeStyle = `rgba(229,193,123,${0.25 + pulse * 0.45})`; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(cue.x, cue.y, R + 7 + pulse * 4, 0, Math.PI * 2); ctx.stroke();
      }

      // Glossy 3D-feel spheres
      for (const b of balls) {
        if (b.sunk) continue;
        drawGlossySphere(ctx, b.x, b.y, b.r, b.color, {
          stripe: b.stripe,
          spin: b.spin,
          number: b.id === 0 ? undefined : String(b.id),
        });
      }

      fx.render(ctx);
      ctx.restore();
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onPD);
      window.removeEventListener('pointermove', onPM);
      window.removeEventListener('pointerup', onPU);
      window.removeEventListener('resize', onResize);
    };
  }, [resetSignal, twoPlayer, difficulty]);

  return (
    <div className="flex h-full w-full flex-col touch-none select-none">
      <div className="flex shrink-0 items-center justify-center border-b border-[#E5C17B]/12 bg-[#081219]/85 py-1.5">
        <div className="flex items-center gap-1 rounded-xl border border-[#E5C17B]/25 bg-[#0B161E] p-1">
          <button type="button" onClick={() => setTwoPlayer(false)} className={`rounded-lg px-3 py-1 text-[11px] font-bold ${!twoPlayer ? 'bg-[#E5C17B] text-[#0B161E]' : 'text-[#F4EFE6]/70'}`}>لاعب واحد</button>
          <button type="button" onClick={() => setTwoPlayer(true)} className={`rounded-lg px-3 py-1 text-[11px] font-bold ${twoPlayer ? 'bg-[#E5C17B] text-[#0B161E]' : 'text-[#F4EFE6]/70'}`}>لاعبان (2P)</button>
        </div>
      </div>
      <div className="relative min-h-0 w-full flex-1 overflow-hidden">
        <canvas ref={canvasRef} className="block h-full w-full touch-none" />
      </div>
    </div>
  );
};

// ================= 43. GOLDEN BOWLING =================
const BowlingGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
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

    const VW = 520; const VH = 700;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const laneX = 112; const laneW = 296; const laneY = 58; const laneH = 602;
    const fx = new JuiceFX();
    const df = diffFactor(difficulty);

    interface Pin { x: number; y: number; vx: number; vy: number; fallen: boolean; ang: number; va: number; }
    let pins: Pin[] = [];
    const rackPins = () => {
      pins = [];
      const spacing = 36;
      const topY = laneY + 72;
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col <= row; col++) {
          pins.push({
            x: VW / 2 + (col - row * 0.5) * spacing,
            y: topY + (3 - row) * 28,
            vx: 0, vy: 0, fallen: false, ang: 0, va: 0,
          });
        }
      }
    };
    rackPins();

    let ball = { x: VW / 2, y: VH - 92, vx: 0, vy: 0, spin: 0, r: 22, rolling: false };
    let frame = 1; const maxFrames = 6; let rollInFrame = 1; let score = 0; let ended = false;
    let dragStart: { x: number; y: number } | null = null;
    let dragCurr: { x: number; y: number } | null = null;
    let settleTimer = 0;
    let crashPlayed = false;

    onScoreRef.current(0);

    const toWorld = (cx: number, cy: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: (cx - r.left - vp.ox) / vp.scale, y: (cy - r.top - vp.oy) / vp.scale };
    };

    const onPD = (e: PointerEvent) => {
      if (ended || ball.rolling) return;
      soundEngine.unlock();
      const pt = toWorld(e.clientX, e.clientY);
      if (pt.y > VH - 230) {
        dragStart = pt; dragCurr = pt;
        ball.x = Math.max(laneX + 26, Math.min(laneX + laneW - 26, pt.x));
      }
    };
    const onPM = (e: PointerEvent) => {
      if (!dragStart) return;
      dragCurr = toWorld(e.clientX, e.clientY);
    };
    const onPU = () => {
      if (!dragStart || !dragCurr) return;
      const dx = dragCurr.x - dragStart.x;
      const dy = dragCurr.y - dragStart.y;
      dragStart = null; dragCurr = null;
      if (dy < -28) {
        const power = Math.min(1, Math.hypot(dx, dy) / 170);
        ball.rolling = true;
        ball.vx = dx * 2.1;
        ball.vy = -(490 + power * 420);
        ball.spin = Math.max(-180, Math.min(180, dx * 0.9)) * df.speed * 0.55;
        settleTimer = 0; crashPlayed = false;
        soundEngine.woodTap(0.75);
      }
    };
    canvas.addEventListener('pointerdown', onPD);
    window.addEventListener('pointermove', onPM);
    window.addEventListener('pointerup', onPU);

    let rafId = 0; let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - last) / 1000)); last = now;

      if (ball.rolling) {
        ball.vx += ball.spin * dt;
        ball.x += ball.vx * dt;
        ball.y += ball.vy * dt;
        ball.vy *= Math.pow(0.84, dt);
        // Gutter check
        if (ball.x < laneX + 18) { ball.x = laneX + 6; ball.vx = 0; ball.spin = 0; }
        if (ball.x > laneX + laneW - 18) { ball.x = laneX + laneW - 6; ball.vx = 0; ball.spin = 0; }

        // Ball-pin collisions
        for (const p of pins) {
          if (p.fallen) { p.x += p.vx * dt; p.y += p.vy * dt; p.ang += p.va * dt; p.vx *= 0.94; p.vy *= 0.94; continue; }
          const dist = Math.hypot(p.x - ball.x, p.y - ball.y);
          if (dist < ball.r + 13) {
            const nx = (p.x - ball.x) / Math.max(1, dist);
            const ny = (p.y - ball.y) / Math.max(1, dist);
            p.fallen = true;
            p.vx = nx * 280 + ball.vx * 0.55;
            p.vy = ny * 260 + ball.vy * 0.4;
            p.va = (Math.random() - 0.5) * 14;
            fx.burst(p.x, p.y, '#F4EFE6', 6, 150, 90);
            if (!crashPlayed) { crashPlayed = true; soundEngine.pinCrash(5); fx.kickShake(6); }
          }
        }
        // Pin-pin chain reaction
        for (let i = 0; i < pins.length; i++) {
          const a = pins[i]; if (!a.fallen) continue;
          for (let j = 0; j < pins.length; j++) {
            if (i === j) continue;
            const b = pins[j]; if (b.fallen) continue;
            if (Math.hypot(a.x - b.x, a.y - b.y) < 26 && Math.hypot(a.vx, a.vy) > 65) {
              b.fallen = true; b.vx = a.vx * 0.72 + (b.x - a.x) * 4; b.vy = a.vy * 0.72 - 90; b.va = (Math.random() - 0.5) * 12;
              soundEngine.pinCrash(2);
            }
          }
        }

        settleTimer += dt;
        if (ball.y < laneY - 26 || settleTimer > 2.2) {
          const knocked = pins.filter((p) => p.fallen).length;
          const prevLeft = pins.length;
          ball.rolling = false; ball.x = VW / 2; ball.y = VH - 92; ball.vx = 0; ball.vy = 0; ball.spin = 0;

          if (knocked === prevLeft && prevLeft > 0) {
            const bonus = rollInFrame === 1 ? 10 : 4;
            score += Math.round((knocked + bonus) * df.mult);
            onScoreRef.current(score);
            soundEngine.levelUp();
            fx.text(VW / 2, laneY + 180, rollInFrame === 1 ? 'سترايك! ✦' : 'سبير! ✓', '#E5C17B', 30);
            fx.burst(VW / 2, laneY + 100, '#E5C17B', 24, 240, 120);
            frame++; rollInFrame = 1; rackPins();
          } else {
            score += Math.round(knocked * df.mult);
            onScoreRef.current(score);
            fx.text(VW / 2, laneY + 180, knocked > 0 ? `+${knocked} قارورة` : 'خارج المسار!', knocked > 0 ? '#34D399' : '#E05A47', 24);
            if (rollInFrame === 1) {
              pins = pins.filter((p) => !p.fallen);
              rollInFrame = 2;
            } else {
              frame++; rollInFrame = 1; rackPins();
            }
          }
          if (frame > maxFrames && !ended) {
            ended = true;
            onFinishRef.current({ won: score >= 50, score, subtitle: `مجموع ${maxFrames} جولات: ${score} نقطة` });
          }
        }
      }

      fx.step(dt);
      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);

      // Gutters
      ctx.fillStyle = '#0D1820';
      ctx.beginPath(); ctx.roundRect(laneX - 28, laneY, laneW + 56, laneH, 12); ctx.fill();
      ctx.strokeStyle = 'rgba(229,193,123,0.3)'; ctx.lineWidth = 2; ctx.stroke();

      // Polished hardwood lane with oil sheen
      const lanePat = getSurfacePattern(ctx, 'lane');
      ctx.fillStyle = lanePat ?? '#B98752';
      ctx.fillRect(laneX, laneY, laneW, laneH);
      const sheen = ctx.createLinearGradient(laneX, laneY, laneX + laneW, laneY);
      sheen.addColorStop(0, 'rgba(0,0,0,0.22)');
      sheen.addColorStop(0.5, 'rgba(255,245,215,0.22)');
      sheen.addColorStop(1, 'rgba(0,0,0,0.22)');
      ctx.fillStyle = sheen; ctx.fillRect(laneX, laneY, laneW, laneH);

      // Targeting arrows
      ctx.fillStyle = '#2B190C';
      for (let i = -2; i <= 2; i++) {
        const ax = VW / 2 + i * 38;
        const ay = VH - 210 - (2 - Math.abs(i)) * 18;
        ctx.beginPath(); ctx.moveTo(ax, ay - 14); ctx.lineTo(ax - 7, ay); ctx.lineTo(ax + 7, ay); ctx.closePath(); ctx.fill();
      }
      // Foul line
      ctx.strokeStyle = '#E05A47'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(laneX, VH - 148); ctx.lineTo(laneX + laneW, VH - 148); ctx.stroke();

      // Header text
      ctx.font = '800 15px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#E5C17B';
      ctx.fillText(`الجولة ${Math.min(frame, maxFrames)} / ${maxFrames} · الرمية ${rollInFrame}`, VW / 2, 36);

      // Draw pins
      for (const p of pins) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.ang);
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath(); ctx.ellipse(4, 6, 12, 10, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#F7F3EA';
        ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#E05A47'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, 7.5, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#D9CBB2';
        ctx.beginPath(); ctx.arc(0, 0, 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      // Aim arrow when dragging
      if (dragStart && dragCurr && !ball.rolling) {
        const dx = dragCurr.x - dragStart.x; const dy = dragCurr.y - dragStart.y;
        ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 4; ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.moveTo(ball.x, ball.y); ctx.lineTo(ball.x + dx * 1.4, ball.y + Math.min(-20, dy * 1.9)); ctx.stroke();
        ctx.setLineDash([]);
      }

      // Glossy bowling ball
      drawGlossySphere(ctx, ball.x, ball.y, ball.r, '#1D4ED8', { rimColor: 'rgba(147,197,253,0.4)' });
      ctx.fillStyle = '#081117';
      ctx.beginPath(); ctx.arc(ball.x - 5, ball.y - 6, 2.5, 0, Math.PI * 2); ctx.arc(ball.x + 5, ball.y - 6, 2.5, 0, Math.PI * 2); ctx.arc(ball.x, ball.y + 1, 2.8, 0, Math.PI * 2); ctx.fill();

      fx.render(ctx);
      ctx.restore();
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onPD);
      window.removeEventListener('pointermove', onPM);
      window.removeEventListener('pointerup', onPU);
      window.removeEventListener('resize', onResize);
    };
  }, [resetSignal, difficulty]);

  return <div className="h-full w-full touch-none select-none"><canvas ref={canvasRef} className="block h-full w-full touch-none" /></div>;
};

// ================= 44. MINI GOLF FIELDS (4 HOLES) =================
const MiniGolfGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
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

    const VW = 520; const VH = 700;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    interface Wall { x: number; y: number; w: number; h: number; mover?: { axis: 'x'; amp: number; spd: number; baseX: number } }
    interface Sand { x: number; y: number; r: number }
    const holes = [
      { start: { x: 260, y: 580 }, cup: { x: 260, y: 150 }, walls: [{ x: 140, y: 340, w: 240, h: 22 }] as Wall[], sands: [{ x: 150, y: 240, r: 42 }] as Sand[] },
      { start: { x: 140, y: 590 }, cup: { x: 380, y: 140 }, walls: [{ x: 56, y: 360, w: 290, h: 24 }, { x: 190, y: 210, w: 274, h: 24 }] as Wall[], sands: [{ x: 360, y: 470, r: 44 }] as Sand[] },
      { start: { x: 260, y: 600 }, cup: { x: 260, y: 130 }, walls: [{ x: 190, y: 320, w: 140, h: 22, mover: { axis: 'x', amp: 120, spd: 1.7, baseX: 190 } }] as Wall[], sands: [{ x: 120, y: 440, r: 40 }, { x: 400, y: 220, r: 40 }] as Sand[] },
      { start: { x: 390, y: 600 }, cup: { x: 125, y: 135 }, walls: [{ x: 250, y: 420, w: 22, h: 220 }, { x: 190, y: 240, w: 140, h: 22, mover: { axis: 'x', amp: 100, spd: 2.2, baseX: 190 } }] as Wall[], sands: [{ x: 130, y: 480, r: 46 }, { x: 390, y: 210, r: 40 }] as Sand[] },
    ];

    const fx = new JuiceFX();
    const df = diffFactor(difficulty);
    let hIdx = 0; let strokes = 0; let ended = false;
    let ball = { x: holes[0].start.x, y: holes[0].start.y, vx: 0, vy: 0, r: 12 };
    let drag: { x: number; y: number } | null = null;
    const loadHole = (i: number) => { ball = { x: holes[i].start.x, y: holes[i].start.y, vx: 0, vy: 0, r: 12 }; };

    onScoreRef.current(0);
    const toWorld = (cx: number, cy: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: (cx - r.left - vp.ox) / vp.scale, y: (cy - r.top - vp.oy) / vp.scale };
    };
    const moving = () => Math.hypot(ball.vx, ball.vy) > 6;

    const onPD = (e: PointerEvent) => {
      if (ended || moving()) return;
      soundEngine.unlock();
      const pt = toWorld(e.clientX, e.clientY);
      if (Math.hypot(pt.x - ball.x, pt.y - ball.y) < 90) drag = pt;
    };
    const onPM = (e: PointerEvent) => { if (drag) drag = toWorld(e.clientX, e.clientY); };
    const onPU = () => {
      if (!drag) return;
      const dx = ball.x - drag.x; const dy = ball.y - drag.y; drag = null;
      const d = Math.hypot(dx, dy);
      if (d < 10) return;
      const pwr = Math.min(1, d / 150);
      ball.vx = (dx / d) * (160 + pwr * 700);
      ball.vy = (dy / d) * (160 + pwr * 700);
      strokes++; onScoreRef.current(strokes);
      soundEngine.woodTap(1.1);
    };
    canvas.addEventListener('pointerdown', onPD);
    window.addEventListener('pointermove', onPM);
    window.addEventListener('pointerup', onPU);

    let rafId = 0; let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - last) / 1000)); last = now;
      const hole = holes[hIdx];
      for (const w of hole.walls) {
        if (w.mover) w.x = w.mover.baseX + Math.sin(now * 0.001 * w.mover.spd * df.speed) * w.mover.amp;
      }

      if (!ended) {
        const subs = 4; const sdt = dt / subs;
        for (let s = 0; s < subs; s++) {
          ball.x += ball.vx * sdt; ball.y += ball.vy * sdt;
          const inSand = hole.sands.some((sa) => Math.hypot(ball.x - sa.x, ball.y - sa.y) < sa.r);
          const dragPow = Math.pow(inSand ? 0.06 : 0.25, sdt);
          ball.vx *= dragPow; ball.vy *= dragPow;
          if (Math.hypot(ball.vx, ball.vy) < 5) { ball.vx = 0; ball.vy = 0; }

          if (ball.x < 56 + ball.r) { ball.x = 56 + ball.r; ball.vx = Math.abs(ball.vx) * 0.78; soundEngine.clink(0.3); }
          if (ball.x > VW - 56 - ball.r) { ball.x = VW - 56 - ball.r; ball.vx = -Math.abs(ball.vx) * 0.78; soundEngine.clink(0.3); }
          if (ball.y < 76 + ball.r) { ball.y = 76 + ball.r; ball.vy = Math.abs(ball.vy) * 0.78; soundEngine.clink(0.3); }
          if (ball.y > VH - 46 - ball.r) { ball.y = VH - 46 - ball.r; ball.vy = -Math.abs(ball.vy) * 0.78; soundEngine.clink(0.3); }

          for (const w of hole.walls) {
            const cx = Math.max(w.x, Math.min(w.x + w.w, ball.x));
            const cy = Math.max(w.y, Math.min(w.y + w.h, ball.y));
            const dx = ball.x - cx; const dy = ball.y - cy;
            const d = Math.hypot(dx, dy);
            if (d < ball.r && d > 0.0001) {
              const nx = dx / d; const ny = dy / d;
              ball.x += nx * (ball.r - d); ball.y += ny * (ball.r - d);
              const dot = ball.vx * nx + ball.vy * ny;
              if (dot < 0) { ball.vx -= 1.8 * dot * nx; ball.vy -= 1.8 * dot * ny; soundEngine.woodTap(0.9); }
            }
          }

          // Cup suction
          const cd = Math.hypot(ball.x - hole.cup.x, ball.y - hole.cup.y);
          if (cd < 28 && Math.hypot(ball.vx, ball.vy) < 420) {
            ball.vx += (hole.cup.x - ball.x) * 14 * sdt;
            ball.vy += (hole.cup.y - ball.y) * 14 * sdt;
            if (cd < 14) {
              soundEngine.pocketDrop();
              fx.burst(hole.cup.x, hole.cup.y, '#E5C17B', 22, 220, 120);
              fx.text(hole.cup.x, hole.cup.y - 26, 'أحسنت! ⛳', '#E5C17B', 24);
              hIdx++;
              if (hIdx >= holes.length) {
                ended = true; soundEngine.levelUp();
                onFinishRef.current({ won: true, score: strokes, subtitle: `أنهيت الملاعب الأربعة في ${strokes} ضربة` });
              } else loadHole(hIdx);
              break;
            }
          }
        }
      }

      fx.step(dt);
      drawArenaFrame(ctx, vp, VW, VH);

      // Timber border
      ctx.fillStyle = getSurfacePattern(ctx, 'wood') ?? '#4A2B18';
      ctx.beginPath(); ctx.roundRect(42, 62, VW - 84, VH - 94, 20); ctx.fill();
      ctx.strokeStyle = '#E5C17B'; ctx.lineWidth = 2; ctx.stroke();

      // Mowed grass fairway
      ctx.fillStyle = getSurfacePattern(ctx, 'grass') ?? '#1E5F34';
      ctx.beginPath(); ctx.roundRect(56, 76, VW - 112, VH - 122, 12); ctx.fill();

      // Sand bunkers
      for (const sa of hole.sands) {
        ctx.fillStyle = getSurfacePattern(ctx, 'sand') ?? '#C9A86A';
        ctx.beginPath(); ctx.arc(sa.x, sa.y, sa.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(90,65,25,0.4)'; ctx.lineWidth = 3; ctx.stroke();
      }

      // Cup & flag
      ctx.fillStyle = '#060A0E'; ctx.beginPath(); ctx.arc(hole.cup.x, hole.cup.y, 17, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#E5C17B'; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = '#F4EFE6'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(hole.cup.x, hole.cup.y); ctx.lineTo(hole.cup.x, hole.cup.y - 46); ctx.stroke();
      ctx.fillStyle = '#E05A47';
      ctx.beginPath(); ctx.moveTo(hole.cup.x, hole.cup.y - 46); ctx.lineTo(hole.cup.x + 26, hole.cup.y - 36); ctx.lineTo(hole.cup.x, hole.cup.y - 26); ctx.closePath(); ctx.fill();

      // Walls
      for (const w of hole.walls) {
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath(); ctx.roundRect(w.x + 4, w.y + 6, w.w, w.h, 6); ctx.fill();
        ctx.fillStyle = w.mover ? '#D97706' : '#78350F';
        ctx.beginPath(); ctx.roundRect(w.x, w.y, w.w, w.h, 6); ctx.fill();
        ctx.strokeStyle = '#E5C17B'; ctx.lineWidth = 1.5; ctx.stroke();
      }

      if (drag && !moving()) {
        const dx = ball.x - drag.x; const dy = ball.y - drag.y;
        const d = Math.min(150, Math.hypot(dx, dy));
        if (d > 8) {
          const u = Math.hypot(dx, dy);
          ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 3; ctx.setLineDash([7, 7]);
          ctx.beginPath(); ctx.moveTo(ball.x, ball.y); ctx.lineTo(ball.x + (dx / u) * d * 1.4, ball.y + (dy / u) * d * 1.4); ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      drawGlossySphere(ctx, ball.x, ball.y, ball.r, '#F4EFE6');
      ctx.font = '800 14px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#E5C17B';
      ctx.fillText(`ملعب ${Math.min(hIdx + 1, holes.length)} / ${holes.length}  ·  الضربات: ${strokes}`, VW / 2, 42);
      fx.render(ctx); ctx.restore();
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onPD);
      window.removeEventListener('pointermove', onPM);
      window.removeEventListener('pointerup', onPU);
      window.removeEventListener('resize', onResize);
    };
  }, [resetSignal, difficulty]);

  return <div className="h-full w-full touch-none select-none"><canvas ref={canvasRef} className="block h-full w-full touch-none" /></div>;
};

// ================= 47. DARTS 301 (1P / 2P) =================
const DartsGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [twoPlayer, setTwoPlayer] = useState(false);
  const onScoreRef = useRef(onScoreChange);
  const onFinishRef = useRef(onFinish);
  onScoreRef.current = onScoreChange;
  onFinishRef.current = onFinish;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const VW = 520; const VH = 700;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const cx = VW / 2; const cy = 350; const BR = 195;
    const seq = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
    const df = diffFactor(difficulty);
    const fx = new JuiceFX();

    let left1 = 301; let left2 = 301; let turn: 1 | 2 = 1; let throws = 0; let ended = false;
    const stuck: Array<{ x: number; y: number; color: string }> = [];
    let t = 0;

    onScoreRef.current(301);

    const scoreAt = (px: number, py: number) => {
      const dx = px - cx; const dy = py - cy;
      const dist = Math.hypot(dx, dy);
      if (dist <= 13) return { pts: 50, label: 'بولزآي 50!' };
      if (dist <= 30) return { pts: 25, label: '25!' };
      if (dist > BR) return { pts: 0, label: 'خارج اللوح' };
      const ang = (Math.atan2(dy, dx) + Math.PI / 2 + Math.PI * 2 + Math.PI / 20) % (Math.PI * 2);
      const val = seq[Math.floor((ang / (Math.PI * 2)) * 20) % 20];
      if (dist >= 106 && dist <= 126) return { pts: val * 3, label: `ثلاثي ${val * 3}!` };
      if (dist >= 173 && dist <= BR) return { pts: val * 2, label: `مزدوج ${val * 2}!` };
      return { pts: val, label: `+${val}` };
    };

    const throwDart = () => {
      if (ended) return;
      soundEngine.unlock();
      const wobble = 115 * df.speed;
      const px = cx + Math.sin(t * 2.1) * wobble + Math.cos(t * 3.7) * (wobble * 0.35);
      const py = cy + Math.cos(t * 1.7) * wobble + Math.sin(t * 2.9) * (wobble * 0.35);
      const res = scoreAt(px, py);
      soundEngine.woodTap(1.3);
      fx.burst(px, py, res.pts >= 40 ? '#E5C17B' : '#38BDF8', 10, 150, 80);
      fx.text(px, py - 20, res.label, res.pts >= 40 ? '#E5C17B' : '#F4EFE6', res.pts >= 40 ? 24 : 18);
      stuck.push({ x: px, y: py, color: turn === 1 ? '#38BDF8' : '#E05A47' });
      if (stuck.length > 9) stuck.shift();

      if (twoPlayer) {
        if (turn === 1 && left1 - res.pts >= 0) left1 -= res.pts;
        else if (turn === 2 && left2 - res.pts >= 0) left2 -= res.pts;
        if (left1 === 0 || left2 === 0) {
          ended = true; soundEngine.levelUp();
          onFinishRef.current({ won: true, score: 0, subtitle: `فاز اللاعب ${left1 === 0 ? 1 : 2}!` });
        }
        turn = turn === 1 ? 2 : 1;
        onScoreRef.current(Math.min(left1, left2));
      } else {
        throws++;
        if (left1 - res.pts >= 0) left1 -= res.pts;
        else fx.text(cx, cy + 230, 'تجاوزت الصفر! حاول بدقة', '#E05A47', 16);
        onScoreRef.current(left1);
        if (left1 === 0) {
          ended = true; soundEngine.levelUp();
          onFinishRef.current({ won: true, score: throws, subtitle: `أنهيت 301 في ${throws} رمية` });
        }
      }
    };

    const onP = () => throwDart();
    const onK = (e: KeyboardEvent) => { if (e.key === ' ') { e.preventDefault(); throwDart(); } };
    canvas.addEventListener('pointerdown', onP);
    window.addEventListener('keydown', onK);

    let rafId = 0; let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.04, Math.max(0.001, (now - last) / 1000)); last = now;
      t += dt;
      fx.step(dt);
      drawArenaFrame(ctx, vp, VW, VH);

      // Cabinet wood rim
      ctx.fillStyle = getSurfacePattern(ctx, 'wood') ?? '#3B2010';
      ctx.beginPath(); ctx.arc(cx, cy, BR + 32, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#E5C17B'; ctx.lineWidth = 3; ctx.stroke();

      // 20 Dartboard wedges
      for (let i = 0; i < 20; i++) {
        const a0 = -Math.PI / 2 - Math.PI / 20 + (i * Math.PI * 2) / 20;
        const a1 = a0 + (Math.PI * 2) / 20;
        const even = i % 2 === 0;
        ctx.fillStyle = even ? '#14171A' : '#EFE7D4';
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, BR, a0, a1); ctx.closePath(); ctx.fill();
        // Double ring
        ctx.fillStyle = even ? '#B91C1C' : '#15803D';
        ctx.beginPath(); ctx.arc(cx, cy, BR, a0, a1); ctx.arc(cx, cy, 173, a1, a0, true); ctx.closePath(); ctx.fill();
        // Triple ring
        ctx.beginPath(); ctx.arc(cx, cy, 126, a0, a1); ctx.arc(cx, cy, 106, a1, a0, true); ctx.closePath(); ctx.fill();
        // Wire lines
        ctx.strokeStyle = 'rgba(210,210,210,0.45)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a0) * BR, cy + Math.sin(a0) * BR); ctx.stroke();
        // Numbers
        const am = (a0 + a1) / 2;
        ctx.font = '800 13px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#E5C17B';
        ctx.fillText(String(seq[i]), cx + Math.cos(am) * (BR + 18), cy + Math.sin(am) * (BR + 18));
      }
      // Bullseye
      ctx.fillStyle = '#15803D'; ctx.beginPath(); ctx.arc(cx, cy, 30, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#B91C1C'; ctx.beginPath(); ctx.arc(cx, cy, 13, 0, Math.PI * 2); ctx.fill();

      // Stuck darts
      for (const d of stuck) {
        ctx.fillStyle = d.color; ctx.beginPath(); ctx.arc(d.x, d.y, 5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#F4EFE6'; ctx.lineWidth = 2; ctx.stroke();
      }

      // Live wobble crosshair
      if (!ended) {
        const wobble = 115 * df.speed;
        const ax = cx + Math.sin(t * 2.1) * wobble + Math.cos(t * 3.7) * (wobble * 0.35);
        const ay = cy + Math.cos(t * 1.7) * wobble + Math.sin(t * 2.9) * (wobble * 0.35);
        ctx.strokeStyle = '#E5C17B'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(ax, ay, 14, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(ax - 22, ay); ctx.lineTo(ax + 22, ay); ctx.moveTo(ax, ay - 22); ctx.lineTo(ax, ay + 22); ctx.stroke();
      }

      ctx.font = '800 18px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#F4EFE6';
      if (twoPlayer) ctx.fillText(`لاعب 1: ${left1}   |   لاعب 2: ${left2}   (دور ${turn})`, VW / 2, 622);
      else ctx.fillText(`المتبقي: ${left1}   ·   الرميات: ${throws}`, VW / 2, 622);

      fx.render(ctx); ctx.restore();
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onP);
      window.removeEventListener('keydown', onK);
      window.removeEventListener('resize', onResize);
    };
  }, [resetSignal, twoPlayer, difficulty]);

  return (
    <div className="flex h-full w-full flex-col touch-none select-none">
      <div className="flex shrink-0 items-center justify-center border-b border-[#E5C17B]/12 bg-[#081219]/85 py-1.5">
        <div className="flex items-center gap-1 rounded-xl border border-[#E5C17B]/25 bg-[#0B161E] p-1">
          <button type="button" onClick={() => setTwoPlayer(false)} className={`rounded-lg px-3 py-1 text-[11px] font-bold ${!twoPlayer ? 'bg-[#E5C17B] text-[#0B161E]' : 'text-[#F4EFE6]/70'}`}>لاعب واحد</button>
          <button type="button" onClick={() => setTwoPlayer(true)} className={`rounded-lg px-3 py-1 text-[11px] font-bold ${twoPlayer ? 'bg-[#E5C17B] text-[#0B161E]' : 'text-[#F4EFE6]/70'}`}>لاعبان (2P)</button>
        </div>
      </div>
      <div className="relative min-h-0 w-full flex-1 overflow-hidden">
        <canvas ref={canvasRef} className="block h-full w-full touch-none" />
      </div>
    </div>
  );
};

export const SportsTableGames: React.FC<GameRuntimeProps> = (props) => {
  switch (props.game.engine) {
    case 'billiards': return <BilliardsGame {...props} />;
    case 'bowling': return <BowlingGame {...props} />;
    case 'miniGolf': return <MiniGolfGame {...props} />;
    default: return <DartsGame {...props} />;
  }
};
