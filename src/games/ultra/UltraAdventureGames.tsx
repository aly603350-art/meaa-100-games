import React, { useEffect, useRef } from 'react';
import { Flame, Shield, Zap } from 'lucide-react';
import { diffFactor, drawArenaFrame, fitViewport, JuiceFX } from '../../game/realEngine';
import { soundEngine } from '../../game/sound';
import { GameRuntimeProps } from '../../hub/types';

// ================= #27 ALIEN INVASION (UFO CYBERPUNK DEFENSE) =================
const AlienInvasionGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const empRef = useRef(false);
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
    let px = VW / 2, tx = VW / 2, hp = 4, score = 0, fireT = 0, spawnT = 0.65, empCool = 0, ended = false;
    const ufos: Array<{ x: number; y: number; vx: number; vy: number; hp: number; boss?: boolean; fireT: number }> = [];
    const shots: Array<{ x: number; y: number; vy: number; enemy?: boolean }> = [];

    const onP = (e: PointerEvent) => {
      soundEngine.unlock();
      const r = canvas.getBoundingClientRect();
      tx = Math.max(42, Math.min(VW - 42, (e.clientX - r.left - vp.ox) / vp.scale));
    };
    canvas.addEventListener('pointerdown', onP); canvas.addEventListener('pointermove', onP);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!ended) {
        px += (tx - px) * Math.min(1, dt * 11);
        empCool = Math.max(0, empCool - dt);
        fireT -= dt;
        if (fireT <= 0) {
          fireT = 0.14;
          shots.push({ x: px - 10, y: VH - 102, vy: -780 }, { x: px + 10, y: VH - 102, vy: -780 });
        }
        if (empRef.current) {
          empRef.current = false;
          if (empCool <= 0) {
            empCool = 8; fx.ring(px, VH - 90, 560, '#A78BFA'); fx.kickShake(14); soundEngine.explosion(0.9);
            for (const s of shots) if (s.enemy) s.y = VH + 99;
            for (const u of ufos) { u.hp -= 3; fx.burst(u.x, u.y, '#A78BFA', 12, 220, 0); }
          }
        }
        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = Math.max(0.65, 1.25 / df.speed);
          const boss = Math.random() < 0.14;
          ufos.push({ x: 65 + Math.random() * (VW - 130), y: -50, vx: (Math.random() > 0.5 ? 1 : -1) * 75 * df.speed, vy: (boss ? 42 : 85) * df.speed, hp: boss ? 10 : 2, boss, fireT: 1.0 });
        }
        for (let i = ufos.length - 1; i >= 0; i--) {
          const u = ufos[i];
          u.x += u.vx * dt; u.y += u.vy * dt;
          if (u.x < 50 || u.x > VW - 50) u.vx *= -1;
          u.fireT -= dt;
          if (u.fireT <= 0 && u.y > 20) {
            u.fireT = (u.boss ? 0.95 : 1.7) / df.ai;
            shots.push({ x: u.x, y: u.y + 18, vy: 320 * df.speed, enemy: true });
          }
          if (u.hp <= 0) {
            score += u.boss ? 180 : 50; fx.burst(u.x, u.y, '#10B981', 18, 250, 0); soundEngine.explosion(0.65); ufos.splice(i, 1);
          } else if (u.y > VH + 40) ufos.splice(i, 1);
        }
        for (let i = shots.length - 1; i >= 0; i--) {
          const s = shots[i]; s.y += s.vy * dt;
          if (s.y < -30 || s.y > VH + 30) { shots.splice(i, 1); continue; }
          if (s.enemy) {
            if (Math.hypot(s.x - px, s.y - (VH - 82)) < 24) {
              hp -= 1; fx.kickShake(10); soundEngine.explosion(0.6); shots.splice(i, 1);
              if (hp <= 0) { ended = true; soundEngine.gameOver(); onFinishRef.current({ won: score >= 700, score: Math.round(score), subtitle: 'سيطرت السفن الفضائية!' }); }
            }
          } else {
            for (const u of ufos) {
              if (Math.hypot(s.x - u.x, s.y - u.y) < (u.boss ? 42 : 28)) {
                u.hp -= 1; fx.burst(s.x, s.y, '#A78BFA', 4, 120, 0); shots.splice(i, 1); break;
              }
            }
          }
        }
        fx.step(dt); onScoreRef.current(Math.round(score));
      }

      const shk = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shk.x, shk.y);
      const bg = ctx.createLinearGradient(0, 0, 0, VH);
      bg.addColorStop(0, '#090A1F'); bg.addColorStop(1, '#231942');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, VW, VH);

      // Cyberpunk city silhouette
      ctx.fillStyle = '#0F172A';
      for (let x = 0; x < VW; x += 54) ctx.fillRect(x, VH - 90 - ((x * 7) % 65), 48, 160);

      for (const u of ufos) {
        ctx.fillStyle = u.boss ? 'rgba(167,139,250,0.22)' : 'rgba(16,185,129,0.2)';
        ctx.beginPath(); ctx.moveTo(u.x - 16, u.y); ctx.lineTo(u.x - 36, u.y + 80); ctx.lineTo(u.x + 36, u.y + 80); ctx.lineTo(u.x + 16, u.y); ctx.fill();
        ctx.fillStyle = u.boss ? '#7C3AED' : '#475569'; ctx.beginPath(); ctx.ellipse(u.x, u.y, u.boss ? 46 : 28, u.boss ? 18 : 12, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#10B981'; ctx.beginPath(); ctx.ellipse(u.x, u.y - 6, u.boss ? 22 : 12, 10, 0, 0, Math.PI * 2); ctx.fill();
      }
      for (const s of shots) { ctx.fillStyle = s.enemy ? '#10B981' : '#38BDF8'; ctx.fillRect(s.x - 2.5, s.y - 10, 5, 18); }

      // Defense plasma turret
      ctx.fillStyle = '#1E293B'; ctx.beginPath(); ctx.roundRect(px - 26, VH - 96, 52, 28, 10); ctx.fill();
      ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = '#38BDF8'; ctx.fillRect(px - 14, VH - 110, 7, 18); ctx.fillRect(px + 7, VH - 110, 7, 18);

      fx.render(ctx);
      ctx.fillStyle = 'rgba(8,17,24,0.8)'; ctx.beginPath(); ctx.roundRect(16, 16, 128, 34, 10); ctx.fill();
      for (let i = 0; i < 4; i++) { ctx.fillStyle = i < hp ? '#A78BFA' : 'rgba(255,255,255,0.16)'; ctx.beginPath(); ctx.arc(36 + i * 28, 33, 8, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onP); canvas.removeEventListener('pointermove', onP); };
  }, [resetSignal, difficulty]);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#07111A]">
      <div className="relative min-h-0 flex-1"><canvas ref={canvasRef} className="block h-full w-full touch-none" /></div>
      <div className="flex shrink-0 items-center justify-center border-t border-[#E5C17B]/20 bg-[#081219] px-3 py-2">
        <button type="button" onClick={() => { soundEngine.unlock(); empRef.current = true; }} className="inline-flex h-11 w-full max-w-[240px] items-center justify-center gap-2 rounded-xl border border-[#A78BFA]/60 bg-[#2A1B4A] text-xs font-extrabold text-[#DDD6FE] active:scale-95">
          <Zap className="h-4 w-4 text-[#A78BFA]" /><span>موجة EMP كهرومغناطيسية</span>
        </button>
      </div>
    </div>
  );
};

// ================= #30 SPACE ASTEROID STORM =================
const SpaceAsteroidGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const shieldRef = useRef(false);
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
    let px = VW / 2, tx = VW / 2, shieldT = 0, hp = 3, score = 0, fireT = 0, spawnT = 0.55, ended = false;
    const rocks: Array<{ x: number; y: number; vx: number; vy: number; r: number; hp: number; rot: number; gem?: boolean }> = [];
    const lasers: Array<{ x: number; y: number; vy: number }> = [];
    const stars = Array.from({ length: 42 }, () => ({ x: Math.random() * VW, y: Math.random() * VH, s: 1 + Math.random() * 2 }));

    const onP = (e: PointerEvent) => {
      soundEngine.unlock();
      const r = canvas.getBoundingClientRect();
      tx = Math.max(36, Math.min(VW - 36, (e.clientX - r.left - vp.ox) / vp.scale));
    };
    canvas.addEventListener('pointerdown', onP); canvas.addEventListener('pointermove', onP);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      for (const st of stars) { st.y += (80 + st.s * 50) * dt; if (st.y > VH) { st.y = 0; st.x = Math.random() * VW; } }
      if (!ended) {
        px += (tx - px) * Math.min(1, dt * 11);
        shieldT = Math.max(0, shieldT - dt);
        if (shieldRef.current) { shieldRef.current = false; shieldT = 2.0; soundEngine.bowRelease(); fx.ring(px, VH - 105, 58, '#38BDF8'); }
        fireT -= dt;
        if (fireT <= 0) { fireT = 0.14; lasers.push({ x: px, y: VH - 135, vy: -820 }); }
        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = Math.max(0.42, 0.85 / df.speed);
          const gem = Math.random() < 0.22;
          const rad = gem ? 14 : 20 + Math.random() * 24;
          rocks.push({ x: 40 + Math.random() * (VW - 80), y: -rad, vx: (Math.random() - 0.5) * 70, vy: (140 + Math.random() * 110) * df.speed, r: rad, hp: rad > 32 ? 3 : 1, rot: 0, gem });
        }
        for (let i = lasers.length - 1; i >= 0; i--) {
          const l = lasers[i]; l.y += l.vy * dt;
          if (l.y < -20) { lasers.splice(i, 1); continue; }
          for (let j = rocks.length - 1; j >= 0; j--) {
            const rk = rocks[j];
            if (!rk.gem && Math.hypot(l.x - rk.x, l.y - rk.y) < rk.r + 6) {
              rk.hp -= 1; fx.burst(l.x, l.y, '#F59E0B', 6, 150, 0);
              if (rk.hp <= 0) {
                score += Math.round(rk.r); fx.burst(rk.x, rk.y, '#94A3B8', 14, 240, 0); soundEngine.explosion(0.5);
                if (rk.r > 32) {
                  rocks.push({ x: rk.x - 16, y: rk.y, vx: -95, vy: rk.vy * 1.1, r: 16, hp: 1, rot: 0 }, { x: rk.x + 16, y: rk.y, vx: 95, vy: rk.vy * 1.1, r: 16, hp: 1, rot: 0 });
                }
                rocks.splice(j, 1);
              }
              lasers.splice(i, 1); break;
            }
          }
        }
        for (let j = rocks.length - 1; j >= 0; j--) {
          const rk = rocks[j]; rk.x += rk.vx * dt; rk.y += rk.vy * dt; rk.rot += dt * 1.8;
          if (rk.y > VH + 60) { rocks.splice(j, 1); continue; }
          const d = Math.hypot(rk.x - px, rk.y - (VH - 105));
          if (rk.gem && d < 36) {
            score += 55; fx.text(rk.x, rk.y - 16, 'بلورة +55', '#38BDF8', 18); soundEngine.catchBall(3, 4); rocks.splice(j, 1);
          } else if (!rk.gem && d < rk.r + 18) {
            if (shieldT > 0) { score += 35; fx.burst(rk.x, rk.y, '#38BDF8', 12, 220, 0); rocks.splice(j, 1); }
            else {
              hp -= 1; fx.kickShake(14); fx.burst(px, VH - 105, '#EF4444', 18, 260, 0); soundEngine.explosion(0.8); rocks.splice(j, 1);
              if (hp <= 0) { ended = true; soundEngine.gameOver(); onFinishRef.current({ won: score >= 600, score: Math.round(score), subtitle: 'تحطمت السفينة وسط النيازك' }); }
            }
          }
        }
        fx.step(dt); onScoreRef.current(Math.round(score));
      }

      const shk = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shk.x, shk.y);
      ctx.fillStyle = '#060914'; ctx.fillRect(0, 0, VW, VH);
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      for (const st of stars) ctx.fillRect(st.x, st.y, st.s, st.s);

      for (const rk of rocks) {
        if (rk.gem) {
          ctx.fillStyle = '#38BDF8'; ctx.beginPath(); ctx.moveTo(rk.x, rk.y - 14); ctx.lineTo(rk.x + 12, rk.y); ctx.lineTo(rk.x, rk.y + 14); ctx.lineTo(rk.x - 12, rk.y); ctx.closePath(); ctx.fill();
        } else {
          ctx.save(); ctx.translate(rk.x, rk.y); ctx.rotate(rk.rot);
          ctx.fillStyle = '#64748B'; ctx.beginPath(); ctx.arc(0, 0, rk.r, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#475569'; ctx.beginPath(); ctx.arc(-rk.r * 0.25, -rk.r * 0.2, rk.r * 0.38, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
      }
      ctx.fillStyle = '#38BDF8'; for (const l of lasers) ctx.fillRect(l.x - 2.5, l.y - 12, 5, 22);

      ctx.save(); ctx.translate(px, VH - 105);
      if (shieldT > 0) { ctx.strokeStyle = 'rgba(56,189,248,0.85)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 38, 0, Math.PI * 2); ctx.stroke(); }
      ctx.fillStyle = '#F8FAFC'; ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(24, 22); ctx.lineTo(0, 12); ctx.lineTo(-24, 22); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#E5C17B'; ctx.beginPath(); ctx.arc(0, -4, 7, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      fx.render(ctx);
      ctx.fillStyle = 'rgba(8,17,24,0.8)'; ctx.beginPath(); ctx.roundRect(16, 16, 106, 34, 10); ctx.fill();
      for (let i = 0; i < 3; i++) { ctx.fillStyle = i < hp ? '#38BDF8' : 'rgba(255,255,255,0.16)'; ctx.beginPath(); ctx.arc(38 + i * 28, 33, 8, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onP); canvas.removeEventListener('pointermove', onP); };
  }, [resetSignal, difficulty]);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#07111A]">
      <div className="relative min-h-0 flex-1"><canvas ref={canvasRef} className="block h-full w-full touch-none" /></div>
      <div className="flex shrink-0 items-center justify-center border-t border-[#E5C17B]/20 bg-[#081219] px-3 py-2">
        <button type="button" onClick={() => { soundEngine.unlock(); shieldRef.current = true; }} className="inline-flex h-11 w-full max-w-[240px] items-center justify-center gap-2 rounded-xl border border-[#38BDF8]/55 bg-[#0C2E42] text-xs font-extrabold text-[#BAE6FD] active:scale-95">
          <Shield className="h-4 w-4 text-[#38BDF8]" /><span>تفعيل الدرع الكمي</span>
        </button>
      </div>
    </div>
  );
};

// ================= #31 SHARK HUNT (OCEAN PREDATOR) =================
const SharkHuntGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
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

    const df = diffFactor(difficulty);
    const fx = new JuiceFX();
    let sx = VW / 2, sy = VH / 2, tx = sx, ty = sy, ang = 0, hp = 3, score = 0, spawnT = 0.55, ended = false;
    const items: Array<{ x: number; y: number; vx: number; kind: 'fish' | 'gold' | 'mine' }> = [];

    const onP = (e: PointerEvent) => {
      soundEngine.unlock();
      const r = canvas.getBoundingClientRect();
      tx = Math.max(40, Math.min(VW - 40, (e.clientX - r.left - vp.ox) / vp.scale));
      ty = Math.max(80, Math.min(VH - 60, (e.clientY - r.top - vp.oy) / vp.scale));
    };
    canvas.addEventListener('pointerdown', onP); canvas.addEventListener('pointermove', onP);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!ended) {
        const dx = tx - sx, dy = ty - sy;
        if (Math.hypot(dx, dy) > 8) ang = Math.atan2(dy, dx);
        sx += dx * Math.min(1, dt * 6); sy += dy * Math.min(1, dt * 6);
        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = Math.max(0.45, 0.9 / df.speed);
          const left = Math.random() > 0.5;
          const r = Math.random();
          items.push({ x: left ? -25 : VW + 25, y: 100 + Math.random() * (VH - 180), vx: (left ? 1 : -1) * (85 + Math.random() * 85) * df.speed, kind: r < 0.25 ? 'gold' : r < 0.72 ? 'fish' : 'mine' });
        }
        for (let i = items.length - 1; i >= 0; i--) {
          const it = items[i]; it.x += it.vx * dt;
          if (it.x < -60 || it.x > VW + 60) { items.splice(i, 1); continue; }
          if (Math.hypot(it.x - sx, it.y - sy) < (it.kind === 'mine' ? 32 : 38)) {
            if (it.kind === 'mine') {
              hp -= 1; fx.kickShake(14); fx.burst(it.x, it.y, '#EF4444', 18, 250, 0); soundEngine.explosion(0.8); items.splice(i, 1);
              if (hp <= 0) { ended = true; soundEngine.gameOver(); onFinishRef.current({ won: score >= 500, score: Math.round(score), subtitle: 'انفجر لغم بحري!' }); }
            } else {
              const pts = it.kind === 'gold' ? 60 : 25;
              score += pts; fx.burst(it.x, it.y, it.kind === 'gold' ? '#FDE047' : '#38BDF8', 8, 160, 0); fx.text(it.x, it.y - 16, `+${pts}`, it.kind === 'gold' ? '#FDE047' : '#E0F2FE', 18); soundEngine.catchBall(it.kind === 'gold' ? 3 : 1, 3); items.splice(i, 1);
            }
          }
        }
        fx.step(dt); onScoreRef.current(Math.round(score));
      }

      const shk = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shk.x, shk.y);
      const sea = ctx.createLinearGradient(0, 0, 0, VH);
      sea.addColorStop(0, '#0284C7'); sea.addColorStop(1, '#082F49');
      ctx.fillStyle = sea; ctx.fillRect(0, 0, VW, VH);

      for (const it of items) {
        if (it.kind === 'mine') {
          ctx.fillStyle = '#1E293B'; ctx.beginPath(); ctx.arc(it.x, it.y, 18, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#EF4444'; ctx.beginPath(); ctx.arc(it.x, it.y, 6, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.fillStyle = it.kind === 'gold' ? '#FDE047' : '#F472B6';
          ctx.beginPath(); ctx.ellipse(it.x, it.y, 16, 10, 0, 0, Math.PI * 2); ctx.fill();
        }
      }

      // Swimming great white shark
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(ang);
      const wag = Math.sin(now * 0.015) * 8;
      ctx.fillStyle = '#64748B';
      ctx.beginPath(); ctx.moveTo(32, 0); ctx.quadraticCurveTo(0, -18, -34, wag); ctx.lineTo(-46, wag - 14); ctx.lineTo(-36, wag); ctx.lineTo(-46, wag + 14); ctx.lineTo(-34, wag); ctx.quadraticCurveTo(0, 18, 32, 0); ctx.fill();
      ctx.fillStyle = '#F8FAFC'; ctx.beginPath(); ctx.ellipse(8, 0, 12, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      fx.render(ctx);
      ctx.fillStyle = 'rgba(8,17,24,0.8)'; ctx.beginPath(); ctx.roundRect(16, 16, 106, 34, 10); ctx.fill();
      for (let i = 0; i < 3; i++) { ctx.fillStyle = i < hp ? '#F472B6' : 'rgba(255,255,255,0.16)'; ctx.beginPath(); ctx.arc(38 + i * 28, 33, 8, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onP); canvas.removeEventListener('pointermove', onP); };
  }, [resetSignal, difficulty]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#07111A]" />;
};

// ================= #32 DRAGON FLIGHT (VOLCANIC SKY) =================
const DragonFlightGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fireRef = useRef(false);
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

    const df = diffFactor(difficulty);
    const fx = new JuiceFX();
    let dy = VH / 2, ty = VH / 2, hp = 3, score = 0, spawnT = 0.7, ended = false;
    const fires: Array<{ x: number; y: number }> = [];
    const foes: Array<{ x: number; y: number; kind: 'rock' | 'drake' | 'ring'; taken?: boolean }> = [];

    const onP = (e: PointerEvent) => {
      soundEngine.unlock();
      const r = canvas.getBoundingClientRect();
      ty = Math.max(70, Math.min(VH - 70, (e.clientY - r.top - vp.oy) / vp.scale));
      if (e.type === 'pointerdown') fireRef.current = true;
    };
    canvas.addEventListener('pointerdown', onP); canvas.addEventListener('pointermove', onP);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!ended) {
        dy += (ty - dy) * Math.min(1, dt * 8);
        score += dt * 18;
        if (fireRef.current) { fireRef.current = false; fires.push({ x: 155, y: dy }); soundEngine.bowRelease(); }
        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = Math.max(0.6, 1.1 / df.speed);
          const r = Math.random();
          foes.push({ x: VW + 40, y: 90 + Math.random() * (VH - 180), kind: r < 0.28 ? 'ring' : r < 0.65 ? 'drake' : 'rock' });
        }
        for (let i = fires.length - 1; i >= 0; i--) {
          const f = fires[i]; f.x += 580 * dt;
          if (f.x > VW + 30) { fires.splice(i, 1); continue; }
          for (let j = foes.length - 1; j >= 0; j--) {
            if (foes[j].kind === 'drake' && Math.hypot(f.x - foes[j].x, f.y - foes[j].y) < 34) {
              score += 55; fx.burst(foes[j].x, foes[j].y, '#F97316', 16, 240, 0); soundEngine.explosion(0.55); foes.splice(j, 1); fires.splice(i, 1); break;
            }
          }
        }
        for (let j = foes.length - 1; j >= 0; j--) {
          const e = foes[j]; e.x -= (240 + Math.min(140, score * 0.12)) * df.speed * dt;
          if (e.x < -50) { foes.splice(j, 1); continue; }
          if (e.taken) continue;
          if (Math.hypot(e.x - 115, e.y - dy) < 38) {
            e.taken = true;
            if (e.kind === 'ring') { score += 50; fx.text(e.x, e.y - 20, '+50', '#FDE047', 18); soundEngine.catchBall(3, 4); }
            else {
              hp -= 1; fx.kickShake(14); fx.burst(115, dy, '#EF4444', 18, 250, 0); soundEngine.explosion(0.75);
              if (hp <= 0) { ended = true; soundEngine.gameOver(); onFinishRef.current({ won: score >= 600, score: Math.round(score), subtitle: 'سقط التنين!' }); }
            }
          }
        }
        fx.step(dt); onScoreRef.current(Math.round(score));
      }

      const shk = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shk.x, shk.y);
      const sky = ctx.createLinearGradient(0, 0, 0, VH);
      sky.addColorStop(0, '#450A0A'); sky.addColorStop(1, '#9A3412');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, VW, VH);

      for (const e of foes) {
        if (e.taken) continue;
        if (e.kind === 'ring') { ctx.strokeStyle = '#FDE047'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(e.x, e.y, 26, 0, Math.PI * 2); ctx.stroke(); }
        else if (e.kind === 'drake') { ctx.fillStyle = '#38BDF8'; ctx.beginPath(); ctx.moveTo(e.x - 24, e.y); ctx.lineTo(e.x + 22, e.y - 22); ctx.lineTo(e.x + 14, e.y); ctx.lineTo(e.x + 22, e.y + 22); ctx.closePath(); ctx.fill(); }
        else { ctx.fillStyle = '#292524'; ctx.beginPath(); ctx.arc(e.x, e.y, 26, 0, Math.PI * 2); ctx.fill(); }
      }
      for (const f of fires) { ctx.fillStyle = '#FDE047'; ctx.beginPath(); ctx.arc(f.x, f.y, 10, 0, Math.PI * 2); ctx.fill(); }

      // Fire Dragon
      const flap = Math.sin(now * 0.015) * 18;
      ctx.fillStyle = '#DC2626';
      ctx.beginPath(); ctx.ellipse(115, dy, 34, 18, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#F97316';
      ctx.beginPath(); ctx.moveTo(110, dy - 6); ctx.lineTo(75, dy - 42 + flap); ctx.lineTo(95, dy); ctx.fill();
      ctx.fillStyle = '#FDE047'; ctx.beginPath(); ctx.arc(140, dy - 4, 5, 0, Math.PI * 2); ctx.fill();

      fx.render(ctx);
      ctx.fillStyle = 'rgba(8,17,24,0.8)'; ctx.beginPath(); ctx.roundRect(16, 16, 106, 34, 10); ctx.fill();
      for (let i = 0; i < 3; i++) { ctx.fillStyle = i < hp ? '#F97316' : 'rgba(255,255,255,0.16)'; ctx.beginPath(); ctx.arc(38 + i * 28, 33, 8, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onP); canvas.removeEventListener('pointermove', onP); };
  }, [resetSignal, difficulty]);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#07111A]">
      <div className="relative min-h-0 flex-1"><canvas ref={canvasRef} className="block h-full w-full touch-none" /></div>
      <div className="flex shrink-0 items-center justify-center border-t border-[#E5C17B]/20 bg-[#081219] px-3 py-2">
        <button type="button" onClick={() => { soundEngine.unlock(); fireRef.current = true; }} className="inline-flex h-11 w-full max-w-[240px] items-center justify-center gap-2 rounded-xl bg-[#F97316] text-xs font-extrabold text-white active:scale-95">
          <Flame className="h-4 w-4" /><span>نفث كرة نار</span>
        </button>
      </div>
    </div>
  );
};

// ================= #33 PARKOUR ROOFTOP RUN =================
const ParkourRunGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const jumpRef = useRef(false);
  const slideRef = useRef(false);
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

    const df = diffFactor(difficulty);
    const fx = new JuiceFX();
    const gy = VH - 140;
    let py = gy, vy = 0, jumps = 0, slideT = 0, score = 0, spawnT = 0.85, ended = false;
    const obs: Array<{ x: number; kind: 'ac' | 'sign' | 'coin'; hit?: boolean }> = [];

    const doJump = () => { if (jumps < 2) { vy = -650; jumps += 1; soundEngine.bowRelease(); } };
    const doSlide = () => { slideT = 0.55; soundEngine.tick(false); };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === ' ') { e.preventDefault(); doJump(); }
      if (e.key === 'ArrowDown') { e.preventDefault(); doSlide(); }
    };
    window.addEventListener('keydown', onKey);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!ended) {
        if (jumpRef.current) { jumpRef.current = false; doJump(); }
        if (slideRef.current) { slideRef.current = false; doSlide(); }
        const sp = (330 + Math.min(200, score * 0.14)) * df.speed;
        score += dt * 22;
        slideT = Math.max(0, slideT - dt);
        vy += 1700 * dt; py += vy * dt;
        if (py >= gy) { py = gy; vy = 0; jumps = 0; }
        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = Math.max(0.75, 1.3 / df.speed);
          const r = Math.random();
          obs.push({ x: VW + 60, kind: r < 0.35 ? 'coin' : r < 0.7 ? 'ac' : 'sign' });
        }
        for (let i = obs.length - 1; i >= 0; i--) {
          const o = obs[i]; o.x -= sp * dt;
          if (o.x < -70) { obs.splice(i, 1); continue; }
          if (o.hit) continue;
          const dx = Math.abs(o.x - 130);
          if (o.kind === 'coin' && dx < 38 && Math.abs((gy - 90) - (py - 30)) < 50) {
            o.hit = true; score += 40; fx.burst(o.x, gy - 90, '#E5C17B', 8, 160, 0); soundEngine.catchBall(2, 5);
          } else if (o.kind === 'ac' && dx < 32 && py > gy - 38) {
            ended = true; fx.kickShake(14); soundEngine.gameOver(); onFinishRef.current({ won: score >= 600, score: Math.round(score), subtitle: 'تعثر فوق السطح!' });
          } else if (o.kind === 'sign' && dx < 32 && slideT <= 0 && py > gy - 20) {
            ended = true; fx.kickShake(14); soundEngine.gameOver(); onFinishRef.current({ won: score >= 600, score: Math.round(score), subtitle: 'اصطدمت باللافتة!' });
          }
        }
        fx.step(dt); onScoreRef.current(Math.round(score));
      }

      const shk = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shk.x, shk.y);
      const sky = ctx.createLinearGradient(0, 0, 0, gy);
      sky.addColorStop(0, '#0F172A'); sky.addColorStop(1, '#EA580C');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, VW, gy);
      ctx.fillStyle = '#1E293B'; ctx.fillRect(0, gy, VW, VH - gy);
      ctx.fillStyle = '#E5C17B'; ctx.fillRect(0, gy, VW, 5);

      for (const o of obs) {
        if (o.hit) continue;
        if (o.kind === 'ac') { ctx.fillStyle = '#64748B'; ctx.fillRect(o.x - 22, gy - 44, 44, 44); }
        else if (o.kind === 'sign') { ctx.fillStyle = '#EF4444'; ctx.fillRect(o.x - 28, gy - 110, 56, 62); ctx.fillStyle = '#94A3B8'; ctx.fillRect(o.x - 4, gy - 48, 8, 48); }
        else { ctx.fillStyle = '#E5C17B'; ctx.beginPath(); ctx.arc(o.x, gy - 90, 12, 0, Math.PI * 2); ctx.fill(); }
      }

      // Parkour runner silhouette
      const h = slideT > 0 ? 32 : 68;
      ctx.fillStyle = '#F8FAFC'; ctx.beginPath(); ctx.roundRect(114, py - h, 32, h, 8); ctx.fill();
      ctx.fillStyle = '#38BDF8'; ctx.fillRect(116, py - h + 6, 28, 8);

      fx.render(ctx);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); window.removeEventListener('keydown', onKey); };
  }, [resetSignal, difficulty]);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#07111A]">
      <div className="relative min-h-0 flex-1"><canvas ref={canvasRef} className="block h-full w-full touch-none" /></div>
      <div className="grid shrink-0 grid-cols-2 gap-2 border-t border-[#E5C17B]/20 bg-[#081219] p-2">
        <button type="button" onClick={() => { soundEngine.unlock(); jumpRef.current = true; }} className="h-11 rounded-xl bg-[#E5C17B] text-xs font-extrabold text-[#0B161E] active:scale-95">قفز (مزدوج) ▲</button>
        <button type="button" onClick={() => { soundEngine.unlock(); slideRef.current = true; }} className="h-11 rounded-xl border border-[#38BDF8]/55 bg-[#0C2E42] text-xs font-extrabold text-[#BAE6FD] active:scale-95">انزلاق ▼</button>
      </div>
    </div>
  );
};

// ================= #34 PARACHUTE DROP (SKYDIVING RINGS) =================
const ParachuteDropGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chuteRef = useRef(false);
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
    let px = VW / 2, tx = VW / 2, chuteOpen = false, hp = 3, score = 0, spawnT = 0.6, ended = false;
    const items: Array<{ x: number; y: number; kind: 'ring' | 'bird' | 'storm'; taken?: boolean }> = [];

    const onP = (e: PointerEvent) => {
      soundEngine.unlock();
      const r = canvas.getBoundingClientRect();
      tx = Math.max(48, Math.min(VW - 48, (e.clientX - r.left - vp.ox) / vp.scale));
    };
    canvas.addEventListener('pointerdown', onP); canvas.addEventListener('pointermove', onP);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!ended) {
        if (chuteRef.current) { chuteRef.current = false; chuteOpen = !chuteOpen; soundEngine.bowRelease(); }
        const fall = chuteOpen ? 190 : 350;
        px += (tx - px) * Math.min(1, dt * (chuteOpen ? 5 : 9));
        score += dt * (chuteOpen ? 12 : 24);
        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = Math.max(0.5, 0.95 / df.speed);
          const r = Math.random();
          items.push({ x: 64 + Math.random() * (VW - 128), y: VH + 50, kind: r < 0.42 ? 'ring' : r < 0.72 ? 'bird' : 'storm' });
        }
        for (let i = items.length - 1; i >= 0; i--) {
          const it = items[i]; it.y -= fall * dt;
          if (it.y < -60) { items.splice(i, 1); continue; }
          if (it.taken) continue;
          if (Math.hypot(it.x - px, it.y - 210) < 38) {
            it.taken = true;
            if (it.kind === 'ring') { score += 55; fx.text(it.x, it.y, '+55', '#FDE047', 20); soundEngine.catchBall(3, 4); }
            else {
              hp -= 1; fx.kickShake(12); fx.burst(px, 210, '#EF4444', 16, 220, 0); soundEngine.explosion(0.6);
              if (hp <= 0) { ended = true; soundEngine.gameOver(); onFinishRef.current({ won: score >= 550, score: Math.round(score), subtitle: 'انتهى القفز المظلي' }); }
            }
          }
        }
        fx.step(dt); onScoreRef.current(Math.round(score));
      }

      const shk = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shk.x, shk.y);
      const sky = ctx.createLinearGradient(0, 0, 0, VH);
      sky.addColorStop(0, '#0284C7'); sky.addColorStop(1, '#BAE6FD');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, VW, VH);

      for (const it of items) {
        if (it.taken) continue;
        if (it.kind === 'ring') { ctx.strokeStyle = '#F59E0B'; ctx.lineWidth = 7; ctx.beginPath(); ctx.ellipse(it.x, it.y, 34, 14, 0, 0, Math.PI * 2); ctx.stroke(); }
        else if (it.kind === 'bird') { ctx.fillStyle = '#0F172A'; ctx.beginPath(); ctx.arc(it.x, it.y, 14, 0, Math.PI * 2); ctx.fill(); }
        else { ctx.fillStyle = '#475569'; ctx.beginPath(); ctx.ellipse(it.x, it.y, 38, 22, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#FDE047'; ctx.fillRect(it.x - 4, it.y + 8, 8, 18); }
      }

      // Skydiver
      if (chuteOpen) {
        ctx.fillStyle = '#E05A47'; ctx.beginPath(); ctx.arc(px, 165, 42, Math.PI, 0); ctx.fill();
        ctx.strokeStyle = '#FFF'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px - 36, 165); ctx.lineTo(px, 204); ctx.moveTo(px + 36, 165); ctx.lineTo(px, 204); ctx.stroke();
      }
      ctx.fillStyle = '#1E293B'; ctx.beginPath(); ctx.roundRect(px - 12, 198, 24, 30, 6); ctx.fill();
      ctx.fillStyle = '#FDE047'; ctx.beginPath(); ctx.arc(px, 194, 9, 0, Math.PI * 2); ctx.fill();

      fx.render(ctx);
      ctx.fillStyle = 'rgba(8,17,24,0.8)'; ctx.beginPath(); ctx.roundRect(16, 16, 106, 34, 10); ctx.fill();
      for (let i = 0; i < 3; i++) { ctx.fillStyle = i < hp ? '#EF4444' : 'rgba(255,255,255,0.22)'; ctx.beginPath(); ctx.arc(38 + i * 28, 33, 8, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onP); canvas.removeEventListener('pointermove', onP); };
  }, [resetSignal, difficulty]);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#07111A]">
      <div className="relative min-h-0 flex-1"><canvas ref={canvasRef} className="block h-full w-full touch-none" /></div>
      <div className="flex shrink-0 items-center justify-center border-t border-[#E5C17B]/20 bg-[#081219] px-3 py-2">
        <button type="button" onClick={() => { soundEngine.unlock(); chuteRef.current = true; }} className="h-11 w-full max-w-[240px] rounded-xl bg-[#E05A47] text-xs font-extrabold text-white active:scale-95">فتح / إغلاق المظلة</button>
      </div>
    </div>
  );
};

export const UltraAdventureGames: React.FC<GameRuntimeProps> = (props) => {
  switch (props.game.engine) {
    case 'alienInvasion': return <AlienInvasionGame {...props} />;
    case 'spaceAsteroid': return <SpaceAsteroidGame {...props} />;
    case 'sharkHunt': return <SharkHuntGame {...props} />;
    case 'dragonFlight': return <DragonFlightGame {...props} />;
    case 'parkourRun': return <ParkourRunGame {...props} />;
    case 'parachuteDrop':
    default: return <ParachuteDropGame {...props} />;
  }
};
