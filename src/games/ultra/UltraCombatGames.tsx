import React, { useEffect, useRef, useState } from 'react';
import { Crosshair, Shield, Sword, Zap } from 'lucide-react';
import { diffFactor, drawArenaFrame, fitViewport, JuiceFX } from '../../game/realEngine';
import { soundEngine } from '../../game/sound';
import { GameRuntimeProps } from '../../hub/types';

// ================= #9 SNIPER ELITE (TACTICAL SCOPE) =================
const SniperEliteGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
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
    const VW = 540, VH = 720;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const df = diffFactor(difficulty);
    const fx = new JuiceFX();
    let ax = VW / 2, ay = VH / 2, score = 0, timeLeft = 45, recoil = 0, ammo = 6, reloadT = 0, ended = false;
    const targets: Array<{ x: number; y: number; vx: number; r: number; kind: 'agent' | 'barrel' | 'hostage'; life: number }> = [];
    let spawnT = 0.4;

    const toArena = (cx: number, cy: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: (cx - r.left - vp.ox) / vp.scale, y: (cy - r.top - vp.oy) / vp.scale };
    };
    const onMove = (e: PointerEvent) => { const p = toArena(e.clientX, e.clientY); ax = p.x; ay = p.y; };
    const onDown = (e: PointerEvent) => { soundEngine.unlock(); const p = toArena(e.clientX, e.clientY); ax = p.x; ay = p.y; fireRef.current = true; };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!ended) {
        timeLeft -= dt;
        recoil = Math.max(0, recoil - dt * 4);
        if (reloadT > 0) { reloadT -= dt; if (reloadT <= 0) ammo = 6; }
        if (timeLeft <= 0) { ended = true; soundEngine.levelUp(); onFinishRef.current({ won: score >= 350, score: Math.round(score), subtitle: 'انتهت مهمة القناص' }); }

        spawnT -= dt;
        if (spawnT <= 0 && targets.length < 5) {
          spawnT = 0.85 / df.speed;
          const r = Math.random();
          targets.push({
            x: 60 + Math.random() * (VW - 120),
            y: 120 + Math.random() * (VH - 260),
            vx: (Math.random() > 0.5 ? 1 : -1) * (55 + Math.random() * 80) * df.speed,
            r: r < 0.25 ? 24 : 28,
            kind: r < 0.25 ? 'barrel' : r < 0.88 ? 'agent' : 'hostage',
            life: 4.5,
          });
        }

        for (let i = targets.length - 1; i >= 0; i--) {
          const t = targets[i];
          t.x += t.vx * dt; t.life -= dt;
          if (t.x < 50 || t.x > VW - 50) t.vx *= -1;
          if (t.life <= 0) targets.splice(i, 1);
        }

        if (fireRef.current) {
          fireRef.current = false;
          if (reloadT <= 0 && ammo > 0) {
            ammo -= 1; recoil = 1;
            if (ammo === 0) reloadT = 1.1;
            fx.kickShake(8); soundEngine.explosion(0.65);
            let hit = false;
            for (let i = targets.length - 1; i >= 0; i--) {
              const t = targets[i];
              if (Math.hypot(ax - t.x, ay - t.y) < t.r + 14) {
                hit = true;
                if (t.kind === 'barrel') {
                  targets.splice(i, 1);
                  fx.burst(t.x, t.y, '#F97316', 24, 300, 0); fx.ring(t.x, t.y, 120, '#FDE047');
                  score += 80; fx.text(t.x, t.y - 20, 'انفجار +80', '#FDE047', 20);
                  for (let j = targets.length - 1; j >= 0; j--) {
                    if (Math.hypot(targets[j].x - t.x, targets[j].y - t.y) < 120) { score += 50; targets.splice(j, 1); }
                  }
                  break;
                } else if (t.kind === 'hostage') {
                  score = Math.max(0, score - 60); fx.text(t.x, t.y - 20, 'خطأ -60!', '#EF4444', 20);
                } else {
                  const head = Math.abs(ay - (t.y - 10)) < 16;
                  const pts = head ? 100 : 50;
                  score += pts; fx.burst(t.x, t.y, head ? '#FDE047' : '#E05A47', 12, 220, 0);
                  fx.text(t.x, t.y - 24, head ? 'إصابة دقيقة +100' : '+50', head ? '#FDE047' : '#34D399', 18);
                }
                targets.splice(i, 1);
                break;
              }
            }
            if (!hit) fx.burst(ax, ay, '#CBD5E1', 5, 110, 0);
          }
        }
        fx.step(dt); onScoreRef.current(Math.round(score));
      }

      const shk = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shk.x, shk.y);
      ctx.fillStyle = '#B89B74'; ctx.fillRect(0, 0, VW, VH);
      ctx.fillStyle = '#8A6F4C'; ctx.fillRect(0, 220, VW, 26); ctx.fillRect(0, 440, VW, 26);

      for (const t of targets) {
        if (t.kind === 'barrel') {
          ctx.fillStyle = '#DC2626'; ctx.beginPath(); ctx.roundRect(t.x - 16, t.y - 22, 32, 44, 6); ctx.fill();
          ctx.strokeStyle = '#FDE047'; ctx.lineWidth = 2; ctx.stroke();
        } else {
          ctx.fillStyle = t.kind === 'hostage' ? '#38BDF8' : '#1E293B';
          ctx.beginPath(); ctx.roundRect(t.x - 14, t.y - 4, 28, 36, 8); ctx.fill();
          ctx.fillStyle = '#F1C27D'; ctx.beginPath(); ctx.arc(t.x, t.y - 14, 12, 0, Math.PI * 2); ctx.fill();
          if (t.kind === 'agent') { ctx.fillStyle = '#EF4444'; ctx.fillRect(t.x - 11, t.y - 22, 22, 6); }
        }
      }

      // Tactical scope crosshair
      const swayX = Math.sin(now * 0.004) * 3;
      const swayY = Math.cos(now * 0.003) * 3 - recoil * 18;
      ctx.strokeStyle = '#111827'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(ax + swayX, ay + swayY, 64, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(239,68,68,0.85)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(ax + swayX - 64, ay + swayY); ctx.lineTo(ax + swayX + 64, ay + swayY);
      ctx.moveTo(ax + swayX, ay + swayY - 64); ctx.lineTo(ax + swayX, ay + swayY + 64); ctx.stroke();
      ctx.fillStyle = '#EF4444'; ctx.beginPath(); ctx.arc(ax + swayX, ay + swayY, 3, 0, Math.PI * 2); ctx.fill();

      fx.render(ctx);
      ctx.fillStyle = 'rgba(8,17,24,0.8)'; ctx.beginPath(); ctx.roundRect(16, 16, 124, 34, 10); ctx.fill();
      ctx.fillStyle = '#E5C17B'; ctx.font = '800 16px "Cairo", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`الوقت: ${Math.max(0, Math.ceil(timeLeft))}ث`, 78, 38);
      ctx.fillStyle = 'rgba(8,17,24,0.8)'; ctx.beginPath(); ctx.roundRect(VW - 128, 16, 112, 34, 10); ctx.fill();
      ctx.fillStyle = reloadT > 0 ? '#E05A47' : '#34D399';
      ctx.fillText(reloadT > 0 ? 'تلقيم...' : `طلقات: ${ammo}/6`, VW - 72, 38);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointermove', onMove); canvas.removeEventListener('pointerdown', onDown); };
  }, [resetSignal, difficulty]);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#07111A]">
      <div className="relative min-h-0 flex-1"><canvas ref={canvasRef} className="block h-full w-full touch-none" /></div>
      <div className="flex shrink-0 items-center justify-center border-t border-[#E5C17B]/20 bg-[#081219] px-3 py-2">
        <button type="button" onClick={() => { soundEngine.unlock(); fireRef.current = true; }} className="inline-flex h-11 w-full max-w-[240px] items-center justify-center gap-2 rounded-xl bg-[#E05A47] text-xs font-extrabold text-white active:scale-95">
          <Crosshair className="h-4 w-4" /><span>إطلاق النار</span>
        </button>
      </div>
    </div>
  );
};

// ================= #14 MECH ARENA (STEEL MECH BATTLE) =================
const MechArenaGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const salvoRef = useRef(false);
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
    let px = VW / 2, py = VH / 2, tx = px, ty = py, aimAng = -Math.PI / 2, hp = 100, score = 0, fireT = 0, spawnT = 0.6, ended = false;
    const pillars = [{ x: 145, y: 215, r: 30 }, { x: VW - 145, y: 215, r: 30 }, { x: 145, y: VH - 215, r: 30 }, { x: VW - 145, y: VH - 215, r: 30 }];
    const drones: Array<{ x: number; y: number; hp: number; maxHp: number; boss?: boolean; sp: number }> = [];
    const shots: Array<{ x: number; y: number; vx: number; vy: number; rocket?: boolean }> = [];

    const toArena = (cx: number, cy: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: (cx - r.left - vp.ox) / vp.scale, y: (cy - r.top - vp.oy) / vp.scale };
    };
    let down = false;
    const onD = (e: PointerEvent) => { soundEngine.unlock(); down = true; const p = toArena(e.clientX, e.clientY); tx = Math.max(40, Math.min(VW - 40, p.x)); ty = Math.max(40, Math.min(VH - 40, p.y)); };
    const onM = (e: PointerEvent) => { if (!down) return; const p = toArena(e.clientX, e.clientY); tx = Math.max(40, Math.min(VW - 40, p.x)); ty = Math.max(40, Math.min(VH - 40, p.y)); };
    const onU = () => { down = false; };
    canvas.addEventListener('pointerdown', onD); window.addEventListener('pointermove', onM); window.addEventListener('pointerup', onU);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!ended) {
        px += (tx - px) * Math.min(1, dt * 6.5);
        py += (ty - py) * Math.min(1, dt * 6.5);
        for (const pl of pillars) {
          const dx = px - pl.x, dy = py - pl.y, d = Math.hypot(dx, dy);
          if (d < pl.r + 24 && d > 0.1) { px = pl.x + (dx / d) * (pl.r + 24); py = pl.y + (dy / d) * (pl.r + 24); }
        }
        // Auto-aim nearest drone in 360°
        let nearest: typeof drones[0] | null = null, bestD = 9999;
        for (const d of drones) { const dd = Math.hypot(d.x - px, d.y - py); if (dd < bestD) { bestD = dd; nearest = d; } }
        if (nearest) aimAng = Math.atan2(nearest.y - py, nearest.x - px);

        fireT -= dt;
        if (fireT <= 0 && nearest) {
          fireT = 0.2;
          shots.push({ x: px + Math.cos(aimAng) * 24, y: py + Math.sin(aimAng) * 24, vx: Math.cos(aimAng) * 680, vy: Math.sin(aimAng) * 680 });
        }
        if (salvoRef.current) {
          salvoRef.current = false; soundEngine.explosion(0.65); fx.kickShake(9); fx.ring(px, py, 160, '#F59E0B');
          for (let k = 0; k < 10; k++) {
            const a = (k / 10) * Math.PI * 2;
            shots.push({ x: px, y: py, vx: Math.cos(a) * 520, vy: Math.sin(a) * 520, rocket: true });
          }
        }
        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = Math.max(0.58, 1.3 / df.speed);
          const edge = Math.floor(Math.random() * 4);
          const sx = edge === 0 ? -24 : edge === 1 ? VW + 24 : Math.random() * VW;
          const sy = edge === 2 ? -24 : edge === 3 ? VH + 24 : Math.random() * VH;
          const boss = Math.random() < 0.16;
          drones.push({ x: sx, y: sy, hp: boss ? 8 : 2, maxHp: boss ? 8 : 2, boss, sp: (boss ? 68 : 112) * df.speed });
        }
        for (let i = shots.length - 1; i >= 0; i--) {
          const s = shots[i]; s.x += s.vx * dt; s.y += s.vy * dt;
          if (s.x < -30 || s.x > VW + 30 || s.y < -30 || s.y > VH + 30) { shots.splice(i, 1); continue; }
          let hit = false;
          for (let j = drones.length - 1; j >= 0; j--) {
            const d = drones[j];
            if (Math.hypot(s.x - d.x, s.y - d.y) < (d.boss ? 32 : 22)) {
              d.hp -= s.rocket ? 4 : 1; fx.burst(s.x, s.y, '#38BDF8', 4, 130, 0);
              if (d.hp <= 0) {
                score += d.boss ? 160 : 45; fx.burst(d.x, d.y, '#F97316', 18, 250, 0); fx.ring(d.x, d.y, d.boss ? 74 : 46, '#38BDF8'); soundEngine.explosion(0.6); drones.splice(j, 1);
              }
              hit = true; break;
            }
          }
          if (hit) shots.splice(i, 1);
        }
        for (let j = drones.length - 1; j >= 0; j--) {
          const d = drones[j];
          const a = Math.atan2(py - d.y, px - d.x);
          d.x += Math.cos(a) * d.sp * dt; d.y += Math.sin(a) * d.sp * dt;
          for (const pl of pillars) {
            const dx = d.x - pl.x, dy = d.y - pl.y, dist = Math.hypot(dx, dy);
            if (dist < pl.r + 18 && dist > 0.1) { d.x = pl.x + (dx / dist) * (pl.r + 18); d.y = pl.y + (dy / dist) * (pl.r + 18); }
          }
          if (Math.hypot(d.x - px, d.y - py) < 34) {
            hp -= d.boss ? 28 : 16; fx.kickShake(10); soundEngine.explosion(0.5); drones.splice(j, 1);
            if (hp <= 0) { ended = true; soundEngine.gameOver(); onFinishRef.current({ won: score >= 700, score: Math.round(score), subtitle: 'تعطل الآلي في الحصار' }); }
          }
        }
        fx.step(dt); onScoreRef.current(Math.round(score));
      }

      const shk = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shk.x, shk.y);
      ctx.fillStyle = '#0A1320'; ctx.fillRect(0, 0, VW, VH);
      ctx.strokeStyle = 'rgba(56,189,248,0.11)'; ctx.lineWidth = 1;
      for (let gx = 0; gx < VW; gx += 48) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, VH); ctx.stroke(); }
      for (let gy = 0; gy < VH; gy += 48) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(VW, gy); ctx.stroke(); }

      for (const pl of pillars) {
        ctx.fillStyle = '#1E293B'; ctx.beginPath(); ctx.arc(pl.x, pl.y, pl.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 3; ctx.stroke();
      }
      for (const d of drones) {
        ctx.fillStyle = d.boss ? '#991B1B' : '#334155';
        ctx.beginPath(); ctx.arc(d.x, d.y, d.boss ? 28 : 19, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = d.boss ? '#FDE047' : '#EF4444'; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.fillStyle = '#F87171'; ctx.beginPath(); ctx.arc(d.x, d.y, 6, 0, Math.PI * 2); ctx.fill();
      }
      for (const s of shots) { ctx.fillStyle = s.rocket ? '#F59E0B' : '#38BDF8'; ctx.beginPath(); ctx.arc(s.x, s.y, s.rocket ? 6 : 3.5, 0, Math.PI * 2); ctx.fill(); }

      ctx.save(); ctx.translate(px, py); ctx.rotate(aimAng);
      ctx.fillStyle = '#475569'; ctx.fillRect(0, -19, 26, 8); ctx.fillRect(0, 11, 26, 8);
      ctx.fillStyle = '#1E293B'; ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#E5C17B'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = '#38BDF8'; ctx.beginPath(); ctx.arc(4, 0, 7, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      fx.render(ctx);
      ctx.fillStyle = 'rgba(8,17,24,0.8)'; ctx.beginPath(); ctx.roundRect(16, 16, 146, 20, 8); ctx.fill();
      ctx.fillStyle = hp > 40 ? '#10B981' : '#EF4444'; ctx.beginPath(); ctx.roundRect(19, 19, 140 * Math.max(0, hp / 100), 14, 6); ctx.fill();
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onD); window.removeEventListener('pointermove', onM); window.removeEventListener('pointerup', onU); };
  }, [resetSignal, difficulty]);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#07111A]">
      <div className="relative min-h-0 flex-1"><canvas ref={canvasRef} className="block h-full w-full touch-none" /></div>
      <div className="flex shrink-0 items-center justify-center border-t border-[#E5C17B]/20 bg-[#081219] px-3 py-2">
        <button type="button" onClick={() => { soundEngine.unlock(); salvoRef.current = true; }} className="inline-flex h-11 w-full max-w-[240px] items-center justify-center gap-2 rounded-xl border border-[#F59E0B]/55 bg-[#3A220A] text-xs font-extrabold text-[#FDE68A] active:scale-95">
          <Zap className="h-4 w-4 text-[#F59E0B]" /><span>موجة صواريخ 360°</span>
        </button>
      </div>
    </div>
  );
};

// ================= #16 NINJA BLADE (MOONLIT ROOFTOP SLASH) =================
const NinjaBladeGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const slashRef = useRef<'L' | 'R' | null>(null);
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
    let facing: 'L' | 'R' = 'R', slashT = 0, hp = 3, score = 0, spawnT = 0.7, ended = false;
    const foes: Array<{ x: number; dir: 'L' | 'R'; sp: number; shuriken?: boolean }> = [];

    const onDown = (e: PointerEvent) => {
      soundEngine.unlock();
      const r = canvas.getBoundingClientRect();
      const px = (e.clientX - r.left - vp.ox) / vp.scale;
      slashRef.current = px < VW / 2 ? 'L' : 'R';
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a') slashRef.current = 'L';
      if (e.key === 'ArrowRight' || e.key === 'd') slashRef.current = 'R';
    };
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!ended) {
        slashT = Math.max(0, slashT - dt);
        if (slashRef.current) {
          const side = slashRef.current; slashRef.current = null;
          facing = side; slashT = 0.22; soundEngine.bowRelease();
          let hit = false;
          for (let i = foes.length - 1; i >= 0; i--) {
            const f = foes[i];
            if (f.dir === side && Math.abs(f.x - VW / 2) < 138) {
              score += f.shuriken ? 45 : 30;
              fx.burst(f.x, gy - 40, '#EF4444', 12, 240, 120);
              fx.text(f.x, gy - 82, f.shuriken ? 'صدّ!' : 'ضربة!', '#FDE047', 18);
              foes.splice(i, 1); hit = true; break;
            }
          }
          if (hit) fx.kickShake(6);
        }
        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = Math.max(0.45, 0.92 / df.speed);
          const dir: 'L' | 'R' = Math.random() > 0.5 ? 'R' : 'L';
          foes.push({ x: dir === 'L' ? -20 : VW + 20, dir, sp: (165 + Math.min(130, score * 0.14)) * df.speed, shuriken: Math.random() < 0.28 });
        }
        for (let i = foes.length - 1; i >= 0; i--) {
          const f = foes[i]; f.x += (f.dir === 'L' ? f.sp : -f.sp) * dt;
          if (Math.abs(f.x - VW / 2) < 28) {
            hp -= 1; fx.kickShake(14); fx.burst(VW / 2, gy - 40, '#EF4444', 18, 250, 0); soundEngine.explosion(0.6); foes.splice(i, 1);
            if (hp <= 0) { ended = true; soundEngine.gameOver(); onFinishRef.current({ won: score >= 400, score: Math.round(score), subtitle: 'انتهت معركة النينجا' }); }
          }
        }
        fx.step(dt); onScoreRef.current(Math.round(score));
      }

      const shk = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shk.x, shk.y);
      ctx.fillStyle = '#0B1325'; ctx.fillRect(0, 0, VW, VH);
      ctx.fillStyle = '#FEF3C7'; ctx.beginPath(); ctx.arc(VW / 2, 150, 74, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1E293B'; ctx.fillRect(0, gy, VW, VH - gy);
      ctx.fillStyle = '#334155'; ctx.fillRect(0, gy, VW, 10);

      for (const f of foes) {
        if (f.shuriken) {
          ctx.fillStyle = '#E2E8F0'; ctx.beginPath(); ctx.arc(f.x, gy - 42, 11, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.fillStyle = '#450A0A'; ctx.beginPath(); ctx.roundRect(f.x - 16, gy - 68, 32, 68, 8); ctx.fill();
          ctx.fillStyle = '#EF4444'; ctx.fillRect(f.x - 10, gy - 58, 20, 6);
        }
      }

      // Hero Ninja
      ctx.save(); ctx.translate(VW / 2, gy);
      if (facing === 'L') ctx.scale(-1, 1);
      ctx.fillStyle = '#0F172A'; ctx.beginPath(); ctx.roundRect(-18, -74, 36, 74, 8); ctx.fill();
      ctx.fillStyle = '#E05A47'; ctx.fillRect(-20, -64, 38, 8);
      if (slashT > 0) {
        ctx.strokeStyle = '#F8FAFC'; ctx.lineWidth = 8;
        ctx.beginPath(); ctx.arc(28, -44, 72, -1.2, 0.9); ctx.stroke();
      }
      ctx.restore();

      fx.render(ctx);
      ctx.fillStyle = 'rgba(8,17,24,0.8)'; ctx.beginPath(); ctx.roundRect(16, 16, 106, 34, 10); ctx.fill();
      for (let i = 0; i < 3; i++) { ctx.fillStyle = i < hp ? '#EF4444' : 'rgba(255,255,255,0.16)'; ctx.beginPath(); ctx.arc(38 + i * 28, 33, 8, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onDown); window.removeEventListener('keydown', onKey); };
  }, [resetSignal, difficulty]);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#07111A]">
      <div className="relative min-h-0 flex-1"><canvas ref={canvasRef} className="block h-full w-full touch-none" /></div>
      <div className="grid shrink-0 grid-cols-2 gap-2 border-t border-[#E5C17B]/20 bg-[#081219] p-2">
        <button type="button" onClick={() => { soundEngine.unlock(); slashRef.current = 'R'; }} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#E5C17B] text-xs font-extrabold text-[#0B161E] active:scale-95"><Sword className="h-4 w-4" /><span>ضربة يمين</span></button>
        <button type="button" onClick={() => { soundEngine.unlock(); slashRef.current = 'L'; }} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#E05A47] text-xs font-extrabold text-white active:scale-95"><Sword className="h-4 w-4" /><span>ضربة يسار</span></button>
      </div>
    </div>
  );
};

// ================= #20 PIRATE CANNONS (NAVAL BATTLE) =================
const PirateCannonsGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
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
    const VW = 540, VH = 740;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const df = diffFactor(difficulty);
    const fx = new JuiceFX();
    let shipX = VW / 2, targetX = VW / 2, hp = 4, score = 0, spawnT = 0.7, fireCool = 0, ended = false;
    const ships: Array<{ x: number; y: number; vx: number; vy: number; hp: number }> = [];
    const balls: Array<{ x: number; y: number; vy: number; enemy?: boolean }> = [];

    const onP = (e: PointerEvent) => {
      soundEngine.unlock();
      const r = canvas.getBoundingClientRect();
      targetX = Math.max(55, Math.min(VW - 55, (e.clientX - r.left - vp.ox) / vp.scale));
      if (e.type === 'pointerdown') fireRef.current = true;
    };
    canvas.addEventListener('pointerdown', onP); canvas.addEventListener('pointermove', onP);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!ended) {
        shipX += (targetX - shipX) * Math.min(1, dt * 7);
        fireCool = Math.max(0, fireCool - dt);
        if (fireRef.current && fireCool <= 0) {
          fireRef.current = false; fireCool = 0.25;
          balls.push({ x: shipX - 18, y: VH - 140, vy: -520 }, { x: shipX + 18, y: VH - 140, vy: -520 });
          soundEngine.explosion(0.35);
        }
        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = Math.max(0.8, 1.55 / df.speed);
          ships.push({ x: 60 + Math.random() * (VW - 120), y: -60, vx: (Math.random() > 0.5 ? 1 : -1) * 60, vy: 58 * df.speed, hp: 2 });
        }
        for (let i = balls.length - 1; i >= 0; i--) {
          const b = balls[i]; b.y += b.vy * dt;
          if (b.y < -30 || b.y > VH + 30) { balls.splice(i, 1); continue; }
          if (!b.enemy) {
            for (let j = ships.length - 1; j >= 0; j--) {
              const s = ships[j];
              if (Math.hypot(b.x - s.x, b.y - s.y) < 34) {
                s.hp -= 1; fx.burst(b.x, b.y, '#F59E0B', 10, 180, 0);
                if (s.hp <= 0) { score += 60; fx.burst(s.x, s.y, '#92400E', 18, 240, 0); soundEngine.explosion(0.75); ships.splice(j, 1); }
                balls.splice(i, 1); break;
              }
            }
          }
        }
        for (let j = ships.length - 1; j >= 0; j--) {
          const s = ships[j]; s.x += s.vx * dt; s.y += s.vy * dt;
          if (s.x < 50 || s.x > VW - 50) s.vx *= -1;
          if (s.y > VH - 95) {
            hp -= 1; fx.kickShake(12); soundEngine.explosion(0.6); ships.splice(j, 1);
            if (hp <= 0) { ended = true; soundEngine.gameOver(); onFinishRef.current({ won: score >= 450, score: Math.round(score), subtitle: 'غرقت سفينة القراصنة' }); }
          }
        }
        fx.step(dt); onScoreRef.current(Math.round(score));
      }

      const shk = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shk.x, shk.y);
      ctx.fillStyle = '#0369A1'; ctx.fillRect(0, 0, VW, VH);
      ctx.strokeStyle = 'rgba(224,242,254,0.22)'; ctx.lineWidth = 3;
      const wOff = (now * 0.08) % 80;
      for (let y = -80; y < VH + 80; y += 80) for (let x = 20; x < VW; x += 120) { ctx.beginPath(); ctx.arc(x, y + wOff, 22, 0.2, Math.PI - 0.2); ctx.stroke(); }

      for (const s of ships) {
        ctx.fillStyle = '#451A03'; ctx.beginPath(); ctx.ellipse(s.x, s.y, 24, 38, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#111827'; ctx.fillRect(s.x - 16, s.y - 8, 32, 14);
      }
      for (const b of balls) { ctx.fillStyle = '#0F172A'; ctx.beginPath(); ctx.arc(b.x, b.y, 6, 0, Math.PI * 2); ctx.fill(); }

      // Player galleon
      ctx.fillStyle = '#78350F'; ctx.beginPath(); ctx.ellipse(shipX, VH - 115, 26, 44, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#E5C17B'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#FEF3C7'; ctx.beginPath(); ctx.roundRect(shipX - 18, VH - 132, 36, 16, 4); ctx.fill();

      fx.render(ctx);
      ctx.fillStyle = 'rgba(8,17,24,0.8)'; ctx.beginPath(); ctx.roundRect(16, 16, 128, 34, 10); ctx.fill();
      for (let i = 0; i < 4; i++) { ctx.fillStyle = i < hp ? '#E5C17B' : 'rgba(255,255,255,0.16)'; ctx.beginPath(); ctx.arc(36 + i * 28, 33, 8, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onP); canvas.removeEventListener('pointermove', onP); };
  }, [resetSignal, difficulty]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#07111A]" />;
};

// ================= #21 WILD WEST DUEL (QUICK-DRAW SHOWDOWN) =================
const WildWestDuelGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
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
    let score = 0, hp = 3, spawnT = 0.7, ended = false;
    const bandits: Array<{ x: number; y: number; timer: number; maxT: number }> = [];

    const onDown = (e: PointerEvent) => {
      soundEngine.unlock();
      if (ended) return;
      const r = canvas.getBoundingClientRect();
      const px = (e.clientX - r.left - vp.ox) / vp.scale;
      const py = (e.clientY - r.top - vp.oy) / vp.scale;
      soundEngine.explosion(0.4); fx.kickShake(6);
      for (let i = bandits.length - 1; i >= 0; i--) {
        const b = bandits[i];
        if (Math.hypot(px - b.x, py - b.y) < 48) {
          score += 65; fx.burst(b.x, b.y, '#FDE047', 16, 240, 0); fx.text(b.x, b.y - 40, 'أسرع! +65', '#FDE047', 20); bandits.splice(i, 1); break;
        }
      }
    };
    canvas.addEventListener('pointerdown', onDown);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!ended) {
        spawnT -= dt;
        if (spawnT <= 0 && bandits.length < 4) {
          spawnT = Math.max(0.55, 1.15 / df.speed);
          const maxT = Math.max(1.15, 2.0 / df.ai);
          bandits.push({ x: 80 + Math.random() * (VW - 160), y: 200 + Math.random() * 290, timer: maxT, maxT });
        }
        for (let i = bandits.length - 1; i >= 0; i--) {
          const b = bandits[i]; b.timer -= dt;
          if (b.timer <= 0) {
            hp -= 1; fx.kickShake(14); fx.burst(b.x, b.y, '#EF4444', 18, 260, 0); soundEngine.explosion(0.8); bandits.splice(i, 1);
            if (hp <= 0) { ended = true; soundEngine.gameOver(); onFinishRef.current({ won: score >= 450, score: Math.round(score), subtitle: 'انتهت مبارزة الغرب' }); }
          }
        }
        fx.step(dt); onScoreRef.current(Math.round(score));
      }

      const shk = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shk.x, shk.y);
      ctx.fillStyle = '#D97706'; ctx.fillRect(0, 0, VW, 340);
      ctx.fillStyle = '#92400E'; ctx.fillRect(0, 340, VW, VH - 340);
      ctx.fillStyle = '#451A03'; ctx.fillRect(20, 220, 140, 140); ctx.fillRect(VW - 160, 220, 140, 140);

      for (const b of bandits) {
        const pct = Math.max(0, b.timer / b.maxT);
        ctx.strokeStyle = pct < 0.35 ? '#EF4444' : '#FDE047'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(b.x, b.y, 44, -Math.PI / 2, -Math.PI / 2 + pct * Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#1E293B'; ctx.beginPath(); ctx.arc(b.x, b.y + 10, 24, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#F1C27D'; ctx.beginPath(); ctx.arc(b.x, b.y - 10, 16, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#451A03'; ctx.fillRect(b.x - 26, b.y - 24, 52, 8); ctx.fillRect(b.x - 14, b.y - 38, 28, 16);
      }

      fx.render(ctx);
      ctx.fillStyle = 'rgba(8,17,24,0.8)'; ctx.beginPath(); ctx.roundRect(16, 16, 106, 34, 10); ctx.fill();
      for (let i = 0; i < 3; i++) { ctx.fillStyle = i < hp ? '#FDE047' : 'rgba(255,255,255,0.16)'; ctx.beginPath(); ctx.arc(38 + i * 28, 33, 8, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onDown); };
  }, [resetSignal, difficulty]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#07111A]" />;
};

// ================= #22 GLADIATOR ARENA (ROMAN COLOSSEUM) =================
const GladiatorArenaGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const atkRef = useRef(false);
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
    let px = VW / 2, py = VH / 2, tx = px, ty = py, ang = 0, slashT = 0, hp = 100, score = 0, spawnT = 0.7, ended = false;
    const foes: Array<{ x: number; y: number; hp: number; sp: number }> = [];

    const onP = (e: PointerEvent) => {
      soundEngine.unlock();
      const r = canvas.getBoundingClientRect();
      tx = Math.max(60, Math.min(VW - 60, (e.clientX - r.left - vp.ox) / vp.scale));
      ty = Math.max(90, Math.min(VH - 90, (e.clientY - r.top - vp.oy) / vp.scale));
      if (e.type === 'pointerdown') atkRef.current = true;
    };
    canvas.addEventListener('pointerdown', onP); canvas.addEventListener('pointermove', onP);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!ended) {
        ang = Math.atan2(ty - py, tx - px);
        px += (tx - px) * Math.min(1, dt * 6); py += (ty - py) * Math.min(1, dt * 6);
        slashT = Math.max(0, slashT - dt);
        if (atkRef.current) {
          atkRef.current = false; slashT = 0.22; soundEngine.bowRelease();
          for (let i = foes.length - 1; i >= 0; i--) {
            if (Math.hypot(foes[i].x - px, foes[i].y - py) < 88) {
              foes[i].hp -= 1; fx.burst(foes[i].x, foes[i].y, '#E5C17B', 10, 200, 0);
              if (foes[i].hp <= 0) { score += 50; fx.text(foes[i].x, foes[i].y - 16, '+50', '#FDE047', 18); foes.splice(i, 1); }
            }
          }
        }
        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = Math.max(0.7, 1.35 / df.speed);
          const a = Math.random() * Math.PI * 2;
          foes.push({ x: VW / 2 + Math.cos(a) * 260, y: VH / 2 + Math.sin(a) * 320, hp: 2, sp: 78 * df.speed });
        }
        for (let i = foes.length - 1; i >= 0; i--) {
          const f = foes[i]; const a = Math.atan2(py - f.y, px - f.x);
          f.x += Math.cos(a) * f.sp * dt; f.y += Math.sin(a) * f.sp * dt;
          if (Math.hypot(f.x - px, f.y - py) < 32) {
            hp -= 16; fx.kickShake(10); soundEngine.kickThud(0.8); foes.splice(i, 1);
            if (hp <= 0) { ended = true; soundEngine.gameOver(); onFinishRef.current({ won: score >= 450, score: Math.round(score), subtitle: 'سقط المصارع في الحلبة' }); }
          }
        }
        fx.step(dt); onScoreRef.current(Math.round(score));
      }

      const shk = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shk.x, shk.y);
      ctx.fillStyle = '#C9A26B'; ctx.fillRect(0, 0, VW, VH);
      ctx.strokeStyle = '#78350F'; ctx.lineWidth = 18; ctx.beginPath(); ctx.ellipse(VW / 2, VH / 2, 236, 330, 0, 0, Math.PI * 2); ctx.stroke();

      for (const f of foes) {
        ctx.fillStyle = '#7F1D1D'; ctx.beginPath(); ctx.arc(f.x, f.y, 20, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#111827'; ctx.lineWidth = 2.5; ctx.stroke();
      }
      ctx.save(); ctx.translate(px, py); ctx.rotate(ang);
      if (slashT > 0) { ctx.strokeStyle = '#FEF3C7'; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(0, 0, 68, -1.1, 1.1); ctx.stroke(); }
      ctx.fillStyle = '#1D4ED8'; ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#E5C17B'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#E5C17B'; ctx.fillRect(14, -4, 28, 8);
      ctx.restore();

      fx.render(ctx);
      ctx.fillStyle = 'rgba(8,17,24,0.8)'; ctx.beginPath(); ctx.roundRect(16, 16, 146, 20, 8); ctx.fill();
      ctx.fillStyle = hp > 40 ? '#10B981' : '#EF4444'; ctx.beginPath(); ctx.roundRect(19, 19, 140 * Math.max(0, hp / 100), 14, 6); ctx.fill();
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
        <button type="button" onClick={() => { soundEngine.unlock(); atkRef.current = true; }} className="inline-flex h-11 w-full max-w-[240px] items-center justify-center gap-2 rounded-xl bg-[#E5C17B] text-xs font-extrabold text-[#0B161E] active:scale-95">
          <Shield className="h-4 w-4" /><span>ضربة السيف الدوارة</span>
        </button>
      </div>
    </div>
  );
};

// ================= #25 TANK BATTALION (ARMORED ASSAULT) =================
const TankBattalionGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strikeRef = useRef(false);
  const onScoreRef = useRef(onScoreChange);
  const onFinishRef = useRef(onFinish);
  onScoreRef.current = onScoreChange;
  onFinishRef.current = onFinish;
  const [ready, setReady] = useState(0);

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
    let tx = VW / 2, ty = VH - 140, targetX = tx, aimAng = -Math.PI / 2, hp = 100, score = 0, fireT = 0, spawnT = 0.8, charge = 50, ended = false, hudT = 0;
    const enemies: Array<{ x: number; y: number; hp: number; sp: number }> = [];
    const shells: Array<{ x: number; y: number; vx: number; vy: number }> = [];

    const onP = (e: PointerEvent) => {
      soundEngine.unlock();
      const r = canvas.getBoundingClientRect();
      const px = (e.clientX - r.left - vp.ox) / vp.scale;
      const py = (e.clientY - r.top - vp.oy) / vp.scale;
      targetX = Math.max(48, Math.min(VW - 48, px));
      aimAng = Math.atan2(py - ty, px - tx);
    };
    canvas.addEventListener('pointerdown', onP); canvas.addEventListener('pointermove', onP);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!ended) {
        tx += (targetX - tx) * Math.min(1, dt * 6);
        charge = Math.min(100, charge + dt * 11);
        fireT -= dt;
        if (fireT <= 0) {
          fireT = 0.34;
          shells.push({ x: tx + Math.cos(aimAng) * 28, y: ty + Math.sin(aimAng) * 28, vx: Math.cos(aimAng) * 620, vy: Math.sin(aimAng) * 620 });
          soundEngine.explosion(0.28);
        }
        if (strikeRef.current) {
          strikeRef.current = false;
          if (charge >= 100) {
            charge = 0; fx.kickShake(16); soundEngine.explosion(1);
            for (const e of enemies) { score += 50; fx.burst(e.x, e.y, '#F97316', 16, 260, 0); }
            enemies.length = 0; fx.text(VW / 2, VH / 2, 'قصف مدفعي!', '#FDE047', 28);
          }
        }
        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = Math.max(0.75, 1.4 / df.speed);
          enemies.push({ x: 60 + Math.random() * (VW - 120), y: -40, hp: 2, sp: 65 * df.speed });
        }
        for (let i = shells.length - 1; i >= 0; i--) {
          const s = shells[i]; s.x += s.vx * dt; s.y += s.vy * dt;
          if (s.x < 0 || s.x > VW || s.y < 0 || s.y > VH) { shells.splice(i, 1); continue; }
          for (let j = enemies.length - 1; j >= 0; j--) {
            const e = enemies[j];
            if (Math.hypot(s.x - e.x, s.y - e.y) < 30) {
              e.hp -= 1; fx.burst(s.x, s.y, '#FDE047', 10, 180, 0);
              if (e.hp <= 0) { score += 60; fx.burst(e.x, e.y, '#F97316', 18, 260, 0); soundEngine.explosion(0.7); enemies.splice(j, 1); }
              shells.splice(i, 1); break;
            }
          }
        }
        for (let j = enemies.length - 1; j >= 0; j--) {
          const e = enemies[j]; e.y += e.sp * dt;
          if (e.y > VH - 80) {
            hp -= 22; fx.kickShake(12); soundEngine.explosion(0.75); enemies.splice(j, 1);
            if (hp <= 0) { ended = true; soundEngine.gameOver(); onFinishRef.current({ won: score >= 500, score: Math.round(score), subtitle: 'اخترقت الدبابات الخط الأمامي' }); }
          }
        }
        fx.step(dt); onScoreRef.current(Math.round(score));
        hudT += dt; if (hudT > 0.16) { hudT = 0; setReady(Math.round(charge)); }
      }

      const shk = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shk.x, shk.y);
      ctx.fillStyle = '#B59B70'; ctx.fillRect(0, 0, VW, VH);
      ctx.fillStyle = 'rgba(0,0,0,0.08)'; for (let y = 0; y < VH; y += 68) ctx.fillRect(0, y, VW, 2);

      for (const e of enemies) {
        ctx.save(); ctx.translate(e.x, e.y);
        ctx.fillStyle = '#1F2937'; ctx.fillRect(-24, -22, 10, 44); ctx.fillRect(14, -22, 10, 44);
        ctx.fillStyle = '#7F1D1D'; ctx.beginPath(); ctx.roundRect(-18, -20, 36, 40, 6); ctx.fill();
        ctx.fillStyle = '#450A0A'; ctx.fillRect(-4, 6, 8, 22);
        ctx.restore();
      }
      for (const s of shells) { ctx.fillStyle = '#FDE047'; ctx.beginPath(); ctx.arc(s.x, s.y, 4.5, 0, Math.PI * 2); ctx.fill(); }

      // Player armored tank
      ctx.save(); ctx.translate(tx, ty);
      ctx.fillStyle = '#111827'; ctx.fillRect(-26, -24, 10, 48); ctx.fillRect(16, -24, 10, 48);
      ctx.fillStyle = '#15803D'; ctx.beginPath(); ctx.roundRect(-20, -22, 40, 44, 6); ctx.fill();
      ctx.rotate(aimAng);
      ctx.fillStyle = '#E5C17B'; ctx.fillRect(0, -4, 34, 8);
      ctx.fillStyle = '#14532D'; ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      fx.render(ctx);
      ctx.fillStyle = 'rgba(8,17,24,0.8)'; ctx.beginPath(); ctx.roundRect(16, 16, 146, 20, 8); ctx.fill();
      ctx.fillStyle = hp > 40 ? '#10B981' : '#EF4444'; ctx.beginPath(); ctx.roundRect(19, 19, 140 * Math.max(0, hp / 100), 14, 6); ctx.fill();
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
        <button type="button" disabled={ready < 100} onClick={() => { soundEngine.unlock(); strikeRef.current = true; }} className={`h-11 w-full max-w-[240px] rounded-xl text-xs font-extrabold active:scale-95 ${ready >= 100 ? 'bg-[#E05A47] text-white' : 'bg-[#1D2833] text-[#F4EFE6]/45'}`}>قصف مدفعي {ready}%</button>
      </div>
    </div>
  );
};

export const UltraCombatGames: React.FC<GameRuntimeProps> = (props) => {
  switch (props.game.engine) {
    case 'sniperElite': return <SniperEliteGame {...props} />;
    case 'mechArena': return <MechArenaGame {...props} />;
    case 'ninjaBlade': return <NinjaBladeGame {...props} />;
    case 'pirateCannons': return <PirateCannonsGame {...props} />;
    case 'wildWestDuel': return <WildWestDuelGame {...props} />;
    case 'gladiatorArena': return <GladiatorArenaGame {...props} />;
    case 'tankBattalion':
    default: return <TankBattalionGame {...props} />;
  }
};
