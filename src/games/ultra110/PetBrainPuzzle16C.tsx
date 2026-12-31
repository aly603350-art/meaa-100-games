import React, { useEffect, useRef } from 'react';
import { soundEngine } from '../../game/sound';
import {
  diffFactor,
  drawBloomOrb,
  drawGlossySphere,
  effStage,
  fitViewport,
  JuiceFX,
} from '../../game/realEngine';
import { GameRuntimeProps } from '../../hub/types';

// ================= #77 LAMAR - IDLE VLOGGER (لامار: صانع المحتوى) =================
const LamarVloggerGame: React.FC<GameRuntimeProps> = ({
  resetSignal,
  difficulty,
  level: rawLevel = 1,
  onScoreChange,
  onFinish,
}) => {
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

    const VW = 540;
    const VH = 720;
    let vp = fitViewport(canvas, VW, VH);
    const fx = new JuiceFX();
    const df = diffFactor(difficulty, rawLevel);
    const st = effStage(rawLevel);

    const targetCash = Math.round((420 + st * 145) * (0.85 + df.ai * 0.2));
    let cash = 0;
    let subs = 100;
    let camLv = 1;
    let micLv = 1;
    let lightLv = 1;
    let pcLv = 1;
    let timeLeft = Math.max(48, 68 - st * 1.1);
    let hype = 0;
    let flash = 0;
    let ended = false;
    let t = 0;
    const floaters: { x: number; y: number; text: string; life: number }[] = [];

    const upgrades = [
      { id: 'cam', label: 'كاميرا 4K', x: 24, y: 496, w: 238, h: 74, color: '#0284C7', getCost: () => Math.round(45 * Math.pow(1.45, camLv - 1)), getLv: () => camLv },
      { id: 'mic', label: 'مايك احترافي', x: 278, y: 496, w: 238, h: 74, color: '#9333EA', getCost: () => Math.round(55 * Math.pow(1.45, micLv - 1)), getLv: () => micLv },
      { id: 'light', label: 'إضاءة استوديو', x: 24, y: 584, w: 238, h: 74, color: '#D97706', getCost: () => Math.round(65 * Math.pow(1.45, lightLv - 1)), getLv: () => lightLv },
      { id: 'pc', label: 'كمبيوتر مونتاج', x: 278, y: 584, w: 238, h: 74, color: '#059669', getCost: () => Math.round(80 * Math.pow(1.45, pcLv - 1)), getLv: () => pcLv },
    ];

    const recordValue = () => Math.round((8 + camLv * 5 + micLv * 4 + lightLv * 6 + pcLv * 7) * (hype > 0 ? 2 : 1));
    const finish = (won: boolean, subtitle: string) => {
      if (ended) return;
      ended = true;
      if (won) soundEngine.levelUp();
      else soundEngine.gameOver();
      onScoreRef.current(Math.round(cash));
      onFinishRef.current({ won, score: Math.round(cash), subtitle });
    };

    const onDown = (e: PointerEvent) => {
      if (ended) return;
      const r = canvas.getBoundingClientRect();
      const x = (e.clientX - r.left - vp.ox) / vp.scale;
      const y = (e.clientY - r.top - vp.oy) / vp.scale;

      // Upgrade cards
      for (const u of upgrades) {
        if (x >= u.x && x <= u.x + u.w && y >= u.y && y <= u.y + u.h) {
          const cost = u.getCost();
          if (cash >= cost) {
            cash -= cost;
            if (u.id === 'cam') camLv++;
            else if (u.id === 'mic') micLv++;
            else if (u.id === 'light') lightLv++;
            else pcLv++;
            fx.burst(u.x + u.w * 0.5, u.y + u.h * 0.5, '#FACC15', 10, 120);
            soundEngine.catchBall(1, 2);
          } else {
            soundEngine.tick(true);
          }
          return;
        }
      }

      // Record video action (anywhere above upgrade panel)
      if (y < 485) {
        const gain = recordValue();
        cash += gain;
        subs += Math.round(gain * 0.9);
        flash = 0.25;
        if (Math.random() < 0.14) hype = 5;
        floaters.push({ x: Math.max(80, Math.min(VW - 80, x)), y: Math.max(150, y), text: `+$${gain}`, life: 0.9 });
        fx.burst(x, y, '#FACC15', 5, 90);
        soundEngine.tick(true);
        onScoreRef.current(Math.round(cash));
        if (cash >= targetCash) finish(true, `وصلت للهدف! المتابعون: ${subs}`);
      }
    };
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };

    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('resize', onResize);

    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      t += dt;
      if (!ended) {
        timeLeft -= dt;
        hype = Math.max(0, hype - dt);
        flash = Math.max(0, flash - dt);
        // Passive income from upgraded PC & Mic
        const passive = (camLv * 1.4 + micLv * 1.6 + lightLv * 1.8 + pcLv * 2.5) * (hype > 0 ? 1.8 : 1);
        cash += passive * dt;
        subs += Math.round(passive * dt * 0.5);
        onScoreRef.current(Math.round(cash));
        if (cash >= targetCash) finish(true, `أصبح لديك ${subs} متابع وحققت هدف المرحلة!`);
        if (timeLeft <= 0) finish(false, 'انتهى وقت البث قبل بلوغ الهدف المالي!');
      }
      for (let i = floaters.length - 1; i >= 0; i--) {
        floaters[i].y -= 65 * dt;
        floaters[i].life -= dt;
        if (floaters[i].life <= 0) floaters.splice(i, 1);
      }
      fx.step(dt);

      ctx.save();
      ctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0);
      ctx.fillStyle = '#0F172A'; ctx.fillRect(0, 0, vp.w, vp.h);
      const __sh = fx.shakeOffset(); ctx.translate(vp.ox + __sh.x, vp.oy + __sh.y);
      ctx.scale(vp.scale, vp.scale);

      // Studio room
      const bg = ctx.createLinearGradient(0, 0, 0, 480);
      bg.addColorStop(0, hype > 0 ? '#581C87' : '#1E293B');
      bg.addColorStop(1, '#0F172A');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, VW, 480);
      drawBloomOrb(ctx, 270, 220, 120 + Math.min(40, lightLv * 8), hype > 0 ? '#EC4899' : '#38BDF8', 0.35);

      // Desk & monitor
      ctx.fillStyle = '#78350F'; ctx.fillRect(46, 330, VW - 92, 26);
      ctx.fillStyle = '#1E293B'; ctx.fillRect(195, 250, 150, 82);
      ctx.fillStyle = '#0EA5E9'; ctx.fillRect(203, 258, 134, 64);

      // Lamar character
      const bob = Math.sin(t * 4) * 3;
      ctx.fillStyle = '#3B82F6';
      ctx.beginPath(); ctx.roundRect(232, 210 + bob, 76, 86, 22); ctx.fill();
      ctx.fillStyle = '#FDBA74';
      ctx.beginPath(); ctx.arc(270, 184 + bob, 28, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1E293B'; ctx.beginPath(); ctx.arc(260, 182 + bob, 4, 0, Math.PI * 2); ctx.arc(280, 182 + bob, 4, 0, Math.PI * 2); ctx.fill();

      // Big Record CTA button
      ctx.fillStyle = flash > 0 ? '#FACC15' : '#EF4444';
      ctx.beginPath(); ctx.roundRect(120, 385, 300, 72, 20); ctx.fill();
      ctx.fillStyle = '#FFFFFF'; ctx.font = '900 20px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(`🎥 صوّر فيديو (+$${recordValue()})`, VW * 0.5, 421);

      // Upgrades tray
      ctx.fillStyle = '#111827'; ctx.fillRect(0, 480, VW, VH - 480);
      for (const u of upgrades) {
        const cost = u.getCost();
        const can = cash >= cost;
        ctx.fillStyle = can ? u.color : '#334155';
        ctx.beginPath(); ctx.roundRect(u.x, u.y, u.w, u.h, 14); ctx.fill();
        ctx.fillStyle = '#FFFFFF'; ctx.font = '800 15px "Cairo", sans-serif';
        ctx.fillText(`${u.label} (م${u.getLv()})`, u.x + u.w * 0.5, u.y + 26);
        ctx.fillStyle = can ? '#FEF08A' : '#94A3B8'; ctx.font = '700 13px "Cairo", sans-serif';
        ctx.fillText(`ترقية: $${cost}`, u.x + u.w * 0.5, u.y + 52);
      }

      // Floaters
      for (const fl of floaters) {
        ctx.globalAlpha = Math.max(0, fl.life);
        ctx.fillStyle = '#FACC15'; ctx.font = '900 20px "Cairo", sans-serif';
        ctx.fillText(fl.text, fl.x, fl.y);
      }
      ctx.globalAlpha = 1;

      // Top HUD
      ctx.fillStyle = 'rgba(15,23,42,0.9)';
      ctx.beginPath(); ctx.roundRect(18, 14, VW - 36, 56, 12); ctx.fill();
      ctx.fillStyle = '#334155'; ctx.fillRect(34, 26, VW - 68, 9);
      ctx.fillStyle = '#22C55E'; ctx.fillRect(34, 26, (VW - 68) * Math.min(1, cash / targetCash), 9);
      ctx.fillStyle = '#F8FAFC'; ctx.font = '700 13px "Cairo", sans-serif';
      ctx.fillText(`الهدف: $${Math.floor(cash)}/$${targetCash}  ·  المتابعون: ${subs}  ·  ${Math.ceil(timeLeft)}ث`, VW * 0.5, 54);

      fx.render(ctx);
      ctx.strokeStyle = hype > 0 ? '#EC4899' : '#38BDF8'; ctx.lineWidth = 4; ctx.strokeRect(2, 2, VW - 4, VH - 4);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('resize', onResize);
    };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#0F172A]" />;
};

// ================= #94 FLOW LEGENDS (أسطورة التدفق: حفر المسار) =================
const FlowLegendsGame: React.FC<GameRuntimeProps> = ({
  resetSignal,
  difficulty,
  level: rawLevel = 1,
  onScoreChange,
  onFinish,
}) => {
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

    const VW = 540;
    const VH = 720;
    let vp = fitViewport(canvas, VW, VH);
    const fx = new JuiceFX();
    const df = diffFactor(difficulty, rawLevel);

    const cols = 12;
    const rows = 16;
    const cell = 40;
    const ox = (VW - cols * cell) * 0.5;
    const oy = 68;

    // 0 = dirt, 1 = carved, 2 = rock/lava
    const grid: number[][] = Array.from({ length: rows }, () => Array(cols).fill(0));
    const seed = Math.round(rawLevel) % 4;
    const srcCol = seed === 1 ? 8 : 3;
    const dstCol = seed === 2 ? 3 : 8;
    // Open start & end chambers
    for (let r = 0; r < 2; r++) for (let c = srcCol - 1; c <= srcCol + 1; c++) if (c >= 0 && c < cols) grid[r][c] = 1;
    for (let r = rows - 2; r < rows; r++) for (let c = dstCol - 1; c <= dstCol + 1; c++) if (c >= 0 && c < cols) grid[r][c] = 1;
    // Rocks obstacles (always leave wide bypasses!)
    const rockRowA = 5 + (seed % 2);
    const rockRowB = 10;
    for (let c = 2; c <= 6; c++) grid[rockRowA][seed === 1 ? c + 3 : c] = 2;
    for (let c = 4; c <= 8; c++) grid[rockRowB][seed === 2 ? c - 2 : c] = 2;

    interface Drop { x: number; y: number; vx: number; vy: number; }
    let drops: Drop[] = [];
    let filled = 0;
    const targetFill = 22;
    let carving = false;
    let flowing = false;
    let spawnCd = 0;
    let score = 0;
    let ended = false;

    const finish = (won: boolean, subtitle: string) => {
      if (ended) return;
      ended = true;
      if (won) soundEngine.levelUp();
      else soundEngine.gameOver();
      onScoreRef.current(Math.round(score));
      onFinishRef.current({ won, score: Math.round(score), subtitle });
    };

    const carveAt = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      const x = (clientX - rect.left - vp.ox) / vp.scale;
      const y = (clientY - rect.top - vp.oy) / vp.scale;
      const c = Math.floor((x - ox) / cell);
      const r = Math.floor((y - oy) / cell);
      if (r >= 0 && r < rows && c >= 0 && c < cols) {
        if (grid[r][c] === 0) {
          grid[r][c] = 1;
          score += 5;
          onScoreRef.current(Math.round(score));
        }
        // Carve 1 extra brush width gently
        if (r + 1 < rows && grid[r + 1][c] === 0) grid[r + 1][c] = 1;
      }
    };

    const onDown = (e: PointerEvent) => {
      carving = true;
      flowing = true;
      carveAt(e.clientX, e.clientY);
      try { canvas.setPointerCapture(e.pointerId); } catch {}
    };
    const onMove = (e: PointerEvent) => {
      if (!carving) return;
      carveAt(e.clientX, e.clientY);
    };
    const onUp = () => { carving = false; };
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    window.addEventListener('resize', onResize);

    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      if (!ended) {
        if (flowing && drops.length < 48) {
          spawnCd -= dt;
          if (spawnCd <= 0) {
            spawnCd = 0.22;
            drops.push({
              x: ox + (srcCol + 0.5) * cell + (Math.random() - 0.5) * 18,
              y: oy + 26,
              vx: (Math.random() - 0.5) * 30,
              vy: 40,
            });
          }
        }
        for (let i = drops.length - 1; i >= 0; i--) {
          const d = drops[i];
          d.vy = Math.min(240, d.vy + 320 * dt);
          const nx = d.x + d.vx * dt;
          const ny = d.y + d.vy * dt;
          const c = Math.floor((nx - ox) / cell);
          const r = Math.floor((ny - oy) / cell);
          if (r >= rows - 2 && Math.abs(c - dstCol) <= 1) {
            filled++;
            score += Math.round(28 * df.mult);
            onScoreRef.current(Math.round(score));
            fx.burst(d.x, d.y, '#38BDF8', 5, 70);
            soundEngine.catchBall(1, 2);
            drops.splice(i, 1);
            if (filled >= targetFill) finish(true, 'امتلأ الخزان بالمياه العذبة بنجاح!');
            continue;
          }
          if (r >= 0 && r < rows && c >= 0 && c < cols && grid[r][c] === 1) {
            d.x = nx; d.y = ny;
          } else {
            // Try sliding left/right inside open channel
            const cl = Math.floor((d.x - 18 - ox) / cell);
            const cr = Math.floor((d.x + 18 - ox) / cell);
            const rc = Math.floor((d.y - oy) / cell);
            if (rc >= 0 && rc < rows && cl >= 0 && grid[rc][cl] === 1) {
              d.vx = -95; d.x += d.vx * dt;
            } else if (rc >= 0 && rc < rows && cr < cols && grid[rc][cr] === 1) {
              d.vx = 95; d.x += d.vx * dt;
            } else {
              d.vx *= -0.5; d.vy = 0;
            }
          }
        }
      }
      fx.step(dt);

      ctx.save();
      ctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0);
      ctx.fillStyle = '#0F172A'; ctx.fillRect(0, 0, vp.w, vp.h);
      const __sh = fx.shakeOffset(); ctx.translate(vp.ox + __sh.x, vp.oy + __sh.y);
      ctx.scale(vp.scale, vp.scale);

      // Soil grid
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = ox + c * cell;
          const y = oy + r * cell;
          if (grid[r][c] === 0) {
            ctx.fillStyle = (r + c) % 2 === 0 ? '#92400E' : '#78350F';
          } else if (grid[r][c] === 1) {
            ctx.fillStyle = '#1E293B';
          } else {
            ctx.fillStyle = '#475569';
          }
          ctx.fillRect(x, y, cell + 0.5, cell + 0.5);
          if (grid[r][c] === 2) {
            ctx.fillStyle = '#64748B';
            ctx.fillRect(x + 4, y + 4, cell - 8, cell - 8);
          }
        }
      }

      // Source & cistern indicators
      ctx.fillStyle = '#0EA5E9';
      ctx.beginPath(); ctx.roundRect(ox + (srcCol - 1) * cell, oy, cell * 3, 28, 8); ctx.fill();
      ctx.fillStyle = '#FFFFFF'; ctx.font = '800 12px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('المصدر 💧', ox + (srcCol + 0.5) * cell, oy + 14);

      const dstY = oy + (rows - 1.3) * cell;
      ctx.fillStyle = '#0F172A';
      ctx.beginPath(); ctx.roundRect(ox + (dstCol - 1) * cell, dstY, cell * 3, 44, 10); ctx.fill();
      ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#38BDF8';
      const fw = Math.min(1, filled / targetFill) * (cell * 3 - 8);
      ctx.fillRect(ox + (dstCol - 1) * cell + 4, dstY + 8, fw, 28);
      ctx.fillStyle = '#FFFFFF'; ctx.fillText(`${filled}/${targetFill}`, ox + (dstCol + 0.5) * cell, dstY + 22);

      // Water particles
      for (const d of drops) {
        drawGlossySphere(ctx, d.x, d.y, 8, '#38BDF8');
      }

      // HUD
      ctx.fillStyle = 'rgba(15,23,42,0.88)';
      ctx.beginPath(); ctx.roundRect(18, 14, VW - 36, 42, 10); ctx.fill();
      ctx.fillStyle = '#F8FAFC'; ctx.font = '700 13px "Cairo", sans-serif';
      ctx.fillText(`احفر التراب بإصبعك لتوجيه المياه نحو الخزان (${filled}/${targetFill})`, VW * 0.5, 35);

      fx.render(ctx);
      ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 4; ctx.strokeRect(2, 2, VW - 4, VH - 4);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      window.removeEventListener('resize', onResize);
    };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#0F172A]" />;
};

// ================= #95 SAVE THE PET (أنقذ الحيوان) =================
const SaveThePetGame: React.FC<GameRuntimeProps> = ({
  resetSignal,
  difficulty,
  level: rawLevel = 1,
  onScoreChange,
  onFinish,
}) => {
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

    const VW = 540;
    const VH = 720;
    let vp = fitViewport(canvas, VW, VH);
    const fx = new JuiceFX();
    const df = diffFactor(difficulty, rawLevel);
    const st = effStage(rawLevel);

    const floorY = 570;
    const dog = { x: 270, y: floorY - 36, r: 30 };
    const hive = { x: Math.round(rawLevel) % 2 === 0 ? 115 : 425, y: 155 };
    interface Bee { x: number; y: number; vx: number; vy: number; }
    let linePts: { x: number; y: number }[] = [];
    let bees: Bee[] = [];
    let phase: 'draw' | 'swarm' = 'draw';
    let drawing = false;
    let survive = 5.5;
    let inkLeft = 100;
    let score = 0;
    let ended = false;

    const finish = (won: boolean, subtitle: string) => {
      if (ended) return;
      ended = true;
      if (won) soundEngine.levelUp();
      else soundEngine.gameOver();
      onScoreRef.current(Math.round(score));
      onFinishRef.current({ won, score: Math.round(score), subtitle });
    };

    const startSwarm = () => {
      if (phase === 'swarm') return;
      phase = 'swarm';
      const count = Math.min(10, 5 + Math.floor(st * 0.55));
      bees = Array.from({ length: count }, (_, i) => ({
        x: hive.x + (Math.random() - 0.5) * 32,
        y: hive.y + 18 + (i % 3) * 14,
        vx: (Math.random() - 0.5) * 120,
        vy: 60 + Math.random() * 80,
      }));
      soundEngine.tick(true);
    };

    const toPt = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left - vp.ox) / vp.scale, y: (e.clientY - r.top - vp.oy) / vp.scale };
    };
    const onDown = (e: PointerEvent) => {
      if (ended || phase !== 'draw') return;
      drawing = true;
      linePts = [toPt(e)];
      try { canvas.setPointerCapture(e.pointerId); } catch {}
    };
    const onMove = (e: PointerEvent) => {
      if (!drawing || phase !== 'draw' || inkLeft <= 0) return;
      const p = toPt(e);
      const prev = linePts[linePts.length - 1];
      const d = Math.hypot(p.x - prev.x, p.y - prev.y);
      if (d > 8) {
        linePts.push(p);
        inkLeft = Math.max(0, inkLeft - d * 0.14);
      }
    };
    const onUp = () => {
      if (!drawing) return;
      drawing = false;
      if (linePts.length > 3) startSwarm();
    };
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    window.addEventListener('resize', onResize);

    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      if (!ended && phase === 'swarm') {
        survive -= dt;
        const beeSpd = (145 + st * 8) * df.ai * 0.78;
        for (const b of bees) {
          const dx = dog.x - b.x;
          const dy = dog.y - b.y;
          const d = Math.hypot(dx, dy) || 1;
          b.vx += ((dx / d) * beeSpd - b.vx) * dt * 2.8;
          b.vy += ((dy / d) * beeSpd - b.vy) * dt * 2.8;
          const nx = b.x + b.vx * dt;
          const ny = b.y + b.vy * dt;

          // Collide with drawn shield line segments
          let blocked = false;
          for (let i = 0; i < linePts.length; i += 2) {
            const p = linePts[i];
            const dist = Math.hypot(nx - p.x, ny - p.y);
            if (dist < 22) {
              const rx = (b.x - p.x) / (dist || 1);
              const ry = (b.y - p.y) / (dist || 1);
              b.vx = rx * 175;
              b.vy = ry * 175;
              b.x += rx * 5;
              b.y += ry * 5;
              blocked = true;
              break;
            }
          }
          if (!blocked) { b.x = nx; b.y = ny; }

          if (Math.hypot(b.x - dog.x, b.y - dog.y) < dog.r + 10) {
            fx.kickShake(12);
            fx.burst(dog.x, dog.y, '#EF4444', 14, 130);
            finish(false, 'لدغت النحلة الحيوان الأليف!');
            break;
          }
        }
        if (survive <= 0 && !ended) {
          score = Math.round((450 + inkLeft * 4) * df.mult);
          finish(true, 'حميت الجرو بنجاح من سرب النحل!');
        }
      }
      fx.step(dt);

      ctx.save();
      ctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0);
      ctx.fillStyle = '#0F172A'; ctx.fillRect(0, 0, vp.w, vp.h);
      const __sh = fx.shakeOffset(); ctx.translate(vp.ox + __sh.x, vp.oy + __sh.y);
      ctx.scale(vp.scale, vp.scale);

      // Sunny meadow
      const sky = ctx.createLinearGradient(0, 0, 0, floorY);
      sky.addColorStop(0, '#7DD3FC'); sky.addColorStop(1, '#FEF9C3');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, VW, floorY);
      ctx.fillStyle = '#22C55E'; ctx.fillRect(0, floorY, VW, VH - floorY);

      // Beehive
      ctx.fillStyle = '#D97706';
      ctx.beginPath(); ctx.ellipse(hive.x, hive.y, 34, 42, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#78350F'; ctx.beginPath(); ctx.arc(hive.x, hive.y + 12, 10, 0, Math.PI * 2); ctx.fill();

      // Puppy
      ctx.fillStyle = '#D97706';
      ctx.beginPath(); ctx.arc(dog.x, dog.y, dog.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#92400E';
      ctx.beginPath(); ctx.ellipse(dog.x - 24, dog.y - 6, 10, 20, 0.3, 0, Math.PI * 2); ctx.ellipse(dog.x + 24, dog.y - 6, 10, 20, -0.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0F172A'; ctx.beginPath(); ctx.arc(dog.x - 10, dog.y - 6, 4, 0, Math.PI * 2); ctx.arc(dog.x + 10, dog.y - 6, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1E293B'; ctx.beginPath(); ctx.ellipse(dog.x, dog.y + 6, 7, 5, 0, 0, Math.PI * 2); ctx.fill();

      // Shield drawing line
      if (linePts.length > 1) {
        ctx.strokeStyle = '#0F172A'; ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(linePts[0].x, linePts[0].y);
        for (let i = 1; i < linePts.length; i++) ctx.lineTo(linePts[i].x, linePts[i].y);
        ctx.stroke();
      }

      // Bees
      for (const b of bees) {
        ctx.fillStyle = '#FACC15'; ctx.beginPath(); ctx.arc(b.x, b.y, 11, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#0F172A'; ctx.fillRect(b.x - 8, b.y - 3, 16, 4);
      }

      // HUD
      ctx.fillStyle = 'rgba(15,23,42,0.88)';
      ctx.beginPath(); ctx.roundRect(18, 14, VW - 36, 44, 10); ctx.fill();
      ctx.fillStyle = '#F8FAFC'; ctx.font = '700 13px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(
        phase === 'draw'
          ? `ارسم حاجزاً حول الجرو لحمايته · الحبر: ${Math.round(inkLeft)}%`
          : `صمود الحاجز: ${Math.max(0, survive).toFixed(1)}ث`,
        VW * 0.5,
        36
      );

      fx.render(ctx);
      ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 4; ctx.strokeRect(2, 2, VW - 4, VH - 4);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      window.removeEventListener('resize', onResize);
    };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#0F172A]" />;
};

// ================= #96 BRAIN TEST 2 (اختبار الذكاء 2: قصص مخادعة) =================
const BrainTest2Game: React.FC<GameRuntimeProps> = ({
  resetSignal,
  difficulty,
  level: rawLevel = 1,
  onScoreChange,
  onFinish,
}) => {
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

    const VW = 540;
    const VH = 720;
    let vp = fitViewport(canvas, VW, VH);
    const fx = new JuiceFX();
    const df = diffFactor(difficulty, rawLevel);

    const puzzleIdx = (Math.round(rawLevel) - 1) % 6;
    const questions = [
      'أيقظ الأسد النائم من نومه!',
      'أوقف القنبلة بقطع السلك الصحيح!',
      'اضغط على أكبر تفاحة مخفية في المشهد!',
      'اكشف اللص المختبئ خلف الصناديق!',
      'اسحب الشمس لإذابة الجليد عن المفتاح!',
      'ساعد القطة في الوصول إلى السمكة!',
    ];
    let items = [
      { id: 'a', x: 130, y: 390, r: 44, label: '☁️', c: '#94A3B8' },
      { id: 'b', x: 270, y: 390, r: 46, label: '🦁', c: '#F59E0B' },
      { id: 'c', x: 410, y: 390, r: 44, label: '🌙', c: '#6366F1' },
    ];
    if (puzzleIdx === 1) {
      items = [
        { id: 'r', x: 140, y: 400, r: 42, label: '🔴', c: '#EF4444' },
        { id: 'g', x: 270, y: 400, r: 42, label: '🟢', c: '#22C55E' },
        { id: 'b', x: 400, y: 400, r: 42, label: '🔵', c: '#3B82F6' },
      ];
    } else if (puzzleIdx === 2) {
      items = [
        { id: '1', x: 130, y: 360, r: 34, label: '🍎', c: '#DC2626' },
        { id: '2', x: 265, y: 360, r: 40, label: '🍎', c: '#B91C1C' },
        { id: '3', x: 400, y: 360, r: 52, label: '🍎', c: '#EF4444' },
      ];
    } else if (puzzleIdx === 3) {
      items = [
        { id: 'b1', x: 135, y: 410, r: 46, label: '📦', c: '#B45309' },
        { id: 'b2', x: 270, y: 410, r: 46, label: '📦', c: '#D97706' },
        { id: 'b3', x: 405, y: 410, r: 46, label: '📦', c: '#92400E' },
      ];
    } else if (puzzleIdx === 4) {
      items = [
        { id: 'sun', x: 120, y: 195, r: 42, label: '☀️', c: '#FACC15' },
        { id: 'ice', x: 350, y: 420, r: 58, label: '🧊', c: '#38BDF8' },
      ];
    } else if (puzzleIdx === 5) {
      items = [
        { id: 'cat', x: 135, y: 430, r: 42, label: '🐱', c: '#F59E0B' },
        { id: 'fish', x: 410, y: 430, r: 40, label: '🐟', c: '#06B6D4' },
      ];
    }
    const rightIds = ['a', 'g', '3', 'b2', 'sun', 'fish'];
    const hints = [
      'تلميح: اسحب أو انقر الغيمة لتحجب القمر ويشرق النهار!',
      'تلميح: دائماً اقطع السلك الأخضر الآمن!',
      'تلميح: انظر جيداً إلى حجم كل تفاحة!',
      'تلميح: اللص في الصندوق الأوسط!',
      'تلميح: انقر الشمس لتذوب قطعة الجليد!',
      'تلميح: انقر السمكة لإحضارها للقطة!',
    ];

    let hearts = 3;
    let score = 0;
    let ended = false;
    let wrongFlash = 0;

    const finish = (won: boolean, subtitle: string) => {
      if (ended) return;
      ended = true;
      if (won) soundEngine.levelUp();
      else soundEngine.gameOver();
      onScoreRef.current(Math.round(score));
      onFinishRef.current({ won, score: Math.round(score), subtitle });
    };

    const onDown = (e: PointerEvent) => {
      if (ended) return;
      const r = canvas.getBoundingClientRect();
      const x = (e.clientX - r.left - vp.ox) / vp.scale;
      const y = (e.clientY - r.top - vp.oy) / vp.scale;
      for (const it of items) {
        if (Math.hypot(x - it.x, y - it.y) < it.r + 14) {
          if (it.id === rightIds[puzzleIdx]) {
            score = Math.round((400 + hearts * 150) * df.mult);
            fx.burst(it.x, it.y, '#22C55E', 16, 150);
            finish(true, 'إجابة ذكية! حللت اللغز بنجاح!');
          } else {
            hearts--;
            wrongFlash = 0.35;
            fx.kickShake(10);
            soundEngine.kickThud(0.75);
            if (hearts <= 0) finish(false, 'نفدت المحاولات في هذا اللغز!');
          }
          break;
        }
      }
    };
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };

    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('resize', onResize);

    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      wrongFlash = Math.max(0, wrongFlash - dt);
      fx.step(dt);

      ctx.save();
      ctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0);
      ctx.fillStyle = '#0F172A'; ctx.fillRect(0, 0, vp.w, vp.h);
      const __sh = fx.shakeOffset(); ctx.translate(vp.ox + __sh.x, vp.oy + __sh.y);
      ctx.scale(vp.scale, vp.scale);

      ctx.fillStyle = wrongFlash > 0 ? '#FEE2E2' : '#FEF3C7';
      ctx.fillRect(0, 0, VW, VH);

      // Question card
      ctx.fillStyle = '#1E293B';
      ctx.beginPath(); ctx.roundRect(24, 34, VW - 48, 92, 18); ctx.fill();
      ctx.fillStyle = '#FACC15'; ctx.font = '800 13px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(`لغز المرحلة ${Math.round(rawLevel)} · القلوب: ${'♥'.repeat(Math.max(0, hearts))}`, VW * 0.5, 62);
      ctx.fillStyle = '#FFFFFF'; ctx.font = '900 19px "Cairo", sans-serif';
      ctx.fillText(questions[puzzleIdx], VW * 0.5, 98);

      // Interactive items
      for (const it of items) {
        drawGlossySphere(ctx, it.x, it.y, it.r, it.c);
        ctx.font = `${Math.round(it.r * 0.95)}px sans-serif`;
        ctx.fillText(it.label, it.x, it.y + 4);
      }

      // Hint strip
      ctx.fillStyle = 'rgba(15,23,42,0.12)';
      ctx.beginPath(); ctx.roundRect(36, 560, VW - 72, 56, 14); ctx.fill();
      ctx.fillStyle = '#78350F'; ctx.font = '700 14px "Cairo", sans-serif';
      ctx.fillText(hints[puzzleIdx], VW * 0.5, 588);

      fx.render(ctx);
      ctx.strokeStyle = '#F59E0B'; ctx.lineWidth = 4; ctx.strokeRect(2, 2, VW - 4, VH - 4);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('resize', onResize);
    };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#0F172A]" />;
};

// ================= #97 MY TALKING TOM 2 (تومي المتكلم 2) =================
const TalkingTom2Game: React.FC<GameRuntimeProps> = ({
  resetSignal,
  difficulty,
  level: rawLevel = 1,
  onScoreChange,
  onFinish,
}) => {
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

    const VW = 540;
    const VH = 720;
    let vp = fitViewport(canvas, VW, VH);
    const fx = new JuiceFX();
    const df = diffFactor(difficulty, rawLevel);
    const st = effStage(rawLevel);

    let hunger = 45;
    let clean = 48;
    let joy = 40;
    let energy = 52;
    let targetCare = Math.min(96, 82 + Math.floor(st * 1.4));
    let timeLeft = 60;
    let mood = 'سعيد';
    let bounce = 0;
    let score = 0;
    let ended = false;

    const buttons = [
      { id: 'feed', lbl: 'طعام 🍕', x: 20, w: 118, c: '#F97316' },
      { id: 'bath', lbl: 'استحمام 🫧', x: 148, w: 118, c: '#0EA5E9' },
      { id: 'play', lbl: 'لعب ⚽', x: 276, w: 118, c: '#EC4899' },
      { id: 'sleep', lbl: 'نوم 🌙', x: 404, w: 118, c: '#6366F1' },
    ];

    const finish = (won: boolean, subtitle: string) => {
      if (ended) return;
      ended = true;
      if (won) soundEngine.levelUp();
      else soundEngine.gameOver();
      onScoreRef.current(Math.round(score));
      onFinishRef.current({ won, score: Math.round(score), subtitle });
    };

    const act = (id: string) => {
      if (ended) return;
      bounce = 1;
      if (id === 'feed') { hunger = Math.min(100, hunger + 20); mood = 'لذيذ!'; fx.burst(270, 340, '#F97316', 10, 120); }
      else if (id === 'bath') { clean = Math.min(100, clean + 22); mood = 'منتعش!'; fx.burst(270, 340, '#38BDF8', 12, 120); }
      else if (id === 'play') { joy = Math.min(100, joy + 22); energy = Math.max(15, energy - 6); mood = 'ممتع!'; fx.burst(270, 340, '#EC4899', 12, 130); }
      else { energy = Math.min(100, energy + 24); mood = 'نوم هانئ!'; fx.burst(270, 340, '#A78BFA', 10, 90); }
      score += Math.round(35 * df.mult);
      onScoreRef.current(score);
      soundEngine.catchBall(1, 2);
    };

    const onDown = (e: PointerEvent) => {
      if (ended) return;
      const r = canvas.getBoundingClientRect();
      const x = (e.clientX - r.left - vp.ox) / vp.scale;
      const y = (e.clientY - r.top - vp.oy) / vp.scale;
      if (y > 575) {
        for (const b of buttons) if (x >= b.x && x <= b.x + b.w) { act(b.id); return; }
      } else if (Math.hypot(x - 270, y - 340) < 110) {
        joy = Math.min(100, joy + 10);
        mood = 'يضحك!';
        bounce = 1;
        score += 15;
        onScoreRef.current(score);
        fx.burst(x, y, '#F472B6', 8, 95);
        soundEngine.tick(true);
      }
    };
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };

    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('resize', onResize);

    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      bounce = Math.max(0, bounce - dt * 3);
      if (!ended) {
        timeLeft -= dt;
        hunger = Math.max(0, hunger - 1.5 * dt);
        clean = Math.max(0, clean - 1.2 * dt);
        joy = Math.max(0, joy - 1.4 * dt);
        energy = Math.max(0, energy - 1.1 * dt);
        if (hunger >= targetCare && clean >= targetCare && joy >= targetCare && energy >= targetCare) {
          score += Math.round(timeLeft * 10);
          finish(true, `أصبح تومي في قمة السعادة!`);
        } else if (timeLeft <= 0) {
          finish(false, 'انتهى الوقت قبل إكمال العناية بتومي!');
        }
      }
      fx.step(dt);

      ctx.save();
      ctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0);
      ctx.fillStyle = '#0F172A'; ctx.fillRect(0, 0, vp.w, vp.h);
      const __sh = fx.shakeOffset(); ctx.translate(vp.ox + __sh.x, vp.oy + __sh.y);
      ctx.scale(vp.scale, vp.scale);

      const bg = ctx.createLinearGradient(0, 0, 0, VH);
      bg.addColorStop(0, '#38BDF8'); bg.addColorStop(1, '#E0F2FE');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, VW, VH);
      ctx.fillStyle = '#B45309'; ctx.fillRect(0, 485, VW, VH - 485);

      // Cute cat Tom
      const by = 355 - Math.sin(bounce * Math.PI) * 26;
      ctx.fillStyle = '#64748B';
      // Ears
      ctx.beginPath(); ctx.moveTo(195, by - 65); ctx.lineTo(220, by - 135); ctx.lineTo(255, by - 75); ctx.fill();
      ctx.beginPath(); ctx.moveTo(345, by - 65); ctx.lineTo(320, by - 135); ctx.lineTo(285, by - 75); ctx.fill();
      // Body & head
      ctx.beginPath(); ctx.ellipse(270, by + 55, 76, 86, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(270, by - 30, 74, 0, Math.PI * 2); ctx.fill();
      // Belly
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath(); ctx.ellipse(270, by + 62, 46, 56, 0, 0, Math.PI * 2); ctx.fill();
      // Big expressive eyes
      ctx.fillStyle = '#22C55E';
      ctx.beginPath(); ctx.ellipse(240, by - 36, 18, 22, 0, 0, Math.PI * 2); ctx.ellipse(300, by - 36, 18, 22, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath(); ctx.arc(240, by - 36, 8, 0, Math.PI * 2); ctx.arc(300, by - 36, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#F472B6'; ctx.beginPath(); ctx.arc(270, by - 10, 8, 0, Math.PI * 2); ctx.fill();

      // Speech mood
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.roundRect(195, 118, 150, 42, 16); ctx.fill();
      ctx.fillStyle = '#0F172A'; ctx.font = '800 16px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(mood, 270, 139);

      // Meters
      const bars = [
        { lbl: 'جوع', v: hunger, c: '#F97316', x: 24 },
        { lbl: 'نظافة', v: clean, c: '#0EA5E9', x: 152 },
        { lbl: 'سعادة', v: joy, c: '#EC4899', x: 280 },
        { lbl: 'طاقة', v: energy, c: '#6366F1', x: 408 },
      ];
      for (const br of bars) {
        ctx.fillStyle = 'rgba(15,23,42,0.85)';
        ctx.beginPath(); ctx.roundRect(br.x, 18, 108, 48, 10); ctx.fill();
        ctx.fillStyle = '#FFFFFF'; ctx.font = '700 11px "Cairo", sans-serif';
        ctx.fillText(`${br.lbl} ${Math.round(br.v)}%`, br.x + 54, 34);
        ctx.fillStyle = '#334155'; ctx.fillRect(br.x + 10, 48, 88, 8);
        ctx.fillStyle = br.v >= targetCare ? '#22C55E' : br.c;
        ctx.fillRect(br.x + 10, 48, 88 * (br.v / 100), 8);
      }

      ctx.fillStyle = 'rgba(15,23,42,0.85)';
      ctx.beginPath(); ctx.roundRect(110, 76, 320, 30, 8); ctx.fill();
      ctx.fillStyle = '#FACC15'; ctx.font = '700 12px "Cairo", sans-serif';
      ctx.fillText(`الهدف: ارفع جميع المؤشرات إلى ${targetCare}% · ${Math.ceil(timeLeft)}ث`, VW * 0.5, 91);

      // Action buttons
      for (const b of buttons) {
        ctx.fillStyle = b.c;
        ctx.beginPath(); ctx.roundRect(b.x, 590, b.w, 84, 16); ctx.fill();
        ctx.fillStyle = '#FFFFFF'; ctx.font = '800 15px "Cairo", sans-serif';
        ctx.fillText(b.lbl, b.x + b.w * 0.5, 632);
      }

      fx.render(ctx);
      ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 4; ctx.strokeRect(2, 2, VW - 4, VH - 4);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('resize', onResize);
    };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#0F172A]" />;
};

// ================= #98 MY CAT - VIRTUAL PET SIMULATOR (قطتي الأليفة) =================
const MyCatSimGame: React.FC<GameRuntimeProps> = ({
  resetSignal,
  difficulty,
  level: rawLevel = 1,
  onScoreChange,
  onFinish,
}) => {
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

    const VW = 540;
    const VH = 720;
    let vp = fitViewport(canvas, VW, VH);
    const fx = new JuiceFX();
    const df = diffFactor(difficulty, rawLevel);
    const st = effStage(rawLevel);

    interface Toy { x: number; y: number; kind: 'fish' | 'yarn' | 'clean'; }
    let cat = { x: 270, y: 400 };
    let toys: Toy[] = [];
    const targetTasks = Math.min(18, 9 + Math.floor(st * 0.9));
    let done = 0;
    let timeLeft = 58;
    let spawnCd = 0.3;
    let score = 0;
    let ended = false;

    const finish = (won: boolean, subtitle: string) => {
      if (ended) return;
      ended = true;
      if (won) soundEngine.levelUp();
      else soundEngine.gameOver();
      onScoreRef.current(Math.round(score));
      onFinishRef.current({ won, score: Math.round(score), subtitle });
    };

    const spawnToy = () => {
      const kinds: ('fish' | 'yarn' | 'clean')[] = ['fish', 'yarn', 'clean'];
      toys.push({
        x: 78 + Math.random() * (VW - 156),
        y: 160 + Math.random() * 410,
        kind: kinds[Math.floor(Math.random() * kinds.length)],
      });
    };
    spawnToy(); spawnToy();

    const onDown = (e: PointerEvent) => {
      if (ended) return;
      const r = canvas.getBoundingClientRect();
      const x = (e.clientX - r.left - vp.ox) / vp.scale;
      const y = (e.clientY - r.top - vp.oy) / vp.scale;
      for (let i = toys.length - 1; i >= 0; i--) {
        const ty = toys[i];
        if (Math.hypot(x - ty.x, y - ty.y) < 42) {
          cat.x = ty.x; cat.y = ty.y;
          done++;
          score += Math.round(85 * df.mult);
          onScoreRef.current(score);
          fx.burst(ty.x, ty.y, ty.kind === 'fish' ? '#38BDF8' : ty.kind === 'yarn' ? '#EC4899' : '#22C55E', 12, 130);
          soundEngine.catchBall(1, 2);
          toys.splice(i, 1);
          if (done >= targetTasks) finish(true, `أكملت العناية بقطتك (${done}/${targetTasks})`);
          return;
        }
      }
      cat.x = Math.max(60, Math.min(VW - 60, x));
      cat.y = Math.max(140, Math.min(580, y));
    };
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };

    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('resize', onResize);

    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      if (!ended) {
        timeLeft -= dt;
        spawnCd -= dt;
        if (spawnCd <= 0 && toys.length < 4) { spawnToy(); spawnCd = 1.6; }
        if (timeLeft <= 0) finish(false, 'انتهى الوقت قبل إتمام مهام الرعاية!');
      }
      fx.step(dt);

      ctx.save();
      ctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0);
      ctx.fillStyle = '#0F172A'; ctx.fillRect(0, 0, vp.w, vp.h);
      const __sh = fx.shakeOffset(); ctx.translate(vp.ox + __sh.x, vp.oy + __sh.y);
      ctx.scale(vp.scale, vp.scale);

      // Cozy living room rug
      ctx.fillStyle = '#FEF3C7'; ctx.fillRect(0, 0, VW, VH);
      ctx.fillStyle = '#FDBA74';
      ctx.beginPath(); ctx.roundRect(44, 120, VW - 88, 520, 32); ctx.fill();
      ctx.fillStyle = '#FED7AA';
      ctx.beginPath(); ctx.roundRect(68, 144, VW - 136, 472, 24); ctx.fill();

      // Toys / care items
      for (const ty of toys) {
        drawGlossySphere(ctx, ty.x, ty.y, 28, ty.kind === 'fish' ? '#0EA5E9' : ty.kind === 'yarn' ? '#EC4899' : '#22C55E');
        ctx.font = '24px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(ty.kind === 'fish' ? '🐟' : ty.kind === 'yarn' ? '🧶' : '🧼', ty.x, ty.y + 2);
      }

      // Ginger kitten
      drawBloomOrb(ctx, cat.x, cat.y, 44, '#F97316', 0.25);
      ctx.fillStyle = '#EA580C';
      ctx.beginPath(); ctx.arc(cat.x, cat.y, 32, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(cat.x - 24, cat.y - 16); ctx.lineTo(cat.x - 16, cat.y - 44); ctx.lineTo(cat.x - 4, cat.y - 26); ctx.fill();
      ctx.beginPath(); ctx.moveTo(cat.x + 24, cat.y - 16); ctx.lineTo(cat.x + 16, cat.y - 44); ctx.lineTo(cat.x + 4, cat.y - 26); ctx.fill();
      ctx.fillStyle = '#0F172A'; ctx.beginPath(); ctx.arc(cat.x - 10, cat.y - 4, 4, 0, Math.PI * 2); ctx.arc(cat.x + 10, cat.y - 4, 4, 0, Math.PI * 2); ctx.fill();

      // HUD
      ctx.fillStyle = 'rgba(15,23,42,0.88)';
      ctx.beginPath(); ctx.roundRect(18, 14, VW - 36, 48, 12); ctx.fill();
      ctx.fillStyle = '#F8FAFC'; ctx.font = '700 13px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(`انقر السمك وكرات الصوف لإسعاد قطتك · ${done}/${targetTasks} · ${Math.ceil(timeLeft)}ث`, VW * 0.5, 38);

      fx.render(ctx);
      ctx.strokeStyle = '#F97316'; ctx.lineWidth = 4; ctx.strokeRect(2, 2, VW - 4, VH - 4);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('resize', onResize);
    };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#0F172A]" />;
};

export const PetBrainPuzzle16C: React.FC<GameRuntimeProps> = (props) => {
  switch (props.game.engine) {
    case 'saveThePet': return <SaveThePetGame {...props} />;
    default: return <MyCatSimGame {...props} />;
  }
};
