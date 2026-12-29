import React, { useEffect, useRef } from 'react';
import { diffFactor } from '../../game/realEngine';
import { soundEngine } from '../../game/sound';
import { GameRuntimeProps } from '../../hub/types';

function setupCanvas(canvas: HTMLCanvasElement, vw: number, vh: number) {
  const parent = canvas.parentElement;
  if (!parent) return { scale: 1, ox: 0, oy: 0, dpr: 1, w: vw, h: vh };
  const rect = parent.getBoundingClientRect();
  const w = Math.max(1, rect.width);
  const h = Math.max(1, rect.height);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  const scale = Math.min(w / vw, h / vh);
  return { scale, ox: (w - vw * scale) * 0.5, oy: (h - vh * scale) * 0.5, dpr, w, h };
}

export const ExcitingActionGames: React.FC<GameRuntimeProps> = ({
  game,
  resetSignal,
  difficulty,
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

    const VW = 520;
    const VH = 700;
    let vp = setupCanvas(canvas, VW, VH);
    const onResize = () => { vp = setupCanvas(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const df = diffFactor(difficulty);
    let rafId = 0;
    let lastTime = performance.now();
    let ended = false;
    let score = 0;
    let shake = 0;

    const setScore = (s: number) => { score = s; onScoreRef.current(score); };
    const finish = (won: boolean, subtitle?: string) => {
      if (ended) return;
      ended = true;
      if (won) soundEngine.levelUp();
      else soundEngine.gameOver();
      onFinishRef.current({ won, score, subtitle });
    };

    const parts: Array<{ x: number; y: number; vx: number; vy: number; life: number; max: number; r: number; color: string }> = [];
    const burst = (x: number, y: number, color: string, n = 10, spd = 210) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 40 + Math.random() * spd;
        parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.45, max: 0.45, r: 2.5 + Math.random() * 2.5, color });
      }
    };

    const toWorld = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      return { x: (clientX - rect.left - vp.ox) / vp.scale, y: (clientY - rect.top - vp.oy) / vp.scale };
    };

    const beginFrame = (dt: number) => {
      if (shake > 0.1) shake *= Math.pow(0.002, dt); else shake = 0;
      ctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0);
      const grad = ctx.createRadialGradient(vp.w * 0.5, vp.h * 0.25, 20, vp.w * 0.5, vp.h * 0.5, Math.max(vp.w, vp.h) * 0.8);
      grad.addColorStop(0, '#1B3444');
      grad.addColorStop(1, '#070F14');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, vp.w, vp.h);

      const sx = shake > 0 ? (Math.random() - 0.5) * shake * 2 : 0;
      const sy = shake > 0 ? (Math.random() - 0.5) * shake * 2 : 0;
      ctx.save();
      ctx.translate(vp.ox + sx, vp.oy + sy);
      ctx.scale(vp.scale, vp.scale);
      ctx.fillStyle = 'rgba(10, 20, 28, 0.62)';
      ctx.strokeStyle = 'rgba(229, 193, 123, 0.2)';
      ctx.lineWidth = 2;
      ctx.fillRect(10, 10, VW - 20, VH - 20);
      ctx.strokeRect(10, 10, VW - 20, VH - 20);
      ctx.beginPath();
      ctx.rect(10, 10, VW - 20, VH - 20);
      ctx.clip();
    };

    const endFrame = (dt: number) => {
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.life -= dt;
        if (p.life <= 0) { parts.splice(i, 1); continue; }
        p.vy += 320 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        ctx.globalAlpha = Math.max(0, p.life / p.max);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    };

    setScore(0);

    // ==================== 1. GEM SLICER (FRUIT NINJA STYLE) ====================
    if (game.engine === 'slicer') {
      const gems: Array<{ x: number; y: number; vx: number; vy: number; r: number; color: string; bomb: boolean; rot: number; vr: number; sliced: boolean }> = [];
      const halves: Array<{ x: number; y: number; vx: number; vy: number; r: number; color: string; rot: number; side: number; life: number }> = [];
      const trail: Array<{ x: number; y: number; life: number }> = [];
      let slicing = false;
      let lastPt: { x: number; y: number } | null = null;
      let lives = 3;
      let spawnT = 0.25;
      const gemPalette = ['#F472B6', '#38BDF8', '#10B981', '#E5C17B', '#A78BFA'];

      const spawnWave = () => {
        const count = Math.random() < 0.35 ? 3 : 2;
        for (let i = 0; i < count; i++) {
          const isBomb = Math.random() < 0.22;
          const x = 90 + Math.random() * (VW - 180);
          gems.push({
            x,
            y: VH + 24,
            vx: (VW / 2 - x) * (0.4 + Math.random() * 0.45) + (Math.random() - 0.5) * 90,
            vy: -(680 + Math.random() * 190),
            r: isBomb ? 21 : 22 + Math.random() * 6,
            color: isBomb ? '#E05A47' : gemPalette[Math.floor(Math.random() * gemPalette.length)],
            bomb: isBomb,
            rot: 0,
            vr: (Math.random() - 0.5) * 6,
            sliced: false,
          });
        }
      };

      const checkSlice = (ax: number, ay: number, bx: number, by: number) => {
        let hitCount = 0;
        for (const g of gems) {
          if (g.sliced) continue;
          const abx = bx - ax; const aby = by - ay;
          const len2 = abx * abx + aby * aby;
          const t = len2 < 0.1 ? 0 : Math.max(0, Math.min(1, ((g.x - ax) * abx + (g.y - ay) * aby) / len2));
          const d = Math.hypot(g.x - (ax + abx * t), g.y - (ay + aby * t));
          if (d < g.r + 12) {
            g.sliced = true;
            if (g.bomb) {
              shake = 12;
              burst(g.x, g.y, '#E05A47', 22, 320);
              finish(false, 'قطعت قنبلة!');
              return;
            }
            hitCount++;
            burst(g.x, g.y, g.color, 12, 240);
            halves.push(
              { x: g.x - 6, y: g.y, vx: g.vx - 85, vy: g.vy - 40, r: g.r, color: g.color, rot: g.rot, side: -1, life: 0.9 },
              { x: g.x + 6, y: g.y, vx: g.vx + 85, vy: g.vy - 40, r: g.r, color: g.color, rot: g.rot, side: 1, life: 0.9 }
            );
          }
        }
        if (hitCount > 0) {
          const pts = hitCount * 10 + (hitCount > 1 ? hitCount * 10 : 0);
          setScore(score + pts);
          shake = Math.min(8, 2.5 + hitCount * 2);
          soundEngine.catchBall(Math.min(5, hitCount + 1), score % 8);
        }
      };

      const onDown = (e: PointerEvent) => {
        soundEngine.unlock();
        slicing = true;
        lastPt = toWorld(e.clientX, e.clientY);
        trail.push({ ...lastPt, life: 0.18 });
      };
      const onMove = (e: PointerEvent) => {
        if (!slicing || ended) return;
        const pt = toWorld(e.clientX, e.clientY);
        if (lastPt) checkSlice(lastPt.x, lastPt.y, pt.x, pt.y);
        lastPt = pt;
        trail.push({ ...pt, life: 0.18 });
      };
      const onUp = () => { slicing = false; lastPt = null; };
      canvas.addEventListener('pointerdown', onDown);
      canvas.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);

      const loop = (now: number) => {
        const dt = Math.min(0.04, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;
        if (!ended) {
          spawnT -= dt;
          if (spawnT <= 0) { spawnT = Math.max(0.55, (1.35 - score * 0.0015) / df.speed); spawnWave(); }
          for (let i = gems.length - 1; i >= 0; i--) {
            const g = gems[i];
            g.vy += 820 * dt;
            g.x += g.vx * dt;
            g.y += g.vy * dt;
            g.rot += g.vr * dt;
            if (g.sliced) { gems.splice(i, 1); continue; }
            if (g.vy > 0 && g.y > VH + 40) {
              if (!g.bomb) {
                lives--;
                soundEngine.tick(false);
                if (lives <= 0) finish(false, `قطعت جواهر بقيمة ${score} نقطة`);
              }
              gems.splice(i, 1);
            }
          }
          for (let i = halves.length - 1; i >= 0; i--) {
            const h = halves[i];
            h.vy += 900 * dt;
            h.x += h.vx * dt;
            h.y += h.vy * dt;
            h.life -= dt;
            if (h.life <= 0) halves.splice(i, 1);
          }
          for (let i = trail.length - 1; i >= 0; i--) {
            trail[i].life -= dt;
            if (trail[i].life <= 0) trail.splice(i, 1);
          }
        }

        beginFrame(dt);
        for (let i = 0; i < 3; i++) {
          ctx.fillStyle = i < lives ? '#E05A47' : 'rgba(255,255,255,0.12)';
          ctx.beginPath(); ctx.arc(36 + i * 20, 38, 6, 0, Math.PI * 2); ctx.fill();
        }
        // Gems
        for (const g of gems) {
          ctx.save();
          ctx.translate(g.x, g.y);
          ctx.rotate(g.rot);
          if (g.bomb) {
            ctx.fillStyle = '#2A1214';
            ctx.strokeStyle = '#E05A47';
            ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(0, 0, g.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#F59E0B';
            ctx.beginPath(); ctx.arc(0, -g.r - 4, 4, 0, Math.PI * 2); ctx.fill();
          } else {
            ctx.fillStyle = g.color;
            ctx.beginPath();
            ctx.moveTo(0, -g.r); ctx.lineTo(g.r * 0.9, 0); ctx.lineTo(0, g.r); ctx.lineTo(-g.r * 0.9, 0);
            ctx.closePath(); ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.5)';
            ctx.beginPath(); ctx.moveTo(0, -g.r * 0.65); ctx.lineTo(g.r * 0.4, 0); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
          }
          ctx.restore();
        }
        // Sliced halves
        for (const h of halves) {
          ctx.save();
          ctx.globalAlpha = Math.max(0, h.life);
          ctx.translate(h.x, h.y);
          ctx.fillStyle = h.color;
          ctx.beginPath();
          ctx.arc(0, 0, h.r * 0.72, h.side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5, h.side < 0 ? Math.PI * 1.5 : Math.PI * 0.5);
          ctx.fill();
          ctx.restore();
        }
        // Blade trail
        if (trail.length > 1) {
          ctx.lineCap = 'round';
          for (let i = 1; i < trail.length; i++) {
            const alpha = Math.max(0, trail[i].life / 0.18);
            ctx.strokeStyle = `rgba(255, 244, 220, ${alpha})`;
            ctx.lineWidth = 2 + alpha * 7;
            ctx.beginPath(); ctx.moveTo(trail[i - 1].x, trail[i - 1].y); ctx.lineTo(trail[i].x, trail[i].y); ctx.stroke();
          }
        }
        endFrame(dt);
        rafId = requestAnimationFrame(loop);
      };
      rafId = requestAnimationFrame(loop);
      return () => {
        cancelAnimationFrame(rafId);
        canvas.removeEventListener('pointerdown', onDown);
        canvas.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('resize', onResize);
      };
    }

    // ==================== 2. PINBALL ====================
    if (game.engine === 'pinball') {
      const bumpers = [
        { x: 165, y: 205, r: 28, flash: 0, pts: 50, color: '#E05A47' },
        { x: 355, y: 205, r: 28, flash: 0, pts: 50, color: '#38BDF8' },
        { x: 260, y: 138, r: 30, flash: 0, pts: 100, color: '#E5C17B' },
        { x: 260, y: 295, r: 24, flash: 0, pts: 75, color: '#10B981' },
      ];
      let bx = 468; let by = 520; let bvx = -65; let bvy = -780;
      let leftUp = false; let rightUp = false;
      let leftA = 0.42; let rightA = Math.PI - 0.42;
      let ballsLeft = 3;

      const relaunch = () => { bx = 260 + (Math.random() - 0.5) * 180; by = 58; bvx = (Math.random() - 0.5) * 180; bvy = 60; };
      const onPDown = (e: PointerEvent) => {
        soundEngine.unlock();
        const pt = toWorld(e.clientX, e.clientY);
        if (pt.x < VW / 2) leftUp = true; else rightUp = true;
        soundEngine.gate(true);
      };
      const onPUp = () => { leftUp = false; rightUp = false; };
      const onKDown = (e: KeyboardEvent) => {
        if (e.key === 'ArrowLeft' || e.key === 'a') { leftUp = true; soundEngine.gate(true); }
        if (e.key === 'ArrowRight' || e.key === 'd') { rightUp = true; soundEngine.gate(true); }
        if (e.key === ' ') { leftUp = true; rightUp = true; }
      };
      const onKUp = (e: KeyboardEvent) => {
        if (e.key === 'ArrowLeft' || e.key === 'a') leftUp = false;
        if (e.key === 'ArrowRight' || e.key === 'd') rightUp = false;
        if (e.key === ' ') { leftUp = false; rightUp = false; }
      };
      canvas.addEventListener('pointerdown', onPDown);
      window.addEventListener('pointerup', onPUp);
      window.addEventListener('keydown', onKDown);
      window.addEventListener('keyup', onKUp);

      const collideFlipper = (px: number, py: number, angle: number, isUp: boolean) => {
        const len = 104;
        const ex = px + Math.cos(angle) * len;
        const ey = py + Math.sin(angle) * len;
        const abx = ex - px; const aby = ey - py;
        const t = Math.max(0, Math.min(1, ((bx - px) * abx + (by - py) * aby) / (abx * abx + aby * aby)));
        const cx = px + abx * t; const cy = py + aby * t;
        const dx = bx - cx; const dy = by - cy;
        const d = Math.hypot(dx, dy);
        if (d < 20 && d > 0.01) {
          const nx = dx / d; const ny = dy / d;
          bx = cx + nx * 20; by = cy + ny * 20;
          if (isUp && ny < 0.2) {
            bvy = -Math.max(660, Math.abs(bvy) * 1.15);
            bvx += nx * 240 + (Math.random() - 0.5) * 60;
            soundEngine.catchBall(3, 5);
            burst(cx, cy, '#E5C17B', 6);
          } else {
            const vn = bvx * nx + bvy * ny;
            if (vn < 0) { bvx -= 1.65 * vn * nx; bvy -= 1.65 * vn * ny; }
          }
        }
      };

      const loop = (now: number) => {
        const dt = Math.min(0.035, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;
        const sub = dt / 3;

        if (!ended) {
          leftA += ((leftUp ? -0.45 : 0.42) - leftA) * Math.min(1, dt * 22);
          rightA += ((rightUp ? Math.PI + 0.45 : Math.PI - 0.42) - rightA) * Math.min(1, dt * 22);

          for (let s = 0; s < 3; s++) {
            bvy += 680 * sub;
            bx += bvx * sub;
            by += bvy * sub;

            if (bx < 26) { bx = 26; bvx = Math.abs(bvx) * 0.85; }
            if (bx > VW - 26) { bx = VW - 26; bvx = -Math.abs(bvx) * 0.85; }
            if (by < 26) { by = 26; bvy = Math.abs(bvy) * 0.85; }

            // Curved upper corner deflectors
            for (const c of [{ x: 40, y: 40 }, { x: VW - 40, y: 40 }]) {
              if (Math.hypot(bx - c.x, by - c.y) < 18) { bvx += (VW / 2 - c.x) * 0.3; }
            }

            // Drain side guide slopes
            const hitSlope = (ax: number, ay: number, ex: number, ey: number) => {
              const abx = ex - ax; const aby = ey - ay;
              const t = Math.max(0, Math.min(1, ((bx - ax) * abx + (by - ay) * aby) / (abx * abx + aby * aby)));
              const cx = ax + abx * t; const cy = ay + aby * t;
              const dx = bx - cx; const dy = by - cy;
              const d = Math.hypot(dx, dy);
              if (d < 16 && d > 0.01) {
                const nx = dx / d; const ny = dy / d;
                bx = cx + nx * 16; by = cy + ny * 16;
                const vn = bvx * nx + bvy * ny;
                if (vn < 0) { bvx -= 1.65 * vn * nx; bvy -= 1.65 * vn * ny; }
              }
            };
            hitSlope(14, 520, 140, 616);
            hitSlope(VW - 14, 520, VW - 140, 616);

            // Pop Bumpers
            for (const bm of bumpers) {
              if (bm.flash > 0) bm.flash = Math.max(0, bm.flash - sub * 5);
              const dx = bx - bm.x; const dy = by - bm.y;
              const d = Math.hypot(dx, dy);
              if (d < bm.r + 12 && d > 0.01) {
                const nx = dx / d; const ny = dy / d;
                bx = bm.x + nx * (bm.r + 12); by = bm.y + ny * (bm.r + 12);
                bvx = nx * 520; bvy = ny * 520;
                bm.flash = 1;
                shake = 4.5;
                setScore(score + bm.pts);
                burst(bx, by, bm.color, 9);
                soundEngine.catchBall(3, score % 8);
              }
            }

            collideFlipper(140, 616, leftA, leftUp);
            collideFlipper(VW - 140, 616, rightA, rightUp);

            if (by > VH + 18) {
              ballsLeft--;
              if (ballsLeft <= 0) { finish(false, `مجموع نقاطك ${score}`); break; }
              soundEngine.tick(false);
              relaunch();
            }
          }
        }

        beginFrame(dt);
        for (let i = 0; i < 3; i++) {
          ctx.fillStyle = i < ballsLeft ? '#E5C17B' : 'rgba(255,255,255,0.12)';
          ctx.beginPath(); ctx.arc(36 + i * 20, 38, 6, 0, Math.PI * 2); ctx.fill();
        }
        // Slopes
        ctx.strokeStyle = '#E5C17B'; ctx.lineWidth = 6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(14, 520); ctx.lineTo(140, 616); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(VW - 14, 520); ctx.lineTo(VW - 140, 616); ctx.stroke();
        // Bumpers
        for (const bm of bumpers) {
          ctx.fillStyle = bm.flash > 0.2 ? '#FFFFFF' : bm.color;
          ctx.beginPath(); ctx.arc(bm.x, bm.y, bm.r + bm.flash * 5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#0B161E';
          ctx.beginPath(); ctx.arc(bm.x, bm.y, bm.r * 0.48, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#F4EFE6'; ctx.font = '800 12px "Cairo"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(`+${bm.pts}`, bm.x, bm.y);
        }
        // Flippers
        ctx.strokeStyle = '#F4EFE6'; ctx.lineWidth = 15; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(140, 616); ctx.lineTo(140 + Math.cos(leftA) * 104, 616 + Math.sin(leftA) * 104); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(VW - 140, 616); ctx.lineTo(VW - 140 + Math.cos(rightA) * 104, 616 + Math.sin(rightA) * 104); ctx.stroke();
        // Ball
        ctx.fillStyle = '#F4EFE6';
        ctx.beginPath(); ctx.arc(bx, by, 12, 0, Math.PI * 2); ctx.fill();
        endFrame(dt);
        rafId = requestAnimationFrame(loop);
      };
      rafId = requestAnimationFrame(loop);
      return () => {
        cancelAnimationFrame(rafId);
        canvas.removeEventListener('pointerdown', onPDown);
        window.removeEventListener('pointerup', onPUp);
        window.removeEventListener('keydown', onKDown);
        window.removeEventListener('keyup', onKUp);
        window.removeEventListener('resize', onResize);
      };
    }

    // ==================== 3. PLINKO ====================
    if (game.engine === 'plinko') {
      const pegs: Array<{ x: number; y: number; flash: number }> = [];
      for (let r = 0; r < 9; r++) {
        const count = r + 3;
        const span = count * 46;
        const x0 = VW / 2 - span / 2 + 23;
        for (let c = 0; c < count; c++) {
          pegs.push({ x: x0 + c * 46, y: 120 + r * 52, flash: 0 });
        }
      }
      const slots = [0.5, 1, 2, 5, 10, 5, 2, 1, 0.5];
      const balls: Array<{ x: number; y: number; vx: number; vy: number; color: string }> = [];
      let dropsLeft = 15;
      let aimX = VW / 2;

      const drop = (x: number) => {
        if (dropsLeft <= 0 || ended) return;
        soundEngine.unlock();
        dropsLeft--;
        balls.push({
          x: Math.max(70, Math.min(VW - 70, x)) + (Math.random() - 0.5) * 6,
          y: 62,
          vx: (Math.random() - 0.5) * 28,
          vy: 15,
          color: '#E5C17B',
        });
        soundEngine.gate(true);
      };
      const onPM = (e: PointerEvent) => { aimX = Math.max(70, Math.min(VW - 70, toWorld(e.clientX, e.clientY).x)); };
      const onPD = (e: PointerEvent) => drop(toWorld(e.clientX, e.clientY).x);
      canvas.addEventListener('pointermove', onPM);
      canvas.addEventListener('pointerdown', onPD);

      const loop = (now: number) => {
        const dt = Math.min(0.035, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        for (const p of pegs) if (p.flash > 0) p.flash = Math.max(0, p.flash - dt * 5);

        for (let i = balls.length - 1; i >= 0; i--) {
          const b = balls[i];
          b.vy += 860 * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          if (b.x < 28) { b.x = 28; b.vx = Math.abs(b.vx) * 0.65; }
          if (b.x > VW - 28) { b.x = VW - 28; b.vx = -Math.abs(b.vx) * 0.65; }
          for (const p of pegs) {
            const dx = b.x - p.x; const dy = b.y - p.y;
            const d = Math.hypot(dx, dy);
            if (d < 15 && d > 0.01) {
              const nx = dx / d; const ny = dy / d;
              b.x = p.x + nx * 15; b.y = p.y + ny * 15;
              const spd = Math.max(95, Math.hypot(b.vx, b.vy) * 0.66);
              b.vx = nx * spd + (Math.random() - 0.5) * 45;
              b.vy = ny * spd;
              p.flash = 1;
              soundEngine.clink(0.35);
            }
          }
          if (b.y > 602) {
            const idx = Math.max(0, Math.min(slots.length - 1, Math.floor(((b.x - 16) / (VW - 32)) * slots.length)));
            const mult = slots[idx];
            const gain = Math.round(mult * 20);
            setScore(score + gain);
            burst(b.x, 608, mult >= 5 ? '#E5C17B' : '#10B981', 12);
            soundEngine.catchBall(mult >= 5 ? 5 : 2, idx);
            balls.splice(i, 1);
            if (dropsLeft === 0 && balls.length === 0) finish(true, `مجموع أرباحك ${score + gain}`);
          }
        }

        beginFrame(dt);
        // Drop indicator
        if (dropsLeft > 0) {
          ctx.fillStyle = 'rgba(229,193,123,0.4)';
          ctx.beginPath(); ctx.arc(aimX, 58, 9, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#F4EFE6'; ctx.font = '700 14px "Cairo"'; ctx.textAlign = 'center';
        ctx.fillText(`الكرات المتبقية: ${dropsLeft}`, VW / 2, 34);

        for (const p of pegs) {
          ctx.fillStyle = p.flash > 0.2 ? '#FFFFFF' : '#E5C17B';
          ctx.beginPath(); ctx.arc(p.x, p.y, 5.5 + p.flash * 2.5, 0, Math.PI * 2); ctx.fill();
        }
        const sw = (VW - 32) / slots.length;
        slots.forEach((m, i) => {
          ctx.fillStyle = m >= 10 ? '#E5C17B' : m >= 5 ? '#E05A47' : m >= 2 ? '#10B981' : '#1D3545';
          ctx.beginPath(); ctx.roundRect(16 + i * sw + 3, 608, sw - 6, 48, 8); ctx.fill();
          ctx.fillStyle = m >= 10 ? '#0B161E' : '#F4EFE6';
          ctx.font = '800 13px "Cairo"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(`×${m}`, 16 + i * sw + sw / 2, 632);
        });
        for (const b of balls) {
          ctx.fillStyle = b.color;
          ctx.beginPath(); ctx.arc(b.x, b.y, 9, 0, Math.PI * 2); ctx.fill();
        }
        endFrame(dt);
        rafId = requestAnimationFrame(loop);
      };
      rafId = requestAnimationFrame(loop);
      return () => {
        cancelAnimationFrame(rafId);
        canvas.removeEventListener('pointermove', onPM);
        canvas.removeEventListener('pointerdown', onPD);
        window.removeEventListener('resize', onResize);
      };
    }

    // ==================== 4. GRAVITY FLIP ====================
    if (game.engine === 'gravityFlip') {
      let gDir = 1;
      let py = 540; let pvy = 0;
      const topY = 90; const botY = 610;
      let dist = 0; let spawnT = 0.6;
      const bars: Array<{ x: number; onTop: boolean; h: number }> = [];
      const flip = () => { if (ended) return; soundEngine.unlock(); gDir = -gDir; soundEngine.gate(gDir < 0); burst(120, py, '#A78BFA', 5); };
      const onP = () => flip();
      const onK = (e: KeyboardEvent) => { if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); flip(); } };
      canvas.addEventListener('pointerdown', onP);
      window.addEventListener('keydown', onK);

      const loop = (now: number) => {
        const dt = Math.min(0.04, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;
        if (!ended) {
          dist += dt * 15;
          setScore(Math.floor(dist));
          pvy += gDir * 2400 * dt;
          py += pvy * dt;
          if (py < topY + 18) { py = topY + 18; pvy = 0; }
          if (py > botY - 18) { py = botY - 18; pvy = 0; }

          spawnT -= dt;
          if (spawnT <= 0) {
            spawnT = Math.max(0.45, (1.02 - dist * 0.0015) / df.speed);
            bars.push({ x: VW + 20, onTop: Math.random() < 0.5, h: 170 + Math.random() * 145 });
          }
          const spd = (300 + dist * 0.72) * df.speed;
          for (let i = bars.length - 1; i >= 0; i--) {
            const b = bars[i];
            b.x -= spd * dt;
            const hitX = Math.abs(b.x + 15 - 120) < 28;
            const hitY = b.onTop ? py - 16 < topY + b.h : py + 16 > botY - b.h;
            if (hitX && hitY) { burst(120, py, '#E05A47', 14); finish(false, `قطعت ${score} متر`); }
            if (b.x < -50) bars.splice(i, 1);
          }
        }
        beginFrame(dt);
        ctx.fillStyle = '#1D3545';
        ctx.fillRect(10, 10, VW - 20, topY - 10);
        ctx.fillRect(10, botY, VW - 20, VH - botY - 10);
        for (const b of bars) {
          ctx.fillStyle = '#E05A47';
          ctx.beginPath();
          ctx.roundRect(b.x, b.onTop ? topY : botY - b.h, 30, b.h, 6);
          ctx.fill();
        }
        ctx.fillStyle = '#A78BFA';
        ctx.beginPath(); ctx.roundRect(102, py - 18, 36, 36, 10); ctx.fill();
        endFrame(dt);
        rafId = requestAnimationFrame(loop);
      };
      rafId = requestAnimationFrame(loop);
      return () => { cancelAnimationFrame(rafId); canvas.removeEventListener('pointerdown', onP); window.removeEventListener('keydown', onK); window.removeEventListener('resize', onResize); };
    }

    // ==================== 5. ORBIT DASH ====================
    if (game.engine === 'orbitDash') {
      const cx = VW / 2; const cy = VH / 2;
      const radii = [108, 178];
      let orbit = 1; let angle = 0; let tAcc = 0; let spawnT = 0.7;
      const rocks: Array<{ x: number; y: number; vx: number; vy: number; r: number }> = [];
      const toggle = () => { if (ended) return; soundEngine.unlock(); orbit = orbit === 0 ? 1 : 0; soundEngine.gate(orbit === 1); };
      const onP = () => toggle();
      const onK = (e: KeyboardEvent) => { if (e.key === ' ') { e.preventDefault(); toggle(); } };
      canvas.addEventListener('pointerdown', onP);
      window.addEventListener('keydown', onK);

      const loop = (now: number) => {
        const dt = Math.min(0.04, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;
        if (!ended) {
          tAcc += dt; setScore(Math.floor(tAcc));
          angle += dt * (2.25 + tAcc * 0.032) * df.speed;
          spawnT -= dt;
          if (spawnT <= 0) {
            spawnT = Math.max(0.42, (1.12 - tAcc * 0.015) / df.speed);
            const a = Math.random() * Math.PI * 2;
            const dist = 360;
            const tx = cx + (Math.random() - 0.5) * 180;
            const ty = cy + (Math.random() - 0.5) * 180;
            const sp = (195 + tAcc * 3.2) * df.speed;
            const sx = cx + Math.cos(a) * dist; const sy = cy + Math.sin(a) * dist;
            const d = Math.hypot(tx - sx, ty - sy);
            rocks.push({ x: sx, y: sy, vx: ((tx - sx) / d) * sp, vy: ((ty - sy) / d) * sp, r: 12 });
          }
          const px = cx + Math.cos(angle) * radii[orbit];
          const py = cy + Math.sin(angle) * radii[orbit];
          for (let i = rocks.length - 1; i >= 0; i--) {
            const rk = rocks[i];
            rk.x += rk.vx * dt; rk.y += rk.vy * dt;
            if (Math.hypot(rk.x - px, rk.y - py) < rk.r + 12) { burst(px, py, '#E05A47', 16); finish(false, `صمدت ${score} ثانية`); }
            if (Math.hypot(rk.x - cx, rk.y - cy) > 450) rocks.splice(i, 1);
          }
        }
        beginFrame(dt);
        ctx.strokeStyle = 'rgba(229,193,123,0.18)'; ctx.lineWidth = 2;
        radii.forEach((r) => { ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke(); });
        ctx.fillStyle = '#E5C17B'; ctx.beginPath(); ctx.arc(cx, cy, 34, 0, Math.PI * 2); ctx.fill();
        const px = cx + Math.cos(angle) * radii[orbit];
        const py = cy + Math.sin(angle) * radii[orbit];
        ctx.fillStyle = '#38BDF8'; ctx.beginPath(); ctx.arc(px, py, 12, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#E05A47';
        for (const rk of rocks) { ctx.beginPath(); ctx.arc(rk.x, rk.y, rk.r, 0, Math.PI * 2); ctx.fill(); }
        endFrame(dt);
        rafId = requestAnimationFrame(loop);
      };
      rafId = requestAnimationFrame(loop);
      return () => { cancelAnimationFrame(rafId); canvas.removeEventListener('pointerdown', onP); window.removeEventListener('keydown', onK); window.removeEventListener('resize', onResize); };
    }

    // ==================== 6. CITADEL DEFENSE (TAP TO BLAST) ====================
    const path = [
      { x: 60, y: 70 }, { x: 460, y: 70 }, { x: 460, y: 230 },
      { x: 60, y: 230 }, { x: 60, y: 400 }, { x: 460, y: 400 },
      { x: 460, y: 580 }, { x: 260, y: 610 },
    ];
    const mobs: Array<{ seg: number; t: number; x: number; y: number; hp: number; maxHp: number; spd: number }> = [];
    const waves: Array<{ x: number; y: number; r: number; life: number }> = [];
    let spawnT = 0.4; let hp = 5; let killed = 0;

    const onDown = (e: PointerEvent) => {
      if (ended) return;
      soundEngine.unlock();
      const pt = toWorld(e.clientX, e.clientY);
      waves.push({ x: pt.x, y: pt.y, r: 10, life: 0.25 });
      let hit = false;
      for (let i = mobs.length - 1; i >= 0; i--) {
        const m = mobs[i];
        if (Math.hypot(m.x - pt.x, m.y - pt.y) < 52) {
          m.hp--;
          hit = true;
          if (m.hp <= 0) {
            killed++;
            setScore(score + m.maxHp * 15);
            burst(m.x, m.y, m.maxHp > 1 ? '#E5C17B' : '#E05A47', 10);
            mobs.splice(i, 1);
          }
        }
      }
      if (hit) soundEngine.catchBall(2, killed % 8); else soundEngine.clink(0.25);
    };
    canvas.addEventListener('pointerdown', onDown);

    const loop = (now: number) => {
      const dt = Math.min(0.04, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      if (!ended) {
        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = Math.max(0.32, (1.05 - killed * 0.016) / df.speed);
          const tough = (killed > 5 || difficulty === 'pro') && Math.random() < 0.36 ? 2 : 1;
          mobs.push({ seg: 0, t: 0, x: path[0].x, y: path[0].y, hp: tough, maxHp: tough, spd: (90 + killed * 1.6) * df.speed });
        }
        for (let i = mobs.length - 1; i >= 0; i--) {
          const m = mobs[i];
          const a = path[m.seg]; const b = path[m.seg + 1];
          const d = Math.hypot(b.x - a.x, b.y - a.y);
          m.t += (m.spd * dt) / d;
          if (m.t >= 1) {
            m.seg++; m.t = 0;
            if (m.seg >= path.length - 1) {
              hp--; shake = 6; soundEngine.tick(false); mobs.splice(i, 1);
              if (hp <= 0) finish(false, `دمرت ${killed} هدفاً`);
              continue;
            }
          }
          const ca = path[m.seg]; const cb = path[m.seg + 1];
          m.x = ca.x + (cb.x - ca.x) * m.t; m.y = ca.y + (cb.y - ca.y) * m.t;
        }
        for (let i = waves.length - 1; i >= 0; i--) {
          waves[i].r += 240 * dt; waves[i].life -= dt;
          if (waves[i].life <= 0) waves.splice(i, 1);
        }
      }
      beginFrame(dt);
      ctx.strokeStyle = 'rgba(229,193,123,0.16)'; ctx.lineWidth = 34; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); path.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y))); ctx.stroke();
      ctx.fillStyle = '#E5C17B'; ctx.beginPath(); ctx.arc(260, 610, 26, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#081117'; ctx.font = '800 16px "Cairo"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(`${hp}`, 260, 610);
      for (const m of mobs) {
        ctx.fillStyle = m.hp > 1 ? '#E5C17B' : '#E05A47';
        ctx.beginPath(); ctx.arc(m.x, m.y, m.maxHp > 1 ? 20 : 16, 0, Math.PI * 2); ctx.fill();
      }
      for (const w of waves) {
        ctx.strokeStyle = `rgba(244,239,230,${w.life * 4})`; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2); ctx.stroke();
      }
      endFrame(dt);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(rafId); canvas.removeEventListener('pointerdown', onDown); window.removeEventListener('resize', onResize); };
  }, [game, resetSignal, difficulty]);

  return (
    <div className="h-full w-full touch-none select-none">
      <canvas ref={canvasRef} className="block h-full w-full touch-none" />
    </div>
  );
};
