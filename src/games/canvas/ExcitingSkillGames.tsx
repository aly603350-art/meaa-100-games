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

export const ExcitingSkillGames: React.FC<GameRuntimeProps> = ({
  game,
  resetSignal,
  difficulty,
  onScoreChange,
  onFinish,
}) => {
  const [twoPlayer, setTwoPlayer] = useState(false);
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

    const VW = 520;
    const VH = 700;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const df = diffFactor(difficulty);
    const fx = new JuiceFX();
    let rafId = 0;
    let lastTime = performance.now();
    let ended = false;
    let score = 0;
    const keys = { left: false, right: false, up: false };

    const setScore = (s: number) => { score = s; onScoreRef.current(score); };
    const finish = (won: boolean, subtitle?: string) => {
      if (ended) return;
      ended = true;
      if (won) soundEngine.levelUp();
      else soundEngine.gameOver();
      onFinishRef.current({ won, score, subtitle });
    };

    const toWorld = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      return { x: (clientX - rect.left - vp.ox) / vp.scale, y: (clientY - rect.top - vp.oy) / vp.scale };
    };

    const onKD = (e: KeyboardEvent) => {
      soundEngine.unlock();
      if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd') keys.right = true;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === ' ') keys.up = true;
    };
    const onKU = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd') keys.right = false;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === ' ') keys.up = false;
    };
    const onBlur = () => { keys.left = keys.right = keys.up = false; };
    window.addEventListener('keydown', onKD);
    window.addEventListener('keyup', onKU);
    window.addEventListener('blur', onBlur);
    setScore(0);

    // ==================== 1. TOWER STACKER ====================
    if (game.engine === 'stacker') {
      const H = 34;
      const initW = difficulty === 'pro' ? 200 : difficulty === 'hard' ? 220 : 240;
      const stack: Array<{ x: number; w: number; color: string }> = [{ x: VW / 2 - initW / 2, w: initW, color: '#E5C17B' }];
      const colors = ['#E5C17B', '#10B981', '#38BDF8', '#A78BFA', '#F472B6', '#F59E0B', '#E05A47'];
      let curX = 60; let curW = initW; let dir = 1; let combo = 0;
      const scraps: Array<{ x: number; y: number; w: number; vy: number; color: string }> = [];

      const drop = () => {
        if (ended) return;
        soundEngine.unlock();
        const top = stack[stack.length - 1];
        const left = Math.max(top.x, curX);
        const right = Math.min(top.x + top.w, curX + curW);
        const overlap = right - left;
        if (overlap <= 4) { fx.kickShake(10); finish(false, `بنيت برجاً من ${score} طابقاً`); return; }
        const isPerfect = Math.abs(curX - top.x) < (difficulty === 'pro' ? 5 : 8);
        const newW = isPerfect ? top.w : overlap;
        const newX = isPerfect ? top.x : left;
        if (isPerfect) {
          combo++;
          soundEngine.catchBall(4, combo);
          fx.text(VW / 2, VH / 2 - 40, combo >= 2 ? `مثالي! ×${combo}` : 'تطابق مثالي!', '#E5C17B', 24);
          fx.ring(newX + newW / 2, VH - 80 - stack.length * H, 65, '#E5C17B');
        } else {
          combo = 0;
          const cutX = curX < top.x ? curX : right;
          scraps.push({ x: cutX, y: VH - 80 - stack.length * H, w: Math.abs(curW - overlap), vy: 40, color: colors[stack.length % colors.length] });
          soundEngine.woodTap(0.95);
        }
        stack.push({ x: newX, w: newW, color: colors[stack.length % colors.length] });
        curW = newW;
        curX = dir > 0 ? 20 : VW - curW - 20;
        dir = -dir;
        setScore(stack.length - 1);
      };

      const onP = () => drop();
      const onK = (e: KeyboardEvent) => { if (e.key === ' ') { e.preventDefault(); drop(); } };
      canvas.addEventListener('pointerdown', onP);
      window.addEventListener('keydown', onK);

      const loop = (now: number) => {
        const dt = Math.min(0.035, Math.max(0.001, (now - lastTime) / 1000)); lastTime = now;
        if (!ended) {
          curX += dir * (195 + Math.min(310, score * 12)) * df.speed * dt;
          if (curX < 18) { curX = 18; dir = 1; }
          if (curX + curW > VW - 18) { curX = VW - 18 - curW; dir = -1; }
          for (let i = scraps.length - 1; i >= 0; i--) {
            scraps[i].vy += 940 * dt; scraps[i].y += scraps[i].vy * dt;
            if (scraps[i].y > VH + 80) scraps.splice(i, 1);
          }
        }
        fx.step(dt); const sh = fx.shakeOffset();
        drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);
        const camOffset = Math.max(0, (stack.length - 10) * H);
        ctx.save(); ctx.translate(0, camOffset);
        stack.forEach((b, i) => {
          ctx.fillStyle = 'rgba(0,0,0,0.28)';
          ctx.beginPath(); ctx.roundRect(b.x + 3, VH - 76 - i * H, b.w, H - 3, 6); ctx.fill();
          ctx.fillStyle = b.color;
          ctx.beginPath(); ctx.roundRect(b.x, VH - 80 - i * H, b.w, H - 3, 6); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.28)';
          ctx.fillRect(b.x + 5, VH - 77 - i * H, Math.max(0, b.w - 10), 4);
        });
        if (!ended) {
          ctx.fillStyle = colors[stack.length % colors.length];
          ctx.beginPath(); ctx.roundRect(curX, VH - 80 - stack.length * H, curW, H - 3, 6); ctx.fill();
        }
        for (const s of scraps) { ctx.fillStyle = s.color; ctx.fillRect(s.x, s.y, s.w, H - 4); }
        ctx.restore(); fx.render(ctx); ctx.restore();
        rafId = requestAnimationFrame(loop);
      };
      rafId = requestAnimationFrame(loop);
      return () => { cancelAnimationFrame(rafId); canvas.removeEventListener('pointerdown', onP); window.removeEventListener('keydown', onK); window.removeEventListener('keydown', onKD); window.removeEventListener('keyup', onKU); window.removeEventListener('blur', onBlur); window.removeEventListener('resize', onResize); };
    }

    // ==================== 2. AIR HOCKEY (1P AI / 2P LOCAL) ====================
    if (game.engine === 'airHockey') {
      let px = VW / 2; let py = VH - 140;
      let ax = VW / 2; let ay = 140;
      let kx = VW / 2; let ky = VH / 2; let kvx = 185 * df.speed; let kvy = 250 * df.speed;
      let aiScore = 0; const goalW = 160;
      const resetPuck = (dir: number) => { kx = VW / 2; ky = VH / 2; kvx = (Math.random() - 0.5) * 220; kvy = dir * 240 * df.speed; };

      const activePtrs = new Map<number, { x: number; y: number }>();
      const onPD = (e: PointerEvent) => { soundEngine.unlock(); activePtrs.set(e.pointerId, toWorld(e.clientX, e.clientY)); };
      const onPM = (e: PointerEvent) => {
        if (activePtrs.has(e.pointerId) || e.pointerType === 'mouse') {
          const pt = toWorld(e.clientX, e.clientY);
          if (twoPlayer && pt.y < VH / 2) { ax = Math.max(44, Math.min(VW - 44, pt.x)); ay = Math.max(48, Math.min(VH / 2 - 34, pt.y)); }
          else { px = Math.max(44, Math.min(VW - 44, pt.x)); py = Math.max(VH / 2 + 34, Math.min(VH - 48, pt.y)); }
        }
      };
      const onPU = (e: PointerEvent) => activePtrs.delete(e.pointerId);
      canvas.addEventListener('pointerdown', onPD);
      canvas.addEventListener('pointermove', onPM);
      window.addEventListener('pointerup', onPU);

      const collideMallet = (mx: number, my: number, mR: number) => {
        const dx = kx - mx; const dy = ky - my; const d = Math.hypot(dx, dy);
        if (d < mR + 18 && d > 0.1) {
          const nx = dx / d; const ny = dy / d;
          kx = mx + nx * (mR + 18); ky = my + ny * (mR + 18);
          const spd = Math.min(720, Math.max(390 * df.speed, Math.hypot(kvx, kvy) * 1.16));
          kvx = nx * spd; kvy = ny * spd;
          soundEngine.billiardHit(0.75); fx.kickShake(3); fx.burst(kx, ky, '#E5C17B', 6, 150, 0);
        }
      };

      const loop = (now: number) => {
        const dt = Math.min(0.032, Math.max(0.001, (now - lastTime) / 1000)); lastTime = now;
        if (!ended) {
          if (!twoPlayer) {
            const tAx = Math.max(54, Math.min(VW - 54, ky < VH / 2 ? kx : VW / 2));
            ax += (tAx - ax) * Math.min(1, dt * 5.2 * df.ai);
            ay += ((ky < VH / 2 - 40 ? Math.min(270, ky - 40) : 120) - ay) * Math.min(1, dt * 4.5 * df.ai);
          }
          kx += kvx * dt; ky += kvy * dt; kvx *= 0.997; kvy *= 0.997;
          if (kx < 30) { kx = 30; kvx = Math.abs(kvx); soundEngine.clink(0.45); }
          if (kx > VW - 30) { kx = VW - 30; kvx = -Math.abs(kvx); soundEngine.clink(0.45); }
          const inGoal = Math.abs(kx - VW / 2) < goalW / 2;
          if (ky < 30) {
            if (inGoal) {
              setScore(score + 1); soundEngine.levelUp(); fx.kickShake(8); fx.burst(kx, 24, '#34D399', 18, 220, 60);
              if (score >= 5) finish(true, `فاز الأزرق ${score} - ${aiScore}`); else resetPuck(1);
            } else { ky = 30; kvy = Math.abs(kvy); }
          }
          if (ky > VH - 30) {
            if (inGoal) {
              aiScore++; soundEngine.explosion(0.5); fx.kickShake(8); fx.burst(kx, VH - 24, '#E05A47', 18, 220, 60);
              if (aiScore >= 5) finish(false, twoPlayer ? `فاز الأحمر ${aiScore} - ${score}` : `خسرت ${score} - ${aiScore}`); else resetPuck(-1);
            } else { ky = VH - 30; kvy = -Math.abs(kvy); }
          }
          collideMallet(px, py, 28);
          collideMallet(ax, ay, 28);
        }

        fx.step(dt); const sh = fx.shakeOffset();
        drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);
        ctx.fillStyle = getSurfacePattern(ctx, 'slate') ?? '#0E1F2A'; ctx.fillRect(10, 10, VW - 20, VH - 20);
        ctx.strokeStyle = 'rgba(56,189,248,0.28)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(12, VH / 2); ctx.lineTo(VW - 12, VH / 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(VW / 2, VH / 2, 72, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#E05A47'; ctx.fillRect(VW / 2 - goalW / 2, 10, goalW, 11);
        ctx.fillStyle = '#10B981'; ctx.fillRect(VW / 2 - goalW / 2, VH - 21, goalW, 11);
        ctx.font = '800 28px "Cairo", sans-serif'; ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(224,90,71,0.78)'; ctx.fillText(`${aiScore}`, VW / 2, VH / 2 - 28);
        ctx.fillStyle = 'rgba(16,185,129,0.88)'; ctx.fillText(`${score}`, VW / 2, VH / 2 + 42);
        drawGlossySphere(ctx, ax, ay, 28, '#E05A47', { rimColor: '#E5C17B' });
        drawGlossySphere(ctx, px, py, 28, '#38BDF8', { rimColor: '#E5C17B' });
        drawGlossySphere(ctx, kx, ky, 18, '#F4EFE6');
        fx.render(ctx); ctx.restore();
        rafId = requestAnimationFrame(loop);
      };
      rafId = requestAnimationFrame(loop);
      return () => { cancelAnimationFrame(rafId); canvas.removeEventListener('pointerdown', onPD); canvas.removeEventListener('pointermove', onPM); window.removeEventListener('pointerup', onPU); window.removeEventListener('keydown', onKD); window.removeEventListener('keyup', onKU); window.removeEventListener('blur', onBlur); window.removeEventListener('resize', onResize); };
    }

    // ==================== 3. DOODLE JUMP ====================
    if (game.engine === 'doodleJump') {
      let x = VW / 2; let y = 520; let vy = -560; let camY = 0; let maxH = 0;
      const platW = difficulty === 'pro' ? 72 : difficulty === 'hard' ? 82 : 94;
      const plats: Array<{ x: number; y: number; w: number; spring: boolean; mover: number }> = [];
      for (let i = 0; i < 14; i++) {
        plats.push({
          x: i === 0 ? VW / 2 - 55 : 30 + Math.random() * (VW - 150),
          y: 620 - i * 68, w: i === 0 ? 115 : platW,
          spring: i > 1 && Math.random() < 0.22,
          mover: difficulty !== 'normal' && i > 2 && Math.random() < 0.28 ? (Math.random() > 0.5 ? 1 : -1) * 75 * df.speed : 0,
        });
      }
      const onPM = (e: PointerEvent) => { if (e.buttons > 0 || e.pointerType !== 'mouse') x = toWorld(e.clientX, e.clientY).x; };
      canvas.addEventListener('pointermove', onPM); canvas.addEventListener('pointerdown', onPM);

      const loop = (now: number) => {
        const dt = Math.min(0.035, Math.max(0.001, (now - lastTime) / 1000)); lastTime = now;
        if (!ended) {
          if (keys.left) x -= 380 * dt; if (keys.right) x += 380 * dt;
          if (x < 10) x = VW - 10; if (x > VW - 10) x = 10;
          vy += 1160 * dt; y += vy * dt;

          for (const p of plats) {
            if (p.mover !== 0) {
              p.x += p.mover * dt;
              if (p.x < 16 || p.x + p.w > VW - 16) p.mover = -p.mover;
            }
          }
          if (vy > 0) {
            for (const p of plats) {
              if (y + 16 >= p.y && y + 16 <= p.y + 18 && x >= p.x - 10 && x <= p.x + p.w + 10) {
                vy = p.spring ? -860 : -575;
                soundEngine.gate(p.spring);
                if (p.spring) fx.burst(x, p.y, '#E5C17B', 10, 180, 120);
                break;
              }
            }
          }
          if (y < camY + 260) camY = y - 260;
          const hVal = Math.max(0, Math.floor((620 - y) / 10));
          if (hVal > maxH) { maxH = hVal; setScore(maxH); }
          for (const p of plats) {
            if (p.y > camY + VH + 30) {
              p.y = camY - 25 - Math.random() * 40; p.x = 30 + Math.random() * (VW - 150); p.w = platW;
              p.spring = Math.random() < 0.2;
              p.mover = difficulty !== 'normal' && Math.random() < 0.32 ? (Math.random() > 0.5 ? 1 : -1) * 80 * df.speed : 0;
            }
          }
          if (y > camY + VH + 40) finish(false, `وصلت إلى ارتفاع ${maxH}`);
        }
        drawArenaFrame(ctx, vp, VW, VH);
        ctx.save(); ctx.translate(0, -camY);
        for (const p of plats) {
          ctx.fillStyle = p.spring ? '#E5C17B' : p.mover !== 0 ? '#38BDF8' : '#10B981';
          ctx.beginPath(); ctx.roundRect(p.x, p.y, p.w, 12, 6); ctx.fill();
        }
        drawGlossySphere(ctx, x, y, 16, '#F4EFE6');
        ctx.restore(); ctx.restore();
        rafId = requestAnimationFrame(loop);
      };
      rafId = requestAnimationFrame(loop);
      return () => { cancelAnimationFrame(rafId); canvas.removeEventListener('pointermove', onPM); canvas.removeEventListener('pointerdown', onPM); window.removeEventListener('keydown', onKD); window.removeEventListener('keyup', onKU); window.removeEventListener('blur', onBlur); window.removeEventListener('resize', onResize); };
    }

    // ==================== 4. ROCKET LANDER ====================
    let x = VW / 2; let y = 90; let vx = (Math.random() - 0.5) * 110 * df.speed; let vy = 22; let fuel = 100; let thrusting = false;
    const padW = difficulty === 'pro' ? 86 : difficulty === 'hard' ? 100 : 120;
    const padX = 110 + Math.random() * (VW - 220 - padW);
    const maxSafeVy = difficulty === 'pro' ? 105 : difficulty === 'hard' ? 122 : 140;
    const onPD = () => { soundEngine.unlock(); thrusting = true; };
    const onPU = () => { thrusting = false; };
    canvas.addEventListener('pointerdown', onPD);
    window.addEventListener('pointerup', onPU);

    const loop = (now: number) => {
      const dt = Math.min(0.035, Math.max(0.001, (now - lastTime) / 1000)); lastTime = now;
      if (!ended) {
        const thrust = (thrusting || keys.up) && fuel > 0;
        if (thrust) { vy -= 360 * dt; fuel = Math.max(0, fuel - 25 * df.speed * dt); }
        if (keys.left && fuel > 0) { vx -= 195 * dt; fuel = Math.max(0, fuel - 6 * dt); }
        if (keys.right && fuel > 0) { vx += 195 * dt; fuel = Math.max(0, fuel - 6 * dt); }
        vy += 175 * df.speed * dt; x += vx * dt; y += vy * dt;
        if (x < 30) { x = 30; vx = Math.abs(vx) * 0.5; }
        if (x > VW - 30) { x = VW - 30; vx = -Math.abs(vx) * 0.5; }
        setScore(Math.round(fuel));
        if (y + 22 >= VH - 68) {
          const onPad = x >= padX && x <= padX + padW;
          const soft = vy < maxSafeVy;
          if (onPad && soft) { fx.burst(x, y + 18, '#E5C17B', 18, 220, 80); finish(true, `هبوط مثالي! الوقود المتبقي ${Math.round(fuel)}%`); }
          else { fx.kickShake(12); soundEngine.explosion(0.8); fx.burst(x, y, '#E05A47', 22, 260, 120); finish(false, !onPad ? 'هبطت خارج المنصة الذهبية' : `سرعة عالية (${Math.round(vy)} / الحد ${maxSafeVy})`); }
        }
      }
      fx.step(dt); const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(36, 30, 140, 10);
      ctx.fillStyle = fuel < 25 ? '#E05A47' : '#E5C17B'; ctx.fillRect(36, 30, 1.4 * fuel, 10);
      ctx.font = '800 13px "Cairo", sans-serif'; ctx.textAlign = 'right'; ctx.fillStyle = vy < maxSafeVy ? '#10B981' : '#E05A47';
      ctx.fillText(`السرعة: ${Math.round(vy)} (آمن < ${maxSafeVy})`, VW - 30, 39);
      ctx.fillStyle = getSurfacePattern(ctx, 'slate') ?? '#1D3545'; ctx.fillRect(10, VH - 68, VW - 20, 58);
      ctx.fillStyle = '#E5C17B'; ctx.fillRect(padX, VH - 72, padW, 10);
      if ((thrusting || keys.up) && fuel > 0 && !ended) {
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath(); ctx.moveTo(x - 8, y + 18); ctx.lineTo(x + 8, y + 18); ctx.lineTo(x, y + 40 + Math.random() * 14); ctx.fill();
      }
      ctx.fillStyle = '#F4EFE6';
      ctx.beginPath(); ctx.moveTo(x, y - 24); ctx.lineTo(x - 16, y + 18); ctx.lineTo(x + 16, y + 18); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#38BDF8'; ctx.beginPath(); ctx.arc(x, y - 4, 5, 0, Math.PI * 2); ctx.fill();
      fx.render(ctx); ctx.restore();
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(rafId); canvas.removeEventListener('pointerdown', onPD); window.removeEventListener('pointerup', onPU); window.removeEventListener('keydown', onKD); window.removeEventListener('keyup', onKU); window.removeEventListener('blur', onBlur); window.removeEventListener('resize', onResize); };
  }, [game, resetSignal, difficulty, twoPlayer]);

  return (
    <div className="flex h-full w-full flex-col touch-none select-none">
      {game.engine === 'airHockey' && (
        <div className="flex shrink-0 items-center justify-center border-b border-[#E5C17B]/12 bg-[#081219]/85 py-1.5">
          <div className="flex items-center gap-1 rounded-xl border border-[#E5C17B]/25 bg-[#0B161E] p-1">
            <button type="button" onClick={() => setTwoPlayer(false)} className={`rounded-lg px-3 py-1 text-[11px] font-bold ${!twoPlayer ? 'bg-[#E5C17B] text-[#0B161E]' : 'text-[#F4EFE6]/70'}`}>ضد الجهاز</button>
            <button type="button" onClick={() => setTwoPlayer(true)} className={`rounded-lg px-3 py-1 text-[11px] font-bold ${twoPlayer ? 'bg-[#E5C17B] text-[#0B161E]' : 'text-[#F4EFE6]/70'}`}>لاعبان (2P)</button>
          </div>
        </div>
      )}
      <div className="relative min-h-0 w-full flex-1 overflow-hidden">
        <canvas ref={canvasRef} className="block h-full w-full" />
      </div>
    </div>
  );
};
