import React, { useEffect, useRef } from 'react';
import { soundEngine } from '../../game/sound';
import {
  diffFactor,
  drawArenaFrame,
  drawBloomOrb,
  drawGlossySphere,
  effStage,
  fitViewport,
  JuiceFX,
} from '../../game/realEngine';
import { GameRuntimeProps } from '../../hub/types';

// ================= #108 SCORE! HERO (هيرو الأهداف: تمريرة وتسديدة) =================
const ScoreHeroProGame: React.FC<GameRuntimeProps> = ({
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

    const pitchTop = 90;
    const goalLeft = 155;
    const goalRight = 385;
    const goalY = pitchTop + 12;

    interface Player {
      x: number;
      y: number;
    }
    interface Defender {
      x: number;
      y: number;
      baseX: number;
      amp: number;
      spd: number;
      phase: number;
    }
    interface Scenario {
      start: Player;
      mates: Player[];
      defenders: Defender[];
    }

    const totalPlays = 3; // 3 tactical goal plays per stage (~45-65s enjoyable stage!)
    let playIdx = 0;
    let hearts = 4;
    let score = 0;
    let ended = false;

    const buildScenario = (idx: number): Scenario => {
      const seed = (Math.round(rawLevel) * 7 + idx * 13) % 4;
      const spdScale = Math.min(1.55, 0.72 + df.speed * 0.25);
      if (seed === 0) {
        return {
          start: { x: 115, y: 580 },
          mates: [
            { x: 390, y: 455 },
            { x: 205, y: 295 },
          ],
          defenders: [
            { x: 260, y: 505, baseX: 260, amp: 58, spd: 1.45 * spdScale, phase: 0 },
            { x: 300, y: 365, baseX: 300, amp: 72, spd: 1.7 * spdScale, phase: 1.3 },
          ],
        };
      }
      if (seed === 1) {
        return {
          start: { x: 425, y: 585 },
          mates: [
            { x: 145, y: 445 },
            { x: 345, y: 285 },
          ],
          defenders: [
            { x: 280, y: 500, baseX: 280, amp: 66, spd: 1.55 * spdScale, phase: 0.7 },
            { x: 245, y: 355, baseX: 245, amp: 78, spd: 1.8 * spdScale, phase: 2.1 },
          ],
        };
      }
      if (seed === 2) {
        return {
          start: { x: 270, y: 600 },
          mates: [
            { x: 120, y: 450 },
            { x: 405, y: 350 },
            { x: 260, y: 250 },
          ],
          defenders: [
            { x: 220, y: 500, baseX: 220, amp: 52, spd: 1.5 * spdScale, phase: 0.3 },
            { x: 280, y: 380, baseX: 280, amp: 70, spd: 1.75 * spdScale, phase: 1.9 },
            { x: 290, y: 215, baseX: 290, amp: 55, spd: 1.9 * spdScale, phase: 2.9 },
          ],
        };
      }
      return {
        start: { x: 105, y: 575 },
        mates: [
          { x: 270, y: 455 },
          { x: 415, y: 300 },
        ],
        defenders: [
          { x: 195, y: 500, baseX: 195, amp: 55, spd: 1.6 * spdScale, phase: 0.9 },
          { x: 325, y: 375, baseX: 325, amp: 68, spd: 1.85 * spdScale, phase: 0.1 },
          { x: 250, y: 225, baseX: 250, amp: 60, spd: 1.95 * spdScale, phase: 1.5 },
        ],
      };
    };

    let scenario = buildScenario(playIdx);
    let stepIdx = 0; // index of player holding the ball (0 = start, 1.. = mates)
    let ball = { x: scenario.start.x, y: scenario.start.y, flying: false, t: 0, startX: 0, startY: 0, ctrlX: 0, ctrlY: 0, endX: 0, endY: 0, trail: [] as { x: number; y: number }[] };
    let keeperX = VW * 0.5;
    let keeperDir = 1;
    let drawPts: { x: number; y: number }[] = [];
    let drawing = false;
    let timeElapsed = 0;
    let pauseTimer = 0;

    onScoreRef.current(0);

    const holder = (): Player => (stepIdx === 0 ? scenario.start : scenario.mates[stepIdx - 1]);
    const isFinalShot = () => stepIdx >= scenario.mates.length;

    const resetBallToHolder = () => {
      const h = holder();
      ball.x = h.x;
      ball.y = h.y;
      ball.flying = false;
      ball.t = 0;
      ball.trail = [];
      drawPts = [];
    };

    const nextPlay = () => {
      playIdx++;
      if (playIdx >= totalPlays) {
        ended = true;
        score += hearts * 90;
        onScoreRef.current(score);
        soundEngine.levelUp();
        onFinishRef.current({ won: true, score, subtitle: `بطل الأهداف! سجّلت ${totalPlays} أهداف رائعة!` });
        return;
      }
      scenario = buildScenario(playIdx);
      stepIdx = 0;
      resetBallToHolder();
    };

    const toV = (cx: number, cy: number) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (cx - rect.left - vp.ox) / vp.scale,
        y: (cy - rect.top - vp.oy) / vp.scale,
      };
    };

    const onDown = (ev: PointerEvent) => {
      if (ended || ball.flying || pauseTimer > 0) return;
      soundEngine.unlock();
      const p = toV(ev.clientX, ev.clientY);
      const h = holder();
      if (Math.hypot(p.x - h.x, p.y - h.y) <= 78) {
        drawing = true;
        drawPts = [{ x: h.x, y: h.y }, p];
        canvas.setPointerCapture?.(ev.pointerId);
      }
    };

    const onMove = (ev: PointerEvent) => {
      if (!drawing || ball.flying || ended) return;
      const p = toV(ev.clientX, ev.clientY);
      const last = drawPts[drawPts.length - 1];
      if (!last || Math.hypot(p.x - last.x, p.y - last.y) >= 10) {
        drawPts.push(p);
        if (drawPts.length > 42) drawPts.shift();
      }
    };

    const onUp = () => {
      if (!drawing || ball.flying || ended) return;
      drawing = false;
      if (drawPts.length < 2) {
        drawPts = [];
        return;
      }
      const h = holder();
      const end = drawPts[drawPts.length - 1];
      if (Math.hypot(end.x - h.x, end.y - h.y) < 38) {
        drawPts = [];
        return;
      }
      const mid = drawPts[Math.floor(drawPts.length * 0.5)];
      // Exaggerate curve slightly like Score! Hero swipe!
      const chordX = (h.x + end.x) * 0.5;
      const chordY = (h.y + end.y) * 0.5;
      ball.startX = h.x;
      ball.startY = h.y;
      ball.ctrlX = chordX + (mid.x - chordX) * 2.1;
      ball.ctrlY = chordY + (mid.y - chordY) * 2.1;
      ball.endX = end.x;
      ball.endY = end.y;
      ball.t = 0;
      ball.flying = true;
      ball.trail = [];
      soundEngine.kickThud(0.85);
    };

    const onResize = () => {
      vp = fitViewport(canvas, VW, VH);
    };

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    window.addEventListener('resize', onResize);

    const loseHeart = (msg: string) => {
      hearts--;
      fx.kickShake(9);
      fx.text(ball.x, ball.y - 24, msg, '#FCA5A5', 22);
      soundEngine.tick(false);
      if (hearts <= 0) {
        ended = true;
        soundEngine.gameOver();
        onFinishRef.current({ won: false, score, subtitle: 'انتهت المحاولات قبل إكمال جميع الأهداف!' });
      } else {
        pauseTimer = 0.65;
      }
    };

    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.033, Math.max(0.001, (now - last) / 1000));
      last = now;
      timeElapsed += dt;

      if (!ended) {
        if (pauseTimer > 0) {
          pauseTimer -= dt;
          if (pauseTimer <= 0) {
            resetBallToHolder();
          }
        }

        // Move defenders & goalkeeper smoothly
        for (const d of scenario.defenders) {
          d.x = d.baseX + Math.sin(timeElapsed * d.spd + d.phase) * d.amp;
        }
        const keeperSpd = (95 + st * 8) * Math.min(1.45, 0.85 + df.speed * 0.16);
        keeperX += keeperDir * keeperSpd * dt;
        if (keeperX > goalRight - 28) { keeperX = goalRight - 28; keeperDir = -1; }
        if (keeperX < goalLeft + 28) { keeperX = goalLeft + 28; keeperDir = 1; }

        if (ball.flying) {
          ball.t += dt * 1.65;
          const t = Math.min(1, ball.t);
          const u = 1 - t;
          ball.x = u * u * ball.startX + 2 * u * t * ball.ctrlX + t * t * ball.endX;
          ball.y = u * u * ball.startY + 2 * u * t * ball.ctrlY + t * t * ball.endY;
          ball.trail.push({ x: ball.x, y: ball.y });
          if (ball.trail.length > 14) ball.trail.shift();

          // Check defender interception
          for (const d of scenario.defenders) {
            if (Math.hypot(ball.x - d.x, ball.y - d.y) < 26) {
              ball.flying = false;
              loseHeart('اعترضها المدافع!');
              break;
            }
          }

          // Check goalkeeper save near goal line
          if (ball.flying && ball.y <= goalY + 28 && ball.y >= goalY - 14 && Math.abs(ball.x - keeperX) < 30) {
            ball.flying = false;
            loseHeart('تصدّى لها الحارس!');
          }

          // Check crossing goal line for GOAL!
          if (ball.flying && isFinalShot() && ball.y <= goalY + 8 && ball.x >= goalLeft + 8 && ball.x <= goalRight - 8) {
            ball.flying = false;
            const pts = 260 + Math.round(st * 25);
            score += pts;
            onScoreRef.current(score);
            fx.burst(ball.x, goalY + 10, '#FDE047', 22, 260, 110);
            fx.burst(ball.x, goalY + 10, '#34D399', 14, 180, 90);
            fx.ring(ball.x, goalY + 10, 62, '#FDE047');
            fx.text(VW * 0.5, 220, 'هدف عالمي!! ⚽', '#FDE047', 30);
            soundEngine.netSwish();
            soundEngine.catchBall(4, playIdx + 1);
            drawPts = [];
            nextPlay();
          } else if (ball.flying && !isFinalShot()) {
            const target = scenario.mates[stepIdx];
            if (Math.hypot(ball.x - target.x, ball.y - target.y) < 34) {
              ball.flying = false;
              stepIdx++;
              score += 100;
              onScoreRef.current(score);
              fx.burst(target.x, target.y, '#38BDF8', 12, 160, 40);
              fx.text(target.x, target.y - 26, 'تمريرة متقنة!', '#7DD3FC', 20);
              soundEngine.catchBall(2, stepIdx);
              resetBallToHolder();
            }
          }

          if (ball.flying && ball.t >= 1) {
            ball.flying = false;
            loseHeart(isFinalShot() ? 'خارج المرمى!' : 'لم تصل للزميل!');
          }
        }
      }

      fx.step(dt);
      const shake = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shake.x, shake.y);

      // Stadium mowed grass stripes
      const stripeH = 54;
      for (let y = 0; y < VH; y += stripeH) {
        ctx.fillStyle = Math.floor(y / stripeH) % 2 === 0 ? '#15803D' : '#166534';
        ctx.fillRect(0, y, VW, stripeH);
      }
      // Subtle stadium top stand edge
      ctx.fillStyle = '#0B1726';
      ctx.fillRect(0, 0, VW, pitchTop - 16);

      // Goal frame & net mesh
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(goalLeft, pitchTop - 22, goalRight - goalLeft, 34);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1;
      for (let x = goalLeft; x <= goalRight; x += 18) {
        ctx.beginPath(); ctx.moveTo(x, pitchTop - 22); ctx.lineTo(x, goalY); ctx.stroke();
      }
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(goalLeft, goalY);
      ctx.lineTo(goalLeft, pitchTop - 22);
      ctx.lineTo(goalRight, pitchTop - 22);
      ctx.lineTo(goalRight, goalY);
      ctx.stroke();

      // Penalty box white markings
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 3;
      ctx.strokeRect(72, goalY, VW - 144, 240);
      ctx.beginPath();
      ctx.arc(VW * 0.5, goalY + 240, 56, 0, Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(24, goalY);
      ctx.lineTo(VW - 24, goalY);
      ctx.stroke();

      // Dotted curve drawing path preview
      if (drawPts.length >= 2) {
        ctx.strokeStyle = 'rgba(253,224,71,0.92)';
        ctx.lineWidth = 5;
        ctx.setLineDash([10, 9]);
        ctx.lineCap = 'round';
        ctx.beginPath();
        drawPts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Target guide halo (next teammate OR open goal!)
      if (!ball.flying && !ended) {
        if (!isFinalShot()) {
          const tgt = scenario.mates[stepIdx];
          const pulseR = 30 + Math.sin(timeElapsed * 7) * 5;
          ctx.strokeStyle = '#FDE047';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(tgt.x, tgt.y, pulseR, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          const pulseA = 0.25 + 0.2 * Math.sin(timeElapsed * 6);
          ctx.fillStyle = `rgba(253,224,71,${pulseA})`;
          ctx.fillRect(goalLeft + 4, goalY - 12, goalRight - goalLeft - 8, 22);
        }
      }

      // Start player & teammates
      const drawPlayer = (p: Player, color: string, num: string, ring?: boolean) => {
        if (ring) {
          ctx.strokeStyle = 'rgba(255,255,255,0.65)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 26, 0, Math.PI * 2);
          ctx.stroke();
        }
        drawGlossySphere(ctx, p.x, p.y, 19, color, { rimColor: '#FFFFFF' });
        ctx.fillStyle = '#0F172A';
        ctx.font = '800 12px "Cairo", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(num, p.x, p.y + 1);
      };

      drawPlayer(scenario.start, '#38BDF8', '10', stepIdx === 0);
      scenario.mates.forEach((m, i) => {
        drawPlayer(m, i + 1 === stepIdx ? '#FACC15' : '#38BDF8', String(i + 7), i + 1 === stepIdx);
      });

      // Red defenders
      for (const d of scenario.defenders) {
        drawGlossySphere(ctx, d.x, d.y, 19, '#DC2626', { rimColor: '#FCA5A5' });
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '800 11px "Cairo", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('✕', d.x, d.y + 1);
      }

      // Goalkeeper
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.roundRect(keeperX - 24, goalY - 8, 48, 22, 8);
      ctx.fill();
      ctx.strokeStyle = '#FFFBEB';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Ball trail & soccer ball
      for (let i = 0; i < ball.trail.length; i++) {
        const pt = ball.trail[i];
        const a = (i / ball.trail.length) * 0.38;
        ctx.fillStyle = `rgba(255,255,255,${a})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 10 * (i / ball.trail.length), 0, Math.PI * 2);
        ctx.fill();
      }
      drawGlossySphere(ctx, ball.x, ball.y, 12, '#FFFFFF', { rimColor: '#CBD5E1' });
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, 4.5, 0, Math.PI * 2);
      ctx.fill();

      fx.render(ctx);

      // Top HUD
      ctx.fillStyle = 'rgba(6,12,20,0.82)';
      ctx.beginPath();
      ctx.roundRect(14, 14, VW - 28, 46, 12);
      ctx.fill();
      ctx.font = '800 14px "Cairo", sans-serif';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'right';
      ctx.fillStyle = '#FDE047';
      ctx.fillText(`الأهداف: ${playIdx} / ${totalPlays}`, VW - 28, 37);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#FCA5A5';
      ctx.fillText(`${'❤'.repeat(Math.max(0, hearts))}${'♡'.repeat(Math.max(0, 4 - hearts))}`, 28, 37);

      ctx.textAlign = 'center';
      ctx.font = '700 13px "Cairo", sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      ctx.fillText(
        isFinalShot() ? 'اسحب مقوساً لتسديد الكرة في المرمى!' : 'اسحب مسار التمريرة نحو الزميل المحاط بدائرة ذهبية',
        VW * 0.5,
        VH - 24
      );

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

  return <canvas ref={canvasRef} className="block h-full w-full touch-none select-none" />;
};

// ================= #109 BALL DROP - DAWN OF PLATFORMS (هبوط الكرة: فجر المنصات) =================
const BallDropPlatformsGame: React.FC<GameRuntimeProps> = ({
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

    const floorCount = Math.min(34, 18 + Math.round(st * 1.8));
    const spacing = 112;
    const towerCx = VW * 0.5;
    const rx = 152;
    const ry = 40;
    const ballR = 14;
    const ballScreenX = towerCx;
    const ballOffsetAngle = Math.PI * 0.5; // Front edge facing player

    interface Platform {
      y: number;
      gapStart: number;
      gapWidth: number;
      dangerStart: number;
      dangerWidth: number;
      hasDanger: boolean;
      cleared: boolean;
      shatter: number;
    }

    const platforms: Platform[] = [];
    for (let i = 0; i < floorCount; i++) {
      const gapWidth = Math.max(0.75, 1.18 - st * 0.025);
      const gapStart = ((i * 1.65 + (Math.round(rawLevel) * 0.7)) % (Math.PI * 2));
      const hasDanger = i >= 2 && i < floorCount - 1 && (i % 2 === 0 || difficulty !== 'normal');
      const dangerWidth = Math.min(0.95, 0.48 + st * 0.025);
      platforms.push({
        y: 260 + i * spacing,
        gapStart,
        gapWidth,
        dangerStart: (gapStart + Math.PI + (i % 2 === 0 ? 0.25 : -0.25)) % (Math.PI * 2),
        dangerWidth,
        hasDanger,
        cleared: false,
        shatter: 0,
      });
    }
    const finishY = 260 + floorCount * spacing;

    let towerRot = 0;
    let ballY = 175;
    let ballVy = 0;
    let camY = 0;
    let streak = 0; // 2+ drops -> FIREBALL SMASH!
    let score = 0;
    let dragging = false;
    let lastX = 0;
    let ended = false;
    let timeElapsed = 0;

    onScoreRef.current(0);

    const norm = (a: number) => {
      let r = a % (Math.PI * 2);
      if (r < 0) r += Math.PI * 2;
      return r;
    };
    const inArc = (a: number, start: number, width: number) => {
      const d = norm(a - start);
      return d >= 0 && d <= width;
    };

    const onDown = (ev: PointerEvent) => {
      soundEngine.unlock();
      dragging = true;
      lastX = ev.clientX;
      canvas.setPointerCapture?.(ev.pointerId);
    };
    const onMove = (ev: PointerEvent) => {
      if (!dragging || ended) return;
      const dx = ev.clientX - lastX;
      lastX = ev.clientX;
      towerRot += dx * 0.012;
    };
    const onUp = () => {
      dragging = false;
    };
    const keys = { left: false, right: false };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'ArrowLeft' || ev.key === 'a') keys.left = true;
      if (ev.key === 'ArrowRight' || ev.key === 'd') keys.right = true;
    };
    const onKeyUp = (ev: KeyboardEvent) => {
      if (ev.key === 'ArrowLeft' || ev.key === 'a') keys.left = false;
      if (ev.key === 'ArrowRight' || ev.key === 'd') keys.right = false;
    };
    const onResize = () => {
      vp = fitViewport(canvas, VW, VH);
    };

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', onResize);

    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.033, Math.max(0.001, (now - last) / 1000));
      last = now;
      timeElapsed += dt;

      if (!ended) {
        if (keys.left) towerRot -= dt * 3.1;
        if (keys.right) towerRot += dt * 3.1;

        const grav = 1040 * Math.min(1.22, 0.94 + df.speed * 0.12);
        const prevY = ballY;
        ballVy = Math.min(820, ballVy + grav * dt);
        ballY += ballVy * dt;

        // Check passing through platforms
        for (const p of platforms) {
          if (p.cleared) {
            p.shatter = Math.min(1, p.shatter + dt * 3.2);
            continue;
          }
          const contactY = p.y - ballR;
          if (prevY <= contactY + 4 && ballY >= contactY && ballVy > 0) {
            const localA = norm(ballOffsetAngle - towerRot);
            const inGap = inArc(localA, norm(p.gapStart), p.gapWidth);
            const inDanger = p.hasDanger && inArc(localA, norm(p.dangerStart), p.dangerWidth);

            if (inGap) {
              p.cleared = true;
              streak++;
              const pts = 40 + streak * 20;
              score += pts;
              onScoreRef.current(score);
              fx.text(ballScreenX, p.y - camY - 12, streak >= 2 ? `كومبو ×${streak}!` : `+${pts}`, '#FDE047', streak >= 2 ? 22 : 16);
              soundEngine.catchBall(Math.min(4, streak), streak);
            } else if (streak >= 2) {
              // FIREBALL SMASH destroys solid OR danger platform!
              p.cleared = true;
              streak = 0;
              score += 120;
              onScoreRef.current(score);
              ballY = contactY;
              ballVy = -430;
              fx.kickShake(10);
              fx.burst(ballScreenX, p.y - camY, '#F97316', 20, 260, 140);
              fx.ring(ballScreenX, p.y - camY, 56, '#FDE047');
              fx.text(ballScreenX, p.y - camY - 26, 'تحطيم ناري! +120', '#FEF08A', 22);
              soundEngine.explosion(0.55);
            } else if (inDanger) {
              ended = true;
              fx.kickShake(14);
              fx.burst(ballScreenX, p.y - camY, '#EF4444', 22, 240, 120);
              soundEngine.explosion(0.75);
              onFinishRef.current({ won: false, score, subtitle: 'لمست المنطقة الخطرة المشتعلة!' });
            } else {
              // Safe bounce!
              streak = 0;
              ballY = contactY;
              ballVy = -445;
              fx.burst(ballScreenX, p.y - camY + 6, '#FDE68A', 5, 110, 180);
              soundEngine.woodTap(1.1);
            }
          }
        }

        // Reach golden base -> STAGE CLEAR!
        if (!ended && ballY >= finishY - ballR) {
          ended = true;
          score += 300;
          onScoreRef.current(score);
          fx.burst(ballScreenX, finishY - camY, '#FDE047', 28, 280, 90);
          soundEngine.levelUp();
          onFinishRef.current({ won: true, score, subtitle: `وصلت إلى فجر القمة! تجاوزت جميع المنصات (${floorCount})` });
        }

        // Smooth camera follow
        const desiredCam = Math.max(0, ballY - 220);
        camY += (desiredCam - camY) * Math.min(1, dt * 8);
      }

      fx.step(dt);
      const shake = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shake.x, shake.y);

      // Atmospheric Dawn horizon gradient sky
      const sky = ctx.createLinearGradient(0, 0, 0, VH);
      sky.addColorStop(0, '#1E1B4B');
      sky.addColorStop(0.42, '#4C1D95');
      sky.addColorStop(0.76, '#BE185D');
      sky.addColorStop(1, '#FB923C');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, VW, VH);

      // Soft dawn sun on horizon
      drawBloomOrb(ctx, VW * 0.5, VH * 0.84, 150, '#FDE047', 0.42);

      // Central tower pillar
      const pillarGrad = ctx.createLinearGradient(towerCx - 42, 0, towerCx + 42, 0);
      pillarGrad.addColorStop(0, '#1E293B');
      pillarGrad.addColorStop(0.5, '#475569');
      pillarGrad.addColorStop(1, '#0F172A');
      ctx.fillStyle = pillarGrad;
      ctx.fillRect(towerCx - 42, 0, 84, VH);

      // Draw platforms bottom-to-top so front rims layer cleanly
      const drawArcRing = (sy: number, a0: number, width: number, color: string, thick: number) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = thick;
        ctx.lineCap = 'butt';
        ctx.beginPath();
        const segs = Math.max(6, Math.ceil(width * 10));
        for (let k = 0; k <= segs; k++) {
          const a = a0 + (width * k) / segs;
          const px = towerCx + Math.cos(a) * rx;
          const py = sy + Math.sin(a) * ry;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      };

      const visible = platforms.filter((p) => {
        const sy = p.y - camY;
        return sy > -80 && sy < VH + 100;
      });
      for (let i = visible.length - 1; i >= 0; i--) {
        const p = visible[i];
        const sy = p.y - camY;
        if (p.cleared && p.shatter >= 1) continue;
        ctx.save();
        if (p.cleared) ctx.globalAlpha = Math.max(0, 1 - p.shatter);
        const solidStart = norm(p.gapStart + p.gapWidth + towerRot);
        const solidWidth = Math.PI * 2 - p.gapWidth;
        // Underside rim for 3D depth
        drawArcRing(sy + 9, solidStart, solidWidth, '#1E293B', 18);
        // Main dawn platform surface
        drawArcRing(sy, solidStart, solidWidth, '#FDE68A', 16);
        // Coral danger zone
        if (p.hasDanger) {
          drawArcRing(sy, norm(p.dangerStart + towerRot), p.dangerWidth, '#EF4444', 18);
        }
        ctx.restore();
      }

      // Golden finish disc
      const finSy = finishY - camY;
      if (finSy < VH + 80) {
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.ellipse(towerCx, finSy, rx + 12, ry + 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 4;
        ctx.stroke();
      }

      // Ball (ignites golden comet when streak >= 2!)
      const bSy = ballY - camY + ry * 0.92;
      if (streak >= 2) {
        drawBloomOrb(ctx, ballScreenX, bSy, 30 + Math.sin(timeElapsed * 20) * 4, '#F97316', 0.78);
        drawGlossySphere(ctx, ballScreenX, bSy, ballR, '#FACC15', { rimColor: '#FFFFFF' });
      } else {
        drawGlossySphere(ctx, ballScreenX, bSy, ballR, '#38BDF8', { rimColor: '#E0F2FE' });
      }

      fx.render(ctx);

      // Top HUD
      const cleared = platforms.filter((p) => p.cleared).length;
      ctx.fillStyle = 'rgba(10,12,28,0.72)';
      ctx.beginPath();
      ctx.roundRect(14, 14, VW - 28, 46, 12);
      ctx.fill();
      ctx.font = '800 14px "Cairo", sans-serif';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'right';
      ctx.fillStyle = '#FDE047';
      ctx.fillText(`المنصات: ${cleared} / ${floorCount}`, VW - 28, 37);
      ctx.textAlign = 'left';
      ctx.fillStyle = streak >= 2 ? '#FB923C' : '#BAE6FD';
      ctx.fillText(streak >= 2 ? '🔥 كرة التحطيم!' : 'اسحب للتدوير', 28, 37);

      // Vertical progress bar
      const pct = Math.min(1, cleared / floorCount);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(14, 68, VW - 28, 6);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(14, 68, (VW - 28) * pct, 6);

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
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
    };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none select-none" />;
};

export const ReplacementDuo110: React.FC<GameRuntimeProps> = (props) => {
  switch (props.game.engine) {
    case 'scoreHeroPro':
      return <ScoreHeroProGame {...props} />;
    case 'ballDropPlatforms':
      return <BallDropPlatformsGame {...props} />;
    default:
      return null;
  }
};
