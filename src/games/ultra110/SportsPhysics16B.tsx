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

// ================= #53 BASKETBALL ARENA (ساحة كرة السلة) =================
const BasketballArenaGame: React.FC<GameRuntimeProps> = ({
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

    const floorY = 535;
    const leftHoop = { x: 70, y: 270 };
    const rightHoop = { x: 470, y: 270 };

    let p = { x: 180, y: floorY, vx: 0, vy: 0, onGround: true };
    let ai = { x: 380, y: floorY, vx: 0, vy: 0, onGround: true, cd: 0.7 };
    let ball = { x: 270, y: 290, vx: 0, vy: 0, holder: 'p' as 'p' | 'ai' | 'none', cd: 0 };
    let pPts = 0;
    let aiPts = 0;
    const matchDur = 52;
    let timeLeft = matchDur;
    let score = 0;
    let ended = false;
    const keys = { l: false, r: false };

    const finish = (won: boolean, subtitle: string) => {
      if (ended) return;
      ended = true;
      if (won) soundEngine.levelUp();
      else soundEngine.gameOver();
      onScoreRef.current(Math.round(score));
      onFinishRef.current({ won, score: Math.round(score), subtitle });
    };

    const shootBall = (from: 'p' | 'ai') => {
      const hoop = from === 'p' ? rightHoop : leftHoop;
      const dist = Math.abs(hoop.x - ball.x);
      const flight = Math.max(0.68, Math.min(1.02, dist / 390));
      ball.holder = 'none';
      ball.cd = 0.28;
      ball.vx = (hoop.x - ball.x) / flight;
      ball.vy = (hoop.y - ball.y - 0.5 * 620 * flight * flight) / flight;
      if (from === 'ai' && Math.random() > Math.min(0.68, 0.34 + st * 0.025)) {
        ball.vx += (Math.random() > 0.5 ? 1 : -1) * 42;
      }
      soundEngine.tick(true);
    };

    const jumpPlayer = () => {
      if (p.onGround) { p.vy = -440; p.onGround = false; }
    };

    const onDown = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      const x = (e.clientX - r.left - vp.ox) / vp.scale;
      const y = (e.clientY - r.top - vp.oy) / vp.scale;
      if (y > 575) {
        if (x < 125) keys.l = true;
        else if (x < 245) keys.r = true;
        else if (x < 375) jumpPlayer();
        else if (ball.holder === 'p') shootBall('p');
        else jumpPlayer();
      } else if (ball.holder === 'p') {
        shootBall('p');
      } else {
        jumpPlayer();
      }
    };
    const onUp = () => { keys.l = false; keys.r = false; };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.l = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.r = true;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') jumpPlayer();
      if (e.key === ' ' && ball.holder === 'p') shootBall('p');
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.l = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.r = false;
    };
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };

    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', onResize);

    const resetRound = (who: 'p' | 'ai') => {
      p.x = 175; p.y = floorY; p.vy = 0; p.onGround = true;
      ai.x = 365; ai.y = floorY; ai.vy = 0; ai.onGround = true;
      ball.holder = who;
      ball.cd = 0.25;
      ball.vx = 0; ball.vy = 0;
    };

    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      if (!ended) {
        timeLeft -= dt;
        if (timeLeft <= 0) {
          timeLeft = 0;
          if (pPts >= aiPts) {
            score = pPts * 120 + (pPts - aiPts) * 80;
            finish(true, `فزت في الساحة ${pPts} - ${aiPts}`);
          } else {
            score = pPts * 90;
            finish(false, `خسرت المباراة ${pPts} - ${aiPts}`);
          }
        }

        // Player movement
        p.vx = (keys.r ? 255 : 0) - (keys.l ? 255 : 0);
        p.x = Math.max(55, Math.min(VW - 55, p.x + p.vx * dt));
        p.vy += 1100 * dt;
        p.y += p.vy * dt;
        if (p.y >= floorY) { p.y = floorY; p.vy = 0; p.onGround = true; }

        // AI movement
        const aiTarget = ball.holder === 'ai' ? 320 : ball.x;
        const dx = aiTarget - ai.x;
        const aiSpd = (145 + st * 7) * df.ai * 0.72;
        if (Math.abs(dx) > 12) ai.x += Math.sign(dx) * Math.min(aiSpd, Math.abs(dx) * 4) * dt;
        ai.x = Math.max(55, Math.min(VW - 55, ai.x));
        ai.vy += 1100 * dt;
        ai.y += ai.vy * dt;
        if (ai.y >= floorY) { ai.y = floorY; ai.vy = 0; ai.onGround = true; }
        ai.cd -= dt;
        if (ball.holder === 'ai' && ai.cd <= 0) {
          shootBall('ai');
          ai.cd = Math.max(1.1, 2.0 - st * 0.05);
        } else if (ball.holder === 'none' && ball.y < 360 && Math.abs(ball.x - ai.x) < 55 && ai.onGround && Math.random() < 0.05) {
          ai.vy = -420; ai.onGround = false;
        }

        // Ball physics
        ball.cd = Math.max(0, ball.cd - dt);
        if (ball.holder === 'p') {
          ball.x = p.x + 18; ball.y = p.y - 60;
        } else if (ball.holder === 'ai') {
          ball.x = ai.x - 18; ball.y = ai.y - 60;
        } else {
          const prevY = ball.y;
          ball.vy += 620 * dt;
          ball.x += ball.vx * dt;
          ball.y += ball.vy * dt;
          if (ball.x < 26) { ball.x = 26; ball.vx = Math.abs(ball.vx) * 0.75; }
          if (ball.x > VW - 26) { ball.x = VW - 26; ball.vx = -Math.abs(ball.vx) * 0.75; }
          if (ball.y > floorY - 14) { ball.y = floorY - 14; ball.vy = -Math.abs(ball.vy) * 0.72; ball.vx *= 0.88; }

          // Scoring hoops
          if (prevY < rightHoop.y && ball.y >= rightHoop.y && Math.abs(ball.x - rightHoop.x) < 30 && ball.vy > 0) {
            const pts = p.x < 245 ? 3 : 2;
            pPts += pts;
            score = pPts * 120;
            onScoreRef.current(score);
            fx.burst(rightHoop.x, rightHoop.y, '#FACC15', 16, 160);
            soundEngine.catchBall(1, 2);
            resetRound('ai');
          } else if (prevY < leftHoop.y && ball.y >= leftHoop.y && Math.abs(ball.x - leftHoop.x) < 30 && ball.vy > 0) {
            aiPts += 2;
            fx.burst(leftHoop.x, leftHoop.y, '#EF4444', 12, 130);
            soundEngine.kickThud(0.75);
            resetRound('p');
          }

          // Pickup / Block
          if (ball.cd <= 0) {
            if (Math.hypot(ball.x - p.x, ball.y - (p.y - 46)) < 38) { ball.holder = 'p'; ball.cd = 0.25; }
            else if (Math.hypot(ball.x - ai.x, ball.y - (ai.y - 46)) < 38) { ball.holder = 'ai'; ball.cd = 0.3; ai.cd = 0.9; }
          }
        }
      }
      fx.step(dt);

      ctx.save();
      ctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, vp.w, vp.h);
      const __sh = fx.shakeOffset(); ctx.translate(vp.ox + __sh.x, vp.oy + __sh.y);
      ctx.scale(vp.scale, vp.scale);

      // Arena backdrop
      const bg = ctx.createLinearGradient(0, 0, 0, floorY);
      bg.addColorStop(0, '#1E1B4B');
      bg.addColorStop(1, '#312E81');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, VW, floorY);
      drawBloomOrb(ctx, VW * 0.5, 160, 120, '#F59E0B', 0.26);

      // Wooden court
      ctx.fillStyle = '#B45309'; ctx.fillRect(0, floorY, VW, 50);
      ctx.fillStyle = '#D97706'; ctx.fillRect(0, floorY, VW, 12);
      ctx.fillStyle = '#FEF3C7'; ctx.fillRect(VW * 0.5 - 2, floorY, 4, 50);

      // Backboards & hoops
      const drawHoop = (x: number, y: number, side: number) => {
        ctx.fillStyle = '#334155'; ctx.fillRect(side < 0 ? 18 : VW - 30, y - 55, 12, floorY - (y - 55));
        ctx.fillStyle = '#F8FAFC'; ctx.fillRect(side < 0 ? 30 : VW - 40, y - 58, 10, 82);
        ctx.strokeStyle = '#F97316'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(x - 26, y); ctx.lineTo(x + 26, y); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x - 22, y + 3); ctx.lineTo(x - 14, y + 34); ctx.lineTo(x + 14, y + 34); ctx.lineTo(x + 22, y + 3); ctx.stroke();
      };
      drawHoop(leftHoop.x, leftHoop.y, -1);
      drawHoop(rightHoop.x, rightHoop.y, 1);

      // Players
      const drawBaller = (x: number, y: number, c: string) => {
        ctx.fillStyle = c;
        ctx.beginPath(); ctx.roundRect(x - 18, y - 62, 36, 46, 10); ctx.fill();
        ctx.fillStyle = '#1E293B'; ctx.fillRect(x - 14, y - 16, 10, 16); ctx.fillRect(x + 4, y - 16, 10, 16);
        ctx.fillStyle = '#FDBA74'; ctx.beginPath(); ctx.arc(x, y - 78, 16, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = c; ctx.fillRect(x - 16, y - 88, 32, 7);
      };
      drawBaller(p.x, p.y, '#0EA5E9');
      drawBaller(ai.x, ai.y, '#EF4444');

      // Ball
      drawGlossySphere(ctx, ball.x, ball.y, 15, '#F97316');

      // Scoreboard
      ctx.fillStyle = 'rgba(15,23,42,0.9)';
      ctx.beginPath(); ctx.roundRect(80, 18, VW - 160, 52, 14); ctx.fill();
      ctx.fillStyle = '#38BDF8'; ctx.font = '900 22px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(`${pPts}`, 155, 44);
      ctx.fillStyle = '#FACC15'; ctx.font = '800 16px "Cairo", sans-serif';
      ctx.fillText(`${Math.ceil(timeLeft)}ث`, VW * 0.5, 44);
      ctx.fillStyle = '#EF4444'; ctx.font = '900 22px "Cairo", sans-serif';
      ctx.fillText(`${aiPts}`, VW - 155, 44);

      // Controls
      const btns = [
        { x: 18, w: 102, lbl: 'يسار', c: '#334155' },
        { x: 130, w: 102, lbl: 'يمين', c: '#334155' },
        { x: 244, w: 120, lbl: 'قفز', c: '#0284C7' },
        { x: 376, w: 146, lbl: ball.holder === 'p' ? 'تسديد!' : 'صد', c: ball.holder === 'p' ? '#F97316' : '#475569' },
      ];
      for (const b of btns) {
        ctx.fillStyle = b.c;
        ctx.beginPath(); ctx.roundRect(b.x, 594, b.w, 84, 14); ctx.fill();
        ctx.fillStyle = '#FFFFFF'; ctx.font = '800 16px "Cairo", sans-serif';
        ctx.fillText(b.lbl, b.x + b.w * 0.5, 636);
      }

      fx.render(ctx);
      ctx.strokeStyle = '#F97316'; ctx.lineWidth = 4; ctx.strokeRect(2, 2, VW - 4, VH - 4);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
    };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#0F172A]" />;
};

// ================= #69 ANGRY BIRDS ADVENTURE (مغامرة الطيور الغاضبة) =================
const AngryBirdsAdvGame: React.FC<GameRuntimeProps> = ({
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

    const groundY = 585;
    const sling = { x: 118, y: 472 };

    interface Block { x: number; y: number; w: number; h: number; hp: number; kind: 'wood' | 'stone'; }
    interface Pig { x: number; y: number; r: number; alive: boolean; }
    interface Bird { x: number; y: number; vx: number; vy: number; r: number; kind: 'red' | 'yellow' | 'black'; active: boolean; usedPower: boolean; life: number; }

    let blocks: Block[] = [];
    let pigs: Pig[] = [];
    const buildFort = () => {
      const seed = Math.round(rawLevel) % 3;
      const baseX = 330;
      const strong = st > 5 ? 'stone' : 'wood';
      blocks = [
        { x: baseX, y: groundY - 46, w: 20, h: 92, hp: 3, kind: 'wood' },
        { x: baseX + 115, y: groundY - 46, w: 20, h: 92, hp: 3, kind: 'wood' },
        { x: baseX + 57, y: groundY - 102, w: 144, h: 20, hp: 3, kind: strong },
        { x: baseX + 16, y: groundY - 154, w: 20, h: 84, hp: 2, kind: 'wood' },
        { x: baseX + 99, y: groundY - 154, w: 20, h: 84, hp: 2, kind: 'wood' },
        { x: baseX + 57, y: groundY - 206, w: 118, h: 20, hp: 2, kind: 'wood' },
      ];
      pigs = [
        { x: baseX + 57, y: groundY - 24, r: 19, alive: true },
        { x: baseX + 57, y: groundY - 132, r: 18, alive: true },
      ];
      if (seed >= 1 || st > 3) pigs.push({ x: baseX + 57, y: groundY - 234, r: 17, alive: true });
      if (seed === 2) blocks.push({ x: baseX - 58, y: groundY - 44, w: 26, h: 88, hp: 4, kind: 'stone' });
    };
    buildFort();

    const birdKinds: ('red' | 'yellow' | 'black')[] = ['red', 'yellow', 'black', 'red', 'yellow'];
    let birdsLeft = 5;
    let bird: Bird | null = null;
    let pulling = false;
    let pullX = sling.x;
    let pullY = sling.y;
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

    const toPt = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left - vp.ox) / vp.scale, y: (e.clientY - r.top - vp.oy) / vp.scale };
    };
    const nextBirdKind = (): 'red' | 'yellow' | 'black' => birdKinds[(5 - birdsLeft) % birdKinds.length];

    const onDown = (e: PointerEvent) => {
      if (ended) return;
      const p = toPt(e);
      if (bird && bird.active) {
        if (!bird.usedPower) {
          bird.usedPower = true;
          if (bird.kind === 'yellow') {
            bird.vx *= 1.65; bird.vy *= 0.85;
            fx.burst(bird.x, bird.y, '#FACC15', 10, 120);
            soundEngine.catchBall(1, 2);
          } else if (bird.kind === 'black') {
            fx.kickShake(12);
            fx.burst(bird.x, bird.y, '#F97316', 20, 190);
            soundEngine.kickThud(0.75);
            for (const b of blocks) if (Math.hypot(b.x - bird.x, b.y - bird.y) < 115) b.hp = 0;
            for (const pg of pigs) if (pg.alive && Math.hypot(pg.x - bird.x, pg.y - bird.y) < 115) {
              pg.alive = false; score += Math.round(250 * df.mult);
            }
            bird.life = 0;
          }
        }
        return;
      }
      if (birdsLeft > 0 && Math.hypot(p.x - sling.x, p.y - sling.y) < 95) {
        pulling = true;
        pullX = p.x; pullY = p.y;
        try { canvas.setPointerCapture(e.pointerId); } catch {}
      }
    };
    const onMove = (e: PointerEvent) => {
      if (!pulling) return;
      const p = toPt(e);
      const dx = p.x - sling.x;
      const dy = p.y - sling.y;
      const d = Math.hypot(dx, dy);
      const maxD = 88;
      if (d > maxD) { pullX = sling.x + (dx / d) * maxD; pullY = sling.y + (dy / d) * maxD; }
      else { pullX = p.x; pullY = p.y; }
    };
    const onUp = () => {
      if (!pulling) return;
      pulling = false;
      const dx = sling.x - pullX;
      const dy = sling.y - pullY;
      if (Math.hypot(dx, dy) > 16) {
        bird = {
          x: sling.x,
          y: sling.y,
          vx: dx * 7.6,
          vy: dy * 7.6,
          r: 17,
          kind: nextBirdKind(),
          active: true,
          usedPower: false,
          life: 4.5,
        };
        birdsLeft--;
        soundEngine.tick(true);
      }
      pullX = sling.x; pullY = sling.y;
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
      if (!ended) {
        if (bird && bird.active) {
          bird.life -= dt;
          bird.vy += 490 * dt;
          bird.x += bird.vx * dt;
          bird.y += bird.vy * dt;
          if (bird.y > groundY - bird.r) {
            bird.y = groundY - bird.r;
            bird.vy = -Math.abs(bird.vy) * 0.45;
            bird.vx *= 0.82;
          }
          // Block collisions
          for (const b of blocks) {
            if (b.hp <= 0) continue;
            if (
              bird.x + bird.r > b.x - b.w * 0.5 &&
              bird.x - bird.r < b.x + b.w * 0.5 &&
              bird.y + bird.r > b.y - b.h * 0.5 &&
              bird.y - bird.r < b.y + b.h * 0.5
            ) {
              const dmg = bird.kind === 'yellow' && bird.usedPower ? 4 : b.kind === 'stone' ? 1.4 : 2.6;
              b.hp -= dmg;
              bird.vx *= 0.56;
              bird.vy *= 0.6;
              score += Math.round(65 * df.mult);
              fx.burst(b.x, b.y, b.kind === 'stone' ? '#94A3B8' : '#D97706', 8, 120);
              fx.kickShake(6);
              soundEngine.kickThud(0.75);
              if (b.hp <= 0) {
                for (const pg of pigs) {
                  if (pg.alive && Math.abs(pg.x - b.x) < 75 && pg.y < b.y + 40) {
                    pg.y = Math.min(groundY - pg.r, pg.y + 46);
                  }
                }
              }
            }
          }
          blocks = blocks.filter((b) => b.hp > 0);

          // Pig collisions
          for (const pg of pigs) {
            if (pg.alive && Math.hypot(bird.x - pg.x, bird.y - pg.y) < bird.r + pg.r + 8) {
              pg.alive = false;
              score += Math.round(250 * df.mult);
              fx.burst(pg.x, pg.y, '#84CC16', 14, 150);
              soundEngine.catchBall(1, 2);
            }
          }

          if (bird.life <= 0 || bird.x > VW + 60 || (Math.hypot(bird.vx, bird.vy) < 35 && bird.y > groundY - 26)) {
            bird = null;
          }
        }
        onScoreRef.current(Math.round(score));
        const alivePigs = pigs.filter((pg) => pg.alive).length;
        if (alivePigs === 0) {
          score += birdsLeft * 300;
          finish(true, `أصبت جميع الخنازير! (طيور متبقية: ${birdsLeft})`);
        } else if (!bird && birdsLeft <= 0) {
          finish(false, 'نفدت الطيور قبل القضاء على الجميع!');
        }
      }
      fx.step(dt);

      ctx.save();
      ctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0);
      ctx.fillStyle = '#0F172A'; ctx.fillRect(0, 0, vp.w, vp.h);
      const __sh = fx.shakeOffset(); ctx.translate(vp.ox + __sh.x, vp.oy + __sh.y);
      ctx.scale(vp.scale, vp.scale);

      // Sunny sky
      const sky = ctx.createLinearGradient(0, 0, 0, groundY);
      sky.addColorStop(0, '#38BDF8'); sky.addColorStop(1, '#BAE6FD');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, VW, groundY);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(140, 120, 32, 0, Math.PI * 2); ctx.arc(174, 118, 26, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(410, 150, 28, 0, Math.PI * 2); ctx.arc(438, 148, 22, 0, Math.PI * 2); ctx.fill();
      // Grass hills & ground
      ctx.fillStyle = '#16A34A'; ctx.fillRect(0, groundY, VW, VH - groundY);
      ctx.fillStyle = '#22C55E'; ctx.fillRect(0, groundY, VW, 18);

      // Slingshot
      ctx.fillStyle = '#78350F';
      ctx.fillRect(sling.x - 9, sling.y - 6, 18, groundY - sling.y + 6);
      if (pulling) {
        ctx.strokeStyle = '#451A03'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(sling.x - 6, sling.y); ctx.lineTo(pullX, pullY); ctx.lineTo(sling.x + 6, sling.y); ctx.stroke();
        // Parabolic preview dots
        const vx = (sling.x - pullX) * 7.6;
        const vy = (sling.y - pullY) * 7.6;
        ctx.fillStyle = 'rgba(255,255,255,0.88)';
        for (let i = 1; i <= 9; i++) {
          const tt = i * 0.09;
          const px = sling.x + vx * tt;
          const py = sling.y + vy * tt + 0.5 * 490 * tt * tt;
          ctx.beginPath(); ctx.arc(px, py, 4, 0, Math.PI * 2); ctx.fill();
        }
      }

      // Blocks
      for (const b of blocks) {
        ctx.fillStyle = b.kind === 'stone' ? '#64748B' : '#B45309';
        ctx.fillRect(b.x - b.w * 0.5, b.y - b.h * 0.5, b.w, b.h);
        ctx.strokeStyle = b.kind === 'stone' ? '#CBD5E1' : '#FDE68A'; ctx.lineWidth = 2;
        ctx.strokeRect(b.x - b.w * 0.5, b.y - b.h * 0.5, b.w, b.h);
      }

      // Pigs
      for (const pg of pigs) {
        if (!pg.alive) continue;
        drawGlossySphere(ctx, pg.x, pg.y, pg.r, '#84CC16');
        ctx.fillStyle = '#0F172A'; ctx.beginPath(); ctx.arc(pg.x - 6, pg.y - 4, 3, 0, Math.PI * 2); ctx.arc(pg.x + 6, pg.y - 4, 3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#BEF264'; ctx.beginPath(); ctx.ellipse(pg.x, pg.y + 4, 7, 5, 0, 0, Math.PI * 2); ctx.fill();
      }

      // Active or loaded bird
      const birdColor = (k: 'red' | 'yellow' | 'black') => k === 'yellow' ? '#FACC15' : k === 'black' ? '#1E293B' : '#EF4444';
      if (bird) {
        drawGlossySphere(ctx, bird.x, bird.y, bird.r, birdColor(bird.kind));
      } else if (birdsLeft > 0) {
        drawGlossySphere(ctx, pullX, pullY, 17, birdColor(nextBirdKind()));
      }

      // HUD
      ctx.fillStyle = 'rgba(15,23,42,0.85)';
      ctx.beginPath(); ctx.roundRect(18, 14, VW - 36, 40, 10); ctx.fill();
      ctx.fillStyle = '#F8FAFC'; ctx.font = '700 13px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(`الطيور: ${birdsLeft} · الخنازير: ${pigs.filter((x) => x.alive).length} · اسحب المنجنيق وأفلت (اضغط بالجو للمهارة)`, VW * 0.5, 34);

      fx.render(ctx);
      ctx.strokeStyle = '#EF4444'; ctx.lineWidth = 4; ctx.strokeRect(2, 2, VW - 4, VH - 4);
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

// ================= #71 HUMAN FALL FLAT (السقوط المرح: تحدي التوازن) =================
const HumanFallFlatGame: React.FC<GameRuntimeProps> = ({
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

    const floorY = 505;
    let hero = { x: 86, y: floorY, vx: 0, vy: 0, ground: true, wob: 0 };
    let crate = { x: 185, y: floorY - 38, w: 42, h: 42 };
    const plateX = 285 + ((Math.round(rawLevel) * 19) % 45);
    const bridge = { x: 350, w: 92, open: false };
    const door = { x: 472, y: floorY - 70 };
    let timeLeft = Math.max(40, 62 - st * 1.4);
    let score = 0;
    let ended = false;
    const keys = { l: false, r: false };

    const finish = (won: boolean, subtitle: string) => {
      if (ended) return;
      ended = true;
      if (won) soundEngine.levelUp();
      else soundEngine.gameOver();
      onScoreRef.current(Math.round(score));
      onFinishRef.current({ won, score: Math.round(score), subtitle });
    };

    const jump = () => {
      if (hero.ground) { hero.vy = -390; hero.ground = false; soundEngine.tick(true); }
    };

    const onDown = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      const x = (e.clientX - r.left - vp.ox) / vp.scale;
      const y = (e.clientY - r.top - vp.oy) / vp.scale;
      if (y > 580) {
        if (x < 175) keys.l = true;
        else if (x < 350) keys.r = true;
        else jump();
      } else {
        if (x < hero.x) keys.l = true;
        else keys.r = true;
      }
    };
    const onUp = () => { keys.l = false; keys.r = false; };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.l = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.r = true;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ') jump();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.l = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.r = false;
    };
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };

    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', onResize);

    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      if (!ended) {
        timeLeft -= dt;
        if (timeLeft <= 0) finish(false, 'انتهى الوقت قبل عبور البوابة!');
        const dir = (keys.r ? 1 : 0) - (keys.l ? 1 : 0);
        hero.vx += (dir * 185 - hero.vx) * Math.min(1, dt * 8);
        hero.wob += Math.abs(hero.vx) * dt * 0.09;
        hero.x = Math.max(36, Math.min(VW - 36, hero.x + hero.vx * dt));

        // Push crate
        if (Math.abs(hero.x - crate.x) < 38 && Math.abs(hero.y - (crate.y + crate.h)) < 46) {
          crate.x = Math.max(52, Math.min(bridge.x - 24, crate.x + hero.vx * dt * 0.85));
        }
        bridge.open = Math.abs(crate.x - plateX) < 38;

        // Ground check with gap
        const overGap = hero.x > bridge.x && hero.x < bridge.x + bridge.w && !bridge.open;
        hero.vy += 980 * dt;
        hero.y += hero.vy * dt;
        if (!overGap && hero.y >= floorY && hero.y < floorY + 28 && hero.vy >= 0) {
          hero.y = floorY; hero.vy = 0; hero.ground = true;
        }
        if (hero.y > VH + 40) {
          hero.x = 86; hero.y = floorY; hero.vy = 0;
          fx.kickShake(8); soundEngine.kickThud(0.75);
        }
        if (Math.hypot(hero.x - door.x, hero.y - (door.y + 40)) < 40) {
          score = Math.round((450 + timeLeft * 12) * df.mult);
          finish(true, 'فتحت الجسر ووصلت لبوابة النجاة!');
        }
      }
      fx.step(dt);

      ctx.save();
      ctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0);
      ctx.fillStyle = '#0F172A'; ctx.fillRect(0, 0, vp.w, vp.h);
      const __sh = fx.shakeOffset(); ctx.translate(vp.ox + __sh.x, vp.oy + __sh.y);
      ctx.scale(vp.scale, vp.scale);

      // Dreamy bright sky islands
      const sky = ctx.createLinearGradient(0, 0, 0, VH);
      sky.addColorStop(0, '#7DD3FC'); sky.addColorStop(1, '#E0F2FE');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, VW, VH);

      // Left & right sky islands
      ctx.fillStyle = '#F8FAFC'; ctx.fillRect(0, floorY, bridge.x, 42);
      ctx.fillStyle = '#CBD5E1'; ctx.fillRect(0, floorY + 42, bridge.x, 26);
      ctx.fillStyle = '#F8FAFC'; ctx.fillRect(bridge.x + bridge.w, floorY, VW - (bridge.x + bridge.w), 42);
      ctx.fillStyle = '#CBD5E1'; ctx.fillRect(bridge.x + bridge.w, floorY + 42, VW - (bridge.x + bridge.w), 26);

      // Retractable bridge
      ctx.fillStyle = bridge.open ? '#FACC15' : 'rgba(250,204,21,0.25)';
      ctx.fillRect(bridge.x, floorY + 4, bridge.w, bridge.open ? 18 : 6);

      // Pressure plate
      ctx.fillStyle = bridge.open ? '#22C55E' : '#EF4444';
      ctx.fillRect(plateX - 28, floorY - 8, 56, 8);

      // Exit door
      ctx.fillStyle = '#0EA5E9';
      ctx.beginPath(); ctx.roundRect(door.x - 24, door.y, 48, 70, 12); ctx.fill();
      drawBloomOrb(ctx, door.x, door.y + 35, 34, '#38BDF8', 0.4);

      // Pushable crate
      ctx.fillStyle = '#D97706';
      ctx.fillRect(crate.x - 21, floorY - 42, 42, 42);
      ctx.strokeStyle = '#78350F'; ctx.lineWidth = 4;
      ctx.strokeRect(crate.x - 21, floorY - 42, 42, 42);

      // Wobbly marshmallow hero
      ctx.save();
      ctx.translate(hero.x, hero.y - 26);
      ctx.rotate(Math.sin(hero.wob) * 0.16);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.roundRect(-14, -22, 28, 36, 10); ctx.fill();
      ctx.strokeStyle = '#334155'; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -34, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();

      // HUD & buttons
      ctx.fillStyle = 'rgba(15,23,42,0.84)';
      ctx.beginPath(); ctx.roundRect(18, 14, VW - 36, 42, 10); ctx.fill();
      ctx.fillStyle = '#F8FAFC'; ctx.font = '700 13px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(`ادفع الصندوق للزر لفتح الجسر · الوقت: ${Math.ceil(timeLeft)}ث`, VW * 0.5, 35);

      const btns = [
        { x: 20, w: 155, lbl: 'يسار', c: '#334155' },
        { x: 190, w: 155, lbl: 'يمين', c: '#334155' },
        { x: 360, w: 160, lbl: 'قفز', c: '#0284C7' },
      ];
      for (const b of btns) {
        ctx.fillStyle = b.c;
        ctx.beginPath(); ctx.roundRect(b.x, 594, b.w, 84, 14); ctx.fill();
        ctx.fillStyle = '#FFFFFF'; ctx.font = '800 16px "Cairo", sans-serif';
        ctx.fillText(b.lbl, b.x + b.w * 0.5, 636);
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
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
    };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#0F172A]" />;
};

// ================= #92 GETTING OVER IT (تحدي المطرقة والتسلق) =================
const GettingOverItGame: React.FC<GameRuntimeProps> = ({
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

    // Mountain ledges going upward (world Y negative is higher) — guaranteed climbable gaps across stages 1..100!
    const ledges = [
      { x: 0, y: 540, w: VW, h: 90 },
      { x: 185, y: 425, w: 175, h: 28 },
      { x: 60, y: 310, w: 165, h: 28 },
      { x: 295, y: 215, w: 175, h: 28 },
      { x: 135, y: 105, w: 175, h: 28 },
      { x: 260, y: -10, w: 195, h: 28 },
      { x: 95, y: -125, w: 180, h: 28 },
      ...(st >= 2.2 ? [{ x: 270, y: -235, w: 175, h: 28 }] : []),
      ...(st >= 4.2 ? [{ x: 110, y: -345, w: 175, h: 28 }] : []),
      {
        x: 210,
        y: st >= 4.2 ? -455 : st >= 2.2 ? -345 : -235,
        w: 210,
        h: 32,
      },
    ];
    const flagY = ledges[ledges.length - 1].y;
    let p = { x: 140, y: 514, vx: 0, vy: 0 };
    let hammerAngle = -Math.PI * 0.4;
    let prevTipX = p.x;
    let prevTipY = p.y;
    const armLen = 78;
    let camY = 0;
    let score = 0;
    let bestH = 0;
    let ended = false;

    const finish = (won: boolean, subtitle: string) => {
      if (ended) return;
      ended = true;
      if (won) soundEngine.levelUp();
      else soundEngine.gameOver();
      onScoreRef.current(Math.round(score));
      onFinishRef.current({ won, score: Math.round(score), subtitle });
    };

    const aimHammer = (clientX: number, clientY: number) => {
      const r = canvas.getBoundingClientRect();
      const sx = (clientX - r.left - vp.ox) / vp.scale;
      const sy = (clientY - r.top - vp.oy) / vp.scale;
      const wx = sx;
      const wy = sy + camY;
      hammerAngle = Math.atan2(wy - p.y, wx - p.x);
    };
    const onMove = (e: PointerEvent) => aimHammer(e.clientX, e.clientY);
    const onDown = (e: PointerEvent) => aimHammer(e.clientX, e.clientY);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };

    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('resize', onResize);

    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      if (!ended) {
        p.vy += 640 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.96;

        // World walls
        if (p.x < 24) { p.x = 24; p.vx = Math.abs(p.vx) * 0.4; }
        if (p.x > VW - 24) { p.x = VW - 24; p.vx = -Math.abs(p.vx) * 0.4; }

        // Body ledge support
        for (const l of ledges) {
          if (p.x > l.x - 16 && p.x < l.x + l.w + 16 && p.y + 22 > l.y && p.y + 22 < l.y + 28 && p.vy >= 0) {
            p.y = l.y - 22; p.vy = 0; p.vx *= 0.85;
          }
        }

        // Hammer tip push physics
        const tipX = p.x + Math.cos(hammerAngle) * armLen;
        const tipY = p.y + Math.sin(hammerAngle) * armLen;
        const tvx = (tipX - prevTipX) / Math.max(0.008, dt);
        const tvy = (tipY - prevTipY) / Math.max(0.008, dt);
        for (const l of ledges) {
          if (tipX > l.x - 8 && tipX < l.x + l.w + 8 && tipY > l.y - 8 && tipY < l.y + l.h + 8) {
            p.vx -= tvx * 0.14;
            p.vy -= tvy * 0.19;
            if (Math.sin(hammerAngle) > 0.25 && p.vy > -290) {
              p.vy -= 140 * dt * 6;
            }
            p.vx = Math.max(-340, Math.min(340, p.vx));
            p.vy = Math.max(-470, Math.min(480, p.vy));
          }
        }
        prevTipX = p.x + Math.cos(hammerAngle) * armLen;
        prevTipY = p.y + Math.sin(hammerAngle) * armLen;

        const targetCam = p.y - 430;
        camY += (targetCam - camY) * Math.min(1, dt * 5);

        const hProg = Math.max(0, 514 - p.y);
        if (hProg > bestH) {
          bestH = hProg;
          score = Math.round(bestH * df.mult);
          onScoreRef.current(score);
        }
        if (p.y <= flagY - 6 && Math.abs(p.x - (ledges[ledges.length - 1].x + 105)) < 120) {
          score += 500;
          finish(true, 'وصلت إلى قمة الجبل!');
        }
      }
      fx.step(dt);

      ctx.save();
      ctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0);
      ctx.fillStyle = '#0F172A'; ctx.fillRect(0, 0, vp.w, vp.h);
      const __sh = fx.shakeOffset(); ctx.translate(vp.ox + __sh.x, vp.oy + __sh.y);
      ctx.scale(vp.scale, vp.scale);

      const sky = ctx.createLinearGradient(0, 0, 0, VH);
      sky.addColorStop(0, '#0C4A6E'); sky.addColorStop(1, '#38BDF8');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, VW, VH);

      ctx.save();
      ctx.translate(0, -camY);

      // Ledges
      for (const l of ledges) {
        ctx.fillStyle = '#475569';
        ctx.beginPath(); ctx.roundRect(l.x, l.y, l.w, l.h, 8); ctx.fill();
        ctx.fillStyle = '#94A3B8'; ctx.fillRect(l.x + 4, l.y, l.w - 8, 6);
      }

      // Summit Flag
      const topL = ledges[ledges.length - 1];
      ctx.fillStyle = '#F8FAFC'; ctx.fillRect(topL.x + 102, flagY - 68, 6, 68);
      ctx.fillStyle = '#FACC15';
      ctx.beginPath(); ctx.moveTo(topL.x + 108, flagY - 68); ctx.lineTo(topL.x + 158, flagY - 50); ctx.lineTo(topL.x + 108, flagY - 32); ctx.fill();

      // Hammer
      const tipX = p.x + Math.cos(hammerAngle) * armLen;
      const tipY = p.y + Math.sin(hammerAngle) * armLen;
      ctx.strokeStyle = '#92400E'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(p.x, p.y - 6); ctx.lineTo(tipX, tipY); ctx.stroke();
      ctx.fillStyle = '#1E293B';
      ctx.beginPath(); ctx.arc(tipX, tipY, 12, 0, Math.PI * 2); ctx.fill();

      // Climber in cauldron
      ctx.fillStyle = '#1E293B';
      ctx.beginPath(); ctx.arc(p.x, p.y + 4, 21, 0, Math.PI); ctx.fill();
      ctx.fillStyle = '#FDBA74';
      ctx.beginPath(); ctx.arc(p.x, p.y - 16, 13, 0, Math.PI * 2); ctx.fill();

      ctx.restore();

      // HUD
      ctx.fillStyle = 'rgba(15,23,42,0.85)';
      ctx.beginPath(); ctx.roundRect(18, 14, VW - 36, 42, 10); ctx.fill();
      const pct = Math.min(100, Math.round((Math.max(0, 514 - p.y) / Math.max(1, 514 - flagY)) * 100));
      ctx.fillStyle = '#F8FAFC'; ctx.font = '700 13px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(`حرّك المطرقة لدفع نفسك للأعلى · التقدم: ${pct}%`, VW * 0.5, 35);

      ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 4; ctx.strokeRect(2, 2, VW - 4, VH - 4);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('resize', onResize);
    };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#0F172A]" />;
};

// ================= #93 STATE.IO (احتلال العالم) =================
const StateIoGame: React.FC<GameRuntimeProps> = ({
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

    type Owner = 'blue' | 'red' | 'neutral';
    interface Node { id: number; x: number; y: number; r: number; owner: Owner; count: number; rate: number; }
    interface Squad { from: Owner; x: number; y: number; tx: number; ty: number; targetId: number; count: number; }

    const layout: [number, number, Owner, number][] = [
      [110, 565, 'blue', 22],
      [270, 590, 'blue', 12],
      [430, 540, 'neutral', 8],
      [130, 410, 'neutral', 10],
      [270, 385, 'neutral', 14],
      [415, 390, 'neutral', 10],
      [115, 245, 'neutral', 12],
      [270, 225, 'red', 14 + Math.floor(st * 0.6)],
      [425, 235, 'red', 14 + Math.floor(st * 0.6)],
    ];
    const nodes: Node[] = layout.map(([x, y, owner, count], i) => ({
      id: i,
      x: x + ((i % 2 === 0 ? 1 : -1) * ((rawLevel * 7) % 14)),
      y,
      r: owner === 'neutral' ? 32 : 36,
      owner,
      count,
      rate: i === 4 ? 1.35 : 0.92,
    }));
    let squads: Squad[] = [];
    let draggingFrom: Node | null = null;
    let dragX = 0;
    let dragY = 0;
    let aiCd = 1.9;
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

    const sendSquad = (from: Node, to: Node) => {
      if (from.id === to.id || from.count < 2) return;
      const send = Math.floor(from.count * 0.6);
      from.count -= send;
      squads.push({ from: from.owner, x: from.x, y: from.y, tx: to.x, ty: to.y, targetId: to.id, count: send });
      if (from.owner === 'blue') soundEngine.tick(true);
    };

    const toPt = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left - vp.ox) / vp.scale, y: (e.clientY - r.top - vp.oy) / vp.scale };
    };
    const onDown = (e: PointerEvent) => {
      const p = toPt(e);
      const hit = nodes.find((n) => n.owner === 'blue' && Math.hypot(p.x - n.x, p.y - n.y) < n.r + 14);
      if (hit) { draggingFrom = hit; dragX = p.x; dragY = p.y; }
    };
    const onMove = (e: PointerEvent) => {
      if (!draggingFrom) return;
      const p = toPt(e);
      dragX = p.x; dragY = p.y;
    };
    const onUp = (e: PointerEvent) => {
      if (!draggingFrom) return;
      const p = toPt(e);
      const target = nodes.find((n) => n.id !== draggingFrom!.id && Math.hypot(p.x - n.x, p.y - n.y) < n.r + 22);
      if (target) sendSquad(draggingFrom, target);
      draggingFrom = null;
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
      if (!ended) {
        for (const n of nodes) {
          if (n.owner !== 'neutral' && n.count < 60) {
            n.count += n.rate * (n.owner === 'red' ? 0.78 + df.ai * 0.14 : 1) * dt;
          }
        }
        aiCd -= dt;
        if (aiCd <= 0) {
          aiCd = Math.max(1.5, 2.8 - st * 0.08);
          const reds = nodes.filter((n) => n.owner === 'red' && n.count >= 14);
          if (reds.length > 0) {
            const from = reds[Math.floor(Math.random() * reds.length)];
            const targets = nodes.filter((n) => n.owner !== 'red').sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y));
            if (targets.length > 0) sendSquad(from, targets[0]);
          }
        }
        for (let i = squads.length - 1; i >= 0; i--) {
          const s = squads[i];
          const dx = s.tx - s.x;
          const dy = s.ty - s.y;
          const d = Math.hypot(dx, dy);
          const spd = 165;
          if (d <= spd * dt + 10) {
            const t = nodes[s.targetId];
            if (t.owner === s.from) {
              t.count = Math.min(99, t.count + s.count);
            } else {
              t.count -= s.count;
              if (t.count < 0) {
                t.owner = s.from;
                t.count = Math.abs(t.count);
                fx.burst(t.x, t.y, s.from === 'blue' ? '#38BDF8' : '#EF4444', 14, 130);
                if (s.from === 'blue') {
                  score += Math.round(140 * df.mult);
                  onScoreRef.current(score);
                  soundEngine.catchBall(1, 2);
                }
              }
            }
            squads.splice(i, 1);
          } else {
            s.x += (dx / d) * spd * dt;
            s.y += (dy / d) * spd * dt;
          }
        }
        const blueAlive = nodes.some((n) => n.owner === 'blue') || squads.some((s) => s.from === 'blue');
        const redAlive = nodes.some((n) => n.owner === 'red') || squads.some((s) => s.from === 'red');
        if (!redAlive) { score += 450; finish(true, 'سيطرت على جميع المناطق بنجاح!'); }
        else if (!blueAlive) finish(false, 'استولت القوات الحمراء على أراضيك!');
      }
      fx.step(dt);

      ctx.save();
      ctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0);
      ctx.fillStyle = '#0F172A'; ctx.fillRect(0, 0, vp.w, vp.h);
      const __sh = fx.shakeOffset(); ctx.translate(vp.ox + __sh.x, vp.oy + __sh.y);
      ctx.scale(vp.scale, vp.scale);

      // Stylized ocean & map
      ctx.fillStyle = '#0B3A53'; ctx.fillRect(0, 0, VW, VH);
      ctx.fillStyle = '#155E75';
      ctx.beginPath(); ctx.roundRect(38, 125, VW - 76, 540, 48); ctx.fill();

      // Connection lines
      ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 3;
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          if (Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y) < 220) {
            ctx.beginPath(); ctx.moveTo(nodes[i].x, nodes[i].y); ctx.lineTo(nodes[j].x, nodes[j].y); ctx.stroke();
          }
        }
      }

      if (draggingFrom) {
        ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 5; ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.moveTo(draggingFrom.x, draggingFrom.y); ctx.lineTo(dragX, dragY); ctx.stroke();
        ctx.setLineDash([]);
      }

      // Squads
      for (const s of squads) {
        drawGlossySphere(ctx, s.x, s.y, 13, s.from === 'blue' ? '#38BDF8' : '#EF4444');
        ctx.fillStyle = '#FFFFFF'; ctx.font = '800 10px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(`${s.count}`, s.x, s.y + 0.5);
      }

      // Nodes
      for (const n of nodes) {
        const col = n.owner === 'blue' ? '#2563EB' : n.owner === 'red' ? '#DC2626' : '#64748B';
        drawGlossySphere(ctx, n.x, n.y, n.r, col);
        ctx.fillStyle = '#FFFFFF'; ctx.font = '900 18px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(`${Math.floor(n.count)}`, n.x, n.y + 1);
      }

      // HUD
      ctx.fillStyle = 'rgba(15,23,42,0.86)';
      ctx.beginPath(); ctx.roundRect(18, 14, VW - 36, 42, 10); ctx.fill();
      ctx.fillStyle = '#F8FAFC'; ctx.font = '700 13px "Cairo", sans-serif';
      ctx.fillText(`اسحب من دولتك الزرقاء نحو الأراضي لاحتلالها · النقاط: ${Math.round(score)}`, VW * 0.5, 35);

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

export const SportsPhysics16B: React.FC<GameRuntimeProps> = (props) => {
  switch (props.game.engine) {
    case 'basketballArena': return <BasketballArenaGame {...props} />;
    case 'angryBirdsAdv': return <AngryBirdsAdvGame {...props} />;
    case 'humanFallFlat': return <HumanFallFlatGame {...props} />;
    case 'gettingOverIt': return <GettingOverItGame {...props} />;
    case 'stateIo':
    default: return <StateIoGame {...props} />;
  }
};
