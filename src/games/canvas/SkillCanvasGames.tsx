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

export const SkillCanvasGames: React.FC<GameRuntimeProps> = ({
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
    const keys = { left: false, right: false, up: false, down: false };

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

    const onKeyDown = (e: KeyboardEvent) => {
      soundEngine.unlock();
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = true;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keys.up = true;
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') keys.down = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keys.up = false;
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') keys.down = false;
    };
    const onBlur = () => { keys.left = keys.right = keys.up = keys.down = false; };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    setScore(0);

    // ==================== FLAPPY ====================
    if (game.engine === 'flappy') {
      const gapHalf = difficulty === 'pro' ? 66 : difficulty === 'hard' ? 74 : 84;
      let by = VH / 2 - 40; let bvy = 0; let started = false; let spawnT = 0;
      const pipes: Array<{ x: number; gapY: number; baseY: number; phase: number; passed: boolean; coin: boolean }> = [];
      const flap = () => {
        if (ended) return;
        soundEngine.unlock(); started = true; bvy = -395; soundEngine.gate(true); fx.burst(132, by, '#E5C17B', 5, 110, 40);
      };
      const onP = () => flap();
      const onK = (e: KeyboardEvent) => { if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w') { e.preventDefault(); flap(); } };
      canvas.addEventListener('pointerdown', onP);
      window.addEventListener('keydown', onK);

      const loop = (now: number) => {
        const dt = Math.min(0.035, Math.max(0.001, (now - lastTime) / 1000)); lastTime = now;
        if (!ended && started) {
          bvy += 1220 * dt; by += bvy * dt; spawnT += dt;
          if (spawnT >= 1.42 / df.speed) {
            spawnT = 0;
            const gy = 165 + Math.random() * (VH - 330);
            pipes.push({ x: VW + 20, gapY: gy, baseY: gy, phase: Math.random() * Math.PI * 2, passed: false, coin: true });
          }
          for (let i = pipes.length - 1; i >= 0; i--) {
            const p = pipes[i]; p.x -= 208 * df.speed * dt;
            if (score >= 4 || difficulty === 'pro') p.gapY = p.baseY + Math.sin(now * 0.0022 * df.speed + p.phase) * 34;
            if (!p.passed && p.x + 56 < 132) { p.passed = true; setScore(score + 1); soundEngine.catchBall(2, score % 8); }
            if (p.coin && Math.hypot(p.x + 28 - 132, p.gapY - by) < 30) { p.coin = false; setScore(score + 2); fx.burst(p.x + 28, p.gapY, '#E5C17B', 10, 170, 60); }
            if (p.x < 147 && p.x + 56 > 117 && (by - 14 < p.gapY - gapHalf || by + 14 > p.gapY + gapHalf)) {
              fx.kickShake(10); fx.burst(132, by, '#E05A47', 16, 220, 120); finish(false, `عبرت ${score} نقطة`);
            }
            if (p.x < -70) pipes.splice(i, 1);
          }
          if (by < 22 || by > VH - 22) { fx.kickShake(9); finish(false, `حققت ${score} نقطة`); }
        }
        fx.step(dt); const sh = fx.shakeOffset();
        drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);
        for (const p of pipes) {
          const g = ctx.createLinearGradient(p.x, 0, p.x + 56, 0);
          g.addColorStop(0, '#0F2A38'); g.addColorStop(0.5, '#26536A'); g.addColorStop(1, '#0F2A38');
          ctx.fillStyle = g; ctx.strokeStyle = 'rgba(229,193,123,0.45)'; ctx.lineWidth = 2;
          ctx.fillRect(p.x, 0, 56, p.gapY - gapHalf); ctx.strokeRect(p.x, 0, 56, p.gapY - gapHalf);
          ctx.fillRect(p.x, p.gapY + gapHalf, 56, VH - (p.gapY + gapHalf)); ctx.strokeRect(p.x, p.gapY + gapHalf, 56, VH - (p.gapY + gapHalf));
          if (p.coin) { ctx.strokeStyle = '#E5C17B'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.x + 28, p.gapY, 11, 0, Math.PI * 2); ctx.stroke(); }
        }
        drawGlossySphere(ctx, 132, by, 15, '#E5C17B', { rimColor: '#FFF4D6' });
        if (!started && !ended) {
          ctx.font = '800 18px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(244,239,230,0.9)';
          ctx.fillText('انقر أو اضغط مسافة للطيران', VW / 2, VH / 2 + 54);
        }
        fx.render(ctx); ctx.restore(); rafId = requestAnimationFrame(loop);
      };
      rafId = requestAnimationFrame(loop);
      return () => { cancelAnimationFrame(rafId); canvas.removeEventListener('pointerdown', onP); window.removeEventListener('keydown', onK); window.removeEventListener('keydown', onKeyDown); window.removeEventListener('keyup', onKeyUp); window.removeEventListener('blur', onBlur); window.removeEventListener('resize', onResize); };
    }

    // ==================== PONG (1P AI / 2P LOCAL) ====================
    if (game.engine === 'pong') {
      let px = VW / 2; let ax = VW / 2; let bx = VW / 2; let by = VH / 2;
      let bvx = 200 * df.speed; let bvy = 310 * df.speed; let aiScore = 0; const pW = difficulty === 'pro' ? 92 : 104;
      const bumpers = [
        { x: VW / 2, y: VH / 2, r: 28, hit: 0, color: '#E5C17B' },
        { x: VW * 0.28, y: VH * 0.36, r: 22, hit: 0, color: '#38BDF8' },
        { x: VW * 0.72, y: VH * 0.64, r: 22, hit: 0, color: '#F472B6' },
      ];
      const resetBall = (dirY: number) => { bx = VW / 2; by = VH / 2 + dirY * 62; bvx = (Math.random() > 0.5 ? 1 : -1) * 205 * df.speed; bvy = dirY * 320 * df.speed; };
      const onPM = (e: PointerEvent) => {
        const pt = toWorld(e.clientX, e.clientY);
        if (twoPlayer && pt.y < VH / 2) ax = Math.max(70, Math.min(VW - 70, pt.x));
        else px = Math.max(70, Math.min(VW - 70, pt.x));
      };
      canvas.addEventListener('pointermove', onPM); canvas.addEventListener('pointerdown', onPM);
      const loop = (now: number) => {
        const dt = Math.min(0.035, Math.max(0.001, (now - lastTime) / 1000)); lastTime = now;
        if (!ended) {
          if (keys.left) px -= 450 * dt; if (keys.right) px += 450 * dt;
          px = Math.max(70, Math.min(VW - 70, px));
          if (!twoPlayer) {
            const aiSpd = 285 * df.ai;
            ax += Math.max(-aiSpd * dt, Math.min(aiSpd * dt, bx - ax));
          }
          ax = Math.max(70, Math.min(VW - 70, ax));
          bx += bvx * dt; by += bvy * dt;
          if (Math.abs(bvy) < 165) bvy = (bvy >= 0 ? 1 : -1) * 205;
          if (bx < 22) { bx = 23; bvx = Math.max(Math.abs(bvx), 145); soundEngine.clink(0.35); }
          if (bx > VW - 22) { bx = VW - 23; bvx = -Math.max(Math.abs(bvx), 145); soundEngine.clink(0.35); }
          for (const bm of bumpers) {
            bm.hit = Math.max(0, bm.hit - dt * 4);
            const dx = bx - bm.x, dy = by - bm.y, d = Math.hypot(dx, dy);
            if (d < bm.r + 11 && d > 0.1) {
              const nx = dx / d, ny = dy / d;
              bx = bm.x + nx * (bm.r + 13); by = bm.y + ny * (bm.r + 13);
              const spd = Math.min(760, Math.max(360, Math.hypot(bvx, bvy) * 1.12));
              bvx = nx * spd; bvy = ny * spd;
              if (Math.abs(bvy) < 150) bvy = (bvy >= 0 ? 1 : -1) * 190;
              bm.hit = 1; fx.ring(bm.x, bm.y, bm.r + 28, bm.color); fx.burst(bx, by, bm.color, 9, 190, 0); fx.kickShake(4); soundEngine.clink(0.8);
            }
          }
          if (bvy > 0 && by >= VH - 64 && by <= VH - 44 && Math.abs(bx - px) <= pW / 2 + 8) {
            const rel = (bx - px) / (pW / 2); const spd = Math.min(760, Math.hypot(bvx, bvy) * 1.07);
            bvx = Math.sin(rel * 1.05) * spd; bvy = -Math.max(200, Math.abs(Math.cos(rel * 1.05) * spd)); by = VH - 66; soundEngine.woodTap(1.1); fx.burst(bx, VH - 56, '#E5C17B', 7, 150, 40); fx.kickShake(2.5);
          }
          if (bvy < 0 && by <= 68 && by >= 46 && Math.abs(bx - ax) <= pW / 2 + 8) {
            const rel = (bx - ax) / (pW / 2); const spd = Math.min(760, Math.hypot(bvx, bvy) * 1.07);
            bvx = Math.sin(rel * 1.05) * spd; bvy = Math.max(200, Math.abs(Math.cos(rel * 1.05) * spd)); by = 70; soundEngine.woodTap(0.95); fx.burst(bx, 56, '#E05A47', 7, 150, 40);
          }
          if (by < 14) { setScore(score + 1); soundEngine.catchBall(3, score); fx.kickShake(5); if (score >= 7) finish(true, `فاز الأزرق ${score} - ${aiScore}`); else resetBall(1); }
          if (by > VH - 14) { aiScore++; soundEngine.tick(false); fx.kickShake(5); if (aiScore >= 7) finish(false, twoPlayer ? `فاز الأحمر ${aiScore} - ${score}` : `خسرت ${score} - ${aiScore}`); else resetBall(-1); }
        }
        fx.step(dt); const sh = fx.shakeOffset();
        drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);
        ctx.fillStyle = getSurfacePattern(ctx, 'slate') ?? '#0E1F2A'; ctx.fillRect(10, 10, VW - 20, VH - 20);
        ctx.strokeStyle = 'rgba(229,193,123,0.22)'; ctx.setLineDash([8, 8]); ctx.beginPath(); ctx.moveTo(20, VH / 2); ctx.lineTo(VW - 20, VH / 2); ctx.stroke(); ctx.setLineDash([]);
        for (const bm of bumpers) {
          const rr = bm.r + bm.hit * 6;
          ctx.fillStyle = '#0F172A'; ctx.beginPath(); ctx.arc(bm.x, bm.y, rr, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = bm.color; ctx.lineWidth = 4; ctx.stroke();
          ctx.fillStyle = bm.color; ctx.beginPath(); ctx.arc(bm.x, bm.y, rr * 0.44, 0, Math.PI * 2); ctx.fill();
        }
        ctx.font = '800 28px "Cairo", sans-serif'; ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(224,90,71,0.85)'; ctx.fillText(`${aiScore}`, VW / 2, VH / 2 - 42);
        ctx.fillStyle = 'rgba(52,211,153,0.92)'; ctx.fillText(`${score}`, VW / 2, VH / 2 + 56);
        ctx.fillStyle = '#E05A47'; ctx.beginPath(); ctx.roundRect(ax - pW / 2, 46, pW, 13, 6); ctx.fill();
        ctx.fillStyle = '#38BDF8'; ctx.beginPath(); ctx.roundRect(px - pW / 2, VH - 56, pW, 13, 6); ctx.fill();
        drawGlossySphere(ctx, bx, by, 10, '#F4EFE6');
        fx.render(ctx); ctx.restore(); rafId = requestAnimationFrame(loop);
      };
      rafId = requestAnimationFrame(loop);
      return () => { cancelAnimationFrame(rafId); canvas.removeEventListener('pointermove', onPM); canvas.removeEventListener('pointerdown', onPM); window.removeEventListener('keydown', onKeyDown); window.removeEventListener('keyup', onKeyUp); window.removeEventListener('blur', onBlur); window.removeEventListener('resize', onResize); };
    }

    // ==================== LANE RACE ====================
    if (game.engine === 'laneRace') {
      const lanes = 3; const laneW = (VW - 80) / lanes;
      let lane = 1; let dist = 0; let spawnT = 0.4; let roadY = 0;
      const items: Array<{ lane: number; y: number; coin: boolean; spd: number }> = [];
      const onK = (e: KeyboardEvent) => { if (e.key === 'ArrowLeft' || e.key === 'a') lane = Math.max(0, lane - 1); if (e.key === 'ArrowRight' || e.key === 'd') lane = Math.min(2, lane + 1); };
      const onP = (e: PointerEvent) => {
        soundEngine.unlock();
        const pt = toWorld(e.clientX, e.clientY);
        lane = Math.max(0, Math.min(2, Math.floor(((pt.x - 40) / (VW - 80)) * 3)));
      };
      window.addEventListener('keydown', onK); canvas.addEventListener('pointerdown', onP);

      const loop = (now: number) => {
        const dt = Math.min(0.035, Math.max(0.001, (now - lastTime) / 1000)); lastTime = now;
        const speedMult = df.speed * (1 + dist * 0.0015);
        if (!ended) {
          dist += dt * 16 * df.speed; setScore(Math.floor(dist)); spawnT -= dt;
          roadY = (roadY + 380 * speedMult * dt) % 60;
          if (spawnT <= 0) {
            spawnT = Math.max(0.32, 0.82 / speedMult);
            items.push({ lane: Math.floor(Math.random() * 3), y: -34, coin: Math.random() < 0.3, spd: 340 * speedMult });
          }
          for (let i = items.length - 1; i >= 0; i--) {
            const it = items[i]; it.y += it.spd * dt;
            if (it.lane === lane && Math.abs(it.y - (VH - 108)) < 40) {
              if (it.coin) { dist += 18; soundEngine.catchBall(3, 4); fx.burst(40 + lane * laneW + laneW / 2, it.y, '#E5C17B', 10, 170, 60); items.splice(i, 1); continue; }
              else { fx.kickShake(12); fx.burst(40 + lane * laneW + laneW / 2, VH - 108, '#E05A47', 18, 260, 80); soundEngine.explosion(0.7); finish(false, `تجاوزت ${score} متر`); }
            }
            if (it.y > VH + 40) items.splice(i, 1);
          }
        }
        fx.step(dt); const sh = fx.shakeOffset();
        drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);
        ctx.fillStyle = '#141D26'; ctx.fillRect(36, 10, VW - 72, VH - 20);
        ctx.strokeStyle = 'rgba(229,193,123,0.28)'; ctx.lineWidth = 4; ctx.strokeRect(36, 10, VW - 72, VH - 20);
        ctx.strokeStyle = 'rgba(244,239,230,0.25)'; ctx.lineWidth = 3; ctx.setLineDash([24, 36]); ctx.lineDashOffset = -roadY;
        for (let i = 1; i < 3; i++) { ctx.beginPath(); ctx.moveTo(40 + i * laneW, 10); ctx.lineTo(40 + i * laneW, VH - 10); ctx.stroke(); }
        ctx.setLineDash([]);
        for (const it of items) {
          const cx = 40 + it.lane * laneW + laneW / 2;
          if (it.coin) drawGlossySphere(ctx, cx, it.y, 14, '#E5C17B');
          else {
            ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.roundRect(cx - 24, it.y - 24, 52, 56, 12); ctx.fill();
            ctx.fillStyle = '#DC2626'; ctx.beginPath(); ctx.roundRect(cx - 26, it.y - 28, 52, 56, 12); ctx.fill();
            ctx.fillStyle = '#0F172A'; ctx.beginPath(); ctx.roundRect(cx - 18, it.y - 10, 36, 18, 5); ctx.fill();
          }
        }
        const px = 40 + lane * laneW + laneW / 2;
        ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.roundRect(px - 24, VH - 130, 52, 58, 12); ctx.fill();
        ctx.fillStyle = '#38BDF8'; ctx.beginPath(); ctx.roundRect(px - 26, VH - 134, 52, 58, 12); ctx.fill();
        ctx.fillStyle = '#0B161E'; ctx.beginPath(); ctx.roundRect(px - 18, VH - 122, 36, 18, 5); ctx.fill();
        ctx.fillStyle = '#FEF08A'; ctx.fillRect(px - 20, VH - 136, 10, 4); ctx.fillRect(px + 10, VH - 136, 10, 4);
        fx.render(ctx); ctx.restore(); rafId = requestAnimationFrame(loop);
      };
      rafId = requestAnimationFrame(loop);
      return () => { cancelAnimationFrame(rafId); window.removeEventListener('keydown', onK); canvas.removeEventListener('pointerdown', onP); window.removeEventListener('keydown', onKeyDown); window.removeEventListener('keyup', onKeyUp); window.removeEventListener('blur', onBlur); window.removeEventListener('resize', onResize); };
    }

    // ==================== ENDLESS RUNNER (DOUBLE JUMP) ====================
    if (game.engine === 'runner') {
      let ry = VH - 110; let rvy = 0; let jumps = 0; let spawnT = 0.55; let dist = 0;
      const obs: Array<{ x: number; h: number }> = [];
      const jump = () => {
        if (ended || jumps >= 2) return;
        soundEngine.unlock(); rvy = jumps === 0 ? -590 : -510; jumps++; soundEngine.gate(jumps === 1);
      };
      const onP = () => jump();
      const onK = (e: KeyboardEvent) => { if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w') { e.preventDefault(); jump(); } };
      canvas.addEventListener('pointerdown', onP); window.addEventListener('keydown', onK);
      const loop = (now: number) => {
        const dt = Math.min(0.035, Math.max(0.001, (now - lastTime) / 1000)); lastTime = now;
        if (!ended) {
          dist += dt * 14 * df.speed; setScore(Math.floor(dist));
          rvy += 1650 * dt; ry += rvy * dt;
          if (ry >= VH - 110) { ry = VH - 110; rvy = 0; jumps = 0; }
          spawnT -= dt;
          if (spawnT <= 0) { spawnT = Math.max(0.55, (1.18 - dist * 0.0012) / df.speed); obs.push({ x: VW + 20, h: 38 + Math.random() * 52 }); }
          const spd = (355 + dist * 0.65) * df.speed;
          for (let i = obs.length - 1; i >= 0; i--) {
            obs[i].x -= spd * dt;
            if (Math.abs(obs[i].x - 120) < 28 && ry + 20 > VH - 88 - obs[i].h) { fx.kickShake(10); fx.burst(120, ry, '#E05A47', 16, 220, 100); finish(false, `حققت ${score} نقطة`); }
            if (obs[i].x < -40) obs.splice(i, 1);
          }
        }
        fx.step(dt); const sh = fx.shakeOffset();
        drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);
        ctx.fillStyle = getSurfacePattern(ctx, 'slate') ?? '#12222C'; ctx.fillRect(10, 10, VW - 20, VH - 20);
        ctx.fillStyle = 'rgba(229,193,123,0.45)'; ctx.fillRect(10, VH - 88, VW - 20, 6);
        drawGlossySphere(ctx, 120, ry, 20, '#10B981', { rimColor: '#6EE7B7' });
        for (const o of obs) { ctx.fillStyle = '#E05A47'; ctx.beginPath(); ctx.roundRect(o.x - 14, VH - 88 - o.h, 28, o.h, 6); ctx.fill(); }
        fx.render(ctx); ctx.restore(); rafId = requestAnimationFrame(loop);
      };
      rafId = requestAnimationFrame(loop);
      return () => { cancelAnimationFrame(rafId); canvas.removeEventListener('pointerdown', onP); window.removeEventListener('keydown', onK); window.removeEventListener('keydown', onKeyDown); window.removeEventListener('keyup', onKeyUp); window.removeEventListener('blur', onBlur); window.removeEventListener('resize', onResize); };
    }

    // ==================== RING LOCK PRECISION ====================
    if (game.engine === 'ringLock') {
      let needle = 0; let targetAngle = Math.random() * Math.PI * 2; let dir = 1; let zone = 0.56 * df.tight;
      const fire = () => {
        if (ended) return;
        soundEngine.unlock();
        const diff = Math.abs(Math.atan2(Math.sin(needle - targetAngle), Math.cos(needle - targetAngle)));
        if (diff <= zone * 0.5) {
          setScore(score + 1); soundEngine.catchBall(3, score % 8);
          fx.kickShake(3); fx.burst(VW / 2 + Math.cos(needle) * 125, VH / 2 + Math.sin(needle) * 125, '#E5C17B', 12, 190, 60);
          dir = -dir; zone = Math.max(0.2, zone * 0.94);
          targetAngle = (targetAngle + 1.4 + Math.random() * 2.8) % (Math.PI * 2);
        } else {
          fx.kickShake(10); fx.burst(VW / 2 + Math.cos(needle) * 125, VH / 2 + Math.sin(needle) * 125, '#E05A47', 16, 220, 80);
          finish(false, `حققت ${score} إصابة`);
        }
      };
      const onP = () => fire(); const onK = (e: KeyboardEvent) => { if (e.key === ' ') { e.preventDefault(); fire(); } };
      canvas.addEventListener('pointerdown', onP); window.addEventListener('keydown', onK);
      const loop = (now: number) => {
        const dt = Math.min(0.035, Math.max(0.001, (now - lastTime) / 1000)); lastTime = now;
        if (!ended) needle += dir * (2.35 + score * 0.14) * df.speed * dt;
        fx.step(dt); const sh = fx.shakeOffset();
        drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);
        ctx.strokeStyle = 'rgba(244,239,230,0.14)'; ctx.lineWidth = 22; ctx.beginPath(); ctx.arc(VW / 2, VH / 2, 125, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#E5C17B'; ctx.lineWidth = 22; ctx.beginPath(); ctx.arc(VW / 2, VH / 2, 125, targetAngle - zone / 2, targetAngle + zone / 2); ctx.stroke();
        drawGlossySphere(ctx, VW / 2 + Math.cos(needle) * 125, VH / 2 + Math.sin(needle) * 125, 14, '#F4EFE6');
        ctx.font = '800 56px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#F4EFE6'; ctx.fillText(`${score}`, VW / 2, VH / 2);
        fx.render(ctx); ctx.restore(); rafId = requestAnimationFrame(loop);
      };
      rafId = requestAnimationFrame(loop);
      return () => { cancelAnimationFrame(rafId); canvas.removeEventListener('pointerdown', onP); window.removeEventListener('keydown', onK); window.removeEventListener('keydown', onKeyDown); window.removeEventListener('keyup', onKeyUp); window.removeEventListener('blur', onBlur); window.removeEventListener('resize', onResize); };
    }

    // ==================== SPACE INVADERS ====================
    let cx = VW / 2; let fireAcc = 0; let dirX = 1; let wave = 1;
    const bullets: Array<{ x: number; y: number }> = [];
    const foes: Array<{ x: number; y: number; r: number }> = [];
    const spawnWave = () => {
      for (let r = 0; r < (difficulty === 'pro' ? 4 : 3); r++) {
        for (let c = 0; c < 6; c++) foes.push({ x: 88 + c * 68, y: 80 + r * 52, r: 16 });
      }
    };
    spawnWave();
    const onPM = (e: PointerEvent) => { if (e.buttons > 0 || e.pointerType === 'mouse' || e.pointerType === 'touch') cx = Math.max(36, Math.min(VW - 36, toWorld(e.clientX, e.clientY).x)); };
    canvas.addEventListener('pointermove', onPM); canvas.addEventListener('pointerdown', onPM);
    const loop = (now: number) => {
      const dt = Math.min(0.035, Math.max(0.001, (now - lastTime) / 1000)); lastTime = now;
      if (!ended) {
        if (keys.left) cx -= 390 * dt; if (keys.right) cx += 390 * dt;
        cx = Math.max(36, Math.min(VW - 36, cx));
        fireAcc += dt;
        if (fireAcc >= 0.21) { fireAcc = 0; bullets.push({ x: cx, y: VH - 78 }); soundEngine.clink(0.18); }
        let hitEdge = false;
        for (const f of foes) { f.x += dirX * (78 + wave * 18) * df.speed * dt; if (f.x < 38 || f.x > VW - 38) hitEdge = true; }
        if (hitEdge) { dirX = -dirX; for (const f of foes) f.y += 24; }
        if (foes.length === 0) { wave++; setScore(score + Math.round(100 * df.mult)); soundEngine.levelUp(); spawnWave(); }
        for (let i = bullets.length - 1; i >= 0; i--) {
          bullets[i].y -= 620 * dt;
          if (bullets[i].y < 10) { bullets.splice(i, 1); continue; }
          for (let j = foes.length - 1; j >= 0; j--) {
            if (Math.hypot(bullets[i].x - foes[j].x, bullets[i].y - foes[j].y) < foes[j].r + 6) {
              fx.burst(foes[j].x, foes[j].y, '#A78BFA', 10, 180, 60); foes.splice(j, 1); bullets.splice(i, 1);
              setScore(score + Math.round(15 * df.mult)); soundEngine.catchBall(2, score % 8); break;
            }
          }
        }
        if (foes.some((f) => f.y > VH - 84)) { fx.kickShake(10); finish(false, `دمرت الموجة ${wave}`); }
      }
      fx.step(dt); const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);
      for (const f of foes) drawGlossySphere(ctx, f.x, f.y, f.r, '#A78BFA', { rimColor: '#E9D5FF' });
      ctx.fillStyle = '#E5C17B';
      for (const b of bullets) { ctx.beginPath(); ctx.roundRect(b.x - 3, b.y - 9, 6, 16, 3); ctx.fill(); }
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath(); ctx.moveTo(cx, VH - 86); ctx.lineTo(cx - 22, VH - 48); ctx.lineTo(cx + 22, VH - 48); ctx.closePath(); ctx.fill();
      fx.render(ctx); ctx.restore(); rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(rafId); canvas.removeEventListener('pointermove', onPM); canvas.removeEventListener('pointerdown', onPM); window.removeEventListener('keydown', onKeyDown); window.removeEventListener('keyup', onKeyUp); window.removeEventListener('blur', onBlur); window.removeEventListener('resize', onResize); };
  }, [game, resetSignal, difficulty, twoPlayer]);

  return (
    <div className="flex h-full w-full flex-col touch-none select-none">
      {game.engine === 'pong' && (
        <div className="flex shrink-0 items-center justify-center border-b border-[#E5C17B]/12 bg-[#081219]/85 py-1.5">
          <div className="flex items-center gap-1 rounded-xl border border-[#E5C17B]/25 bg-[#0B161E] p-1">
            <button type="button" onClick={() => setTwoPlayer(false)} className={`rounded-lg px-3 py-1 text-[11px] font-bold ${!twoPlayer ? 'bg-[#E5C17B] text-[#0B161E]' : 'text-[#F4EFE6]/70'}`}>ضد الجهاز</button>
            <button type="button" onClick={() => setTwoPlayer(true)} className={`rounded-lg px-3 py-1 text-[11px] font-bold ${twoPlayer ? 'bg-[#E5C17B] text-[#0B161E]' : 'text-[#F4EFE6]/70'}`}>لاعبان (2P)</button>
          </div>
        </div>
      )}
      <div className="relative min-h-0 w-full flex-1 overflow-hidden">
        <canvas ref={canvasRef} className="block h-full w-full touch-none" />
      </div>
    </div>
  );
};
