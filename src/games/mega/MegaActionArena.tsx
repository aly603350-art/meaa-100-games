import React, { useEffect, useRef } from 'react';
import { soundEngine } from '../../game/sound';
import {
  diffFactor,
  drawArenaFrame,
  drawGlossySphere,
  drawRadialGlow,
  fitViewport,
  JuiceFX,
} from '../../game/realEngine';
import { GameRuntimeProps } from '../../hub/types';

// ================= #15 DRONE TUNNEL (3D PERSPECTIVE RING FLIGHT) =================
const DroneTunnelGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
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
    let angle = 0, targetAng = 0, score = 0, dist = 0, spawnT = 0.7, ended = false, spin = 0;
    const rings: Array<{ z: number; gapAng: number; gapSize: number; passed?: boolean; color: string }> = [];
    for (let i = 0; i < 6; i++) {
      rings.push({ z: 0.25 + i * 0.22, gapAng: Math.random() * Math.PI * 2, gapSize: 1.45, color: i % 2 === 0 ? '#38BDF8' : '#E5C17B' });
    }

    const toArena = (cx: number, cy: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: (cx - r.left - vp.ox) / vp.scale, y: (cy - r.top - vp.oy) / vp.scale };
    };
    let down = false;
    const steer = (e: PointerEvent) => {
      const p = toArena(e.clientX, e.clientY);
      targetAng = Math.atan2(p.y - VH / 2, p.x - VW / 2);
    };
    const onD = (e: PointerEvent) => { soundEngine.unlock(); down = true; steer(e); };
    const onM = (e: PointerEvent) => { if (!down) return; steer(e); };
    const onU = () => { down = false; };
    const keys = { l: false, r: false };
    const onKD = (e: KeyboardEvent) => { if (e.key === 'ArrowLeft' || e.key === 'a') keys.l = true; if (e.key === 'ArrowRight' || e.key === 'd') keys.r = true; };
    const onKU = (e: KeyboardEvent) => { if (e.key === 'ArrowLeft' || e.key === 'a') keys.l = false; if (e.key === 'ArrowRight' || e.key === 'd') keys.r = false; };
    canvas.addEventListener('pointerdown', onD);
    window.addEventListener('pointermove', onM);
    window.addEventListener('pointerup', onU);
    window.addEventListener('keydown', onKD);
    window.addEventListener('keyup', onKU);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!ended) {
        if (keys.l) targetAng -= 3.2 * dt;
        if (keys.r) targetAng += 3.2 * dt;
        let diff = targetAng - angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        angle += diff * Math.min(1, dt * 11);

        const spd = (0.48 + Math.min(0.45, score * 0.0007)) * df.speed;
        spin += dt * 0.7;
        dist += dt * 28 * df.speed;
        score += dt * 16;
        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = Math.max(0.55, 1.05 / (spd * 1.9));
          rings.push({ z: 1.5, gapAng: Math.random() * Math.PI * 2, gapSize: Math.max(0.95, 1.48 - score * 0.0004), color: Math.random() > 0.5 ? '#38BDF8' : '#F472B6' });
        }

        for (let i = rings.length - 1; i >= 0; i--) {
          const rg = rings[i];
          rg.z -= spd * dt;
          if (!rg.passed && rg.z <= 0.14 && rg.z >= 0.02) {
            rg.passed = true;
            const ad = Math.abs(Math.atan2(Math.sin(angle - rg.gapAng), Math.cos(angle - rg.gapAng)));
            if (ad <= rg.gapSize * 0.54) {
              score += 55;
              fx.text(VW / 2, VH / 2 - 40, 'عبور نظيف +55', '#34D399', 18);
              fx.ring(VW / 2, VH / 2, 180, '#34D399');
              soundEngine.catchBall(2, 6);
            } else {
              ended = true;
              fx.kickShake(15);
              fx.burst(VW / 2 + Math.cos(angle) * 155, VH / 2 + Math.sin(angle) * 155, '#EF4444', 24, 280, 0);
              soundEngine.explosion(0.8);
              onFinishRef.current({ won: score >= 600, score: Math.round(score), subtitle: `اصطدمت بالبوابة بعد ${Math.round(dist)}م` });
            }
          }
          if (rg.z < -0.05) rings.splice(i, 1);
        }
        fx.step(dt);
        onScoreRef.current(Math.round(score));
      }

      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);
      ctx.fillStyle = '#050914';
      ctx.fillRect(0, 0, VW, VH);
      drawRadialGlow(ctx, VW / 2, VH / 2, 260, '#38BDF8', 0.22);

      // Perspective radial tunnel ribs
      ctx.strokeStyle = 'rgba(56,189,248,0.16)';
      ctx.lineWidth = 1.5;
      for (let k = 0; k < 12; k++) {
        const a = spin + (k / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(VW / 2 + Math.cos(a) * 18, VH / 2 + Math.sin(a) * 18);
        ctx.lineTo(VW / 2 + Math.cos(a) * 430, VH / 2 + Math.sin(a) * 430);
        ctx.stroke();
      }

      // Draw closing laser rings sorted far-to-near
      const sorted = [...rings].sort((a, b) => b.z - a.z);
      for (const rg of sorted) {
        const sc = 1 / Math.max(0.12, rg.z);
        const rad = Math.min(390, 42 * sc);
        const alpha = Math.max(0.1, Math.min(1, 1.3 - rg.z * 0.72));
        ctx.save();
        ctx.globalAlpha = alpha;
        // Solid barrier arc
        ctx.strokeStyle = rg.color;
        ctx.lineWidth = Math.max(3, 10 * (1 - rg.z * 0.48));
        ctx.beginPath();
        ctx.arc(VW / 2, VH / 2, rad, rg.gapAng + rg.gapSize * 0.5, rg.gapAng + Math.PI * 2 - rg.gapSize * 0.5);
        ctx.stroke();
        // Safe emerald gate indicator
        ctx.strokeStyle = '#34D399';
        ctx.lineWidth = Math.max(2, 6 * (1 - rg.z * 0.48));
        ctx.beginPath();
        ctx.arc(VW / 2, VH / 2, rad, rg.gapAng - rg.gapSize * 0.5, rg.gapAng + rg.gapSize * 0.5);
        ctx.stroke();
        ctx.restore();
      }

      // Player drone on orbital rim
      const dr = 165;
      const dx = VW / 2 + Math.cos(angle) * dr;
      const dy = VH / 2 + Math.sin(angle) * dr;
      drawRadialGlow(ctx, dx, dy, 40, '#E5C17B', 0.35);
      ctx.save();
      ctx.translate(dx, dy);
      ctx.rotate(angle + Math.PI / 2);
      ctx.fillStyle = '#E5C17B';
      ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(20, 12); ctx.lineTo(0, 4); ctx.lineTo(-20, 12); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath(); ctx.arc(0, -2, 6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      fx.render(ctx);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('pointerdown', onD);
      window.removeEventListener('pointermove', onM);
      window.removeEventListener('pointerup', onU);
      window.removeEventListener('keydown', onKD);
      window.removeEventListener('keyup', onKU);
    };
  }, [resetSignal, difficulty]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#050914]" />;
};

// ================= #59 GRAPPLING HOOK (PENDULUM CRANE SWING) =================
const GrapplingHookGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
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
    let px = 110, py = 260, vx = 210, vy = -80, camX = 0, score = 0, hooked: { x: number; y: number; len: number } | null = null, ended = false;
    const anchors: Array<{ x: number; y: number; star?: boolean }> = [];
    for (let i = 0; i < 10; i++) anchors.push({ x: 220 + i * 210, y: 120 + (i % 3) * 70, star: i % 2 === 1 });

    const attach = () => {
      if (ended) return;
      soundEngine.unlock();
      let best: typeof anchors[0] | null = null, bestD = 9999;
      for (const a of anchors) {
        if (a.x < px - 30) continue;
        const d = Math.hypot(a.x - px, a.y - py);
        if (d < 340 && d < bestD) { bestD = d; best = a; }
      }
      if (best) {
        hooked = { x: best.x, y: best.y, len: Math.max(95, Math.min(240, bestD)) };
        soundEngine.clink(0.8);
      }
    };
    const release = () => {
      if (!hooked) return;
      vx += 55; vy -= 40;
      hooked = null;
      soundEngine.bowRelease();
    };
    const onD = () => attach();
    const onU = () => release();
    const onKD = (e: KeyboardEvent) => { if (e.key === ' ') { e.preventDefault(); attach(); } };
    const onKU = (e: KeyboardEvent) => { if (e.key === ' ') release(); };
    canvas.addEventListener('pointerdown', onD);
    window.addEventListener('pointerup', onU);
    window.addEventListener('keydown', onKD);
    window.addEventListener('keyup', onKU);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      if (!ended) {
        vy += 760 * df.speed * dt;
        px += vx * dt;
        py += vy * dt;

        if (hooked) {
          const dx = px - hooked.x, dy = py - hooked.y, d = Math.hypot(dx, dy) || 1;
          if (d > hooked.len) {
            const nx = dx / d, ny = dy / d;
            px = hooked.x + nx * hooked.len;
            py = hooked.y + ny * hooked.len;
            const vr = vx * nx + vy * ny;
            if (vr > 0) { vx -= vr * nx; vy -= vr * ny; }
            // Keep forward momentum swinging
            vx += 180 * dt;
          }
        }
        vx = Math.max(120, Math.min(480, vx));
        camX += ((px - 150) - camX) * Math.min(1, dt * 8);
        score = Math.max(score, Math.floor((px - 110) * 0.1));

        while (anchors[anchors.length - 1].x < camX + VW + 380) {
          const lastA = anchors[anchors.length - 1];
          anchors.push({ x: lastA.x + 195 + Math.random() * 85, y: 105 + Math.random() * 140, star: Math.random() < 0.55 });
        }
        for (const a of anchors) {
          if (a.star && Math.hypot(a.x - px, a.y + 88 - py) < 34) {
            a.star = false; score += 40; fx.burst(a.x - camX, a.y + 88, '#E5C17B', 10, 180, 0); fx.text(a.x - camX, a.y + 62, '+40', '#FDE047', 17); soundEngine.catchBall(2, 6);
          }
        }
        if (py > VH + 40) {
          ended = true; fx.kickShake(12); soundEngine.gameOver();
          onFinishRef.current({ won: score >= 300, score, subtitle: `تأرجحت مسافة ${score} نقطة` });
        }
        fx.step(dt);
        onScoreRef.current(score);
      }

      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);
      const sky = ctx.createLinearGradient(0, 0, 0, VH);
      sky.addColorStop(0, '#0F172A'); sky.addColorStop(1, '#1E3A5F');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, VW, VH);

      // Skyline silhouette
      ctx.fillStyle = '#09111E';
      for (let bx = -(camX * 0.25) % 90; bx < VW + 90; bx += 90) {
        const bh = 160 + (Math.abs(Math.floor((bx + camX * 0.25) / 90)) % 3) * 55;
        ctx.fillRect(bx, VH - bh, 72, bh);
      }

      // Danger fog at bottom
      const lava = ctx.createLinearGradient(0, VH - 75, 0, VH);
      lava.addColorStop(0, 'rgba(239,68,68,0)'); lava.addColorStop(1, 'rgba(239,68,68,0.55)');
      ctx.fillStyle = lava; ctx.fillRect(0, VH - 75, VW, 75);

      for (const a of anchors) {
        const sx = a.x - camX;
        if (sx < -60 || sx > VW + 60) continue;
        ctx.fillStyle = '#475569'; ctx.fillRect(sx - 4, 0, 8, a.y);
        ctx.fillStyle = '#E5C17B'; ctx.beginPath(); ctx.arc(sx, a.y, 12, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#FFF4DC'; ctx.lineWidth = 2; ctx.stroke();
        if (a.star) drawGlossySphere(ctx, sx, a.y + 88, 12, '#34D399');
      }
      if (hooked) {
        ctx.strokeStyle = '#E5C17B'; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.moveTo(px - camX, py); ctx.lineTo(hooked.x - camX, hooked.y); ctx.stroke();
      }
      drawGlossySphere(ctx, px - camX, py, 16, '#38BDF8', { rimColor: '#E5C17B' });
      fx.render(ctx);
      ctx.fillStyle = 'rgba(8,17,24,0.75)'; ctx.beginPath(); ctx.roundRect(VW / 2 - 110, 18, 220, 32, 10); ctx.fill();
      ctx.fillStyle = '#E5C17B'; ctx.font = '800 13px "Cairo", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('اضغط مطولاً للتعلق · أفلت للانطلاق', VW / 2, 39);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('pointerdown', onD);
      window.removeEventListener('pointerup', onU);
      window.removeEventListener('keydown', onKD);
      window.removeEventListener('keyup', onKU);
    };
  }, [resetSignal, difficulty]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#07111A]" />;
};

// ================= #60 BOMB SQUAD (WIRE DEFUSAL UNDER PRESSURE) =================
const BombSquadGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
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
    const palette = [
      { id: 'red', label: 'الأحمر', color: '#EF4444' },
      { id: 'blue', label: 'الأزرق', color: '#38BDF8' },
      { id: 'gold', label: 'الذهبي', color: '#E5C17B' },
      { id: 'green', label: 'الأخضر', color: '#10B981' },
    ];
    let wires: Array<{ id: string; label: string; color: string; y: number; cut: boolean }> = [];
    let targetSeq: string[] = [];
    let stepIdx = 0, level = 1, score = 0, timer = 10, ended = false;

    const buildBomb = () => {
      const shuffled = [...palette].sort(() => Math.random() - 0.5);
      wires = shuffled.map((p, i) => ({ ...p, y: 315 + i * 80, cut: false }));
      targetSeq = [...palette].sort(() => Math.random() - 0.5).map((p) => p.id);
      stepIdx = 0;
      timer = Math.max(4.5, (10.5 - level * 0.55) / Math.sqrt(df.speed));
    };
    buildBomb();

    const toArena = (cx: number, cy: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: (cx - r.left - vp.ox) / vp.scale, y: (cy - r.top - vp.oy) / vp.scale };
    };
    const onD = (e: PointerEvent) => {
      if (ended) return;
      soundEngine.unlock();
      const p = toArena(e.clientX, e.clientY);
      for (const w of wires) {
        if (!w.cut && Math.abs(p.y - w.y) < 32 && p.x > 65 && p.x < VW - 65) {
          w.cut = true;
          if (w.id === targetSeq[stepIdx]) {
            stepIdx++; score += 35;
            fx.burst(p.x, w.y, w.color, 14, 210, 80); fx.text(p.x, w.y - 24, 'ممتاز!', '#34D399', 18); soundEngine.catchBall(2, stepIdx + 2);
            if (stepIdx >= targetSeq.length) {
              level++; score += 100; fx.ring(VW / 2, VH / 2, 180, '#10B981'); soundEngine.levelUp(); buildBomb();
            }
            onScoreRef.current(score);
          } else {
            ended = true; fx.kickShake(18); fx.burst(VW / 2, VH / 2, '#EF4444', 32, 340, 0); soundEngine.explosion(0.95);
            onFinishRef.current({ won: score >= 350, score, subtitle: 'قطعت السلك الخطأ!' });
          }
          break;
        }
      }
    };
    canvas.addEventListener('pointerdown', onD);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!ended) {
        timer -= dt;
        if (timer <= 0) {
          ended = true; fx.kickShake(20); fx.burst(VW / 2, VH / 2, '#EF4444', 36, 350, 0); soundEngine.explosion(0.95);
          onFinishRef.current({ won: score >= 350, score, subtitle: 'انتهى الوقت وانفجرت القنبلة!' });
        }
        fx.step(dt);
      }

      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);
      ctx.fillStyle = '#0D131C'; ctx.fillRect(0, 0, VW, VH);

      // Steel briefcase casing
      ctx.fillStyle = '#1E293B'; ctx.beginPath(); ctx.roundRect(42, 42, VW - 84, VH - 84, 22); ctx.fill();
      ctx.strokeStyle = '#E5C17B'; ctx.lineWidth = 3; ctx.stroke();

      // Digital LED timer
      ctx.fillStyle = '#020617'; ctx.beginPath(); ctx.roundRect(92, 74, VW - 184, 86, 14); ctx.fill();
      ctx.fillStyle = timer < 3 ? '#EF4444' : '#34D399'; ctx.font = '900 46px "Cairo", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`00:${Math.max(0, timer).toFixed(1).padStart(4, '0')}`, VW / 2, 132);

      // Instruction strip showing exact wire order
      ctx.fillStyle = 'rgba(15,23,42,0.9)'; ctx.beginPath(); ctx.roundRect(68, 182, VW - 136, 82, 14); ctx.fill();
      ctx.fillStyle = '#F4EFE6'; ctx.font = '700 14px "Cairo", sans-serif'; ctx.fillText(`اقطع الأسلاك بالترتيب · مستوى ${level}`, VW / 2, 206);
      targetSeq.forEach((id, idx) => {
        const meta = palette.find((p) => p.id === id)!;
        const cx = VW / 2 + (1.5 - idx) * 76;
        ctx.fillStyle = idx < stepIdx ? 'rgba(255,255,255,0.18)' : meta.color;
        ctx.beginPath(); ctx.arc(cx, 238, idx === stepIdx ? 18 : 13, 0, Math.PI * 2); ctx.fill();
        if (idx === stepIdx) { ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 3; ctx.stroke(); }
      });

      // Colored insulated cables
      for (const w of wires) {
        ctx.fillStyle = '#0F172A'; ctx.fillRect(62, w.y - 16, 28, 32); ctx.fillRect(VW - 90, w.y - 16, 28, 32);
        if (w.cut) {
          ctx.strokeStyle = w.color; ctx.lineWidth = 10;
          ctx.beginPath(); ctx.moveTo(90, w.y); ctx.lineTo(VW / 2 - 48, w.y + 18); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(VW - 90, w.y); ctx.lineTo(VW / 2 + 48, w.y - 18); ctx.stroke();
        } else {
          ctx.strokeStyle = w.color; ctx.lineWidth = 14; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(90, w.y); ctx.bezierCurveTo(VW * 0.35, w.y - 14, VW * 0.65, w.y + 14, VW - 90, w.y); ctx.stroke();
          ctx.fillStyle = '#07111A'; ctx.beginPath(); ctx.roundRect(VW / 2 - 46, w.y - 13, 92, 26, 8); ctx.fill();
          ctx.fillStyle = w.color; ctx.font = '800 13px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.fillText(w.label, VW / 2, w.y + 5);
        }
      }

      fx.render(ctx);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onD); };
  }, [resetSignal, difficulty]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#07111A]" />;
};

// ================= #61 LASER BOUNCE (MIRROR OPTICS PUZZLE) =================
const LaserBounceGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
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
    const cols = 5, rows = 5, cell = 84;
    const ox = (VW - cols * cell) / 2, oy = 145;
    let level = 1, score = 0, solvedT = 0, ended = false;
    // Mirrors store '/' (1) or '\' (2) or empty (0)
    let grid: number[][] = [];
    let targetRow = 2;

    const loadLevel = () => {
      grid = Array.from({ length: rows }, () => Array(cols).fill(0));
      // Guarantee solvable 4-mirror zigzag path
      grid[2][1] = 2; // intentionally scrambled start
      grid[2][3] = 1;
      grid[0][3] = 1;
      grid[4][1] = 2;
      grid[1][2] = Math.random() > 0.5 ? 1 : 2;
      grid[3][2] = Math.random() > 0.5 ? 1 : 2;
      targetRow = (level % 3) + 1;
      grid[targetRow][4] = 0;
      // Put random interactive mirrors in middle cells
      for (let r = 0; r < rows; r++) for (let c = 1; c < cols; c++) {
        if (Math.random() < 0.45 && !(r === 2 && c === 0)) grid[r][c] = Math.random() > 0.5 ? 1 : 2;
      }
      grid[2][1] = 1;
      grid[targetRow][3] = 1;
      solvedT = 0;
    };
    loadLevel();

    const trace = () => {
      const pts: Array<{ x: number; y: number }> = [{ x: ox - 18, y: oy + 2 * cell + cell / 2 }];
      let r = 2, c = 0, dr = 0, dc = 1, hitTarget = false;
      for (let step = 0; step < 30; step++) {
        const cx = ox + c * cell + cell / 2, cy = oy + r * cell + cell / 2;
        pts.push({ x: cx, y: cy });
        const m = grid[r][c];
        if (m === 1) { const ndr = -dc; const ndc = -dr; dr = ndr; dc = ndc; } // '/'
        else if (m === 2) { const ndr = dc; const ndc = dr; dr = ndr; dc = ndc; } // '\'
        r += dr; c += dc;
        if (c === cols && r === targetRow) {
          pts.push({ x: ox + cols * cell + 22, y: oy + targetRow * cell + cell / 2 });
          hitTarget = true; break;
        }
        if (r < 0 || r >= rows || c < 0 || c >= cols) {
          pts.push({ x: cx + dc * (cell / 2), y: cy + dr * (cell / 2) }); break;
        }
      }
      return { pts, hitTarget };
    };

    const toArena = (cx: number, cy: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: (cx - r.left - vp.ox) / vp.scale, y: (cy - r.top - vp.oy) / vp.scale };
    };
    const onD = (e: PointerEvent) => {
      if (ended || solvedT > 0) return;
      soundEngine.unlock();
      const p = toArena(e.clientX, e.clientY);
      const c = Math.floor((p.x - ox) / cell), r = Math.floor((p.y - oy) / cell);
      if (r >= 0 && r < rows && c >= 0 && c < cols) {
        grid[r][c] = (grid[r][c] + 1) % 3;
        soundEngine.clink(0.5);
        const res = trace();
        if (res.hitTarget) {
          solvedT = 0.7; score += 100 + level * 20; onScoreRef.current(score);
          fx.burst(ox + cols * cell, oy + targetRow * cell + cell / 2, '#34D399', 22, 260, 0);
          fx.text(VW / 2, oy - 30, `أصبت المنشور! +${100 + level * 20}`, '#34D399', 22);
          soundEngine.levelUp();
        }
      }
    };
    canvas.addEventListener('pointerdown', onD);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (solvedT > 0) {
        solvedT -= dt;
        if (solvedT <= 0) {
          level++;
          if (level > 6) { ended = true; onFinishRef.current({ won: true, score, subtitle: 'أنهيت جميع مراحل انكسار الليزر!' }); }
          else loadLevel();
        }
      }
      fx.step(dt);

      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);
      ctx.fillStyle = '#07111C'; ctx.fillRect(0, 0, VW, VH);

      // Grid board
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const x = ox + c * cell, y = oy + r * cell;
        ctx.fillStyle = (r + c) % 2 === 0 ? '#0F1E2E' : '#132538';
        ctx.fillRect(x, y, cell, cell);
        ctx.strokeStyle = 'rgba(56,189,248,0.14)'; ctx.lineWidth = 1; ctx.strokeRect(x, y, cell, cell);
        const m = grid[r][c];
        if (m === 1 || m === 2) {
          ctx.strokeStyle = '#E5C17B'; ctx.lineWidth = 7; ctx.lineCap = 'round';
          ctx.beginPath();
          if (m === 1) { ctx.moveTo(x + 18, y + cell - 18); ctx.lineTo(x + cell - 18, y + 18); }
          else { ctx.moveTo(x + 18, y + 18); ctx.lineTo(x + cell - 18, y + cell - 18); }
          ctx.stroke();
        }
      }

      // Emitter & Prism
      const emY = oy + 2 * cell + cell / 2;
      ctx.fillStyle = '#EF4444'; ctx.beginPath(); ctx.roundRect(ox - 42, emY - 14, 28, 28, 6); ctx.fill();
      const prY = oy + targetRow * cell + cell / 2;
      drawRadialGlow(ctx, ox + cols * cell + 24, prY, 34, '#34D399', 0.45);
      drawGlossySphere(ctx, ox + cols * cell + 24, prY, 16, '#34D399');

      // Laser beam
      const { pts } = trace();
      ctx.strokeStyle = '#F87171'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
      ctx.beginPath(); pts.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y))); ctx.stroke();
      ctx.strokeStyle = '#FEF2F2'; ctx.lineWidth = 2; ctx.stroke();

      ctx.fillStyle = '#E5C17B'; ctx.font = '800 18px "Cairo", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`انقر أي مربع لتدوير المرآة · المرحلة ${level}/6`, VW / 2, 74);
      fx.render(ctx);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onD); };
  }, [resetSignal, difficulty]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#07111A]" />;
};

// ================= #62 TURRET RAIL (DEFEND ARMORED TRAIN) =================
const TurretRailGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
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
    const tx = VW / 2, ty = VH / 2 + 20;
    let aimAng = -Math.PI / 2, scroll = 0, hp = 100, score = 0, fireT = 0, spawnT = 0.7, ended = false;
    const bullets: Array<{ x: number; y: number; vx: number; vy: number }> = [];
    const raiders: Array<{ x: number; y: number; sp: number; hp: number }> = [];

    const toArena = (cx: number, cy: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: (cx - r.left - vp.ox) / vp.scale, y: (cy - r.top - vp.oy) / vp.scale };
    };
    const updateAim = (e: PointerEvent) => {
      const p = toArena(e.clientX, e.clientY);
      aimAng = Math.atan2(p.y - ty, p.x - tx);
    };
    const onD = (e: PointerEvent) => { soundEngine.unlock(); updateAim(e); };
    const onM = (e: PointerEvent) => updateAim(e);
    canvas.addEventListener('pointerdown', onD);
    window.addEventListener('pointermove', onM);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!ended) {
        scroll += 240 * dt;
        fireT -= dt;
        if (fireT <= 0) {
          fireT = 0.14;
          bullets.push({ x: tx + Math.cos(aimAng) * 32, y: ty + Math.sin(aimAng) * 32, vx: Math.cos(aimAng) * 740, vy: Math.sin(aimAng) * 740 });
        }
        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = Math.max(0.5, 1.15 / df.speed);
          const left = Math.random() > 0.5;
          raiders.push({ x: left ? -25 : VW + 25, y: 120 + Math.random() * (VH - 240), sp: (90 + Math.min(75, score * 0.08)) * df.speed, hp: 2 });
        }
        for (let i = bullets.length - 1; i >= 0; i--) {
          const b = bullets[i]; b.x += b.vx * dt; b.y += b.vy * dt;
          if (b.x < -30 || b.x > VW + 30 || b.y < -30 || b.y > VH + 30) { bullets.splice(i, 1); continue; }
          let hit = false;
          for (let j = raiders.length - 1; j >= 0; j--) {
            const rd = raiders[j];
            if (Math.hypot(b.x - rd.x, b.y - rd.y) < 24) {
              rd.hp--; fx.burst(b.x, b.y, '#FDE047', 4, 140, 0);
              if (rd.hp <= 0) { score += 50; fx.burst(rd.x, rd.y, '#F97316', 16, 230, 0); soundEngine.explosion(0.55); raiders.splice(j, 1); }
              hit = true; break;
            }
          }
          if (hit) bullets.splice(i, 1);
        }
        for (let j = raiders.length - 1; j >= 0; j--) {
          const rd = raiders[j];
          const a = Math.atan2(ty - rd.y, tx - rd.x);
          rd.x += Math.cos(a) * rd.sp * dt; rd.y += Math.sin(a) * rd.sp * dt;
          if (Math.hypot(rd.x - tx, rd.y - ty) < 42) {
            hp -= 15; fx.kickShake(10); fx.burst(rd.x, rd.y, '#EF4444', 14, 210, 0); soundEngine.explosion(0.6); raiders.splice(j, 1);
            if (hp <= 0) { ended = true; soundEngine.gameOver(); onFinishRef.current({ won: score >= 600, score, subtitle: 'تم تدمير القطار المدرع!' }); }
          }
        }
        fx.step(dt); onScoreRef.current(score);
      }

      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);
      ctx.fillStyle = '#4E3724'; ctx.fillRect(0, 0, VW, VH);
      // Moving railway sleepers
      ctx.fillStyle = '#291D14';
      const off = scroll % 44;
      for (let yy = -44; yy < VH + 44; yy += 44) ctx.fillRect(VW / 2 - 58, yy + off, 116, 12);
      ctx.fillStyle = '#94A3B8'; ctx.fillRect(VW / 2 - 38, 0, 8, VH); ctx.fillRect(VW / 2 + 30, 0, 8, VH);

      // Armored train cars
      ctx.fillStyle = '#1E293B'; ctx.beginPath(); ctx.roundRect(VW / 2 - 34, 60, 68, VH - 120, 12); ctx.fill();
      ctx.strokeStyle = '#E5C17B'; ctx.lineWidth = 3; ctx.stroke();

      // Raiders
      for (const rd of raiders) {
        ctx.fillStyle = '#991B1B'; ctx.beginPath(); ctx.roundRect(rd.x - 16, rd.y - 12, 32, 24, 6); ctx.fill();
        ctx.strokeStyle = '#F59E0B'; ctx.lineWidth = 2; ctx.stroke();
      }
      for (const b of bullets) { ctx.fillStyle = '#FDE047'; ctx.beginPath(); ctx.arc(b.x, b.y, 4.5, 0, Math.PI * 2); ctx.fill(); }

      // Rotating turret
      ctx.save(); ctx.translate(tx, ty); ctx.rotate(aimAng);
      ctx.fillStyle = '#E5C17B'; ctx.fillRect(4, -5, 36, 10);
      ctx.fillStyle = '#0F172A'; ctx.beginPath(); ctx.arc(0, 0, 24, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#E5C17B'; ctx.lineWidth = 3; ctx.stroke();
      ctx.restore();

      fx.render(ctx);
      ctx.fillStyle = 'rgba(8,17,24,0.85)'; ctx.beginPath(); ctx.roundRect(16, 16, 146, 20, 8); ctx.fill();
      ctx.fillStyle = hp > 40 ? '#10B981' : '#EF4444'; ctx.beginPath(); ctx.roundRect(19, 19, 140 * Math.max(0, hp / 100), 14, 6); ctx.fill();
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onD); window.removeEventListener('pointermove', onM); };
  }, [resetSignal, difficulty]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#07111A]" />;
};

// ================= #63 WRECKING BALL (DEMOLISH BRICK TOWERS) =================
const WreckingBallGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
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
    const pivot = { x: 165, y: 120 }, ropeLen = 285;
    let ang = -1.05, angV = 0, score = 0, timer = 32, ended = false;
    let blocks: Array<{ x: number; y: number; w: number; h: number; hp: number; vx: number; vy: number; fell?: boolean; color: string }> = [];

    const spawnTower = () => {
      blocks = [];
      const colors = ['#B45309', '#DC2626', '#475569', '#D97706'];
      for (let r = 0; r < 6; r++) {
        for (let c = 0; c < 3; c++) {
          blocks.push({ x: 325 + c * 48, y: VH - 108 - r * 44, w: 44, h: 40, hp: 1, vx: 0, vy: 0, color: colors[r % colors.length] });
        }
      }
    };
    spawnTower();

    const swing = () => {
      if (ended) return;
      soundEngine.unlock();
      angV += (ang < 0 ? 3.8 : -3.8) * Math.sqrt(df.speed);
      soundEngine.bowRelease();
    };
    canvas.addEventListener('pointerdown', swing);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      if (!ended) {
        timer -= dt;
        const grav = -8.5 * Math.sin(ang);
        angV = (angV + grav * dt) * Math.pow(0.84, dt);
        ang += angV * dt;
        const bx = pivot.x + Math.sin(ang) * ropeLen;
        const by = pivot.y + Math.cos(ang) * ropeLen;

        for (const bl of blocks) {
          if (bl.fell) {
            bl.vy += 680 * dt; bl.x += bl.vx * dt; bl.y += bl.vy * dt; continue;
          }
          if (bx + 26 > bl.x && bx - 26 < bl.x + bl.w && by + 26 > bl.y && by - 26 < bl.y + bl.h) {
            bl.fell = true; bl.vx = 220 + Math.abs(angV) * 90; bl.vy = -120 - Math.random() * 140;
            score += 30; fx.burst(bl.x + bl.w / 2, bl.y + bl.h / 2, bl.color, 9, 200, 300); fx.kickShake(6); soundEngine.woodTap(0.9);
          }
        }
        if (blocks.every((b) => b.fell)) {
          score += 120; fx.text(VW / 2, 220, 'هدم كامل! +120', '#FDE047', 24); soundEngine.levelUp(); spawnTower();
        }
        if (timer <= 0) { ended = true; soundEngine.gameOver(); onFinishRef.current({ won: score >= 450, score, subtitle: 'انتهى وقت الهدم' }); }
        fx.step(dt); onScoreRef.current(score);
      }

      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);
      ctx.fillStyle = '#0F1C2E'; ctx.fillRect(0, 0, VW, VH);
      ctx.fillStyle = '#334155'; ctx.fillRect(0, VH - 68, VW, 68);
      // Crane beam
      ctx.fillStyle = '#F59E0B'; ctx.fillRect(pivot.x - 10, 0, 20, pivot.y);
      ctx.beginPath(); ctx.arc(pivot.x, pivot.y, 14, 0, Math.PI * 2); ctx.fill();

      for (const bl of blocks) {
        if (bl.y > VH + 80) continue;
        ctx.fillStyle = bl.color; ctx.fillRect(bl.x, bl.y, bl.w, bl.h);
        ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2; ctx.strokeRect(bl.x, bl.y, bl.w, bl.h);
      }

      const bx = pivot.x + Math.sin(ang) * ropeLen;
      const by = pivot.y + Math.cos(ang) * ropeLen;
      ctx.strokeStyle = '#94A3B8'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(pivot.x, pivot.y); ctx.lineTo(bx, by); ctx.stroke();
      drawGlossySphere(ctx, bx, by, 28, '#1E293B', { rimColor: '#E5C17B' });

      ctx.fillStyle = 'rgba(8,17,24,0.85)'; ctx.beginPath(); ctx.roundRect(VW / 2 - 58, 18, 116, 36, 12); ctx.fill();
      ctx.fillStyle = '#FDE047'; ctx.font = '800 18px "Cairo", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`⏱ ${Math.max(0, timer).toFixed(0)}s`, VW / 2, 42);
      fx.render(ctx);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', swing); };
  }, [resetSignal, difficulty]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#07111A]" />;
};

// ================= #64 LAVA FLOOR ESCAPE (RISING VOLCANIC MAGMA) =================
const LavaFloorEscapeGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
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
    let px = VW / 2, py = VH - 140, vx = 0, vy = 0, targetX: number | null = null, lavaY = VH - 35, camY = 0, score = 0, ended = false;
    const ledges: Array<{ x: number; y: number; w: number; crumble?: boolean }> = [];
    for (let i = 0; i < 16; i++) ledges.push({ x: 60 + Math.random() * (VW - 200), y: VH - 90 - i * 86, w: 120, crumble: i > 3 && i % 4 === 0 });
    ledges[0] = { x: VW / 2 - 80, y: VH - 110, w: 160 };

    const toArena = (cx: number, cy: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: (cx - r.left - vp.ox) / vp.scale, y: (cy - r.top - vp.oy) / vp.scale };
    };
    const onM = (e: PointerEvent) => { targetX = toArena(e.clientX, e.clientY).x; };
    const onD = (e: PointerEvent) => {
      soundEngine.unlock();
      targetX = toArena(e.clientX, e.clientY).x;
      if (Math.abs(vy) < 40) { vy = -560; soundEngine.bowRelease(); }
    };
    canvas.addEventListener('pointerdown', onD);
    window.addEventListener('pointermove', onM);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      if (!ended) {
        if (targetX !== null) vx = Math.max(-360, Math.min(360, (targetX - px) * 7));
        else vx *= Math.pow(0.08, dt);
        px += vx * dt;
        if (px < 24) px = VW - 24;
        if (px > VW - 24) px = 24;

        vy += 1180 * dt;
        const prevY = py;
        py += vy * dt;
        if (vy > 0) {
          for (const l of ledges) {
            if (px > l.x - 16 && px < l.x + l.w + 16 && prevY + 18 <= l.y + 8 && py + 18 >= l.y) {
              py = l.y - 18; vy = l.crumble ? -690 : -590;
              fx.burst(px, l.y, l.crumble ? '#FDE047' : '#F97316', 6, 150, 120); soundEngine.woodTap(0.95);
            }
          }
        }
        camY = Math.min(camY, py - VH * 0.42);
        lavaY -= (56 + Math.min(72, score * 0.09)) * df.speed * dt;
        score = Math.max(score, Math.floor((VH - 140 - py) * 0.14));

        const topY = Math.min(...ledges.map((l) => l.y));
        if (topY > camY - 120) {
          ledges.push({ x: 50 + Math.random() * (VW - 190), y: topY - (84 + Math.random() * 14), w: Math.max(82, 125 - score * 0.06), crumble: Math.random() < 0.25 });
        }
        if (py + 18 >= lavaY) {
          ended = true; fx.kickShake(16); fx.burst(px, py - camY, '#EF4444', 28, 300, 0); soundEngine.explosion(0.85);
          onFinishRef.current({ won: score >= 280, score, subtitle: 'التهمتك الحمم البركانية!' });
        }
        fx.step(dt); onScoreRef.current(score);
      }

      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);
      ctx.fillStyle = '#1A0B0A'; ctx.fillRect(0, 0, VW, VH);

      for (const l of ledges) {
        const sy = l.y - camY;
        if (sy < -20 || sy > VH + 20) continue;
        ctx.fillStyle = l.crumble ? '#F59E0B' : '#475569';
        ctx.beginPath(); ctx.roundRect(l.x, sy, l.w, 16, 6); ctx.fill();
        ctx.strokeStyle = l.crumble ? '#FEF08A' : '#94A3B8'; ctx.lineWidth = 2; ctx.stroke();
      }
      drawGlossySphere(ctx, px, py - camY, 18, '#38BDF8', { rimColor: '#E5C17B' });

      // Rising molten lava surface
      const ly = lavaY - camY;
      const lg = ctx.createLinearGradient(0, ly, 0, VH);
      lg.addColorStop(0, '#FDE047'); lg.addColorStop(0.18, '#EF4444'); lg.addColorStop(1, '#7F1D1D');
      ctx.fillStyle = lg; ctx.fillRect(0, ly, VW, VH - ly + 60);

      fx.render(ctx);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onD); window.removeEventListener('pointermove', onM); };
  }, [resetSignal, difficulty]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#07111A]" />;
};

// ================= #65 METEOR SHIELD (360° ORBITAL PLANET GUARD) =================
const MeteorShieldGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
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
    const cx = VW / 2, cy = VH / 2, shieldR = 96;
    let shieldAng = 0, hp = 4, score = 0, spawnT = 0.7, ended = false;
    const meteors: Array<{ x: number; y: number; vx: number; vy: number; r: number; gold?: boolean }> = [];

    const toArena = (x: number, y: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: (x - r.left - vp.ox) / vp.scale, y: (y - r.top - vp.oy) / vp.scale };
    };
    const updateAng = (e: PointerEvent) => {
      const p = toArena(e.clientX, e.clientY);
      shieldAng = Math.atan2(p.y - cy, p.x - cx);
    };
    const onDown = (e: PointerEvent) => { soundEngine.unlock(); updateAng(e); };
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', updateAng);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!ended) {
        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = Math.max(0.38, 0.95 / df.speed);
          const a = Math.random() * Math.PI * 2;
          const sp = (145 + Math.min(130, score * 0.14)) * df.speed;
          meteors.push({ x: cx + Math.cos(a) * 390, y: cy + Math.sin(a) * 390, vx: -Math.cos(a) * sp, vy: -Math.sin(a) * sp, r: 12, gold: Math.random() < 0.2 });
        }
        for (let i = meteors.length - 1; i >= 0; i--) {
          const m = meteors[i];
          m.x += m.vx * dt; m.y += m.vy * dt;
          const d = Math.hypot(m.x - cx, m.y - cy);
          const ma = Math.atan2(m.y - cy, m.x - cx);
          const diff = Math.abs(Math.atan2(Math.sin(ma - shieldAng), Math.cos(ma - shieldAng)));
          if (d <= shieldR + 10 && d >= shieldR - 14 && diff <= 0.68) {
            score += m.gold ? 80 : 25;
            fx.burst(m.x, m.y, m.gold ? '#FDE047' : '#38BDF8', 10, 210, 0);
            fx.ring(cx, cy, shieldR + 18, m.gold ? '#FDE047' : '#38BDF8');
            soundEngine.clink(0.85);
            meteors.splice(i, 1);
            continue;
          }
          if (d <= 56) {
            hp -= m.gold ? 0 : 1;
            fx.kickShake(14); fx.burst(m.x, m.y, '#EF4444', 18, 250, 0); soundEngine.explosion(0.75);
            meteors.splice(i, 1);
            if (hp <= 0) { ended = true; soundEngine.gameOver(); onFinishRef.current({ won: score >= 500, score, subtitle: 'تحطم الكوكب من النيازك!' }); }
          }
        }
        fx.step(dt); onScoreRef.current(score);
      }

      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);
      ctx.fillStyle = '#050A14'; ctx.fillRect(0, 0, VW, VH);
      drawRadialGlow(ctx, cx, cy, 130, '#38BDF8', 0.25);

      // Planet Earth
      drawGlossySphere(ctx, cx, cy, 50, '#0284C7', { rimColor: '#6EE7B7' });
      // Rotating plasma shield arc
      ctx.strokeStyle = '#E5C17B'; ctx.lineWidth = 10; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(cx, cy, shieldR, shieldAng - 0.62, shieldAng + 0.62); ctx.stroke();

      for (const m of meteors) drawGlossySphere(ctx, m.x, m.y, m.r, m.gold ? '#E5C17B' : '#EF4444');
      fx.render(ctx);
      ctx.fillStyle = 'rgba(8,17,24,0.85)'; ctx.beginPath(); ctx.roundRect(16, 16, 132, 34, 10); ctx.fill();
      for (let i = 0; i < 4; i++) { ctx.fillStyle = i < hp ? '#10B981' : 'rgba(255,255,255,0.16)'; ctx.beginPath(); ctx.arc(38 + i * 28, 33, 8, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onDown); window.removeEventListener('pointermove', updateAng); };
  }, [resetSignal, difficulty]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#050A14]" />;
};

export const MegaActionArena: React.FC<GameRuntimeProps> = (props) => {
  switch (props.game.engine) {
    case 'droneTunnel': return <DroneTunnelGame {...props} />;
    case 'grapplingHook': return <GrapplingHookGame {...props} />;
    case 'bombSquad': return <BombSquadGame {...props} />;
    case 'laserBounce': return <LaserBounceGame {...props} />;
    case 'turretRail': return <TurretRailGame {...props} />;
    case 'wreckingBall': return <WreckingBallGame {...props} />;
    case 'lavaFloorEscape': return <LavaFloorEscapeGame {...props} />;
    case 'meteorShield':
    default: return <MeteorShieldGame {...props} />;
  }
};
