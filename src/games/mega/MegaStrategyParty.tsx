import React, { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../../game/sound';
import {
  diffFactor,
  drawArenaFrame,
  drawGlossySphere,
  drawRadialGlow,
  fitViewport,
  getSurfacePattern,
  JuiceFX,
} from '../../game/realEngine';
import { GameRuntimeProps } from '../../hub/types';

// ================= #73 DOMINO CHAIN (PHYSICS KNOCKDOWN CASCADE) =================
const DominoChainGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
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
    let score = 0, launched = false, ended = false, ball: { x: number; y: number; vx: number; vy: number } | null = null;
    const tiles: Array<{ x: number; y: number; ang: number; falling: boolean; fallen: boolean; color: string }> = [];
    for (let i = 0; i < 14; i++) tiles.push({ x: 85 + (i % 7) * 62, y: i < 7 ? 260 : 470, ang: 0, falling: false, fallen: false, color: i % 2 === 0 ? '#E5C17B' : '#38BDF8' });

    const toArena = (x: number, y: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: (x - r.left - vp.ox) / vp.scale, y: (y - r.top - vp.oy) / vp.scale };
    };
    const onD = (e: PointerEvent) => {
      if (ended) return;
      soundEngine.unlock();
      const p = toArena(e.clientX, e.clientY);
      if (!launched) {
        launched = true;
        ball = { x: 40, y: p.y < 360 ? 250 : 460, vx: 320, vy: 0 };
        soundEngine.woodTap(1.0);
      } else {
        // Let player tip next row manually too
        for (const t of tiles) if (!t.falling && Math.hypot(t.x - p.x, t.y - p.y) < 42) { t.falling = true; soundEngine.woodTap(0.8); break; }
      }
    };
    canvas.addEventListener('pointerdown', onD);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      if (!ended) {
        if (ball) {
          ball.x += ball.vx * dt;
          for (const t of tiles) if (!t.falling && Math.hypot(t.x - ball.x, t.y - ball.y) < 28) t.falling = true;
        }
        tiles.forEach((t, idx) => {
          if (t.falling && !t.fallen) {
            t.ang += 4.2 * dt;
            if (t.ang > 0.6 && idx + 1 < tiles.length && Math.abs(tiles[idx + 1].y - t.y) < 20) tiles[idx + 1].falling = true;
            if (t.ang >= 1.35) {
              t.fallen = true; score += 30; onScoreRef.current(score);
              fx.burst(t.x, t.y, t.color, 6, 140, 120); soundEngine.woodTap(0.75 + idx * 0.03);
            }
          }
        });
        if (tiles.every((t) => t.fallen)) {
          ended = true; soundEngine.levelUp(); onFinishRef.current({ won: true, score, subtitle: 'سقطت جميع قطع الدومينو!' });
        }
        fx.step(dt);
      }

      drawArenaFrame(ctx, vp, VW, VH);
      ctx.fillStyle = getSurfacePattern(ctx, 'wood') ?? '#3B2314'; ctx.fillRect(0, 0, VW, VH);
      ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(40, 295, VW - 80, 12); ctx.fillRect(40, 505, VW - 80, 12);
      for (const t of tiles) {
        ctx.save(); ctx.translate(t.x, t.y + 35); ctx.rotate(t.ang);
        ctx.fillStyle = t.color; ctx.beginPath(); ctx.roundRect(-8, -70, 16, 70, 5); ctx.fill();
        ctx.restore();
      }
      if (ball) drawGlossySphere(ctx, ball.x, ball.y, 16, '#F4EFE6');
      ctx.fillStyle = '#FFF4DC'; ctx.font = '800 16px "Cairo", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('انقر لإسقاط الصف العلوي والسفلي من الدومينو!', VW / 2, 78);
      fx.render(ctx);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onD); };
  }, [resetSignal, difficulty]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#07111A]" />;
};

// ================= #74 CASTLE SIEGE (SLINGSHOT CATAPULT) =================
const CastleSiegeGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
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
    const sling = { x: 96, y: VH - 140 };
    let ammo = 5, score = 0, drag: { x: number; y: number } | null = null, ended = false;
    let rock: { x: number; y: number; vx: number; vy: number; active: boolean } | null = null;
    const blocks: Array<{ x: number; y: number; w: number; h: number; alive: boolean; king?: boolean }> = [];
    for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) {
      blocks.push({ x: 345 + c * 46, y: VH - 110 - r * 44, w: 42, h: 40, alive: true, king: r === 4 && c === 1 });
    }

    const toArena = (x: number, y: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: (x - r.left - vp.ox) / vp.scale, y: (y - r.top - vp.oy) / vp.scale };
    };
    const onD = (e: PointerEvent) => { if (ended || rock?.active || ammo <= 0) return; soundEngine.unlock(); drag = toArena(e.clientX, e.clientY); };
    const onM = (e: PointerEvent) => { if (drag) drag = toArena(e.clientX, e.clientY); };
    const onU = () => {
      if (!drag) return;
      rock = { x: sling.x, y: sling.y, vx: Math.max(180, (sling.x - drag.x) * 6.2), vy: Math.min(-180, (sling.y - drag.y) * 6.2), active: true };
      drag = null; ammo--; soundEngine.bowRelease();
    };
    canvas.addEventListener('pointerdown', onD); window.addEventListener('pointermove', onM); window.addEventListener('pointerup', onU);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      if (!ended && rock?.active) {
        rock.vy += 580 * dt; rock.x += rock.vx * dt; rock.y += rock.vy * dt;
        for (const bl of blocks) {
          if (bl.alive && rock.x + 15 > bl.x && rock.x - 15 < bl.x + bl.w && rock.y + 15 > bl.y && rock.y - 15 < bl.y + bl.h) {
            bl.alive = false; score += bl.king ? 150 : 40; onScoreRef.current(score);
            fx.burst(bl.x + 21, bl.y + 20, bl.king ? '#FDE047' : '#94A3B8', 16, 250, 220); fx.kickShake(8); soundEngine.explosion(0.65);
          }
        }
        if (rock.y > VH - 70 || rock.x > VW + 30) {
          rock.active = false;
          if (blocks.every((b) => !b.alive) || ammo <= 0) {
            ended = true; soundEngine.levelUp(); onFinishRef.current({ won: score >= 280, score, subtitle: `دمّرت الحصن بـ ${score} نقطة` });
          }
        }
      }
      fx.step(dt);

      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);
      ctx.fillStyle = '#1E293B'; ctx.fillRect(0, 0, VW, VH);
      ctx.fillStyle = '#365314'; ctx.fillRect(0, VH - 70, VW, 70);
      // Wooden slingshot
      ctx.fillStyle = '#78350F'; ctx.fillRect(sling.x - 8, sling.y, 16, VH - 70 - sling.y);
      if (drag) { ctx.strokeStyle = '#E5C17B'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(sling.x, sling.y); ctx.lineTo(drag.x, drag.y); ctx.stroke(); }

      for (const bl of blocks) {
        if (!bl.alive) continue;
        ctx.fillStyle = bl.king ? '#E5C17B' : '#64748B';
        ctx.fillRect(bl.x, bl.y, bl.w, bl.h);
        ctx.strokeStyle = '#0F172A'; ctx.lineWidth = 2; ctx.strokeRect(bl.x, bl.y, bl.w, bl.h);
      }
      drawGlossySphere(ctx, rock?.active ? rock.x : drag ? drag.x : sling.x, rock?.active ? rock.y : drag ? drag.y : sling.y, 15, '#F97316', { rimColor: '#FDE047' });
      ctx.fillStyle = '#F4EFE6'; ctx.font = '800 18px "Cairo", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`اسحب للخلف للإطلاق · الصخور: ${ammo}`, VW / 2, 54);
      fx.render(ctx);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onD); window.removeEventListener('pointermove', onM); window.removeEventListener('pointerup', onU); };
  }, [resetSignal, difficulty]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#07111A]" />;
};

// ================= #75 FISHING MASTER (CAST & CLAW DEEP SEA) =================
const FishingMasterGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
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
    let ang = 0, aDir = 1, state: 'swing' | 'drop' | 'reel' = 'swing', hookLen = 65, caught: { pts: number; color: string } | null = null;
    let score = 0, timer = 36, ended = false;
    const fish = Array.from({ length: 8 }, (_, i) => ({
      x: 60 + Math.random() * (VW - 120),
      y: 250 + (i % 4) * 100 + Math.random() * 25,
      vx: (Math.random() > 0.5 ? 1 : -1) * (55 + Math.random() * 55) * df.speed,
      r: i % 3 === 0 ? 22 : 15,
      pts: i % 3 === 0 ? 80 : 40,
      color: i % 3 === 0 ? '#E5C17B' : i % 2 === 0 ? '#F97316' : '#38BDF8',
    }));

    const cast = () => { if (!ended && state === 'swing') { soundEngine.unlock(); state = 'drop'; soundEngine.bowRelease(); } };
    canvas.addEventListener('pointerdown', cast);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      const hx = VW / 2 + Math.sin(ang) * hookLen, hy = 138 + Math.cos(ang) * hookLen;
      if (!ended) {
        timer -= dt;
        fish.forEach((f) => {
          f.x += f.vx * dt;
          if (f.x < 32 || f.x > VW - 32) f.vx *= -1;
        });
        if (state === 'swing') {
          ang += aDir * 1.45 * dt;
          if (ang > 1.15) aDir = -1;
          if (ang < -1.15) aDir = 1;
        } else if (state === 'drop') {
          hookLen += 420 * dt;
          if (hy > VH - 20 || hx < 10 || hx > VW - 10) state = 'reel';
          for (let i = fish.length - 1; i >= 0; i--) {
            if (Math.hypot(fish[i].x - hx, fish[i].y - hy) < fish[i].r + 14) {
              caught = { pts: fish[i].pts, color: fish[i].color }; state = 'reel';
              fish.splice(i, 1); soundEngine.clink(0.8); break;
            }
          }
        } else {
          hookLen -= (caught ? 290 : 520) * dt;
          if (hookLen <= 65) {
            hookLen = 65; state = 'swing';
            if (caught) {
              score += caught.pts; onScoreRef.current(score);
              fx.text(VW / 2, 118, `+${caught.pts}`, '#FDE047', 22); soundEngine.catchBall(2, 6);
              caught = null;
              fish.push({ x: Math.random() > 0.5 ? 40 : VW - 40, y: 260 + Math.random() * 340, vx: (Math.random() > 0.5 ? 1 : -1) * 75 * df.speed, r: Math.random() > 0.65 ? 22 : 15, pts: Math.random() > 0.65 ? 80 : 40, color: Math.random() > 0.5 ? '#E5C17B' : '#38BDF8' });
            }
          }
        }
        if (timer <= 0) { ended = true; soundEngine.levelUp(); onFinishRef.current({ won: score >= 280, score, subtitle: `مجموع صيدك ${score} نقطة` }); }
        fx.step(dt);
      }

      drawArenaFrame(ctx, vp, VW, VH);
      ctx.fillStyle = '#0284C7'; ctx.fillRect(0, 0, VW, 150);
      const sea = ctx.createLinearGradient(0, 150, 0, VH);
      sea.addColorStop(0, '#0369A1'); sea.addColorStop(1, '#082F49');
      ctx.fillStyle = sea; ctx.fillRect(0, 150, VW, VH - 150);
      // Fishing boat
      ctx.fillStyle = '#78350F'; ctx.beginPath(); ctx.roundRect(VW / 2 - 58, 122, 116, 28, 10); ctx.fill();
      // Line & hook
      ctx.strokeStyle = '#F8FAFC'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(VW / 2, 138); ctx.lineTo(hx, hy); ctx.stroke();
      if (caught) drawGlossySphere(ctx, hx, hy, 18, caught.color);
      else { ctx.strokeStyle = '#E5C17B'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(hx, hy, 8, 0, Math.PI); ctx.stroke(); }

      for (const f of fish) drawGlossySphere(ctx, f.x, f.y, f.r, f.color);
      ctx.fillStyle = 'rgba(8,17,24,0.85)'; ctx.beginPath(); ctx.roundRect(VW / 2 - 54, 18, 108, 34, 10); ctx.fill();
      ctx.fillStyle = '#FDE047'; ctx.font = '800 18px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.fillText(`⏱ ${Math.max(0, timer).toFixed(0)}s`, VW / 2, 41);
      fx.render(ctx);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', cast); };
  }, [resetSignal, difficulty]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#07111A]" />;
};

// ================= #76 SUBWAY SWITCH (TRAIN TRACK ROUTER) =================
const SubwaySwitchGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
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
    let switchRight = false, score = 0, hp = 3, spawnT = 0.8, ended = false;
    const trains: Array<{ x: number; y: number; color: string; destRight: boolean; branched?: boolean }> = [];
    const onD = () => { soundEngine.unlock(); switchRight = !switchRight; soundEngine.clink(0.6); };
    canvas.addEventListener('pointerdown', onD);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!ended) {
        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = Math.max(0.95, 1.85 / df.speed);
          const right = Math.random() > 0.5;
          trains.push({ x: VW / 2, y: 40, color: right ? '#38BDF8' : '#E05A47', destRight: right });
        }
        const sp = (180 + Math.min(130, score * 0.14)) * df.speed;
        for (let i = trains.length - 1; i >= 0; i--) {
          const t = trains[i]; t.y += sp * dt;
          if (!t.branched && t.y >= 330) { t.branched = true; t.x = switchRight ? VW * 0.72 : VW * 0.28; }
          if (t.y >= VH - 105) {
            const onRight = t.x > VW / 2;
            if (onRight === t.destRight) {
              score += 50; onScoreRef.current(score); fx.burst(t.x, t.y, '#34D399', 12, 180, 0); fx.text(t.x, t.y - 24, 'مسار صحيح!', '#34D399', 18); soundEngine.catchBall(2, 6);
            } else {
              hp--; fx.kickShake(10); fx.burst(t.x, t.y, '#EF4444', 18, 220, 0); soundEngine.explosion(0.6);
              if (hp <= 0) { ended = true; soundEngine.gameOver(); onFinishRef.current({ won: score >= 350, score, subtitle: 'تحويل مسار خاطئ!' }); }
            }
            trains.splice(i, 1);
          }
        }
        fx.step(dt);
      }

      drawArenaFrame(ctx, vp, VW, VH);
      ctx.fillStyle = '#0E1726'; ctx.fillRect(0, 0, VW, VH);
      // Railway tracks
      ctx.strokeStyle = '#64748B'; ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(VW / 2, 0); ctx.lineTo(VW / 2, 330); ctx.stroke();
      ctx.strokeStyle = !switchRight ? '#E5C17B' : '#475569';
      ctx.beginPath(); ctx.moveTo(VW / 2, 330); ctx.lineTo(VW * 0.28, VH - 90); ctx.stroke();
      ctx.strokeStyle = switchRight ? '#E5C17B' : '#475569';
      ctx.beginPath(); ctx.moveTo(VW / 2, 330); ctx.lineTo(VW * 0.72, VH - 90); ctx.stroke();

      // Stations
      ctx.fillStyle = '#E05A47'; ctx.beginPath(); ctx.roundRect(VW * 0.28 - 64, VH - 96, 128, 60, 12); ctx.fill();
      ctx.fillStyle = '#38BDF8'; ctx.beginPath(); ctx.roundRect(VW * 0.72 - 64, VH - 96, 128, 60, 12); ctx.fill();
      ctx.fillStyle = '#FFFFFF'; ctx.font = '800 15px "Cairo", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('محطة حمراء', VW * 0.28, VH - 60); ctx.fillText('محطة زرقاء', VW * 0.72, VH - 60);

      for (const t of trains) {
        ctx.fillStyle = t.color; ctx.beginPath(); ctx.roundRect(t.x - 24, t.y - 28, 48, 56, 10); ctx.fill();
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2.5; ctx.stroke();
      }
      ctx.fillStyle = 'rgba(8,17,24,0.85)'; ctx.beginPath(); ctx.roundRect(16, 16, 108, 34, 10); ctx.fill();
      for (let i = 0; i < 3; i++) { ctx.fillStyle = i < hp ? '#10B981' : 'rgba(255,255,255,0.16)'; ctx.beginPath(); ctx.arc(38 + i * 28, 33, 8, 0, Math.PI * 2); ctx.fill(); }
      fx.render(ctx);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onD); };
  }, [resetSignal, difficulty]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#07111A]" />;
};

// ================= #77 MEMORY DUEL (LIVE 1–2P FLASH MATCH SLAP) =================
const MemoryDuelGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const icons = ['🔥', '⚡', '💎', '🚀', '👑', '🎯'];
  const [left, setLeft] = useState(0);
  const [right, setRight] = useState(1);
  const [p1, setP1] = useState(0);
  const [p2, setP2] = useState(0);
  const [status, setStatus] = useState('اضغط عند تطابق الرمزين!');
  const [done, setDone] = useState(false);

  useEffect(() => {
    setP1(0); setP2(0); setDone(false); setStatus('اضغط عند تطابق الرمزين!');
  }, [resetSignal]);

  useEffect(() => {
    if (done) return;
    const ms = difficulty === 'pro' ? 520 : difficulty === 'hard' ? 680 : 880;
    const id = window.setInterval(() => {
      const match = Math.random() < 0.34;
      const a = Math.floor(Math.random() * icons.length);
      setLeft(a);
      setRight(match ? a : (a + 1 + Math.floor(Math.random() * (icons.length - 1))) % icons.length);
    }, ms);
    return () => window.clearInterval(id);
  }, [done, difficulty]);

  const slap = (who: 1 | 2) => {
    if (done) return;
    soundEngine.unlock();
    if (left === right) {
      soundEngine.levelUp();
      if (who === 1) {
        const next = p1 + 1; setP1(next); onScoreChange(next); setStatus('نقطة للاعب 1!');
        if (next >= 5) { setDone(true); onFinish({ won: true, score: next, subtitle: 'فاز اللاعب 1 في مبارزة الذاكرة!' }); }
      } else {
        const next = p2 + 1; setP2(next); setStatus('نقطة للاعب 2!');
        if (next >= 5) { setDone(true); onFinish({ won: false, score: p1, subtitle: 'فاز اللاعب 2 في مبارزة الذاكرة!' }); }
      }
    } else {
      soundEngine.tick(false);
      setStatus('خطأ! لا يوجد تطابق');
    }
  };

  return (
    <div className="flex h-full w-full flex-col justify-between bg-[#08121A] p-4">
      <button type="button" onClick={() => slap(2)} className="h-24 w-full rounded-2xl border-2 border-[#E05A47]/60 bg-[#E05A47]/20 text-lg font-extrabold text-[#FECACA] active:scale-95">
        لاعب 2 ({p2}/5) · اضغط عند التطابق!
      </button>
      <div className="flex flex-col items-center gap-4">
        <div className="text-sm font-bold text-[#E5C17B]">{status}</div>
        <div className="flex items-center gap-6">
          <div className="flex h-28 w-28 items-center justify-center rounded-3xl border-2 border-[#E5C17B]/50 bg-[#102230] text-5xl">{icons[left]}</div>
          <div className="flex h-28 w-28 items-center justify-center rounded-3xl border-2 border-[#38BDF8]/50 bg-[#102230] text-5xl">{icons[right]}</div>
        </div>
      </div>
      <button type="button" onClick={() => slap(1)} className="h-24 w-full rounded-2xl border-2 border-[#38BDF8]/60 bg-[#38BDF8]/20 text-lg font-extrabold text-[#BAE6FD] active:scale-95">
        لاعب 1 ({p1}/5) · اضغط عند التطابق!
      </button>
    </div>
  );
};

// ================= #78 CAPTURE THE FLAG (2P MAZE HEIST) =================
const CaptureFlagGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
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
    const walls = [
      { x: 160, y: 230, w: 220, h: 24 },
      { x: 160, y: 466, w: 220, h: 24 },
    ];
    let p1 = { x: VW / 2, y: VH - 80, hasFlag: false }, ai = { x: VW / 2, y: 80, hasFlag: false };
    let score = 0, aScore = 0, target: { x: number; y: number } | null = null, ended = false;
    const baseBlue = { x: VW / 2, y: VH - 65 }, baseRed = { x: VW / 2, y: 65 };

    const toArena = (x: number, y: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: (x - r.left - vp.ox) / vp.scale, y: (y - r.top - vp.oy) / vp.scale };
    };
    let down = false;
    const onD = (e: PointerEvent) => { soundEngine.unlock(); down = true; target = toArena(e.clientX, e.clientY); };
    const onM = (e: PointerEvent) => { if (down) target = toArena(e.clientX, e.clientY); };
    const onU = () => { down = false; };
    canvas.addEventListener('pointerdown', onD); window.addEventListener('pointermove', onM); window.addEventListener('pointerup', onU);

    const moveUnit = (u: { x: number; y: number }, tx: number, ty: number, sp: number, dt: number) => {
      const dx = tx - u.x, dy = ty - u.y, d = Math.hypot(dx, dy);
      if (d < 4) return;
      const nx = u.x + (dx / d) * sp * dt, ny = u.y + (dy / d) * sp * dt;
      let blocked = false;
      for (const w of walls) if (nx > w.x - 18 && nx < w.x + w.w + 18 && ny > w.y - 18 && ny < w.y + w.h + 18) blocked = true;
      if (!blocked) { u.x = Math.max(30, Math.min(VW - 30, nx)); u.y = Math.max(30, Math.min(VH - 30, ny)); }
      else { u.x += (u.x < VW / 2 ? -1 : 1) * sp * dt; }
    };

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      if (!ended) {
        if (target) moveUnit(p1, target.x, target.y, 250, dt);
        const aiGoal = ai.hasFlag ? baseRed : baseBlue;
        moveUnit(ai, aiGoal.x, aiGoal.y, 175 * df.ai, dt);

        if (!p1.hasFlag && Math.hypot(p1.x - baseRed.x, p1.y - baseRed.y) < 36) { p1.hasFlag = true; soundEngine.clink(0.8); fx.text(p1.x, p1.y - 24, 'معك العلم!', '#FDE047', 16); }
        if (p1.hasFlag && Math.hypot(p1.x - baseBlue.x, p1.y - baseBlue.y) < 36) {
          p1.hasFlag = false; score++; onScoreRef.current(score); fx.ring(baseBlue.x, baseBlue.y, 80, '#38BDF8'); soundEngine.levelUp();
          if (score >= 3) { ended = true; onFinishRef.current({ won: true, score, subtitle: `فزت بخطف الأعلام ${score}-${aScore}` }); }
        }
        if (!ai.hasFlag && Math.hypot(ai.x - baseBlue.x, ai.y - baseBlue.y) < 36) ai.hasFlag = true;
        if (ai.hasFlag && Math.hypot(ai.x - baseRed.x, ai.y - baseRed.y) < 36) {
          ai.hasFlag = false; aScore++; fx.kickShake(8); soundEngine.explosion(0.5);
          if (aScore >= 3) { ended = true; onFinishRef.current({ won: false, score, subtitle: `خسرت ${score}-${aScore}` }); }
        }
        if (Math.hypot(p1.x - ai.x, p1.y - ai.y) < 34) {
          p1.hasFlag = false; ai.hasFlag = false; p1.x = baseBlue.x; p1.y = baseBlue.y; ai.x = baseRed.x; ai.y = baseRed.y;
          fx.burst(VW / 2, VH / 2, '#E5C17B', 14, 210, 0); soundEngine.billiardHit(0.9);
        }
        fx.step(dt);
      }

      drawArenaFrame(ctx, vp, VW, VH);
      ctx.fillStyle = getSurfacePattern(ctx, 'felt') ?? '#0F4C3A'; ctx.fillRect(0, 0, VW, VH);
      ctx.fillStyle = 'rgba(239,68,68,0.22)'; ctx.beginPath(); ctx.arc(baseRed.x, baseRed.y, 44, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(56,189,248,0.22)'; ctx.beginPath(); ctx.arc(baseBlue.x, baseBlue.y, 44, 0, Math.PI * 2); ctx.fill();
      drawRadialGlow(ctx, baseRed.x, baseRed.y, 42, '#EF4444', 0.25);
      drawRadialGlow(ctx, baseBlue.x, baseBlue.y, 42, '#38BDF8', 0.25);
      for (const w of walls) { ctx.fillStyle = '#1E293B'; ctx.fillRect(w.x, w.y, w.w, w.h); ctx.strokeStyle = '#E5C17B'; ctx.lineWidth = 2; ctx.strokeRect(w.x, w.y, w.w, w.h); }
      drawGlossySphere(ctx, p1.x, p1.y, 19, '#38BDF8', { number: p1.hasFlag ? '⚑' : '1' });
      drawGlossySphere(ctx, ai.x, ai.y, 19, '#EF4444', { number: ai.hasFlag ? '⚑' : '2' });
      fx.render(ctx);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onD); window.removeEventListener('pointermove', onM); window.removeEventListener('pointerup', onU); };
  }, [resetSignal, difficulty]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#07111A]" />;
};

export const MegaStrategyParty: React.FC<GameRuntimeProps> = (props) => {
  switch (props.game.engine) {
    case 'dominoChain': return <DominoChainGame {...props} />;
    case 'castleSiege': return <CastleSiegeGame {...props} />;
    case 'fishingMaster': return <FishingMasterGame {...props} />;
    case 'subwaySwitch': return <SubwaySwitchGame {...props} />;
    case 'memoryDuel': return <MemoryDuelGame {...props} />;
    case 'captureFlag':
    default: return <CaptureFlagGame {...props} />;
  }
};
