import React, { useEffect, useRef } from 'react';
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

export const ActionCanvasGames: React.FC<GameRuntimeProps> = ({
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
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const df = diffFactor(difficulty);
    const fx = new JuiceFX();
    let rafId = 0;
    let lastTime = performance.now();
    let ended = false;
    let score = 0;
    const keys = { left: false, right: false };

    const setScore = (s: number) => { score = s; onScoreRef.current(score); };
    const finish = (won: boolean, subtitle?: string) => {
      if (ended) return;
      ended = true;
      if (won) soundEngine.levelUp();
      else soundEngine.gameOver();
      onFinishRef.current({ won, score, subtitle });
    };

    const toWorldX = (clientX: number) => (clientX - canvas.getBoundingClientRect().left - vp.ox) / vp.scale;

    const onKD = (e: KeyboardEvent) => {
      soundEngine.unlock();
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = true;
    };
    const onKU = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
    };
    const onBlur = () => { keys.left = keys.right = false; };
    window.addEventListener('keydown', onKD);
    window.addEventListener('keyup', onKU);
    window.addEventListener('blur', onBlur);
    setScore(0);

    // ==================== 1. BREAKOUT (REALISTIC + DIFFICULTY + POWER-UPS) ====================
    if (game.engine === 'breakout') {
      const palette = ['#E05A47', '#F59E0B', '#E5C17B', '#10B981', '#38BDF8'];
      let bricks: Array<{ x: number; y: number; w: number; h: number; hp: number; maxHp: number; color: string }> = [];
      let level = 1;
      const buildBricks = () => {
        bricks = [];
        const cols = 8; const rows = difficulty === 'pro' ? 6 : 5;
        const bw = (VW - 52 - 6 * (cols - 1)) / cols;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const hp = (r === 0 && (level >= 2 || difficulty === 'pro')) || (r === 1 && level >= 3) ? 2 : 1;
            bricks.push({ x: 26 + c * (bw + 6), y: 74 + r * 30, w: bw, h: 24, hp, maxHp: hp, color: palette[r % palette.length] });
          }
        }
      };
      buildBricks();

      const basePW = difficulty === 'pro' ? 92 : difficulty === 'hard' ? 104 : 118;
      let px = VW / 2;
      let paddleW = basePW;
      let wideTimer = 0;
      let lives = 3;
      const baseBallSpd = 390 * df.speed;
      const balls: Array<{ x: number; y: number; vx: number; vy: number }> = [
        { x: VW / 2, y: VH - 140, vx: baseBallSpd * 0.48, vy: -baseBallSpd * 0.88 },
      ];
      const powerUps: Array<{ x: number; y: number; kind: 'wide' | 'multi' }> = [];

      const onPM = (e: PointerEvent) => {
        if (e.buttons > 0 || e.pointerType === 'mouse' || e.pointerType === 'touch') {
          px = Math.max(18 + paddleW / 2, Math.min(VW - 18 - paddleW / 2, toWorldX(e.clientX)));
        }
      };
      canvas.addEventListener('pointermove', onPM);
      canvas.addEventListener('pointerdown', onPM);

      const loop = (now: number) => {
        const dt = Math.min(0.035, Math.max(0.001, (now - lastTime) / 1000)); lastTime = now;
        if (!ended) {
          if (wideTimer > 0) { wideTimer -= dt; if (wideTimer <= 0) paddleW = basePW; }
          if (keys.left) px -= 490 * dt;
          if (keys.right) px += 490 * dt;
          px = Math.max(18 + paddleW / 2, Math.min(VW - 18 - paddleW / 2, px));

          for (let i = powerUps.length - 1; i >= 0; i--) {
            const pu = powerUps[i]; pu.y += 195 * dt;
            if (Math.abs(pu.y - (VH - 56)) < 20 && Math.abs(pu.x - px) < paddleW / 2 + 12) {
              if (pu.kind === 'wide') { paddleW = basePW + 54; wideTimer = 8; fx.text(pu.x, pu.y - 20, 'مضرب عريض!', '#10B981', 18); }
              else if (balls.length < 4) {
                balls.push(
                  { x: px, y: VH - 72, vx: -baseBallSpd * 0.52, vy: -baseBallSpd * 0.85 },
                  { x: px, y: VH - 72, vx: baseBallSpd * 0.52, vy: -baseBallSpd * 0.85 }
                );
                fx.text(pu.x, pu.y - 20, 'كرات متعددة!', '#38BDF8', 18);
              }
              soundEngine.levelUp(); fx.burst(pu.x, pu.y, '#10B981', 12, 180, 60); powerUps.splice(i, 1); continue;
            }
            if (pu.y > VH + 20) powerUps.splice(i, 1);
          }

          for (let bi = balls.length - 1; bi >= 0; bi--) {
            const b = balls[bi];
            b.x += b.vx * dt; b.y += b.vy * dt;
            if (b.x < 22) { b.x = 22; b.vx = Math.abs(b.vx); soundEngine.clink(0.3); }
            if (b.x > VW - 22) { b.x = VW - 22; b.vx = -Math.abs(b.vx); soundEngine.clink(0.3); }
            if (b.y < 22) { b.y = 22; b.vy = Math.abs(b.vy); soundEngine.clink(0.3); }
            const py = VH - 56;
            if (b.vy > 0 && b.y + 9 >= py && b.y - 9 <= py + 14 && Math.abs(b.x - px) <= paddleW / 2 + 8) {
              const rel = (b.x - px) / (paddleW / 2);
              const spd = Math.min(640, Math.hypot(b.vx, b.vy) * 1.03);
              b.vx = Math.sin(rel * 1.08) * spd; b.vy = -Math.abs(Math.cos(rel * 1.08) * spd); b.y = py - 10;
              soundEngine.woodTap(1.1); fx.burst(b.x, py, '#E5C17B', 4, 120, 40);
            }
            for (let i = bricks.length - 1; i >= 0; i--) {
              const br = bricks[i];
              if (b.x + 9 > br.x && b.x - 9 < br.x + br.w && b.y + 9 > br.y && b.y - 9 < br.y + br.h) {
                br.hp--;
                const ox = Math.min(b.x + 9 - br.x, br.x + br.w - (b.x - 9));
                const oy = Math.min(b.y + 9 - br.y, br.y + br.h - (b.y - 9));
                if (ox < oy) b.vx = -b.vx; else b.vy = -b.vy;
                if (br.hp <= 0) {
                  fx.burst(br.x + br.w / 2, br.y + br.h / 2, br.color, 11, 210, 120);
                  fx.kickShake(2.8);
                  if (Math.random() < 0.18) powerUps.push({ x: br.x + br.w / 2, y: br.y + br.h / 2, kind: Math.random() < 0.5 ? 'wide' : 'multi' });
                  bricks.splice(i, 1); setScore(score + Math.round(25 * df.mult)); soundEngine.catchBall(2, score % 8);
                } else { soundEngine.clink(0.6); setScore(score + 10); }
                break;
              }
            }
            if (b.y > VH + 16) balls.splice(bi, 1);
          }

          if (balls.length === 0) {
            lives--; fx.kickShake(8);
            if (lives <= 0) finish(false, `وصلت للمرحلة ${level}`);
            else { soundEngine.tick(false); balls.push({ x: px, y: VH - 140, vx: baseBallSpd * 0.48, vy: -baseBallSpd * 0.88 }); }
          }
          if (bricks.length === 0) {
            level++; setScore(score + Math.round(150 * df.mult)); soundEngine.levelUp();
            fx.text(VW / 2, VH / 2, `المرحلة ${level}!`, '#E5C17B', 30); buildBricks();
          }
        }

        fx.step(dt);
        const sh = fx.shakeOffset();
        drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);
        ctx.fillStyle = getSurfacePattern(ctx, 'slate') ?? '#0E1B24';
        ctx.fillRect(10, 10, VW - 20, VH - 20);
        for (let i = 0; i < 3; i++) {
          ctx.fillStyle = i < lives ? '#E05A47' : 'rgba(255,255,255,0.12)';
          ctx.beginPath(); ctx.arc(36 + i * 20, 36, 6, 0, Math.PI * 2); ctx.fill();
        }
        ctx.font = '800 13px "Cairo", sans-serif'; ctx.textAlign = 'right'; ctx.fillStyle = '#E5C17B';
        ctx.fillText(`مرحلة ${level}`, VW - 28, 41);

        for (const br of bricks) {
          ctx.fillStyle = 'rgba(0,0,0,0.35)';
          ctx.beginPath(); ctx.roundRect(br.x + 2, br.y + 4, br.w, br.h, 5); ctx.fill();
          const bg = ctx.createLinearGradient(br.x, br.y, br.x, br.y + br.h);
          bg.addColorStop(0, br.hp > 1 ? '#FFFFFF' : br.color);
          bg.addColorStop(1, br.hp > 1 ? '#94A3B8' : '#0B161E');
          ctx.fillStyle = br.hp > 1 ? '#E2E8F0' : br.color;
          ctx.beginPath(); ctx.roundRect(br.x, br.y, br.w, br.h, 5); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.28)';
          ctx.fillRect(br.x + 4, br.y + 3, br.w - 8, 4);
        }
        for (const pu of powerUps) {
          drawGlossySphere(ctx, pu.x, pu.y, 11, pu.kind === 'wide' ? '#10B981' : '#38BDF8', { rimColor: '#FFF4D6' });
        }
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.beginPath(); ctx.roundRect(px - paddleW / 2 + 2, VH - 52, paddleW, 14, 7); ctx.fill();
        ctx.fillStyle = wideTimer > 0 ? '#10B981' : '#E5C17B';
        ctx.beginPath(); ctx.roundRect(px - paddleW / 2, VH - 56, paddleW, 14, 7); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fillRect(px - paddleW / 2 + 8, VH - 53, paddleW - 16, 3);
        for (const b of balls) drawGlossySphere(ctx, b.x, b.y, 9, '#F4EFE6');
        fx.render(ctx); ctx.restore();
        rafId = requestAnimationFrame(loop);
      };
      rafId = requestAnimationFrame(loop);
      return () => { cancelAnimationFrame(rafId); canvas.removeEventListener('pointermove', onPM); canvas.removeEventListener('pointerdown', onPM); window.removeEventListener('keydown', onKD); window.removeEventListener('keyup', onKU); window.removeEventListener('blur', onBlur); window.removeEventListener('resize', onResize); };
    }

    // ==================== 2. SNAKE (WITH DIFFICULTY & WALLS IN PRO) ====================
    if (game.engine === 'snake') {
      const grid = 18; const boardPx = 468; const cell = boardPx / grid;
      const bx0 = (VW - boardPx) / 2; const by0 = (VH - boardPx) / 2;
      const snake = [{ x: 7, y: 9 }, { x: 6, y: 9 }, { x: 5, y: 9 }];
      let dir = { x: 1, y: 0 }; let nextDir = { x: 1, y: 0 };
      let apple = { x: 12, y: 9, gold: false };
      const solidWalls = difficulty === 'pro';
      const placeApple = () => {
        for (let t = 0; t < 200; t++) {
          const ax = Math.floor(Math.random() * grid); const ay = Math.floor(Math.random() * grid);
          if (!snake.some((s) => s.x === ax && s.y === ay)) { apple = { x: ax, y: ay, gold: Math.random() < 0.25 }; return; }
        }
      };
      const tryDir = (nx: number, ny: number) => { if (nx === -dir.x && ny === -dir.y) return; nextDir = { x: nx, y: ny }; };
      const onSK = (e: KeyboardEvent) => {
        if (e.key === 'ArrowLeft' || e.key === 'a') tryDir(-1, 0);
        if (e.key === 'ArrowRight' || e.key === 'd') tryDir(1, 0);
        if (e.key === 'ArrowUp' || e.key === 'w') tryDir(0, -1);
        if (e.key === 'ArrowDown' || e.key === 's') tryDir(0, 1);
      };
      window.addEventListener('keydown', onSK);
      let ts: { x: number; y: number } | null = null;
      const onPD = (e: PointerEvent) => { soundEngine.unlock(); ts = { x: e.clientX, y: e.clientY }; };
      const onPU = (e: PointerEvent) => {
        if (!ts) return; const dx = e.clientX - ts.x; const dy = e.clientY - ts.y; ts = null;
        if (Math.hypot(dx, dy) < 18) return;
        if (Math.abs(dx) > Math.abs(dy)) tryDir(dx > 0 ? 1 : -1, 0); else tryDir(0, dy > 0 ? 1 : -1);
      };
      canvas.addEventListener('pointerdown', onPD); canvas.addEventListener('pointerup', onPU);
      let acc = 0;
      const baseMs = difficulty === 'pro' ? 84 : difficulty === 'hard' ? 102 : 122;
      const loop = (now: number) => {
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000)); lastTime = now;
        if (!ended) {
          acc += dt * 1000;
          if (acc >= Math.max(54, baseMs - Math.floor(score / 40) * 4)) {
            acc = 0; dir = nextDir;
            let nx = snake[0].x + dir.x;
            let ny = snake[0].y + dir.y;
            if (solidWalls) {
              if (nx < 0 || nx >= grid || ny < 0 || ny >= grid) { fx.kickShake(9); finish(false, `اصطدمت بالجدار · طول الثعبان ${snake.length}`); }
            } else {
              nx = (nx + grid) % grid; ny = (ny + grid) % grid;
            }
            if (!ended) {
              if (snake.some((s) => s.x === nx && s.y === ny)) { fx.kickShake(9); finish(false, `طول الثعبان ${snake.length}`); }
              else {
                snake.unshift({ x: nx, y: ny });
                if (nx === apple.x && ny === apple.y) {
                  const pts = Math.round((apple.gold ? 30 : 10) * df.mult);
                  setScore(score + pts);
                  soundEngine.catchBall(apple.gold ? 4 : 2, score % 8);
                  fx.burst(bx0 + (nx + 0.5) * cell, by0 + (ny + 0.5) * cell, apple.gold ? '#E5C17B' : '#10B981', 12, 180, 60);
                  fx.text(bx0 + (nx + 0.5) * cell, by0 + ny * cell, `+${pts}`, apple.gold ? '#E5C17B' : '#34D399', 18);
                  placeApple();
                } else snake.pop();
              }
            }
          }
        }
        fx.step(dt);
        const sh = fx.shakeOffset();
        drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);
        ctx.fillStyle = getSurfacePattern(ctx, 'felt') ?? '#0E1F2A';
        ctx.fillRect(bx0, by0, boardPx, boardPx);
        ctx.strokeStyle = solidWalls ? '#E05A47' : 'rgba(229,193,123,0.45)'; ctx.lineWidth = solidWalls ? 5 : 2.5;
        ctx.strokeRect(bx0, by0, boardPx, boardPx);
        drawGlossySphere(ctx, bx0 + (apple.x + 0.5) * cell, by0 + (apple.y + 0.5) * cell, cell * 0.4, apple.gold ? '#E5C17B' : '#E05A47');
        snake.forEach((s, i) => {
          ctx.fillStyle = i === 0 ? '#6EE7B7' : i % 2 === 0 ? '#10B981' : '#059669';
          ctx.beginPath(); ctx.roundRect(bx0 + s.x * cell + 1.5, by0 + s.y * cell + 1.5, cell - 3, cell - 3, 6); ctx.fill();
        });
        if (solidWalls) {
          ctx.font = '800 12px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#E05A47';
          ctx.fillText('وضع المحترف: الجدران قاتلة!', VW / 2, by0 - 16);
        }
        fx.render(ctx); ctx.restore();
        rafId = requestAnimationFrame(loop);
      };
      rafId = requestAnimationFrame(loop);
      return () => { cancelAnimationFrame(rafId); window.removeEventListener('keydown', onSK); canvas.removeEventListener('pointerdown', onPD); canvas.removeEventListener('pointerup', onPU); window.removeEventListener('keydown', onKD); window.removeEventListener('keyup', onKU); window.removeEventListener('blur', onBlur); window.removeEventListener('resize', onResize); };
    }

    // ==================== 3. TREASURE CATCHER (REALISTIC + FEVER ×2) ====================
    let bx = VW / 2; let lives = 3; let spawnAcc = 0; let streak = 0;
    const items: Array<{ x: number; y: number; vy: number; r: number; kind: 'gold' | 'gem' | 'bomb' }> = [];
    const onPM = (e: PointerEvent) => { if (e.buttons > 0 || e.pointerType === 'mouse' || e.pointerType === 'touch') bx = Math.max(52, Math.min(VW - 52, toWorldX(e.clientX))); };
    canvas.addEventListener('pointermove', onPM); canvas.addEventListener('pointerdown', onPM);

    const loop = (now: number) => {
      const dt = Math.min(0.035, Math.max(0.001, (now - lastTime) / 1000)); lastTime = now;
      if (!ended) {
        if (keys.left) bx -= 470 * dt; if (keys.right) bx += 470 * dt;
        bx = Math.max(52, Math.min(VW - 52, bx));
        spawnAcc += dt;
        const interval = Math.max(0.24, (0.62 - score * 0.0005) / df.speed);
        if (spawnAcc >= interval) {
          spawnAcc = 0;
          const r = Math.random();
          const bombRate = difficulty === 'pro' ? 0.3 : difficulty === 'hard' ? 0.25 : 0.2;
          const kind = r < bombRate ? 'bomb' : r > 0.8 ? 'gem' : 'gold';
          items.push({ x: 38 + Math.random() * (VW - 76), y: 26, vy: (265 + Math.random() * 120 + score * 0.14) * df.speed, r: kind === 'gem' ? 14 : 13, kind });
        }
        const basketY = VH - 68;
        for (let i = items.length - 1; i >= 0; i--) {
          const it = items[i]; it.y += it.vy * dt;
          if (Math.abs(it.y - basketY) < 24 && Math.abs(it.x - bx) < 54) {
            if (it.kind === 'bomb') {
              lives--; streak = 0; fx.kickShake(10); fx.burst(it.x, it.y, '#E05A47', 16, 230, 120); soundEngine.explosion(0.75);
              if (lives <= 0) finish(false, `جمعت ${score} نقطة`);
            } else {
              streak++;
              const mult = (streak >= 5 ? 2 : 1) * df.mult;
              const pts = Math.round((it.kind === 'gem' ? 25 : 10) * mult);
              setScore(score + pts);
              fx.burst(it.x, it.y, it.kind === 'gem' ? '#10B981' : '#E5C17B', 10, 180, 90);
              fx.text(it.x, it.y - 16, `+${pts}`, it.kind === 'gem' ? '#34D399' : '#E5C17B', 18);
              soundEngine.catchBall(it.kind === 'gem' ? 4 : 2, streak % 8);
            }
            items.splice(i, 1); continue;
          }
          if (it.y > VH + 20) items.splice(i, 1);
        }
      }
      fx.step(dt);
      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);
      ctx.fillStyle = getSurfacePattern(ctx, 'slate') ?? '#0E1B24';
      ctx.fillRect(10, 10, VW - 20, VH - 20);
      for (let i = 0; i < 3; i++) { ctx.fillStyle = i < lives ? '#E05A47' : 'rgba(255,255,255,0.12)'; ctx.beginPath(); ctx.arc(36 + i * 20, 36, 6, 0, Math.PI * 2); ctx.fill(); }
      if (streak >= 5) {
        ctx.font = '800 16px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#E5C17B';
        ctx.fillText('وضع الحماس ×2 🔥', VW / 2, 38);
      }
      for (const it of items) {
        if (it.kind === 'bomb') {
          drawGlossySphere(ctx, it.x, it.y, it.r, '#1F2937', { rimColor: '#E05A47' });
          ctx.fillStyle = '#F59E0B'; ctx.beginPath(); ctx.arc(it.x, it.y - it.r - 2, 3.5, 0, Math.PI * 2); ctx.fill();
        } else {
          drawGlossySphere(ctx, it.x, it.y, it.r, it.kind === 'gem' ? '#10B981' : '#E5C17B');
        }
      }
      ctx.fillStyle = streak >= 5 ? '#10B981' : '#E5C17B';
      ctx.beginPath(); ctx.roundRect(bx - 50, VH - 68, 100, 18, 9); ctx.fill();
      fx.render(ctx); ctx.restore();
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(rafId); canvas.removeEventListener('pointermove', onPM); canvas.removeEventListener('pointerdown', onPM); window.removeEventListener('keydown', onKD); window.removeEventListener('keyup', onKU); window.removeEventListener('blur', onBlur); window.removeEventListener('resize', onResize); };
  }, [game, resetSignal, difficulty]);

  return (
    <div className="h-full w-full touch-none select-none">
      <canvas ref={canvasRef} className="block h-full w-full touch-none" />
    </div>
  );
};
