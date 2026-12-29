import React, { useEffect, useRef, useState } from 'react';
import { diffFactor, drawArenaFrame, drawGlossySphere, fitViewport, JuiceFX } from '../../game/realEngine';
import { soundEngine } from '../../game/sound';
import { GameRuntimeProps } from '../../hub/types';

// ================= #36 BEACH VOLLEYBALL (1–2P) =================
const VolleyballMatchGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [twoP, setTwoP] = useState(false);
  const twoPRef = useRef(false); twoPRef.current = twoP;
  const onScoreRef = useRef(onScoreChange);
  const onFinishRef = useRef(onFinish);
  onScoreRef.current = onScoreChange;
  onFinishRef.current = onFinish;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;
    const VW = 540, VH = 680;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const df = diffFactor(difficulty);
    const fx = new JuiceFX();
    const gy = VH - 105;
    let p1x = 135, p2x = VW - 135, s1 = 0, s2 = 0, ended = false;
    let bx = 135, by = 220, bvx = 180, bvy = 0;

    const ptrs = new Map<number, number>();
    const onD = (e: PointerEvent) => {
      soundEngine.unlock();
      const r = canvas.getBoundingClientRect();
      ptrs.set(e.pointerId, (e.clientX - r.left - vp.ox) / vp.scale);
    };
    const onM = (e: PointerEvent) => {
      if (!ptrs.has(e.pointerId)) return;
      const r = canvas.getBoundingClientRect();
      ptrs.set(e.pointerId, (e.clientX - r.left - vp.ox) / vp.scale);
    };
    const onU = (e: PointerEvent) => ptrs.delete(e.pointerId);
    canvas.addEventListener('pointerdown', onD); window.addEventListener('pointermove', onM); window.addEventListener('pointerup', onU); window.addEventListener('pointercancel', onU);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!ended) {
        for (const px of ptrs.values()) {
          if (px < VW / 2) p1x += (Math.max(36, Math.min(VW / 2 - 36, px)) - p1x) * Math.min(1, dt * 12);
          else if (twoPRef.current) p2x += (Math.max(VW / 2 + 36, Math.min(VW - 36, px)) - p2x) * Math.min(1, dt * 12);
        }
        if (!twoPRef.current) {
          const target = bx > VW / 2 ? bx : VW - 140;
          p2x += Math.max(-240 * df.ai * dt, Math.min(240 * df.ai * dt, target - p2x));
          p2x = Math.max(VW / 2 + 36, Math.min(VW - 36, p2x));
        }

        bvy += 880 * dt; bx += bvx * dt; by += bvy * dt;
        if (bx < 20) { bx = 20; bvx = Math.abs(bvx); }
        if (bx > VW - 20) { bx = VW - 20; bvx = -Math.abs(bvx); }
        // Net collision
        if (by > gy - 125 && Math.abs(bx - VW / 2) < 12) { bvx = bx < VW / 2 ? -Math.abs(bvx) : Math.abs(bvx); }
        // Player bounces
        for (const [cx, side] of [[p1x, 1], [p2x, -1]] as const) {
          if (Math.hypot(bx - cx, by - (gy - 34)) < 50 && bvy > 0) {
            bvy = -610; bvx = (bx - cx) * 7 + side * 140; by = gy - 84;
            soundEngine.kickThud(0.6); fx.burst(bx, by, '#FEF3C7', 8, 160, 0);
          }
        }
        if (by > gy - 12) {
          if (bx > VW / 2) { s1 += 1; fx.text(VW / 2, 220, 'نقطة لك!', '#34D399', 26); }
          else { s2 += 1; fx.text(VW / 2, 220, 'نقطة للخصم!', '#E05A47', 26); }
          onScoreRef.current(s1); soundEngine.levelUp();
          bx = bx > VW / 2 ? 140 : VW - 140; by = 220; bvx = bx < VW / 2 ? 180 : -180; bvy = 0;
          if (s1 >= 5 || s2 >= 5) {
            ended = true;
            onFinishRef.current({ won: s1 >= 5, score: s1, subtitle: `${s1} - ${s2}` });
          }
        }
        fx.step(dt);
      }

      drawArenaFrame(ctx, vp, VW, VH, 0, 0);
      const sky = ctx.createLinearGradient(0, 0, 0, gy);
      sky.addColorStop(0, '#0284C7'); sky.addColorStop(1, '#FDE68A');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, VW, gy);
      ctx.fillStyle = '#0EA5E9'; ctx.fillRect(0, gy - 45, VW, 45);
      ctx.fillStyle = '#EAB308'; ctx.fillRect(0, gy, VW, VH - gy);
      // Net
      ctx.fillStyle = '#F8FAFC'; ctx.fillRect(VW / 2 - 4, gy - 125, 8, 125);
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2; ctx.strokeRect(VW / 2 - 2, gy - 125, 4, 80);

      // Players
      drawGlossySphere(ctx, p1x, gy - 28, 28, '#38BDF8');
      drawGlossySphere(ctx, p2x, gy - 28, 28, '#E05A47');
      drawGlossySphere(ctx, bx, by, 18, '#F8FAFC', { stripe: true });

      fx.render(ctx);
      ctx.fillStyle = '#0F172A'; ctx.font = '800 32px "Cairo", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`${s1} : ${s2}`, VW / 2, 54);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onD); window.removeEventListener('pointermove', onM); window.removeEventListener('pointerup', onU); window.removeEventListener('pointercancel', onU); };
  }, [resetSignal, difficulty]);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#07111A]">
      <div className="relative min-h-0 flex-1"><canvas ref={canvasRef} className="block h-full w-full touch-none" /></div>
      <div className="flex shrink-0 items-center justify-center gap-2 border-t border-[#E5C17B]/20 bg-[#081219] px-3 py-2">
        <button type="button" onClick={() => setTwoP((v) => !v)} className="h-10 rounded-xl border border-[#E5C17B]/40 bg-[#122430] px-4 text-xs font-extrabold text-[#E5C17B]">{twoP ? 'وضع: لاعبين (2P)' : 'وضع: ضد الجهاز (1P)'}</button>
      </div>
    </div>
  );
};

// ================= #39 TENNIS MASTER (GRAND SLAM 1–2P) =================
const TennisMasterGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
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
    let p1 = VW / 2, p2 = VW / 2, s1 = 0, s2 = 0, bx = VW / 2, by = VH / 2, bvx = 180, bvy = 320, ended = false;
    const onP = (e: PointerEvent) => {
      soundEngine.unlock();
      const r = canvas.getBoundingClientRect();
      p1 = Math.max(60, Math.min(VW - 60, (e.clientX - r.left - vp.ox) / vp.scale));
    };
    canvas.addEventListener('pointerdown', onP); canvas.addEventListener('pointermove', onP);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!ended) {
        p2 += Math.max(-240 * df.ai * dt, Math.min(240 * df.ai * dt, bx - p2));
        p2 = Math.max(60, Math.min(VW - 60, p2));
        bx += bvx * dt; by += bvy * dt;
        if (bx < 40 || bx > VW - 40) bvx *= -1;
        if (by > VH - 115 && by < VH - 80 && Math.abs(bx - p1) < 52 && bvy > 0) {
          bvy = -Math.min(680, Math.abs(bvy) * 1.06); bvx = (bx - p1) * 7.5; soundEngine.billiardHit(0.9); fx.burst(bx, by, '#D9F99D', 8, 160, 0);
        }
        if (by < 115 && by > 80 && Math.abs(bx - p2) < 52 && bvy < 0) {
          bvy = Math.min(680, Math.abs(bvy) * 1.05); bvx = (bx - p2) * 6.5; soundEngine.billiardHit(0.8);
        }
        if (by > VH + 10 || by < -10) {
          if (by < 0) s1 += 1; else s2 += 1;
          onScoreRef.current(s1); soundEngine.levelUp();
          bx = VW / 2; by = VH / 2; bvx = (Math.random() > 0.5 ? 1 : -1) * 180; bvy = by < 0 ? 320 : -320;
          if (s1 >= 5 || s2 >= 5) { ended = true; onFinishRef.current({ won: s1 >= 5, score: s1, subtitle: `${s1} - ${s2}` }); }
        }
        fx.step(dt);
      }

      drawArenaFrame(ctx, vp, VW, VH, 0, 0);
      ctx.fillStyle = '#15803D'; ctx.fillRect(0, 0, VW, VH);
      ctx.fillStyle = '#166534'; ctx.fillRect(42, 48, VW - 84, VH - 96);
      ctx.strokeStyle = '#F8FAFC'; ctx.lineWidth = 4; ctx.strokeRect(42, 48, VW - 84, VH - 96);
      ctx.beginPath(); ctx.moveTo(42, VH / 2); ctx.lineTo(VW - 42, VH / 2); ctx.stroke();

      // Rackets
      ctx.fillStyle = '#38BDF8'; ctx.beginPath(); ctx.roundRect(p1 - 48, VH - 102, 96, 18, 9); ctx.fill();
      ctx.fillStyle = '#E05A47'; ctx.beginPath(); ctx.roundRect(p2 - 48, 84, 96, 18, 9); ctx.fill();
      drawGlossySphere(ctx, bx, by, 13, '#BEF264');
      fx.render(ctx);
      ctx.fillStyle = '#FFF'; ctx.font = '800 28px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.fillText(`${s1} - ${s2}`, VW / 2, 34);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onP); canvas.removeEventListener('pointermove', onP); };
  }, [resetSignal, difficulty]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#07111A]" />;
};

// ================= #40 ICE HOCKEY SHOOTOUT =================
const HockeyShootoutGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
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
    let gx = VW / 2, gDir = 1, px = VW / 2, py = VH - 140, vx = 0, vy = 0, moving = false, shotsLeft = 10, goals = 0, ended = false;

    const onDown = (e: PointerEvent) => {
      soundEngine.unlock();
      if (moving || ended) return;
      const r = canvas.getBoundingClientRect();
      const tx = (e.clientX - r.left - vp.ox) / vp.scale;
      const ty = (e.clientY - r.top - vp.oy) / vp.scale;
      const ang = Math.atan2(ty - py, tx - px);
      vx = Math.cos(ang) * 760; vy = Math.sin(ang) * 760; moving = true;
      soundEngine.woodTap(1.3);
    };
    canvas.addEventListener('pointerdown', onDown);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!ended) {
        gx += gDir * 195 * df.ai * dt;
        if (gx < 175 || gx > VW - 175) gDir *= -1;
        if (moving) {
          px += vx * dt; py += vy * dt;
          if (px < 36 || px > VW - 36) vx *= -1;
          if (Math.abs(py - 160) < 22 && Math.abs(px - gx) < 52) {
            fx.burst(px, py, '#38BDF8', 14, 220, 0); fx.text(VW / 2, 260, 'تصدّي!', '#E05A47', 26); soundEngine.woodTap(0.6);
            moving = false; shotsLeft -= 1; px = VW / 2; py = VH - 140;
          } else if (py < 120) {
            if (px > 140 && px < VW - 140) {
              goals += 1; onScoreRef.current(goals); fx.burst(px, py, '#34D399', 20, 260, 0); fx.text(VW / 2, 260, 'هدف!!', '#34D399', 30); soundEngine.levelUp();
            } else fx.text(VW / 2, 260, 'خارج المرمى', '#F59E0B', 22);
            moving = false; shotsLeft -= 1; px = VW / 2; py = VH - 140;
          }
          if (shotsLeft <= 0) { ended = true; onFinishRef.current({ won: goals >= 5, score: goals, subtitle: `${goals} أهداف من 10` }); }
        }
        fx.step(dt);
      }

      drawArenaFrame(ctx, vp, VW, VH, 0, 0);
      ctx.fillStyle = '#E0F2FE'; ctx.fillRect(0, 0, VW, VH);
      ctx.strokeStyle = '#EF4444'; ctx.lineWidth = 4; ctx.strokeRect(140, 88, VW - 280, 48);
      ctx.fillStyle = '#0F172A'; ctx.beginPath(); ctx.roundRect(gx - 48, 150, 96, 22, 10); ctx.fill();
      ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(px, py, 16, 0, Math.PI * 2); ctx.fill();
      fx.render(ctx);
      ctx.fillStyle = '#0F172A'; ctx.font = '800 22px "Cairo", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`أهداف: ${goals} · متبقي: ${shotsLeft}`, VW / 2, 46);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onDown); };
  }, [resetSignal, difficulty]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#07111A]" />;
};

// ================= #45 KARATE TOURNAMENT (SAKURA DOJO) =================
const KarateTournamentGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const actRef = useRef<'kick' | 'punch' | 'block' | null>(null);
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
    let pHp = 100, eHp = 100, pAnim = 0, eAnim = 0, aiT = 0.85, score = 0, ended = false;
    const petals = Array.from({ length: 14 }, () => ({ x: Math.random() * VW, y: Math.random() * VH, s: 25 + Math.random() * 35 }));

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      for (const pt of petals) { pt.y += pt.s * dt; pt.x -= 18 * dt; if (pt.y > VH) { pt.y = -10; pt.x = Math.random() * VW; } }
      if (!ended) {
        pAnim = Math.max(0, pAnim - dt); eAnim = Math.max(0, eAnim - dt);
        if (actRef.current) {
          const a = actRef.current; actRef.current = null;
          if (a === 'kick' || a === 'punch') {
            pAnim = 0.25; const dmg = a === 'kick' ? 14 : 9;
            eHp = Math.max(0, eHp - dmg); score += dmg * 10; fx.kickShake(6); fx.burst(340, 380, '#FDE047', 12, 220, 0); soundEngine.kickThud(0.8);
            if (eHp <= 0) { ended = true; soundEngine.levelUp(); onFinishRef.current({ won: true, score: Math.round(score + 200), subtitle: 'فوز بالضربة القاضية!' }); }
          } else { pAnim = 0.35; soundEngine.tick(false); }
        }
        aiT -= dt;
        if (aiT <= 0) {
          aiT = Math.max(0.6, 1.15 / df.ai); eAnim = 0.28;
          const dmg = pAnim > 0.15 ? 4 : 13;
          pHp = Math.max(0, pHp - dmg); fx.kickShake(dmg > 5 ? 10 : 3); soundEngine.kickThud(0.5);
          if (pHp <= 0) { ended = true; soundEngine.gameOver(); onFinishRef.current({ won: false, score: Math.round(score), subtitle: 'خسرت الجولة!' }); }
        }
        fx.step(dt); onScoreRef.current(Math.round(score));
      }

      const shk = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shk.x, shk.y);
      ctx.fillStyle = '#451A03'; ctx.fillRect(0, 0, VW, VH);
      ctx.fillStyle = '#D97706'; ctx.fillRect(0, 440, VW, VH - 440);
      ctx.fillStyle = '#FBCFE8'; for (const pt of petals) { ctx.beginPath(); ctx.ellipse(pt.x, pt.y, 5, 3, 0.4, 0, Math.PI * 2); ctx.fill(); }

      // Fighters
      ctx.fillStyle = '#F8FAFC'; ctx.beginPath(); ctx.roundRect(140 + (pAnim > 0 ? 48 : 0), 330, 56, 120, 12); ctx.fill();
      ctx.fillStyle = '#111827'; ctx.fillRect(140 + (pAnim > 0 ? 48 : 0), 395, 56, 10);
      ctx.fillStyle = '#E05A47'; ctx.beginPath(); ctx.roundRect(344 - (eAnim > 0 ? 48 : 0), 330, 56, 120, 12); ctx.fill();
      ctx.fillStyle = '#111827'; ctx.fillRect(344 - (eAnim > 0 ? 48 : 0), 395, 56, 10);

      fx.render(ctx);
      ctx.fillStyle = '#10B981'; ctx.fillRect(20, 20, pHp * 2.1, 20);
      ctx.fillStyle = '#E05A47'; ctx.fillRect(VW - 20 - eHp * 2.1, 20, eHp * 2.1, 20);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); };
  }, [resetSignal, difficulty]);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#07111A]">
      <div className="relative min-h-0 flex-1"><canvas ref={canvasRef} className="block h-full w-full touch-none" /></div>
      <div className="grid shrink-0 grid-cols-3 gap-2 border-t border-[#E5C17B]/20 bg-[#081219] p-2">
        <button type="button" onClick={() => { soundEngine.unlock(); actRef.current = 'punch'; }} className="h-11 rounded-xl bg-[#E5C17B] text-xs font-extrabold text-[#0B161E]">لكمة سريعة</button>
        <button type="button" onClick={() => { soundEngine.unlock(); actRef.current = 'block'; }} className="h-11 rounded-xl border border-[#38BDF8]/50 bg-[#0C2E42] text-xs font-extrabold text-[#BAE6FD]">صد</button>
        <button type="button" onClick={() => { soundEngine.unlock(); actRef.current = 'kick'; }} className="h-11 rounded-xl bg-[#E05A47] text-xs font-extrabold text-white">ركلة قاضية</button>
      </div>
    </div>
  );
};

// ================= #47 SKY DUNK (TRAMPOLINE SLAM CONTEST) =================
const SkyDunkGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const tapRef = useRef(false);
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
    let meter = 0, dir = 1, score = 0, tries = 8, ended = false;

    const onDown = () => { soundEngine.unlock(); tapRef.current = true; };
    canvas.addEventListener('pointerdown', onDown);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!ended) {
        meter += dir * (1.25 + score * 0.002) * df.speed * dt;
        if (meter >= 1) { meter = 1; dir = -1; }
        if (meter <= 0) { meter = 0; dir = 1; }
        if (tapRef.current) {
          tapRef.current = false; tries -= 1;
          const dist = Math.abs(meter - 0.5);
          if (dist < 0.08) { score += 100; fx.burst(VW / 2, 220, '#FDE047', 24, 280, 180); fx.text(VW / 2, 180, 'سحق أسطوري +100!', '#FDE047', 26); soundEngine.levelUp(); }
          else if (dist < 0.2) { score += 50; fx.burst(VW / 2, 220, '#34D399', 14, 200, 180); fx.text(VW / 2, 180, 'دانك رائع +50', '#34D399', 22); soundEngine.catchBall(2, 4); }
          else { fx.text(VW / 2, 180, 'ضاعت!', '#E05A47', 22); soundEngine.woodTap(0.6); }
          onScoreRef.current(score);
          if (tries <= 0) { ended = true; onFinishRef.current({ won: score >= 350, score, subtitle: 'انتهت مسابقة السحق' }); }
        }
        fx.step(dt);
      }

      drawArenaFrame(ctx, vp, VW, VH, 0, 0);
      ctx.fillStyle = '#0F172A'; ctx.fillRect(0, 0, VW, VH);
      ctx.fillStyle = '#F97316'; ctx.fillRect(VW / 2 - 48, 220, 96, 10);
      ctx.fillStyle = '#F8FAFC'; ctx.fillRect(VW / 2 - 60, 140, 120, 80);
      ctx.strokeStyle = '#E05A47'; ctx.lineWidth = 4; ctx.strokeRect(VW / 2 - 20, 180, 40, 36);

      // Jumping player
      const py = 460 - Math.sin(meter * Math.PI) * 210;
      drawGlossySphere(ctx, VW / 2, py, 22, '#F97316');

      // Timing bar
      ctx.fillStyle = '#1E293B'; ctx.beginPath(); ctx.roundRect(60, 540, VW - 120, 28, 14); ctx.fill();
      ctx.fillStyle = '#34D399'; ctx.fillRect(VW / 2 - 36, 540, 72, 28);
      ctx.fillStyle = '#FDE047'; ctx.fillRect(VW / 2 - 12, 540, 24, 28);
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(60 + meter * (VW - 120) - 5, 532, 10, 44);

      fx.render(ctx);
      ctx.fillStyle = '#E5C17B'; ctx.font = '800 22px "Cairo", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`المحاولات المتبقية: ${tries}`, VW / 2, 46);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onDown); };
  }, [resetSignal, difficulty]);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#07111A]">
      <div className="relative min-h-0 flex-1"><canvas ref={canvasRef} className="block h-full w-full touch-none" /></div>
      <div className="flex shrink-0 items-center justify-center border-t border-[#E5C17B]/20 bg-[#081219] px-3 py-2">
        <button type="button" onClick={() => { soundEngine.unlock(); tapRef.current = true; }} className="h-11 w-full max-w-[240px] rounded-xl bg-[#F97316] text-xs font-extrabold text-white active:scale-95">سحق الكرة الآن!</button>
      </div>
    </div>
  );
};

// ================= #50 BOMB TAG ARENA (2–4P HOT POTATO CHASE) =================
const BrawlArenaGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dashRef = useRef<number | null>(null);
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
    let bombIdx = 1, fuse = 9, passCd = 0, round = 1, wins = 0, ended = false;
    const cols = ['#38BDF8', '#E05A47', '#10B981', '#F59E0B'];
    const walls = [{ x: 145, y: 195, r: 28 }, { x: VW - 145, y: 195, r: 28 }, { x: 145, y: VH - 195, r: 28 }, { x: VW - 145, y: VH - 195, r: 28 }];
    const makePlayers = () => cols.map((color, i) => ({
      x: [120, VW - 120, 120, VW - 120][i],
      y: [110, 110, VH - 110, VH - 110][i],
      vx: 0, vy: 0, color, alive: true, aiT: 0.4,
    }));
    const fighters = makePlayers();
    let targetP1: { x: number; y: number } | null = null;
    const toArena = (cx: number, cy: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: (cx - r.left - vp.ox) / vp.scale, y: (cy - r.top - vp.oy) / vp.scale };
    };
    let down = false;
    const onD = (e: PointerEvent) => { soundEngine.unlock(); down = true; targetP1 = toArena(e.clientX, e.clientY); };
    const onM = (e: PointerEvent) => { if (!down) return; targetP1 = toArena(e.clientX, e.clientY); };
    const onU = () => { down = false; };
    canvas.addEventListener('pointerdown', onD); window.addEventListener('pointermove', onM); window.addEventListener('pointerup', onU);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!ended) {
        fuse -= dt; passCd = Math.max(0, passCd - dt);
        if (dashRef.current !== null) {
          const idx = dashRef.current; dashRef.current = null;
          const f = fighters[idx];
          if (f && f.alive) {
            const ang = idx === 0 && targetP1 ? Math.atan2(targetP1.y - f.y, targetP1.x - f.x) : Math.atan2(VH / 2 - f.y, VW / 2 - f.x);
            f.vx += Math.cos(ang) * 440; f.vy += Math.sin(ang) * 440; soundEngine.bowRelease(); fx.burst(f.x, f.y, f.color, 7, 150, 0);
          }
        }
        fighters.forEach((f, idx) => {
          if (!f.alive) return;
          if (idx === 0 && targetP1) {
            const dx = targetP1.x - f.x, dy = targetP1.y - f.y, d = Math.hypot(dx, dy);
            if (d > 10) { f.vx += (dx / d) * 820 * dt; f.vy += (dy / d) * 820 * dt; }
          } else if (idx > 0) {
            const holder = fighters[bombIdx];
            let ax = 0, ay = 0;
            if (idx === bombIdx) {
              const target = fighters.find((o, k) => k !== idx && o.alive);
              if (target) { ax = target.x - f.x; ay = target.y - f.y; }
            } else if (holder && holder.alive) {
              ax = f.x - holder.x; ay = f.y - holder.y;
            }
            const ad = Math.hypot(ax, ay) || 1;
            f.vx += (ax / ad) * (idx === bombIdx ? 640 : 540) * df.ai * dt;
            f.vy += (ay / ad) * (idx === bombIdx ? 640 : 540) * df.ai * dt;
          }
          const spd = Math.hypot(f.vx, f.vy), maxS = (idx === bombIdx ? 290 : 255);
          if (spd > maxS) { f.vx = (f.vx / spd) * maxS; f.vy = (f.vy / spd) * maxS; }
          f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= Math.pow(0.18, dt); f.vy *= Math.pow(0.18, dt);
          if (f.x < 40) { f.x = 41; f.vx = Math.abs(f.vx) * 0.8 + 40; }
          if (f.x > VW - 40) { f.x = VW - 41; f.vx = -Math.abs(f.vx) * 0.8 - 40; }
          if (f.y < 40) { f.y = 41; f.vy = Math.abs(f.vy) * 0.8 + 40; }
          if (f.y > VH - 40) { f.y = VH - 41; f.vy = -Math.abs(f.vy) * 0.8 - 40; }
          for (const w of walls) {
            const dx = f.x - w.x, dy = f.y - w.y, d = Math.hypot(dx, dy);
            if (d < w.r + 22 && d > 0.1) { f.x = w.x + (dx / d) * (w.r + 22); f.y = w.y + (dy / d) * (w.r + 22); }
          }
        });

        // Pass the ticking bomb on collision!
        const holder = fighters[bombIdx];
        if (holder && holder.alive && passCd <= 0) {
          for (let j = 0; j < fighters.length; j++) {
            if (j === bombIdx || !fighters[j].alive) continue;
            if (Math.hypot(fighters[j].x - holder.x, fighters[j].y - holder.y) < 46) {
              bombIdx = j; passCd = 0.65; fx.ring(fighters[j].x, fighters[j].y, 64, '#EF4444'); fx.text(fighters[j].x, fighters[j].y - 30, 'القنبلة!', '#FDE047', 17); soundEngine.clink(0.9);
              break;
            }
          }
        }

        if (fuse <= 0) {
          const loser = fighters[bombIdx];
          if (loser) { loser.alive = false; fx.burst(loser.x, loser.y, '#EF4444', 28, 320, 0); fx.ring(loser.x, loser.y, 92, '#F59E0B'); fx.kickShake(14); soundEngine.explosion(0.85); }
          const alive = fighters.map((f, i) => (f.alive ? i : -1)).filter((i) => i >= 0);
          if (!fighters[0].alive) {
            ended = true; soundEngine.gameOver(); onFinishRef.current({ won: wins >= 2, score: wins, subtitle: 'انفجرت القنبلة عليك!' });
          } else if (alive.length <= 1) {
            wins += 3; onScoreRef.current(wins); ended = true; soundEngine.levelUp(); onFinishRef.current({ won: true, score: wins, subtitle: 'الناجي الوحيد من القنبلة!' });
          } else {
            wins += 1; round += 1; onScoreRef.current(wins); fuse = Math.max(6, 9 - round * 0.7);
            bombIdx = alive[Math.floor(Math.random() * alive.length)];
          }
        }
        fx.step(dt);
      }

      const shk = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shk.x, shk.y);
      ctx.fillStyle = '#09111E'; ctx.fillRect(0, 0, VW, VH);
      ctx.strokeStyle = 'rgba(229,193,123,0.08)'; ctx.lineWidth = 1;
      for (let gx = 0; gx < VW; gx += 48) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, VH); ctx.stroke(); }
      for (let gy = 0; gy < VH; gy += 48) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(VW, gy); ctx.stroke(); }
      for (const w of walls) {
        ctx.fillStyle = '#1E293B'; ctx.beginPath(); ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#E5C17B'; ctx.lineWidth = 3; ctx.stroke();
      }
      fighters.forEach((f, idx) => {
        if (!f.alive) return;
        if (idx === bombIdx) {
          ctx.strokeStyle = Math.floor(now / 120) % 2 === 0 ? '#EF4444' : '#FDE047';
          ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(f.x, f.y, 31, 0, Math.PI * 2); ctx.stroke();
        }
        drawGlossySphere(ctx, f.x, f.y, 22, f.color, { number: String(idx + 1) });
      });
      ctx.fillStyle = 'rgba(8,17,24,0.85)'; ctx.beginPath(); ctx.roundRect(VW / 2 - 58, 18, 116, 36, 12); ctx.fill();
      ctx.fillStyle = fuse < 3 ? '#EF4444' : '#FDE047'; ctx.font = '900 20px "Cairo", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`💣 ${Math.max(0, fuse).toFixed(1)}s`, VW / 2, 43);
      fx.render(ctx);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onD); window.removeEventListener('pointermove', onM); window.removeEventListener('pointerup', onU); };
  }, [resetSignal, difficulty]);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#07111A]">
      <div className="relative min-h-0 flex-1"><canvas ref={canvasRef} className="block h-full w-full touch-none" /></div>
      <div className="grid shrink-0 grid-cols-2 gap-2 border-t border-[#E5C17B]/20 bg-[#081219] p-2">
        <button type="button" onClick={() => { soundEngine.unlock(); dashRef.current = 0; }} className="h-11 rounded-xl bg-[#38BDF8] text-xs font-extrabold text-[#0B161E] active:scale-95">اندفاع سريع (1)</button>
        <button type="button" onClick={() => { soundEngine.unlock(); dashRef.current = 1; }} className="h-11 rounded-xl bg-[#E05A47] text-xs font-extrabold text-white active:scale-95">اندفاع سريع (2)</button>
      </div>
    </div>
  );
};

export const UltraSportsPartyGames: React.FC<GameRuntimeProps> = (props) => {
  switch (props.game.engine) {
    case 'volleyballMatch': return <VolleyballMatchGame {...props} />;
    case 'tennisMaster': return <TennisMasterGame {...props} />;
    case 'hockeyShootout': return <HockeyShootoutGame {...props} />;
    case 'karateTournament': return <KarateTournamentGame {...props} />;
    case 'skyDunk': return <SkyDunkGame {...props} />;
    case 'brawlArena':
    default: return <BrawlArenaGame {...props} />;
  }
};
