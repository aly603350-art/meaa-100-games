import React, { useEffect, useRef } from 'react';
import {
  JuiceFX,
  diffFactor,
  drawArenaFrame,
  drawBloomOrb,
  drawGlossySphere,
  drawSpotlightVignette,
  fitViewport,
} from '../../game/realEngine';
import {
  createStageRng,
  drawStageBackdrop,
  drawStageBadge,
  getStageBlueprint,
} from '../../game/stageBlueprints';
import { soundEngine } from '../../game/sound';
import { GameRuntimeProps } from '../../hub/types';

const VW = 540;
const VH = 760;

function getPt(canvas: HTMLCanvasElement, clientX: number, clientY: number) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / VW, rect.height / VH);
  const ox = (rect.width - VW * scale) * 0.5;
  const oy = (rect.height - VH * scale) * 0.5;
  return { x: (clientX - rect.left - ox) / scale, y: (clientY - rect.top - oy) / scale };
}

// =========================================================================
// #68 — سباق الحواجز الأولمبي (hurdleDashPro)
// =========================================================================
const HurdleDashProGame: React.FC<GameRuntimeProps> = ({ game, resetSignal, difficulty, level = 1, onScoreChange, onFinish }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const finRef = useRef(onFinish); finRef.current = onFinish;
  const scRef = useRef(onScoreChange); scRef.current = onScoreChange;

  useEffect(() => {
    const canvas = ref.current; if (!canvas) return;
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    let vp = fitViewport(canvas, VW, VH);
    const ro = new ResizeObserver(() => { vp = fitViewport(canvas, VW, VH); });
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    const bp = getStageBlueprint(game.id, level);
    const rng = createStageRng(bp.seed);
    const df = diffFactor(difficulty, level);
    const fx = new JuiceFX();

    const finishDist = 110 + Math.floor(bp.level / 25) * 10;
    const hurdleCount = Math.max(5, Math.min(12, 5 + Math.floor(bp.obstacleCount / 3)));
    const hurdles = Array.from({ length: hurdleCount }, (_, i) => ({
      d: 14 + i * ((finishDist - 22) / hurdleCount) + (rng() - 0.5) * 2.5,
      hit: false,
    }));
    let dist = 0, speed = 7.5, yOff = 0, vy = 0, score = 0, cleared = 0, hits = 0, time = 0, ended = false;
    const aiDists = [0, 0, 0];
    const aiSpds = [8.2, 9.1, 9.9].map((s) => s * (0.85 + df.ai * 0.08) * Math.min(1.22, bp.speedMult * 0.88));

    const onDown = (e: PointerEvent) => {
      if (ended) return; soundEngine.unlock();
      const p = getPt(canvas, e.clientX, e.clientY);
      if (p.x < VW * 0.5) {
        // Sprint boost
        speed = Math.min(15.5, speed + 1.45);
        fx.burst(130, 560, bp.palette.accent, 4, 80, 40);
        soundEngine.woodTap();
      } else if (yOff <= 1) {
        // Jump!
        vy = 14.8 / Math.sqrt(bp.gravityScale);
        soundEngine.bowRelease();
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (ended) return;
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w') { if (yOff <= 1) { vy = 14.8 / Math.sqrt(bp.gravityScale); soundEngine.bowRelease(); } }
      else if (e.key === 'ArrowRight' || e.key === 'd') { speed = Math.min(15.5, speed + 1.5); }
    };
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);

    let raf = 0, last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000); last = now;
      time += dt;
      if (!ended) {
        speed = Math.max(6.2, speed - dt * 1.45);
        dist += speed * dt;
        vy -= 36 * bp.gravityScale * dt;
        yOff += vy * dt * 16;
        if (yOff < 0) { yOff = 0; vy = 0; }
        for (let i = 0; i < 3; i++) aiDists[i] += aiSpds[i] * dt;

        for (const h of hurdles) {
          if (!h.hit && Math.abs(dist - h.d) < 1.1) {
            if (yOff > 26) {
              h.hit = true; cleared++; score += 35; scRef.current(score);
              fx.text(130, 470, 'رائع! +35', '#34D399', 18); soundEngine.catchBall(2, cleared);
            } else {
              h.hit = true; hits++; speed = Math.max(4.5, speed - 3.6);
              fx.kickShake(8); fx.burst(130, 540, '#EF4444', 12, 180, 120); soundEngine.kickThud();
            }
          }
        }
        if (dist >= finishDist) {
          ended = true;
          const place = 1 + aiDists.filter((d) => d > finishDist).length;
          const won = place <= 2;
          score += (5 - place) * 80;
          scRef.current(score);
          if (won) soundEngine.levelUp(); else soundEngine.gameOver();
          finRef.current({ won, score, subtitle: `المركز ${place} · تخطّيت ${cleared}/${hurdles.length} حاجزاً` });
        }
      }

      fx.step(dt);
      const shk = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shk.x, shk.y);
      drawStageBackdrop(ctx, VW, VH, bp, time, { stars: false });

      // Stadium crowd bands
      ctx.fillStyle = bp.palette.surface;
      ctx.fillRect(10, 120, VW - 20, 160);
      for (let i = 0; i < 42; i++) {
        ctx.fillStyle = i % 3 === 0 ? bp.palette.accent : i % 3 === 1 ? bp.palette.secondary : '#F4EFE6';
        ctx.fillRect(20 + (i * 23) % (VW - 40), 140 + (i * 19) % 120, 7, 7);
      }

      // 4 Track lanes
      ctx.fillStyle = '#7C2D12';
      ctx.fillRect(10, 290, VW - 20, 340);
      for (let i = 0; i <= 4; i++) {
        ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(10, 290 + i * 85); ctx.lineTo(VW - 10, 290 + i * 85); ctx.stroke();
      }
      // Hurdles in player lane + finish line
      const px = 120;
      const meterScale = 28;
      const finX = px + (finishDist - dist) * meterScale;
      if (finX > -10 && finX < VW + 20) {
        ctx.fillStyle = '#FFF';
        ctx.fillRect(finX, 290, 12, 340);
      }
      for (const h of hurdles) {
        const hx = px + (h.d - dist) * meterScale;
        if (hx < -30 || hx > VW + 30) continue;
        ctx.fillStyle = h.hit ? '#64748B' : bp.palette.accent;
        ctx.fillRect(hx - 6, 566, 12, 42);
        ctx.fillStyle = '#FFF';
        ctx.fillRect(hx - 10, 562, 20, 8);
      }
      // AI runners
      for (let i = 0; i < 3; i++) {
        const ax = px + (aiDists[i] - dist) * meterScale;
        if (ax < -40 || ax > VW + 40) continue;
        const ay = 335 + i * 85;
        drawGlossySphere(ctx, ax, ay, 16, i === 0 ? '#F472B6' : i === 1 ? '#FACC15' : '#94A3B8');
      }
      // Player runner
      const py = 588 - yOff;
      drawBloomOrb(ctx, px, py, 28, '#38BDF8', 0.45);
      drawGlossySphere(ctx, px, py, 19, '#38BDF8');

      // Bottom control zones
      ctx.fillStyle = 'rgba(229,193,123,0.18)'; ctx.fillRect(16, VH - 96, VW * 0.5 - 24, 72);
      ctx.fillStyle = 'rgba(56,189,248,0.18)'; ctx.fillRect(VW * 0.5 + 8, VH - 96, VW * 0.5 - 24, 72);
      ctx.font = '800 16px "Cairo", sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = '#FDE047'; ctx.fillText('⚡ سرّع (يسار)', VW * 0.25, VH - 55);
      ctx.fillStyle = '#7DD3FC'; ctx.fillText('⬆ اقفز (يمين)', VW * 0.75, VH - 55);

      fx.render(ctx);
      drawStageBadge(ctx, VW * 0.5, 34, bp);
      ctx.font = '800 13px "Cairo", sans-serif'; ctx.fillStyle = '#F4EFE6';
      ctx.fillText(`المسافة: ${Math.min(finishDist, Math.round(dist))}/${finishDist}م · عثرات: ${hits}`, VW * 0.5, 72);
      ctx.restore();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); canvas.removeEventListener('pointerdown', onDown); window.removeEventListener('keydown', onKey); };
  }, [resetSignal, difficulty, level, game.id]);

  return <div className="relative h-full w-full overflow-hidden"><canvas ref={ref} className="block h-full w-full touch-none" /></div>;
};

// =========================================================================
// #69 — شواهد الكريكيت السريعة (cricketBlitz)
// =========================================================================
const CricketBlitzGame: React.FC<GameRuntimeProps> = ({ game, resetSignal, difficulty, level = 1, onScoreChange, onFinish }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const finRef = useRef(onFinish); finRef.current = onFinish;
  const scRef = useRef(onScoreChange); scRef.current = onScoreChange;

  useEffect(() => {
    const canvas = ref.current; if (!canvas) return;
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    let vp = fitViewport(canvas, VW, VH);
    const ro = new ResizeObserver(() => { vp = fitViewport(canvas, VW, VH); });
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    const bp = getStageBlueprint(game.id, level);
    const df = diffFactor(difficulty, level);
    const fx = new JuiceFX();

    let ballsLeft = bp.isBoss ? 14 : 12;
    const targetRuns = Math.max(18, Math.min(48, 16 + Math.floor(bp.targetCount * 0.9)));
    let runs = 0, wickets = 3, swingT = 0, waitT = 0.8;
    let ball = { active: false, x: VW * 0.5, y: 180, vy: 0, vx: 0, hit: false };
    let time = 0, ended = false;

    const swing = () => {
      if (ended || swingT > 0) return; soundEngine.unlock();
      swingT = 0.24;
      if (ball.active && !ball.hit) {
        const dist = Math.abs(ball.y - (VH - 180));
        if (dist < 28) {
          ball.hit = true; ball.vy = -680; ball.vx = (Math.random() - 0.5) * 380;
          runs += 6; scRef.current(runs);
          fx.kickShake(9); fx.burst(ball.x, ball.y, '#FACC15', 22, 260, 120);
          fx.text(VW * 0.5, VH - 280, 'SIX! +6 🔥', '#FDE047', 28); soundEngine.pinCrash();
        } else if (dist < 62) {
          ball.hit = true; ball.vy = -520; ball.vx = (Math.random() - 0.5) * 280;
          runs += 4; scRef.current(runs);
          fx.burst(ball.x, ball.y, '#34D399', 14, 180, 120);
          fx.text(VW * 0.5, VH - 260, 'FOUR! +4', '#6EE7B7', 22); soundEngine.kickThud();
        } else if (dist < 95) {
          ball.hit = true; ball.vy = -300; ball.vx = (Math.random() - 0.5) * 180;
          runs += 1; scRef.current(runs);
          fx.text(VW * 0.5, VH - 250, '+1', '#F4EFE6', 18); soundEngine.woodTap();
        } else soundEngine.bowRelease();
      } else soundEngine.bowRelease();
    };
    const onDown = () => swing();
    canvas.addEventListener('pointerdown', onDown);

    let raf = 0, last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      time += dt;
      if (!ended) {
        swingT = Math.max(0, swingT - dt);
        if (!ball.active) {
          waitT -= dt;
          if (waitT <= 0 && ballsLeft > 0) {
            ballsLeft--;
            ball = { active: true, x: VW * 0.5 + (Math.random() - 0.5) * 40, y: 175, vx: bp.wind * 42 + (Math.random() - 0.5) * 70, vy: (380 + Math.random() * 140) * Math.min(1.5, bp.speedMult * 0.85) * (0.9 + df.speed * 0.1), hit: false };
          }
        } else {
          ball.x += ball.vx * dt; ball.y += ball.vy * dt;
          if (ball.hit && ball.y < -30) { ball.active = false; waitT = 0.65; }
          else if (!ball.hit && ball.y > VH - 105) {
            wickets--; ball.active = false; waitT = 0.75;
            fx.kickShake(10); fx.burst(VW * 0.5, VH - 125, '#EF4444', 18, 220, 120);
            fx.text(VW * 0.5, VH - 240, 'خروج الويكيت!', '#FCA5A5', 22); soundEngine.explosion();
          }
        }
        if (runs >= targetRuns) {
          ended = true; soundEngine.levelUp();
          finRef.current({ won: true, score: runs * 10, subtitle: `مذهل! سجلت ${runs} نقطة (الهدف ${targetRuns})` });
        } else if (wickets <= 0 || (ballsLeft === 0 && !ball.active)) {
          ended = true; soundEngine.gameOver();
          finRef.current({ won: false, score: runs * 10, subtitle: `انتهت الرميات — ${runs}/${targetRuns} نقطة` });
        }
      }

      fx.step(dt);
      const shk = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shk.x, shk.y);
      drawStageBackdrop(ctx, VW, VH, bp, time, { stars: false });

      // Lush emerald pitch
      ctx.fillStyle = '#14532D'; ctx.fillRect(10, 160, VW - 20, VH - 170);
      ctx.fillStyle = '#D6B37A';
      ctx.beginPath(); ctx.moveTo(VW * 0.5 - 38, 175); ctx.lineTo(VW * 0.5 + 38, 175); ctx.lineTo(VW * 0.5 + 108, VH - 40); ctx.lineTo(VW * 0.5 - 108, VH - 40); ctx.closePath(); ctx.fill();
      // Sweet spot timing ring
      ctx.strokeStyle = 'rgba(250,204,21,0.75)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(VW * 0.5, VH - 180, 32, 0, Math.PI * 2); ctx.stroke();
      // 3 wooden stumps
      for (const ox of [-26, 0, 26]) { ctx.fillStyle = '#FEF08A'; ctx.fillRect(VW * 0.5 + ox - 5, VH - 135, 10, 56); }
      // Cricket bat swing
      ctx.save(); ctx.translate(VW * 0.5 + 58, VH - 165); ctx.rotate(swingT > 0 ? -1.4 : 0.45);
      ctx.fillStyle = '#E5C17B'; ctx.beginPath(); ctx.roundRect(-10, -82, 20, 82, 6); ctx.fill(); ctx.restore();
      if (ball.active) {
        const sc = 0.45 + Math.max(0, (ball.y - 160) / (VH - 260)) * 0.85;
        drawBloomOrb(ctx, ball.x, ball.y, 24 * sc, '#EF4444', 0.45);
        drawGlossySphere(ctx, ball.x, ball.y, 15 * sc, '#DC2626');
      }
      fx.render(ctx);
      drawStageBadge(ctx, VW * 0.5, 34, bp);
      ctx.font = '800 14px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#F4EFE6';
      ctx.fillText(`النقاط: ${runs}/${targetRuns} · كرات: ${ballsLeft} · ويكيت: ${wickets}`, VW * 0.5, VH - 28);
      ctx.restore();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); canvas.removeEventListener('pointerdown', onDown); };
  }, [resetSignal, difficulty, level, game.id]);

  return <div className="relative h-full w-full overflow-hidden"><canvas ref={ref} className="block h-full w-full touch-none" /></div>;
};

// =========================================================================
// #70 — ركلات المقص الذهبية (bicycleKickPro)
// =========================================================================
const BicycleKickProGame: React.FC<GameRuntimeProps> = ({ game, resetSignal, difficulty, level = 1, onScoreChange, onFinish }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const finRef = useRef(onFinish); finRef.current = onFinish;
  const scRef = useRef(onScoreChange); scRef.current = onScoreChange;

  useEffect(() => {
    const canvas = ref.current; if (!canvas) return;
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    let vp = fitViewport(canvas, VW, VH);
    const ro = new ResizeObserver(() => { vp = fitViewport(canvas, VW, VH); });
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    const bp = getStageBlueprint(game.id, level);
    const fx = new JuiceFX();

    let kicksLeft = 10, goals = 0, goalTarget = Math.min(8, 4 + Math.floor(bp.level / 70)), score = 0;
    let ball = { x: -30, y: 260, vx: 0, vy: 0, active: false, kicked: false };
    let keeperX = VW * 0.5, waitT = 0.7, flipT = 0, time = 0, ended = false;

    const sendCross = () => {
      const fromLeft = Math.random() < 0.5;
      ball = { x: fromLeft ? 20 : VW - 20, y: 250 + Math.random() * 60, vx: (fromLeft ? 1 : -1) * (250 + Math.random() * 70) * Math.min(1.35, bp.speedMult * 0.85), vy: -120, active: true, kicked: false };
    };
    const onDown = () => {
      if (ended || flipT > 0) return; soundEngine.unlock();
      flipT = 0.38;
      if (ball.active && !ball.kicked) {
        const d = Math.hypot(ball.x - VW * 0.5, ball.y - 430);
        if (d < 86) {
          ball.kicked = true;
          const perfect = d < 42;
          ball.vx = (Math.random() < 0.5 ? -1 : 1) * (perfect ? 180 : 60);
          ball.vy = -560;
          if (Math.abs(VW * 0.5 + ball.vx * 0.25 - keeperX) > 48 || perfect) {
            goals++; score += perfect ? 150 : 90; scRef.current(score);
            fx.kickShake(10); fx.burst(ball.x, ball.y, '#FACC15', 22, 240, 100);
            fx.text(VW * 0.5, 320, perfect ? 'مقص أسطوري! +150' : 'هدف رائع! +90', '#FDE047', 24);
            soundEngine.netSwish();
          } else {
            fx.text(VW * 0.5, 320, 'تصدى لها الحارس!', '#FCA5A5', 20); soundEngine.kickThud();
          }
        } else soundEngine.bowRelease();
      }
    };
    canvas.addEventListener('pointerdown', onDown);

    let raf = 0, last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      time += dt;
      if (!ended) {
        flipT = Math.max(0, flipT - dt);
        keeperX = VW * 0.5 + Math.sin(time * (1.8 + bp.speedMult * 0.6)) * 125;
        if (!ball.active) {
          waitT -= dt;
          if (waitT <= 0 && kicksLeft > 0) { kicksLeft--; sendCross(); }
          else if (kicksLeft === 0) {
            ended = true;
            const won = goals >= goalTarget;
            if (won) soundEngine.levelUp(); else soundEngine.gameOver();
            finRef.current({ won, score, subtitle: `سجلت ${goals} من 10 ركلات (الهدف ${goalTarget})` });
          }
        } else {
          ball.vy += (ball.kicked ? 180 : 320 * bp.gravityScale) * dt;
          ball.x += ball.vx * dt; ball.y += ball.vy * dt;
          if (ball.y < 140 || ball.y > VH || ball.x < -60 || ball.x > VW + 60) { ball.active = false; waitT = 0.65; }
        }
      }

      fx.step(dt);
      const shk = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shk.x, shk.y);
      drawStageBackdrop(ctx, VW, VH, bp, time, { stars: true });

      // Goal frame
      ctx.fillStyle = '#0B3A2C'; ctx.fillRect(10, 500, VW - 20, VH - 510);
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 8; ctx.strokeRect(90, 145, VW - 180, 140);
      // Keeper
      drawGlossySphere(ctx, keeperX, 245, 22, '#F97316');
      // Target golden ring for bicycle kick
      drawBloomOrb(ctx, VW * 0.5, 430, 54, '#FACC15', 0.25);
      ctx.strokeStyle = 'rgba(250,204,21,0.75)'; ctx.lineWidth = 3; ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.arc(VW * 0.5, 430, 46, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      // Striker silhouette flipping
      ctx.save(); ctx.translate(VW * 0.5, 470); ctx.rotate(flipT > 0 ? -Math.PI * 1.45 * (1 - flipT / 0.38) : 0);
      ctx.fillStyle = '#38BDF8'; ctx.beginPath(); ctx.roundRect(-14, -40, 28, 62, 10); ctx.fill();
      ctx.fillStyle = '#FDE68A'; ctx.beginPath(); ctx.arc(0, -54, 15, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      if (ball.active) {
        drawBloomOrb(ctx, ball.x, ball.y, 26, '#FFF', 0.4);
        drawGlossySphere(ctx, ball.x, ball.y, 17, '#F8FAFC', { stripe: true, spin: time * 6 });
      }
      fx.render(ctx);
      drawStageBadge(ctx, VW * 0.5, 34, bp);
      ctx.font = '800 14px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#F4EFE6';
      ctx.fillText(`الأهداف: ${goals}/${goalTarget} · المتبقي: ${kicksLeft} · انقر لحظة دخول الكرة الدائرة`, VW * 0.5, VH - 28);
      ctx.restore();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); canvas.removeEventListener('pointerdown', onDown); };
  }, [resetSignal, difficulty, level, game.id]);

  return <div className="relative h-full w-full overflow-hidden"><canvas ref={ref} className="block h-full w-full touch-none" /></div>;
};

// =========================================================================
// #71 — ركوب الأمواج العملاقة (megaWaveSurf)
// =========================================================================
const MegaWaveSurfGame: React.FC<GameRuntimeProps> = ({ game, resetSignal, difficulty, level = 1, onScoreChange, onFinish }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const finRef = useRef(onFinish); finRef.current = onFinish;
  const scRef = useRef(onScoreChange); scRef.current = onScoreChange;

  useEffect(() => {
    const canvas = ref.current; if (!canvas) return;
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    let vp = fitViewport(canvas, VW, VH);
    const ro = new ResizeObserver(() => { vp = fitViewport(canvas, VW, VH); });
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    const bp = getStageBlueprint(game.id, level);
    const fx = new JuiceFX();

    let py = 420, pvy = 0, hold = false, score = 0, time = 0, ended = false;
    const dur = Math.max(20, Math.min(40, Math.round(bp.timeLimit * 0.55)));
    let wavePos = 0;
    const pearls: Array<{ x: number; y: number; got: boolean }> = [];
    let spawnT = 0.7;

    const onDown = () => { soundEngine.unlock(); hold = true; };
    const onUp = () => { hold = false; };
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);

    let raf = 0, last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      time += dt;
      if (!ended) {
        wavePos += dt * 240 * bp.speedMult;
        const surfY = 440 + Math.sin(wavePos * 0.015) * 65;
        if (hold) pvy -= 620 * dt;
        pvy += 520 * bp.gravityScale * dt;
        py += pvy * dt;
        if (py > surfY) { py = surfY; pvy = Math.min(pvy, 0) * -0.2; }
        if (py < 140) { py = 140; pvy = 0; }
        if (py < surfY - 85) { score += Math.round(dt * 45); scRef.current(score); }
        else { score += Math.round(dt * 12); scRef.current(score); }

        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = 0.85;
          pearls.push({ x: VW + 20, y: 240 + Math.random() * 220, got: false });
        }
        for (let i = pearls.length - 1; i >= 0; i--) {
          const p = pearls[i]; p.x -= 280 * bp.speedMult * dt;
          if (!p.got && Math.hypot(p.x - 160, p.y - py) < 36) {
            p.got = true; score += 45; scRef.current(score);
            fx.burst(p.x, p.y, '#FACC15', 14, 180, 40); soundEngine.catchBall(2, 2);
          }
          if (p.x < -30 || p.got) pearls.splice(i, 1);
        }
        if (time >= dur) {
          ended = true; soundEngine.levelUp();
          finRef.current({ won: true, score, subtitle: `أنهيت موجة المرحلة ${level} ببراعة!` });
        }
      }

      fx.step(dt);
      drawArenaFrame(ctx, vp, VW, VH);
      drawStageBackdrop(ctx, VW, VH, bp, time, { stars: false });

      // Ocean curling wave
      ctx.fillStyle = '#0E7490';
      ctx.beginPath(); ctx.moveTo(0, VH);
      for (let x = 0; x <= VW; x += 18) {
        const wy = 445 + Math.sin((wavePos + x) * 0.015) * 65;
        ctx.lineTo(x, wy);
      }
      ctx.lineTo(VW, VH); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#E0F2FE'; ctx.lineWidth = 8;
      ctx.beginPath();
      for (let x = 0; x <= VW; x += 18) {
        const wy = 445 + Math.sin((wavePos + x) * 0.015) * 65;
        if (x === 0) ctx.moveTo(x, wy); else ctx.lineTo(x, wy);
      }
      ctx.stroke();

      for (const p of pearls) { drawBloomOrb(ctx, p.x, p.y, 22, '#FACC15', 0.55); drawGlossySphere(ctx, p.x, p.y, 12, '#FACC15'); }
      // Surfer + board
      ctx.save(); ctx.translate(160, py); ctx.rotate(Math.max(-0.6, Math.min(0.6, pvy * 0.0014)));
      ctx.fillStyle = bp.palette.accent; ctx.beginPath(); ctx.roundRect(-28, 8, 56, 10, 5); ctx.fill();
      ctx.fillStyle = '#38BDF8'; ctx.beginPath(); ctx.roundRect(-10, -24, 20, 32, 8); ctx.fill();
      ctx.fillStyle = '#FDE68A'; ctx.beginPath(); ctx.arc(0, -34, 10, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      fx.render(ctx);
      drawStageBadge(ctx, VW * 0.5, 34, bp);
      ctx.font = '800 14px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#F4EFE6';
      ctx.fillText(`اضغط مطولاً للانطلاق أعلى الموجة · ${Math.max(0, Math.ceil(dur - time))}ث`, VW * 0.5, VH - 28);
      ctx.restore();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); canvas.removeEventListener('pointerdown', onDown); window.removeEventListener('pointerup', onUp); };
  }, [resetSignal, difficulty, level, game.id]);

  return <div className="relative h-full w-full overflow-hidden"><canvas ref={ref} className="block h-full w-full touch-none" /></div>;
};

// =========================================================================
// #89 — رمي الرمح الناري (spearOlympiad)
// =========================================================================
const SpearOlympiadGame: React.FC<GameRuntimeProps> = ({ game, resetSignal, difficulty, level = 1, onScoreChange, onFinish }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const finRef = useRef(onFinish); finRef.current = onFinish;
  const scRef = useRef(onScoreChange); scRef.current = onScoreChange;

  useEffect(() => {
    const canvas = ref.current; if (!canvas) return;
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    let vp = fitViewport(canvas, VW, VH);
    const ro = new ResizeObserver(() => { vp = fitViewport(canvas, VW, VH); });
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    const bp = getStageBlueprint(game.id, level);
    const fx = new JuiceFX();

    let phase: 'power' | 'angle' | 'fly' | 'done' = 'power';
    let gauge = 0, dir = 1, power = 0, angle = 0;
    let best = 0, tries = 3;
    const targetDist = 52 + Math.min(38, Math.floor(bp.level / 12));
    let sx = 68, sy = 560, svx = 0, svy = 0, time = 0, ended = false;

    const onDown = () => {
      if (ended) return; soundEngine.unlock();
      if (phase === 'power') { power = 0.45 + gauge * 0.55; phase = 'angle'; gauge = 0; soundEngine.woodTap(); }
      else if (phase === 'angle') {
        angle = 0.25 + gauge * 0.95;
        svx = Math.cos(angle) * power * 520 + bp.wind * 55;
        svy = -Math.sin(angle) * power * 520;
        sx = 70; sy = 540; phase = 'fly'; soundEngine.bowRelease();
      }
    };
    canvas.addEventListener('pointerdown', onDown);

    let raf = 0, last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000); last = now;
      time += dt;
      if (!ended) {
        if (phase === 'power' || phase === 'angle') {
          gauge += dir * dt * (1.25 * Math.min(1.7, bp.speedMult * 0.9));
          if (gauge >= 1) { gauge = 1; dir = -1; }
          if (gauge <= 0) { gauge = 0; dir = 1; }
        } else if (phase === 'fly') {
          svy += 320 * bp.gravityScale * dt;
          sx += svx * dt; sy += svy * dt;
          if (sy >= 580) {
            const distM = Math.max(10, Math.round((sx - 68) / 4.2));
            best = Math.max(best, distM);
            scRef.current(best);
            fx.burst(sx, 580, '#FACC15', 18, 190, 120);
            fx.text(Math.min(VW - 80, sx), 520, `${distM}م`, '#FDE047', 26);
            soundEngine.pinCrash();
            tries--;
            if (tries <= 0 || best >= targetDist) {
              ended = true;
              const won = best >= targetDist;
              if (won) soundEngine.levelUp(); else soundEngine.gameOver();
              finRef.current({ won, score: best, subtitle: `أفضل رمية: ${best}م (الهدف ${targetDist}م)` });
            } else { phase = 'power'; gauge = 0; sx = 68; sy = 560; }
          }
        }
      }

      fx.step(dt);
      drawArenaFrame(ctx, vp, VW, VH);
      drawStageBackdrop(ctx, VW, VH, bp, time, { stars: false });
      ctx.fillStyle = '#166534'; ctx.fillRect(10, 580, VW - 20, VH - 590);
      // Target distance flag
      const tx = Math.min(VW - 40, 68 + targetDist * 4.2);
      ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(tx, 580); ctx.lineTo(tx, 505); ctx.stroke();
      ctx.fillStyle = '#EF4444'; ctx.beginPath(); ctx.moveTo(tx, 505); ctx.lineTo(tx + 34, 518); ctx.lineTo(tx, 532); ctx.fill();

      // Spear
      const ang = phase === 'fly' ? Math.atan2(svy, svx) : -angle;
      ctx.save(); ctx.translate(Math.min(VW - 20, sx), sy); ctx.rotate(ang);
      ctx.strokeStyle = '#FDE047'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(30, 0); ctx.stroke();
      drawBloomOrb(ctx, 30, 0, 16, '#F97316', 0.7); ctx.restore();

      // Gauge bar
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(70, 140, VW - 140, 24);
      ctx.fillStyle = phase === 'power' ? '#F97316' : '#38BDF8';
      ctx.fillRect(70, 140, (VW - 140) * gauge, 24);
      ctx.strokeStyle = '#FFF'; ctx.lineWidth = 2; ctx.strokeRect(70, 140, VW - 140, 24);

      fx.render(ctx);
      drawStageBadge(ctx, VW * 0.5, 34, bp);
      ctx.font = '800 14px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#F4EFE6';
      ctx.fillText(phase === 'power' ? 'انقر لتحديد قوة الرمي!' : phase === 'angle' ? 'انقر لتحديد زاوية الإطلاق!' : `الهدف: ${targetDist}م`, VW * 0.5, 118);
      ctx.fillText(`محاولات: ${tries} · الأفضل: ${best}م · رياح: ${bp.wind > 0 ? '→' : '←'}`, VW * 0.5, VH - 28);
      ctx.restore();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); canvas.removeEventListener('pointerdown', onDown); };
  }, [resetSignal, difficulty, level, game.id]);

  return <div className="relative h-full w-full overflow-hidden"><canvas ref={ref} className="block h-full w-full touch-none" /></div>;
};

// =========================================================================
// #90 — سباق الكاياك الجبلي (rapidsKayak)
// =========================================================================
const RapidsKayakGame: React.FC<GameRuntimeProps> = ({ game, resetSignal, difficulty, level = 1, onScoreChange, onFinish }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const finRef = useRef(onFinish); finRef.current = onFinish;
  const scRef = useRef(onScoreChange); scRef.current = onScoreChange;

  useEffect(() => {
    const canvas = ref.current; if (!canvas) return;
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    let vp = fitViewport(canvas, VW, VH);
    const ro = new ResizeObserver(() => { vp = fitViewport(canvas, VW, VH); });
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    const bp = getStageBlueprint(game.id, level);
    const fx = new JuiceFX();

    let kx = VW * 0.5, tx = VW * 0.5, hp = 3, score = 0, gates = 0, goal = Math.min(18, 6 + Math.floor(bp.targetCount * 0.45));
    const objs: Array<{ x: number; y: number; kind: 'rock' | 'gate' }> = [];
    let spawnT = 0.6, time = 0, ended = false;

    const onMove = (e: PointerEvent) => { tx = Math.max(85, Math.min(VW - 85, getPt(canvas, e.clientX, e.clientY).x)); };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onMove);

    let raf = 0, last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      time += dt;
      if (!ended) {
        kx += (tx - kx) * Math.min(1, dt * 11) + bp.wind * 26 * dt;
        kx = Math.max(82, Math.min(VW - 82, kx));
        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = Math.max(0.55, 0.95 / Math.min(1.5, bp.speedMult));
          const isGate = Math.random() < 0.45;
          objs.push({ x: 110 + Math.random() * (VW - 220), y: -40, kind: isGate ? 'gate' : 'rock' });
        }
        for (let i = objs.length - 1; i >= 0; i--) {
          const o = objs[i]; o.y += 265 * bp.speedMult * dt;
          if (Math.hypot(o.x - kx, o.y - (VH - 155)) < (o.kind === 'gate' ? 48 : 34)) {
            if (o.kind === 'gate') {
              gates++; score += 50; scRef.current(score); fx.burst(o.x, o.y, '#34D399', 12, 160, 20); soundEngine.gate(true);
            } else {
              hp--; fx.kickShake(10); fx.burst(o.x, o.y, '#EF4444', 16, 180, 40); soundEngine.kickThud();
            }
            objs.splice(i, 1);
          } else if (o.y > VH + 40) objs.splice(i, 1);
        }
        if (hp <= 0) { ended = true; soundEngine.gameOver(); finRef.current({ won: false, score, subtitle: `تحطم القارب (${gates}/${goal} بوابات)` }); }
        else if (gates >= goal) { ended = true; soundEngine.levelUp(); finRef.current({ won: true, score: score + hp * 50, subtitle: `بطل الشلالات! ${gates}/${goal}` }); }
      }

      fx.step(dt);
      drawArenaFrame(ctx, vp, VW, VH);
      // River walls + rushing water
      ctx.fillStyle = '#334155'; ctx.fillRect(10, 10, VW - 20, VH - 20);
      ctx.fillStyle = '#0284C7'; ctx.fillRect(68, 10, VW - 136, VH - 20);
      ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 3;
      for (let i = 0; i < 10; i++) {
        const y = ((time * 280 + i * 95) % VH);
        ctx.beginPath(); ctx.moveTo(95 + (i % 4) * 95, y); ctx.lineTo(95 + (i % 4) * 95, y + 40); ctx.stroke();
      }
      for (const o of objs) {
        if (o.kind === 'gate') {
          ctx.strokeStyle = '#34D399'; ctx.lineWidth = 6; ctx.strokeRect(o.x - 38, o.y - 10, 76, 20);
        } else { drawGlossySphere(ctx, o.x, o.y, 24, '#64748B'); }
      }
      // Kayak
      ctx.save(); ctx.translate(kx, VH - 155); ctx.rotate((tx - kx) * 0.008);
      ctx.fillStyle = bp.palette.accent; ctx.beginPath(); ctx.ellipse(0, 0, 18, 42, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0F172A'; ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill(); ctx.restore();

      fx.render(ctx);
      drawStageBadge(ctx, VW * 0.5, 34, bp);
      ctx.font = '800 14px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#F4EFE6';
      ctx.fillText(`البوابات: ${gates}/${goal} · القلوب: ${'♥'.repeat(Math.max(0, hp))}`, VW * 0.5, VH - 28);
      ctx.restore();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); canvas.removeEventListener('pointermove', onMove); canvas.removeEventListener('pointerdown', onMove); };
  }, [resetSignal, difficulty, level, game.id]);

  return <div className="relative h-full w-full overflow-hidden"><canvas ref={ref} className="block h-full w-full touch-none" /></div>;
};

// =========================================================================
// #91 — تحدي البادمنتون السريع (badmintonSmash)
// =========================================================================
const BadmintonSmashGame: React.FC<GameRuntimeProps> = ({ game, resetSignal, difficulty, level = 1, onScoreChange, onFinish }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const finRef = useRef(onFinish); finRef.current = onFinish;
  const scRef = useRef(onScoreChange); scRef.current = onScoreChange;

  useEffect(() => {
    const canvas = ref.current; if (!canvas) return;
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    let vp = fitViewport(canvas, VW, VH);
    const ro = new ResizeObserver(() => { vp = fitViewport(canvas, VW, VH); });
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    const bp = getStageBlueprint(game.id, level);
    const df = diffFactor(difficulty, level);
    const fx = new JuiceFX();

    let px = 140, ex = VW - 140, pScore = 0, eScore = 0;
    const winPts = bp.isBoss ? 7 : 5;
    let bird = { x: 140, y: 360, vx: 210, vy: -320 };
    let time = 0, ended = false;

    const onMove = (e: PointerEvent) => { px = Math.max(46, Math.min(VW * 0.5 - 32, getPt(canvas, e.clientX, e.clientY).x)); };
    const onDown = (e: PointerEvent) => {
      soundEngine.unlock(); onMove(e);
      if (Math.hypot(bird.x - px, bird.y - 540) < 92) {
        bird.vx = (240 + Math.random() * 140) * Math.min(1.4, bp.speedMult * 0.9);
        bird.vy = -420 - Math.random() * 90;
        fx.burst(bird.x, bird.y, '#FACC15', 10, 140, 40); soundEngine.woodTap();
      }
    };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);

    let raf = 0, last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000); last = now;
      time += dt;
      if (!ended) {
        // AI tracks shuttlecock on right court
        const aiSpd = 215 * (0.85 + df.ai * 0.14) * Math.min(1.3, bp.speedMult * 0.86);
        ex += Math.max(-aiSpd * dt, Math.min(aiSpd * dt, bird.x - ex));
        ex = Math.max(VW * 0.5 + 32, Math.min(VW - 46, ex));

        bird.vy += 470 * bp.gravityScale * dt;
        bird.vx += bp.wind * 18 * dt;
        bird.x += bird.vx * dt; bird.y += bird.vy * dt;
        if (bird.x < 24) { bird.x = 24; bird.vx = Math.abs(bird.vx) * 0.85; }
        if (bird.x > VW - 24) { bird.x = VW - 24; bird.vx = -Math.abs(bird.vx) * 0.85; }
        // Net hit bounce
        if (Math.abs(bird.x - VW * 0.5) < 10 && bird.y > 460) {
          bird.vx = -bird.vx * 0.8; bird.x = VW * 0.5 + (bird.vx > 0 ? 12 : -12);
        }
        // Auto-return bounce for smooth mobile play
        if (bird.y > 512 && bird.y < 572 && bird.vy > 0) {
          if (Math.abs(bird.x - px) < 46) { bird.vy = -445; bird.vx = 210 + (bird.x - px) * 3.5; soundEngine.woodTap(); fx.burst(bird.x, bird.y, '#38BDF8', 8, 120, 40); }
          else if (Math.abs(bird.x - ex) < 42) { bird.vy = -430; bird.vx = -210 - (ex - bird.x) * 3; soundEngine.woodTap(); }
        }
        if (bird.y > 605) {
          if (bird.x < VW * 0.5) eScore++;
          else { pScore++; scRef.current(pScore * 100); fx.text(VW * 0.72, 340, 'نقطة لك!', '#34D399', 24); }
          soundEngine.catchBall(2, pScore);
          bird = { x: bird.x < VW * 0.5 ? VW - 140 : 140, y: 310, vx: bird.x < VW * 0.5 ? -180 : 180, vy: -260 };
          if (pScore >= winPts) { ended = true; soundEngine.levelUp(); finRef.current({ won: true, score: pScore * 100, subtitle: `انتصار بادمنتون ${pScore} - ${eScore}!` }); }
          else if (eScore >= winPts) { ended = true; soundEngine.gameOver(); finRef.current({ won: false, score: pScore * 100, subtitle: `خسارة ${pScore} - ${eScore}` }); }
        }
      }

      fx.step(dt);
      drawArenaFrame(ctx, vp, VW, VH);
      drawStageBackdrop(ctx, VW, VH, bp, time, { stars: false });
      ctx.fillStyle = '#065F46'; ctx.fillRect(10, 585, VW - 20, VH - 595);
      // Net
      ctx.fillStyle = '#F8FAFC'; ctx.fillRect(VW * 0.5 - 4, 460, 8, 125);
      // Rackets/players
      drawGlossySphere(ctx, px, 550, 24, '#38BDF8');
      drawGlossySphere(ctx, ex, 550, 24, '#E05A47');
      // Shuttlecock
      drawBloomOrb(ctx, bird.x, bird.y, 18, '#FFF', 0.5);
      drawGlossySphere(ctx, bird.x, bird.y, 10, '#FFFFFF');

      fx.render(ctx);
      drawStageBadge(ctx, VW * 0.5, 34, bp);
      ctx.font = '800 22px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#F4EFE6';
      ctx.fillText(`أنت ${pScore}  —  ${eScore} الخصم`, VW * 0.5, 92);
      ctx.restore();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); canvas.removeEventListener('pointermove', onMove); canvas.removeEventListener('pointerdown', onDown); };
  }, [resetSignal, difficulty, level, game.id]);

  return <div className="relative h-full w-full overflow-hidden"><canvas ref={ref} className="block h-full w-full touch-none" /></div>;
};

// =========================================================================
// #92 — سباق التزلج على الرمال (sandboardDunes)
// =========================================================================
const SandboardDunesGame: React.FC<GameRuntimeProps> = ({ game, resetSignal, difficulty, level = 1, onScoreChange, onFinish }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const finRef = useRef(onFinish); finRef.current = onFinish;
  const scRef = useRef(onScoreChange); scRef.current = onScoreChange;

  useEffect(() => {
    const canvas = ref.current; if (!canvas) return;
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    let vp = fitViewport(canvas, VW, VH);
    const ro = new ResizeObserver(() => { vp = fitViewport(canvas, VW, VH); });
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    const bp = getStageBlueprint(game.id, level);
    const fx = new JuiceFX();

    let scroll = 0, py = 460, pvy = 0, spin = 0, holding = false, flips = 0, score = 0, time = 0, ended = false;
    const dur = Math.max(20, Math.min(40, Math.round(bp.timeLimit * 0.55)));
    const duneY = (x: number) => 510 + Math.sin((scroll + x) * 0.011) * 75 + Math.cos((scroll + x) * 0.005) * 32;

    const onDown = () => { soundEngine.unlock(); holding = true; };
    const onUp = () => { holding = false; };
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);

    let raf = 0, last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000); last = now;
      time += dt;
      if (!ended) {
        scroll += (holding ? 310 : 250) * bp.speedMult * dt;
        const gy = duneY(155);
        pvy += 520 * bp.gravityScale * dt;
        py += pvy * dt;
        if (py >= gy) {
          py = gy;
          if (Math.abs(spin) >= Math.PI * 1.6) {
            flips++; score += 120; scRef.current(score);
            fx.burst(155, gy, '#FACC15', 16, 190, 90);
            fx.text(155, gy - 60, 'شقلبة! +120', '#FDE047', 22); soundEngine.catchBall(2, flips);
          }
          spin = 0;
          if (holding) pvy = -260;
          else pvy = 0;
        } else if (holding) {
          spin += dt * 7.2;
        }
        score += Math.round(dt * 14); scRef.current(score);
        if (time >= dur) {
          ended = true; soundEngine.levelUp();
          finRef.current({ won: true, score, subtitle: `أكملت الكثبان مع ${flips} شقلبـات!` });
        }
      }

      fx.step(dt);
      drawArenaFrame(ctx, vp, VW, VH);
      drawStageBackdrop(ctx, VW, VH, bp, time, { stars: false });
      ctx.fillStyle = '#D97706';
      ctx.beginPath(); ctx.moveTo(0, VH);
      for (let x = 0; x <= VW; x += 14) ctx.lineTo(x, duneY(x));
      ctx.lineTo(VW, VH); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#FEF08A'; ctx.lineWidth = 5;
      ctx.beginPath();
      for (let x = 0; x <= VW; x += 14) { if (x === 0) ctx.moveTo(x, duneY(x)); else ctx.lineTo(x, duneY(x)); }
      ctx.stroke();

      ctx.save(); ctx.translate(155, py - 12); ctx.rotate(spin);
      ctx.fillStyle = '#0F172A'; ctx.beginPath(); ctx.roundRect(-24, 6, 48, 8, 4); ctx.fill();
      ctx.fillStyle = bp.palette.secondary; ctx.beginPath(); ctx.roundRect(-9, -24, 18, 30, 8); ctx.fill();
      ctx.fillStyle = '#FDE68A'; ctx.beginPath(); ctx.arc(0, -34, 9, 0, Math.PI * 2); ctx.fill(); ctx.restore();

      fx.render(ctx);
      drawStageBadge(ctx, VW * 0.5, 34, bp);
      ctx.font = '800 14px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#F4EFE6';
      ctx.fillText(`اضغط مطولاً للقفز والدوران 360° · الشقلبات: ${flips} · ${Math.max(0, Math.ceil(dur - time))}ث`, VW * 0.5, VH - 28);
      ctx.restore();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); canvas.removeEventListener('pointerdown', onDown); window.removeEventListener('pointerup', onUp); };
  }, [resetSignal, difficulty, level, game.id]);

  return <div className="relative h-full w-full overflow-hidden"><canvas ref={ref} className="block h-full w-full touch-none" /></div>;
};

export const NewSportsPackB: React.FC<GameRuntimeProps> = (props) => {
  switch (props.game.engine) {
    case 'hurdleDashPro': return <HurdleDashProGame {...props} />;
    case 'cricketBlitz': return <CricketBlitzGame {...props} />;
    case 'bicycleKickPro': return <BicycleKickProGame {...props} />;
    case 'megaWaveSurf': return <MegaWaveSurfGame {...props} />;
    case 'spearOlympiad': return <SpearOlympiadGame {...props} />;
    case 'rapidsKayak': return <RapidsKayakGame {...props} />;
    case 'badmintonSmash': return <BadmintonSmashGame {...props} />;
    case 'sandboardDunes': return <SandboardDunesGame {...props} />;
    default: return <HurdleDashProGame {...props} />;
  }
};
