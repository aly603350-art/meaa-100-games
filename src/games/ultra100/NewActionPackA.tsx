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

// Helper for responsive pointer coords in virtual 540×760 canvas
function getPt(canvas: HTMLCanvasElement, clientX: number, clientY: number) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / VW, rect.height / VH);
  const ox = (rect.width - VW * scale) * 0.5;
  const oy = (rect.height - VH * scale) * 0.5;
  return { x: (clientX - rect.left - ox) / scale, y: (clientY - rect.top - oy) / scale };
}

// =========================================================================
// #63 — قناص الصواريخ المضادة (ironDomeDefense)
// =========================================================================
const IronDomeDefenseGame: React.FC<GameRuntimeProps> = ({ game, resetSignal, difficulty, level = 1, onScoreChange, onFinish }) => {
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

    const domeCount = 4;
    const domes = Array.from({ length: domeCount }, (_, i) => ({
      x: 78 + i * ((VW - 156) / (domeCount - 1)),
      y: VH - 78,
      alive: true,
      shield: bp.isBonus ? 2 : 1,
    }));
    const towers = [
      { x: 112 + rng() * 20, y: VH - 96 },
      { x: VW - 112 - rng() * 20, y: VH - 96 },
    ];
    type Enemy = { x: number; y: number; vx: number; vy: number; tx: number; boss: boolean; r: number; hp: number; split?: boolean };
    type Shot = { x: number; y: number; sx: number; sy: number; tx: number; ty: number; t: number; dur: number };
    type Blast = { x: number; y: number; r: number; maxR: number; life: number; maxLife: number; color: string };
    const enemies: Enemy[] = [];
    const shots: Shot[] = [];
    const blasts: Blast[] = [];
    const targetIntercepts = bp.targetCount;
    let intercepted = 0;
    let spawned = 0;
    let score = 0;
    let ammo = 10;
    let ammoTimer = 0;
    let spawnTimer = 0.65;
    let time = 0;
    let ended = false;

    const skyline = Array.from({ length: 14 }, (_, i) => ({
      x: 20 + i * 36,
      w: 28 + rng() * 14,
      h: 46 + rng() * 78 + (bp.patternId % 3) * 14,
    }));

    const launchInterceptor = (x: number, y: number) => {
      if (ended || ammo <= 0 || y > VH - 118) return;
      soundEngine.unlock();
      ammo -= 1;
      const from = x < VW * 0.5 ? towers[0] : towers[1];
      const dist = Math.hypot(x - from.x, y - from.y);
      const dur = Math.max(0.14, Math.min(0.45, dist / 980));
      shots.push({ x: from.x, y: from.y, sx: from.x, sy: from.y, tx: x, ty: y, t: 0, dur });
      soundEngine.bowRelease();
    };

    const onDown = (e: PointerEvent) => {
      const p = getPt(canvas, e.clientX, e.clientY);
      launchInterceptor(p.x, p.y);
    };
    canvas.addEventListener('pointerdown', onDown);

    let raf = 0, last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      time += dt;
      if (!ended) {
        ammoTimer += dt;
        if (ammoTimer >= (bp.isBonus ? 0.58 : 0.78)) { ammoTimer = 0; ammo = Math.min(12, ammo + 1); }

        spawnTimer -= dt;
        if (spawnTimer <= 0 && spawned < targetIntercepts + (bp.isBoss ? 3 : 0)) {
          spawned++;
          const aliveDomes = domes.filter((d) => d.alive);
          const target = aliveDomes.length ? aliveDomes[Math.floor(Math.random() * aliveDomes.length)] : domes[0];
          const sx = 36 + Math.random() * (VW - 72);
          const isBossM = bp.isBoss && spawned % 4 === 0;
          const spd = (isBossM ? 88 : 118 + Math.random() * 58) * df.speed * 0.65 * bp.speedMult;
          const ang = Math.atan2(target.y - (-20), target.x - sx);
          enemies.push({
            x: sx, y: -20,
            vx: Math.cos(ang) * spd + bp.wind * 22,
            vy: Math.sin(ang) * spd,
            tx: target.x,
            boss: isBossM,
            r: isBossM ? 15 : 8,
            hp: isBossM ? 2 : 1,
            split: bp.level >= 5 && !isBossM && spawned % 5 === 0,
          });
          spawnTimer = Math.max(0.42, (1.15 - (bp.patternId % 4) * 0.08) / Math.min(1.6, bp.speedMult));
        }

        for (let i = shots.length - 1; i >= 0; i--) {
          const s = shots[i];
          s.t += dt;
          const u = Math.min(1, s.t / s.dur);
          s.x = s.sx + (s.tx - s.sx) * u;
          s.y = s.sy + (s.ty - s.sy) * u;
          if (u >= 1) {
            shots.splice(i, 1);
            blasts.push({ x: s.tx, y: s.ty, r: 8, maxR: bp.isBonus ? 68 : 58, life: 0.48, maxLife: 0.48, color: bp.palette.accent });
            fx.ring(s.tx, s.ty, 64, bp.palette.secondary);
            fx.burst(s.tx, s.ty, bp.palette.accent, 14, 180, 40);
            soundEngine.explosion();
          }
        }

        for (let i = blasts.length - 1; i >= 0; i--) {
          const b = blasts[i];
          b.life -= dt;
          b.r = b.maxR * Math.sin((1 - Math.max(0, b.life) / b.maxLife) * Math.PI);
          for (let j = enemies.length - 1; j >= 0; j--) {
            const em = enemies[j];
            if (Math.hypot(em.x - b.x, em.y - b.y) <= b.r + em.r) {
              em.hp -= 1;
              if (em.hp <= 0) {
                if (em.split) {
                  for (const dv of [-36, 36]) {
                    enemies.push({ x: em.x, y: em.y, vx: dv, vy: em.vy * 1.12, tx: em.tx, boss: false, r: 7, hp: 1 });
                  }
                }
                fx.burst(em.x, em.y, em.boss ? '#FACC15' : '#FB7185', 16, 210, 90);
                fx.text(em.x, em.y - 10, em.boss ? '+50' : '+20', '#FEF08A', em.boss ? 22 : 16);
                blasts.push({ x: em.x, y: em.y, r: 6, maxR: 46, life: 0.34, maxLife: 0.34, color: '#38BDF8' });
                score += Math.round((em.boss ? 50 : 20) * (bp.isBonus ? 2 : 1));
                intercepted++;
                scRef.current(score);
                enemies.splice(j, 1);
                soundEngine.pinCrash();
              } else {
                fx.burst(em.x, em.y, '#FFF', 6, 120, 40);
              }
            }
          }
          if (b.life <= 0) blasts.splice(i, 1);
        }

        for (let i = enemies.length - 1; i >= 0; i--) {
          const em = enemies[i];
          em.x += em.vx * dt;
          em.y += em.vy * dt;
          if (em.x < 24) { em.x = 24; em.vx = Math.abs(em.vx); }
          if (em.x > VW - 24) { em.x = VW - 24; em.vx = -Math.abs(em.vx); }
          if (em.y >= VH - 78) {
            fx.kickShake(9);
            fx.burst(em.x, VH - 78, '#EF4444', 20, 220, 120);
            soundEngine.explosion();
            let hitDome = domes.reduce((best, d) => (!best || Math.abs(d.x - em.x) < Math.abs(best.x - em.x) ? d : best), domes[0]);
            if (hitDome && hitDome.alive && Math.abs(hitDome.x - em.x) < 62) {
              hitDome.shield -= 1;
              if (hitDome.shield <= 0) hitDome.alive = false;
            }
            enemies.splice(i, 1);
          }
        }

        const aliveCount = domes.filter((d) => d.alive).length;
        if (aliveCount === 0) {
          ended = true; soundEngine.gameOver();
          finRef.current({ won: false, score, subtitle: `سقطت القباب — اعترضت ${intercepted} صاروخاً` });
        } else if (intercepted >= targetIntercepts && enemies.length === 0) {
          ended = true; soundEngine.levelUp();
          finRef.current({ won: true, score: score + aliveCount * 100, subtitle: `دفاع أسطوري! بقيت ${aliveCount} قباب سليمة` });
        } else if (spawned >= targetIntercepts + (bp.isBoss ? 3 : 0) && enemies.length === 0) {
          ended = true; soundEngine.levelUp();
          finRef.current({ won: true, score: score + aliveCount * 80, subtitle: `اكتملت المرحلة ${level}!` });
        }
      }

      fx.step(dt);
      const shk = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shk.x, shk.y);
      drawStageBackdrop(ctx, VW, VH, bp, time, { stars: true, grid: true });

      // Skyline silhouette
      ctx.fillStyle = '#07101A';
      for (const b of skyline) ctx.fillRect(b.x, VH - 58 - b.h, b.w, b.h + 20);
      // Ground slab
      ctx.fillStyle = bp.palette.surface;
      ctx.fillRect(10, VH - 66, VW - 20, 56);
      ctx.strokeStyle = `${bp.palette.accent}66`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(10, VH - 66); ctx.lineTo(VW - 10, VH - 66); ctx.stroke();

      // City Domes
      for (const d of domes) {
        if (!d.alive) {
          ctx.fillStyle = 'rgba(239,68,68,0.28)';
          ctx.beginPath(); ctx.arc(d.x, d.y + 8, 16, Math.PI, 0); ctx.fill();
          continue;
        }
        drawBloomOrb(ctx, d.x, d.y, 44, d.shield > 1 ? '#FACC15' : '#38BDF8', 0.28);
        const dg = ctx.createRadialGradient(d.x - 8, d.y - 10, 4, d.x, d.y, 26);
        dg.addColorStop(0, '#FFFFFF');
        dg.addColorStop(0.5, d.shield > 1 ? '#F59E0B' : '#38BDF8');
        dg.addColorStop(1, '#0F172A');
        ctx.fillStyle = dg;
        ctx.beginPath(); ctx.arc(d.x, d.y + 12, 24, Math.PI, 0); ctx.fill();
      }
      // Launcher towers
      for (const tw of towers) {
        ctx.fillStyle = bp.palette.accent;
        ctx.fillRect(tw.x - 10, tw.y, 20, 30);
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath(); ctx.arc(tw.x, tw.y, 6, 0, Math.PI * 2); ctx.fill();
      }

      // Enemy trails + warheads
      for (const em of enemies) {
        ctx.strokeStyle = em.boss ? '#FACC15' : '#FB7185';
        ctx.lineWidth = em.boss ? 3 : 2;
        ctx.beginPath(); ctx.moveTo(em.x - em.vx * 0.25, em.y - em.vy * 0.25); ctx.lineTo(em.x, em.y); ctx.stroke();
        drawBloomOrb(ctx, em.x, em.y, em.boss ? 28 : 16, em.boss ? '#FACC15' : '#EF4444', 0.45);
        drawGlossySphere(ctx, em.x, em.y, em.r, em.boss ? '#F59E0B' : '#EF4444');
      }
      // Interceptor shots
      for (const s of shots) {
        ctx.strokeStyle = bp.palette.secondary;
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(s.sx, s.sy); ctx.lineTo(s.x, s.y); ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath(); ctx.arc(s.x, s.y, 4, 0, Math.PI * 2); ctx.fill();
      }
      // Blasts
      for (const b of blasts) {
        const a = Math.max(0, b.life / b.maxLife);
        drawBloomOrb(ctx, b.x, b.y, b.r * 1.4, b.color, a * 0.72);
        ctx.strokeStyle = `rgba(255,255,255,${a})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.stroke();
      }

      fx.render(ctx);
      drawStageBadge(ctx, VW * 0.5, 34, bp);

      // Top HUD
      ctx.font = '800 13px "Cairo", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#F4EFE6';
      ctx.fillText(`صواريخ: ${ammo} · معترَضة: ${intercepted}/${targetIntercepts}`, VW * 0.5, VH - 28);
      drawSpotlightVignette(ctx, VW, VH, 0.28);
      ctx.restore();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); canvas.removeEventListener('pointerdown', onDown); };
  }, [resetSignal, difficulty, level, game.id]);

  return <div className="relative h-full w-full overflow-hidden"><canvas ref={ref} className="block h-full w-full touch-none" /></div>;
};

// =========================================================================
// #74 — فارس الرمح والدرع (joustKnightDuel)
// =========================================================================
const JoustKnightDuelGame: React.FC<GameRuntimeProps> = ({ game, resetSignal, difficulty, level = 1, onScoreChange, onFinish }) => {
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

    let rounds = 0, wins = 0, losses = 0, score = 0;
    const goalWins = bp.isBoss ? 4 : 3;
    let aimY = 0; // -1 high, 0 mid, 1 low
    let enemyWeakY = 0;
    let progress = 0; // 0..1 charge
    let charging = true;
    let clashTimer = 0;
    let time = 0;
    let ended = false;

    const newPass = () => {
      progress = 0; charging = true; clashTimer = 0;
      enemyWeakY = [-0.7, 0, 0.7][Math.floor(Math.random() * 3)];
    };
    newPass();

    const onMove = (e: PointerEvent) => {
      const p = getPt(canvas, e.clientX, e.clientY);
      aimY = Math.max(-0.9, Math.min(0.9, (p.y - VH * 0.52) / 145));
    };
    const onDown = (e: PointerEvent) => {
      soundEngine.unlock();
      const p = getPt(canvas, e.clientX, e.clientY);
      aimY = Math.max(-0.9, Math.min(0.9, (p.y - VH * 0.52) / 145));
      if (charging && progress > 0.55) {
        progress = 0.99; // instant strike boost
      }
    };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);

    let raf = 0, last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      time += dt;
      if (!ended) {
        if (charging) {
          progress += dt * (0.42 * bp.speedMult * (0.9 + df.speed * 0.14));
          // Enemy weak point drifts in higher patternIds
          if (bp.patternId >= 4) enemyWeakY += Math.sin(time * (2.2 + bp.patternId * 0.25)) * dt * 0.85;
          enemyWeakY = Math.max(-0.8, Math.min(0.8, enemyWeakY));

          if (progress >= 1) {
            charging = false; clashTimer = 1.05; rounds++;
            const err = Math.abs(aimY - enemyWeakY);
            if (err <= (bp.isBoss ? 0.34 : 0.42)) {
              wins++;
              const pts = err < 0.16 ? 120 : 80;
              score += pts;
              scRef.current(score);
              fx.kickShake(12);
              fx.burst(VW * 0.5, VH * 0.52 + enemyWeakY * 110, '#FACC15', 26, 280, 180);
              fx.text(VW * 0.5, VH * 0.36, err < 0.16 ? 'ضربة قاضية! +120' : 'إصابة دقيقة! +80', '#FDE047', 24);
              soundEngine.pinCrash();
            } else {
              losses++;
              fx.kickShake(10);
              fx.burst(VW * 0.5, VH * 0.52, '#EF4444', 18, 220, 160);
              fx.text(VW * 0.5, VH * 0.36, 'تفاداها الخصم!', '#FCA5A5', 22);
              soundEngine.kickThud();
            }
          }
        } else {
          clashTimer -= dt;
          if (clashTimer <= 0) {
            if (wins >= goalWins) {
              ended = true; soundEngine.levelUp();
              finRef.current({ won: true, score: score + 100, subtitle: `بطل الفرسان! ${wins} - ${losses}` });
            } else if (losses >= 3) {
              ended = true; soundEngine.gameOver();
              finRef.current({ won: false, score, subtitle: `سقط الدرع — ${wins} - ${losses}` });
            } else newPass();
          }
        }
      }

      fx.step(dt);
      const shk = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shk.x, shk.y);
      drawStageBackdrop(ctx, VW, VH, bp, time, { stars: false });

      // Tournament banners
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 === 0 ? bp.palette.accent : bp.palette.secondary;
        ctx.fillRect(42 + i * 82, 74, 24, 92);
      }
      // Sand track
      ctx.fillStyle = bp.palette.surface;
      ctx.fillRect(10, VH * 0.62, VW - 20, VH * 0.38);
      ctx.strokeStyle = bp.palette.accent;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(10, VH * 0.62); ctx.lineTo(VW - 10, VH * 0.62); ctx.stroke();

      // Dust lines
      const px = 42 + progress * (VW * 0.44 - 66);
      const ex = VW - 42 - progress * (VW * 0.44 - 66);
      const baseY = VH * 0.56;

      // Player Knight (left)
      const pBob = Math.sin(time * 18) * 4;
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath(); ctx.roundRect(px - 26, baseY - 38 + pBob, 52, 54, 14); ctx.fill();
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath(); ctx.arc(px + 2, baseY - 56 + pBob, 18, 0, Math.PI * 2); ctx.fill();
      // Player lance aiming to aimY
      const tipY = VH * 0.52 + aimY * 145;
      ctx.strokeStyle = '#F8FAFC'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(px + 10, baseY - 18 + pBob); ctx.lineTo(px + 160, tipY); ctx.stroke();
      drawBloomOrb(ctx, px + 160, tipY, 20, '#38BDF8', 0.65);

      // Enemy Knight (right)
      const eBob = Math.sin(time * 18 + 1) * 4;
      ctx.fillStyle = bp.isBoss ? '#B91C1C' : '#E05A47';
      ctx.beginPath(); ctx.roundRect(ex - 26, baseY - 38 + eBob, 52, 54, 14); ctx.fill();
      ctx.fillStyle = '#CBD5E1';
      ctx.beginPath(); ctx.arc(ex - 2, baseY - 56 + eBob, 18, 0, Math.PI * 2); ctx.fill();
      // Enemy weak target glow
      const wy = VH * 0.52 + enemyWeakY * 145;
      drawBloomOrb(ctx, ex - 22, wy, 36, '#FACC15', 0.65);
      ctx.strokeStyle = '#FDE047'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(ex - 22, wy, 20, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath(); ctx.arc(ex - 22, wy, 8, 0, Math.PI * 2); ctx.fill();

      // Aim guide line on right rail
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.fillRect(VW * 0.5 - 3, VH * 0.52 - 145, 6, 290);
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath(); ctx.arc(VW * 0.5, tipY, 9, 0, Math.PI * 2); ctx.fill();

      fx.render(ctx);
      drawStageBadge(ctx, VW * 0.5, 34, bp);
      ctx.font = '800 18px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#F4EFE6';
      ctx.fillText(`أنت ${wins}  —  ${losses} الخصم (الهدف ${goalWins})`, VW * 0.5, VH - 36);
      drawSpotlightVignette(ctx, VW, VH, 0.25);
      ctx.restore();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); canvas.removeEventListener('pointermove', onMove); canvas.removeEventListener('pointerdown', onDown); };
  }, [resetSignal, difficulty, level, game.id]);

  return <div className="relative h-full w-full overflow-hidden"><canvas ref={ref} className="block h-full w-full touch-none" /></div>;
};

// =========================================================================
// #80 — أخطبوط الأعماق المضيئة (krakenTentacle)
// =========================================================================
const KrakenTentacleGame: React.FC<GameRuntimeProps> = ({ game, resetSignal, difficulty, level = 1, onScoreChange, onFinish }) => {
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

    const cx = VW * 0.5, cy = VH * 0.54;
    type Target = { x: number; y: number; vx: number; vy: number; r: number; kind: 'sub' | 'pearl' | 'mine'; hp: number };
    type Whip = { tx: number; ty: number; life: number };
    const targets: Target[] = [];
    const whips: Whip[] = [];
    let hp = bp.isBonus ? 5 : 4;
    let score = 0, killed = 0, goal = bp.targetCount;
    let spawnT = 0.5, time = 0, ended = false;

    const onDown = (e: PointerEvent) => {
      if (ended) return;
      soundEngine.unlock();
      const p = getPt(canvas, e.clientX, e.clientY);
      whips.push({ tx: p.x, ty: p.y, life: 0.22 });
      let hitAny = false;
      for (let i = targets.length - 1; i >= 0; i--) {
        const t = targets[i];
        if (Math.hypot(t.x - p.x, t.y - p.y) <= t.r + 34) {
          hitAny = true;
          if (t.kind === 'mine') {
            hp -= 1; fx.kickShake(10); fx.burst(t.x, t.y, '#EF4444', 18, 220, 60); soundEngine.explosion();
            targets.splice(i, 1);
          } else {
            t.hp -= 1;
            if (t.hp <= 0) {
              const pts = t.kind === 'pearl' ? 60 : 25;
              score += pts; killed++; scRef.current(score);
              fx.burst(t.x, t.y, t.kind === 'pearl' ? '#FACC15' : '#22D3EE', 16, 190, 20);
              fx.text(t.x, t.y - 12, `+${pts}`, '#FDE047', 18);
              soundEngine.catchBall(2, killed);
              targets.splice(i, 1);
            }
          }
        }
      }
      if (!hitAny) soundEngine.woodTap();
    };
    canvas.addEventListener('pointerdown', onDown);

    let raf = 0, last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      time += dt;
      if (!ended) {
        spawnT -= dt;
        if (spawnT <= 0) {
          const ang = Math.random() * Math.PI * 2;
          const sx = cx + Math.cos(ang) * 330;
          const sy = cy + Math.sin(ang) * 390;
          const r = Math.random();
          const kind: Target['kind'] = r < 0.2 ? 'pearl' : r < 0.34 ? 'mine' : 'sub';
          const spd = (kind === 'sub' ? 92 : 76) * df.speed * 0.65 * bp.speedMult;
          const dir = Math.atan2(cy - sy, cx - sx);
          targets.push({ x: sx, y: sy, vx: Math.cos(dir) * spd, vy: Math.sin(dir) * spd, r: kind === 'pearl' ? 18 : 21, kind, hp: bp.isBoss && kind === 'sub' ? 2 : 1 });
          spawnT = Math.max(0.45, 1.05 / Math.min(1.7, bp.speedMult));
        }

        for (let i = whips.length - 1; i >= 0; i--) { whips[i].life -= dt; if (whips[i].life <= 0) whips.splice(i, 1); }
        for (let i = targets.length - 1; i >= 0; i--) {
          const t = targets[i];
          t.x += t.vx * dt; t.y += t.vy * dt;
          if (Math.hypot(t.x - cx, t.y - cy) <= 46) {
            if (t.kind === 'sub') {
              hp -= 1; fx.kickShake(9); soundEngine.explosion(); fx.burst(t.x, t.y, '#EF4444', 18, 220, 40);
            } else if (t.kind === 'pearl') {
              score += 30; scRef.current(score); fx.burst(t.x, t.y, '#FDE047', 12, 160, 10); soundEngine.gate(true);
            }
            targets.splice(i, 1);
          }
        }
        if (hp <= 0) {
          ended = true; soundEngine.gameOver();
          finRef.current({ won: false, score, subtitle: `نفدت القلوب — اصطدت ${killed} هدفاً` });
        } else if (killed >= goal) {
          ended = true; soundEngine.levelUp();
          finRef.current({ won: true, score: score + hp * 50, subtitle: `سيد الأعماق! اكتملت المرحلة ${level}` });
        }
      }

      fx.step(dt);
      const shk = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shk.x, shk.y);
      drawStageBackdrop(ctx, VW, VH, bp, time, { stars: false });

      // Underwater light rays
      for (let i = 0; i < 4; i++) {
        const rx = 80 + i * 120 + Math.sin(time + i) * 20;
        const rg = ctx.createLinearGradient(rx, 0, rx - 40, VH);
        rg.addColorStop(0, `${bp.palette.secondary}26`); rg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = rg;
        ctx.beginPath(); ctx.moveTo(rx - 28, 0); ctx.lineTo(rx + 28, 0); ctx.lineTo(rx + 70, VH); ctx.lineTo(rx - 70, VH); ctx.fill();
      }
      // Ambient idle tentacles
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.sin(time * 1.4 + i) * 0.12;
        ctx.strokeStyle = bp.palette.accent; ctx.lineWidth = 10; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(cx, cy);
        ctx.quadraticCurveTo(cx + Math.cos(a + 0.3) * 58, cy + Math.sin(a + 0.3) * 58, cx + Math.cos(a) * 86, cy + Math.sin(a) * 86);
        ctx.stroke();
      }
      // Active whip strikes
      for (const w of whips) {
        const a = w.life / 0.22;
        ctx.strokeStyle = `rgba(253,224,71,${a})`; ctx.lineWidth = 14 * a + 4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(w.tx, w.ty); ctx.stroke();
        drawBloomOrb(ctx, w.tx, w.ty, 36, '#FACC15', a * 0.7);
      }
      // Kraken body
      drawBloomOrb(ctx, cx, cy, 78, bp.palette.accent, 0.35);
      drawGlossySphere(ctx, cx, cy, 42, bp.palette.accent);
      ctx.fillStyle = '#0B161E';
      ctx.beginPath(); ctx.arc(cx - 12, cy - 4, 6, 0, Math.PI * 2); ctx.arc(cx + 12, cy - 4, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath(); ctx.arc(cx - 12, cy - 4, 2.5, 0, Math.PI * 2); ctx.arc(cx + 12, cy - 4, 2.5, 0, Math.PI * 2); ctx.fill();

      for (const t of targets) {
        if (t.kind === 'pearl') drawGlossySphere(ctx, t.x, t.y, t.r, '#FACC15');
        else if (t.kind === 'mine') { drawGlossySphere(ctx, t.x, t.y, t.r, '#EF4444'); ctx.fillStyle = '#FFF'; ctx.font = '800 14px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('!', t.x, t.y + 5); }
        else { drawGlossySphere(ctx, t.x, t.y, t.r, '#38BDF8'); if (t.hp > 1) { ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(t.x, t.y, t.r + 4, 0, Math.PI * 2); ctx.stroke(); } }
      }

      fx.render(ctx);
      drawStageBadge(ctx, VW * 0.5, 34, bp);
      ctx.font = '800 14px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#F4EFE6';
      ctx.fillText(`القلوب: ${'♥'.repeat(Math.max(0, hp))} · الأهداف: ${killed}/${goal}`, VW * 0.5, VH - 28);
      drawSpotlightVignette(ctx, VW, VH, 0.3);
      ctx.restore();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); canvas.removeEventListener('pointerdown', onDown); };
  }, [resetSignal, difficulty, level, game.id]);

  return <div className="relative h-full w-full overflow-hidden"><canvas ref={ref} className="block h-full w-full touch-none" /></div>;
};

// =========================================================================
// #83 — بوابة الأبعاد القتالية (portalStrike)
// =========================================================================
const PortalStrikeGame: React.FC<GameRuntimeProps> = ({ game, resetSignal, difficulty, level = 1, onScoreChange, onFinish }) => {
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

    const pL = { x: 24, y: 170 + (bp.patternId % 4) * 50, h: 120 };
    const pR = { x: VW - 24, y: 190 + ((bp.patternId + 2) % 4) * 45, h: 120 };
    let px = VW * 0.5, aimAng = -Math.PI * 0.5;
    type Shot = { x: number; y: number; vx: number; vy: number; warped: boolean; life: number };
    type Drone = { x: number; y: number; vx: number; r: number; hp: number; shieldBottom: boolean };
    const shots: Shot[] = [];
    const drones: Drone[] = [];
    let score = 0, killed = 0, goal = Math.max(6, Math.min(20, bp.targetCount));
    let fireCd = 0, time = 0, ended = false;

    const spawnWave = () => {
      const count = Math.min(6, 2 + (bp.patternId % 3) + Math.floor(level / 80));
      for (let i = 0; i < count; i++) {
        drones.push({
          x: 80 + rng() * (VW - 160),
          y: 115 + i * 56,
          vx: (i % 2 === 0 ? 1 : -1) * (65 + rng() * 55) * bp.speedMult * 0.72 * df.speed * 0.85,
          r: 20,
          hp: bp.isBoss && i === 0 ? 3 : 1,
          shieldBottom: i % 2 === 0,
        });
      }
    };
    spawnWave();

    const onMove = (e: PointerEvent) => {
      const p = getPt(canvas, e.clientX, e.clientY);
      aimAng = Math.atan2(p.y - (VH - 108), p.x - px);
      if (aimAng > -0.15) aimAng = -0.15;
      if (aimAng < -Math.PI + 0.15) aimAng = -Math.PI + 0.15;
    };
    const onDown = (e: PointerEvent) => {
      soundEngine.unlock();
      onMove(e);
      if (!ended && fireCd <= 0) {
        fireCd = 0.24;
        shots.push({ x: px, y: VH - 108, vx: Math.cos(aimAng) * 620, vy: Math.sin(aimAng) * 620, warped: false, life: 2.2 });
        soundEngine.bowRelease();
      }
    };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);

    let raf = 0, last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      time += dt;
      if (!ended) {
        fireCd = Math.max(0, fireCd - dt);
        pL.y = 220 + Math.sin(time * 0.9 * bp.speedMult) * 105;
        pR.y = 220 - Math.sin(time * 0.9 * bp.speedMult) * 105;

        for (const d of drones) {
          d.x += d.vx * dt;
          if (d.x < 68) { d.x = 68; d.vx = Math.abs(d.vx); }
          if (d.x > VW - 68) { d.x = VW - 68; d.vx = -Math.abs(d.vx); }
        }
        for (let i = shots.length - 1; i >= 0; i--) {
          const s = shots[i];
          s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt;
          // Portal warping!
          if (!s.warped && s.x <= pL.x + 12 && Math.abs(s.y - pL.y) <= pL.h * 0.52) {
            s.x = pR.x - 16; s.y = pR.y + (s.y - pL.y) * 0.6; s.vx = -Math.abs(s.vx); s.warped = true;
            fx.ring(pL.x, pL.y, 38, '#F97316'); fx.ring(pR.x, pR.y, 38, '#38BDF8'); soundEngine.gate(true);
          } else if (!s.warped && s.x >= pR.x - 12 && Math.abs(s.y - pR.y) <= pR.h * 0.52) {
            s.x = pL.x + 16; s.y = pL.y + (s.y - pR.y) * 0.6; s.vx = Math.abs(s.vx); s.warped = true;
            fx.ring(pR.x, pR.y, 38, '#38BDF8'); fx.ring(pL.x, pL.y, 38, '#F97316'); soundEngine.gate(true);
          } else if (s.x < 18 || s.x > VW - 18) { s.vx = -s.vx; s.x = Math.max(18, Math.min(VW - 18, s.x)); }
          if (s.y < 18) { s.vy = -s.vy; s.y = 18; }
          if (s.y > VH - 18 || s.life <= 0) { shots.splice(i, 1); continue; }

          for (let j = drones.length - 1; j >= 0; j--) {
            const d = drones[j];
            if (Math.hypot(s.x - d.x, s.y - d.y) <= d.r + 6) {
              if (d.shieldBottom && !s.warped && s.vy < 0 && s.y > d.y + 2) {
                s.vy = Math.abs(s.vy); fx.burst(s.x, s.y, '#94A3B8', 6, 120, 40); soundEngine.clink(0.75);
              } else {
                d.hp -= 1; shots.splice(i, 1);
                if (d.hp <= 0) {
                  const pts = s.warped ? 60 : 30;
                  score += pts; killed++; scRef.current(score);
                  fx.burst(d.x, d.y, s.warped ? '#38BDF8' : '#FACC15', 16, 200, 60);
                  fx.text(d.x, d.y - 10, s.warped ? 'بوابة! +60' : '+30', '#38BDF8', 18);
                  soundEngine.explosion(); drones.splice(j, 1);
                } else { soundEngine.kickThud(); }
                break;
              }
            }
          }
        }
        if (drones.length === 0) {
          if (killed >= goal) {
            ended = true; soundEngine.levelUp();
            finRef.current({ won: true, score: score + 100, subtitle: `عبقري البوابات! دمرت ${killed} هدفاً` });
          } else spawnWave();
        }
      }

      fx.step(dt);
      drawArenaFrame(ctx, vp, VW, VH);
      drawStageBackdrop(ctx, VW, VH, bp, time, { grid: true });

      // Twin portals
      ctx.strokeStyle = '#F97316'; ctx.lineWidth = 10; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(pL.x, pL.y - pL.h * 0.5); ctx.lineTo(pL.x, pL.y + pL.h * 0.5); ctx.stroke();
      drawBloomOrb(ctx, pL.x, pL.y, 60, '#F97316', 0.35);
      ctx.strokeStyle = '#38BDF8';
      ctx.beginPath(); ctx.moveTo(pR.x, pR.y - pR.h * 0.5); ctx.lineTo(pR.x, pR.y + pR.h * 0.5); ctx.stroke();
      drawBloomOrb(ctx, pR.x, pR.y, 60, '#38BDF8', 0.35);

      for (const d of drones) {
        drawGlossySphere(ctx, d.x, d.y, d.r, d.hp > 1 ? '#F59E0B' : '#A855F7');
        if (d.shieldBottom) {
          ctx.strokeStyle = '#94A3B8'; ctx.lineWidth = 6;
          ctx.beginPath(); ctx.arc(d.x, d.y, d.r + 5, 0.2, Math.PI - 0.2); ctx.stroke();
        }
      }
      // Turret
      ctx.strokeStyle = bp.palette.accent; ctx.lineWidth = 8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(px, VH - 108); ctx.lineTo(px + Math.cos(aimAng) * 44, VH - 108 + Math.sin(aimAng) * 44); ctx.stroke();
      drawGlossySphere(ctx, px, VH - 108, 22, bp.palette.accent);
      // Aim dotted line
      ctx.setLineDash([6, 8]); ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(px + Math.cos(aimAng) * 48, VH - 108 + Math.sin(aimAng) * 48);
      ctx.lineTo(px + Math.cos(aimAng) * 210, VH - 108 + Math.sin(aimAng) * 210); ctx.stroke(); ctx.setLineDash([]);

      for (const s of shots) { drawBloomOrb(ctx, s.x, s.y, 18, s.warped ? '#38BDF8' : '#FACC15', 0.7); drawGlossySphere(ctx, s.x, s.y, 6, s.warped ? '#38BDF8' : '#FFF'); }
      fx.render(ctx);
      drawStageBadge(ctx, VW * 0.5, 34, bp);
      ctx.font = '800 13px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#F4EFE6';
      ctx.fillText(`صوّب عبر البوابات لاختراق الدروع · ${killed}/${goal}`, VW * 0.5, VH - 32);
      ctx.restore();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); canvas.removeEventListener('pointermove', onMove); canvas.removeEventListener('pointerdown', onDown); };
  }, [resetSignal, difficulty, level, game.id]);

  return <div className="relative h-full w-full overflow-hidden"><canvas ref={ref} className="block h-full w-full touch-none" /></div>;
};

// =========================================================================
// #86 — مدمر الحصن الحلزوني (helixDestroyer)
// =========================================================================
const HelixDestroyerGame: React.FC<GameRuntimeProps> = ({ game, resetSignal, difficulty, level = 1, onScoreChange, onFinish }) => {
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

    const rings = Math.min(28, Math.max(10, 10 + Math.floor(bp.targetCount * 0.55)));
    type Ring = { y: number; broken: boolean; rotSpeed: number; phase: number; gapStart: number; gapSize: number; hazStart: number; hazSize: number };
    const towers: Ring[] = Array.from({ length: rings }, (_, i) => ({
      y: 230 + i * 74,
      broken: false,
      rotSpeed: (i % 2 === 0 ? 1 : -1) * (0.9 + rng() * 0.9) * bp.speedMult * 0.78 * (0.85 + df.speed * 0.14),
      phase: rng() * Math.PI * 2,
      gapStart: rng() * Math.PI * 2,
      gapSize: 1.05 - Math.min(0.32, (level - 1) * 0.001),
      hazStart: Math.PI + rng() * 0.5,
      hazSize: bp.isBoss ? 1.25 : 0.9,
    }));
    let pressing = false, ballY = 175, camY = 0, score = 0, smashed = 0, time = 0, ended = false;
    const normAng = (a: number) => ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);

    const onDown = () => { soundEngine.unlock(); pressing = true; };
    const onUp = () => { pressing = false; };
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);

    let raf = 0, last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      time += dt;
      if (!ended) {
        for (const r of towers) if (!r.broken) r.phase += r.rotSpeed * dt;
        const nextIdx = towers.findIndex((r) => !r.broken);
        if (nextIdx === -1) {
          ended = true; soundEngine.levelUp();
          finRef.current({ won: true, score: score + 150, subtitle: `حطّمت البرج الحلزوني بالكامل!` });
        } else {
          const cur = towers[nextIdx];
          if (pressing) {
            ballY += 440 * dt;
            if (ballY >= cur.y - 18) {
              const hitA = normAng(Math.PI * 0.5 - cur.phase);
              const inHaz = normAng(hitA - cur.hazStart) < cur.hazSize;
              if (inHaz) {
                ended = true; fx.kickShake(14); fx.burst(VW * 0.5, ballY - camY, '#EF4444', 28, 260, 160);
                soundEngine.gameOver();
                finRef.current({ won: false, score, subtitle: `اصطدمت بالحلقة الحمراء — حطّمت ${smashed}/${rings}` });
              } else {
                cur.broken = true; smashed++; score += 30 + smashed * 2; scRef.current(score);
                fx.kickShake(4); fx.burst(VW * 0.5, cur.y - camY, bp.palette.accent, 14, 240, 140);
                soundEngine.pinCrash();
              }
            }
          } else {
            const targetBounce = cur.y - 28 - Math.abs(Math.sin(time * 7.2)) * 46;
            ballY += (targetBounce - ballY) * Math.min(1, dt * 12);
          }
          camY += (Math.max(0, ballY - 220) - camY) * Math.min(1, dt * 10);
        }
      }

      fx.step(dt);
      const shk = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shk.x, shk.y);
      drawStageBackdrop(ctx, VW, VH, bp, time, { stars: true });

      // Central column
      ctx.fillStyle = 'rgba(15,23,42,0.85)';
      ctx.fillRect(VW * 0.5 - 32, 10, 64, VH - 20);
      // Draw visible tower rings
      for (let i = towers.length - 1; i >= 0; i--) {
        const r = towers[i];
        if (r.broken) continue;
        const sy = r.y - camY;
        if (sy < -40 || sy > VH + 40) continue;
        const rx = 148, ry = 36;
        // Safe emerald/gold base ring
        ctx.strokeStyle = bp.palette.accent;
        ctx.lineWidth = 22;
        ctx.beginPath(); ctx.ellipse(VW * 0.5, sy, rx, ry, 0, r.phase, r.phase + Math.PI * 2); ctx.stroke();
        // Crimson hazard arc
        ctx.strokeStyle = '#EF4444';
        ctx.lineWidth = 24;
        ctx.beginPath(); ctx.ellipse(VW * 0.5, sy, rx, ry, 0, r.phase + r.hazStart, r.phase + r.hazStart + r.hazSize); ctx.stroke();
        // Highlight inner rim
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(VW * 0.5, sy - 6, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
      }
      // Ball
      const by = ballY - camY;
      drawBloomOrb(ctx, VW * 0.5, by, pressing ? 40 : 28, pressing ? '#F97316' : bp.palette.secondary, 0.72);
      drawGlossySphere(ctx, VW * 0.5, by, 18, pressing ? '#F59E0B' : '#38BDF8');

      fx.render(ctx);
      drawStageBadge(ctx, VW * 0.5, 34, bp);
      ctx.font = '800 14px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#F4EFE6';
      ctx.fillText(`اضغط مطولاً لتحطيم الحلقات · ${smashed}/${rings}`, VW * 0.5, VH - 28);
      ctx.restore();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); canvas.removeEventListener('pointerdown', onDown); window.removeEventListener('pointerup', onUp); };
  }, [resetSignal, difficulty, level, game.id]);

  return <div className="relative h-full w-full overflow-hidden"><canvas ref={ref} className="block h-full w-full touch-none" /></div>;
};

// =========================================================================
// #73 — رسّام المسارات السحري (neonPathDraw)
// =========================================================================
const NeonPathDrawGame: React.FC<GameRuntimeProps> = ({ game, resetSignal, difficulty, level = 1, onScoreChange, onFinish }) => {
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
    const fx = new JuiceFX();

    let orb = { x: 85 + rng() * 60, y: 120, vx: 60, vy: 0, r: 16 };
    const goal = { x: VW - 85 - rng() * 60, y: VH - 135 - rng() * 75, r: 34 };
    const stars = Array.from({ length: 3 }, (_, i) => ({
      x: 120 + i * 145 + (rng() - 0.5) * 40,
      y: 230 + i * 105 + (rng() - 0.5) * 45,
      got: false,
    }));
    const saws = Array.from({ length: Math.min(4, 1 + Math.floor(bp.obstacleCount / 6)) }, (_, i) => ({
      x: 150 + i * 110 + (rng() - 0.5) * 30,
      y: 310 + (rng() - 0.5) * 140,
      r: 22,
    }));
    const lines: Array<Array<{ x: number; y: number }>> = [];
    let drawing: Array<{ x: number; y: number }> | null = null;
    let started = false, score = 0, starsGot = 0, time = 0, ended = false;

    const onDown = (e: PointerEvent) => {
      if (ended) return; soundEngine.unlock();
      const p = getPt(canvas, e.clientX, e.clientY);
      drawing = [p]; lines.push(drawing);
      started = true;
    };
    const onMove = (e: PointerEvent) => {
      if (!drawing || ended) return;
      const p = getPt(canvas, e.clientX, e.clientY);
      const lastP = drawing[drawing.length - 1];
      if (Math.hypot(p.x - lastP.x, p.y - lastP.y) >= 12) drawing.push(p);
    };
    const onUp = () => { drawing = null; };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    let raf = 0, last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000); last = now;
      time += dt;
      if (!ended && started) {
        orb.vy += 420 * bp.gravityScale * dt;
        orb.vx += bp.wind * 18 * dt;
        orb.x += orb.vx * dt; orb.y += orb.vy * dt;
        if (orb.x < 28) { orb.x = 28; orb.vx = Math.abs(orb.vx) * 0.85; }
        if (orb.x > VW - 28) { orb.x = VW - 28; orb.vx = -Math.abs(orb.vx) * 0.85; }

        // Segment bounce collisions
        for (const poly of lines) {
          for (let i = 0; i < poly.length - 1; i++) {
            const a = poly[i], b = poly[i + 1];
            const dx = b.x - a.x, dy = b.y - a.y;
            const len2 = dx * dx + dy * dy || 1;
            const u = Math.max(0, Math.min(1, ((orb.x - a.x) * dx + (orb.y - a.y) * dy) / len2));
            const cx = a.x + dx * u, cy = a.y + dy * u;
            const ddx = orb.x - cx, ddy = orb.y - cy;
            const d = Math.hypot(ddx, ddy);
            if (d < orb.r + 5 && d > 0.001) {
              const nx = ddx / d, ny = ddy / d;
              orb.x = cx + nx * (orb.r + 5.5); orb.y = cy + ny * (orb.r + 5.5);
              const dot = orb.vx * nx + orb.vy * ny;
              if (dot < 0) {
                orb.vx -= 1.32 * dot * nx; orb.vy -= 1.32 * dot * ny;
                orb.vx += Math.sign(dx) * 8;
              }
            }
          }
        }
        for (const st of stars) {
          if (!st.got && Math.hypot(orb.x - st.x, orb.y - st.y) < orb.r + 22) {
            st.got = true; starsGot++; score += 50; scRef.current(score);
            fx.burst(st.x, st.y, '#FACC15', 14, 180, 40); soundEngine.catchBall(starsGot, starsGot);
          }
        }
        for (const sw of saws) {
          if (Math.hypot(orb.x - sw.x, orb.y - sw.y) < orb.r + sw.r - 2) {
            ended = true; soundEngine.gameOver(); fx.burst(orb.x, orb.y, '#EF4444', 22, 220, 120);
            finRef.current({ won: false, score, subtitle: 'اصطدمت بالمنشار الحديدي!' });
          }
        }
        if (Math.hypot(orb.x - goal.x, orb.y - goal.y) < orb.r + goal.r - 4) {
          ended = true; score += 100; scRef.current(score); soundEngine.levelUp();
          finRef.current({ won: true, score, subtitle: `وصول مثالي! جمعت ${starsGot}/3 نجوم` });
        } else if (orb.y > VH + 30) {
          ended = true; soundEngine.gameOver();
          finRef.current({ won: false, score, subtitle: 'سقطت الكرة خارج البوابة' });
        }
      }

      fx.step(dt);
      drawArenaFrame(ctx, vp, VW, VH);
      drawStageBackdrop(ctx, VW, VH, bp, time, { grid: true });

      // Goal portal
      drawBloomOrb(ctx, goal.x, goal.y, 56, '#34D399', 0.45);
      ctx.strokeStyle = '#34D399'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(goal.x, goal.y, goal.r, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#064E3B'; ctx.beginPath(); ctx.arc(goal.x, goal.y, goal.r - 8, 0, Math.PI * 2); ctx.fill();

      // Saws
      for (const sw of saws) {
        ctx.save(); ctx.translate(sw.x, sw.y); ctx.rotate(time * 5);
        ctx.fillStyle = '#EF4444'; ctx.beginPath(); ctx.arc(0, 0, sw.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#FCA5A5'; ctx.lineWidth = 4;
        for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 14); ctx.lineTo(Math.cos(a) * (sw.r + 6), Math.sin(a) * (sw.r + 6)); ctx.stroke(); }
        ctx.restore();
      }
      // Stars
      for (const st of stars) if (!st.got) {
        drawBloomOrb(ctx, st.x, st.y, 26, '#FACC15', 0.55);
        ctx.fillStyle = '#FDE047'; ctx.font = '800 26px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('★', st.x, st.y);
      }
      // Drawn energy bridges
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (const poly of lines) {
        if (poly.length < 2) continue;
        ctx.strokeStyle = bp.palette.accent; ctx.lineWidth = 9;
        ctx.beginPath(); ctx.moveTo(poly[0].x, poly[0].y);
        for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i].x, poly[i].y);
        ctx.stroke();
      }
      drawBloomOrb(ctx, orb.x, orb.y, 28, '#38BDF8', 0.65);
      drawGlossySphere(ctx, orb.x, orb.y, orb.r, '#38BDF8');

      fx.render(ctx);
      drawStageBadge(ctx, VW * 0.5, 34, bp);
      ctx.font = '800 13px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#F4EFE6';
      ctx.fillText(started ? `اجمع النجوم (${starsGot}/3) وأوصل الكرة للبوابة الخضراء` : 'ارسم خطاً ذهبياً بإصبعك لتوجيه الكرة نحو البوابة', VW * 0.5, VH - 28);
      ctx.restore();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); canvas.removeEventListener('pointerdown', onDown); canvas.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); };
  }, [resetSignal, difficulty, level, game.id]);

  return <div className="relative h-full w-full overflow-hidden"><canvas ref={ref} className="block h-full w-full touch-none" /></div>;
};

// =========================================================================
// #84 — أفعى الضوء ثلاثية الحواف (prismSerpent)
// =========================================================================
const PrismSerpentGame: React.FC<GameRuntimeProps> = ({ game, resetSignal, difficulty, level = 1, onScoreChange, onFinish }) => {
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

    let ang = -Math.PI * 0.5, steer = 0;
    const head = { x: VW * 0.5, y: VH * 0.58 };
    const trail: Array<{ x: number; y: number }> = Array.from({ length: 16 }, (_, i) => ({ x: head.x, y: head.y + i * 7 }));
    let length = 18;
    const goal = Math.max(6, Math.min(20, 6 + Math.floor(bp.targetCount * 0.45)));
    let eaten = 0, score = 0, time = 0, ended = false;
    let food = { x: VW * 0.5 + 80, y: VH * 0.36 };
    const spinBar = bp.level >= 2;
    const spawnFood = () => {
      const a = Math.random() * Math.PI * 2;
      const d = 55 + Math.random() * 145;
      food = { x: VW * 0.5 + Math.cos(a) * d, y: VH * 0.5 + Math.sin(a) * d };
    };
    spawnFood();

    const onDown = (e: PointerEvent) => {
      soundEngine.unlock();
      const p = getPt(canvas, e.clientX, e.clientY);
      steer = p.x < VW * 0.5 ? -1 : 1;
    };
    const onUp = () => { steer = 0; };
    const onKeyDown = (e: KeyboardEvent) => { if (e.key === 'ArrowLeft' || e.key === 'a') steer = -1; if (e.key === 'ArrowRight' || e.key === 'd') steer = 1; };
    const onKeyUp = () => { steer = 0; };
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let raf = 0, last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      time += dt;
      const cx = VW * 0.5, cy = VH * 0.5, arenaR = 225;
      if (!ended) {
        ang += steer * 3.4 * dt;
        const spd = (172 * bp.speedMult * 0.8 + df.speed * 18);
        head.x += Math.cos(ang) * spd * dt;
        head.y += Math.sin(ang) * spd * dt;
        trail.unshift({ x: head.x, y: head.y });
        while (trail.length > length) trail.pop();

        if (Math.hypot(head.x - food.x, head.y - food.y) < 26) {
          eaten++; score += 40; length += 6; scRef.current(score);
          fx.burst(food.x, food.y, '#FACC15', 16, 200, 30); soundEngine.catchBall(eaten, eaten);
          if (eaten >= goal) {
            ended = true; soundEngine.levelUp();
            finRef.current({ won: true, score: score + 100, subtitle: `أنهيت أفعى الضوء (${eaten}/${goal})!` });
          } else spawnFood();
        }
        // Arena circle wall
        if (Math.hypot(head.x - cx, head.y - cy) > arenaR - 10) {
          ended = true; soundEngine.gameOver(); fx.kickShake(12);
          finRef.current({ won: false, score, subtitle: `لمست الجدار المضيء (${eaten}/${goal})` });
        }
        // Rotating inner laser bar hazard
        if (spinBar) {
          const barA = time * (0.75 + (bp.patternId % 3) * 0.2) * (bp.patternId % 2 === 0 ? 1 : -1);
          const barLen = 78 + (bp.isBoss ? 24 : 0);
          const bx = Math.cos(barA) * barLen, by = Math.sin(barA) * barLen;
          const dx = head.x - cx, dy = head.y - cy;
          const t = Math.max(-1, Math.min(1, (dx * Math.cos(barA) + dy * Math.sin(barA)) / barLen));
          const px = t * bx, py = t * by;
          if (Math.hypot(dx - px, dy - py) < 14 && time > 1.2) {
            ended = true; soundEngine.gameOver(); fx.kickShake(12);
            finRef.current({ won: false, score, subtitle: `اصطدمت بشعاع الحلبة (${eaten}/${goal})` });
          }
        }
      }

      fx.step(dt);
      const shk = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shk.x, shk.y);
      drawStageBackdrop(ctx, VW, VH, bp, time, { grid: true });

      // Octagonal neon boundary
      ctx.strokeStyle = bp.palette.accent; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(cx, cy, arenaR, 0, Math.PI * 2); ctx.stroke();

      if (spinBar) {
        const barA = time * (0.75 + (bp.patternId % 3) * 0.2) * (bp.patternId % 2 === 0 ? 1 : -1);
        const barLen = 78 + (bp.isBoss ? 24 : 0);
        ctx.strokeStyle = '#EF4444'; ctx.lineWidth = 9; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(cx - Math.cos(barA) * barLen, cy - Math.sin(barA) * barLen);
        ctx.lineTo(cx + Math.cos(barA) * barLen, cy + Math.sin(barA) * barLen); ctx.stroke();
      }
      // Food
      drawBloomOrb(ctx, food.x, food.y, 28, '#FACC15', 0.65);
      drawGlossySphere(ctx, food.x, food.y, 12, '#FACC15');
      // Serpent ribbon
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.strokeStyle = bp.palette.secondary; ctx.lineWidth = 16;
      ctx.beginPath(); ctx.moveTo(trail[0].x, trail[0].y);
      for (let i = 1; i < trail.length; i++) ctx.lineTo(trail[i].x, trail[i].y);
      ctx.stroke();
      drawGlossySphere(ctx, head.x, head.y, 12, '#FFFFFF');

      fx.render(ctx);
      drawStageBadge(ctx, VW * 0.5, 34, bp);
      ctx.font = '800 13px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#F4EFE6';
      ctx.fillText(`المس يمين/يسار الشاشة للالتفاف · البلورات: ${eaten}/${goal}`, VW * 0.5, VH - 28);
      ctx.restore();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf); ro.disconnect();
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [resetSignal, difficulty, level, game.id]);

  return <div className="relative h-full w-full overflow-hidden"><canvas ref={ref} className="block h-full w-full touch-none" /></div>;
};

// =========================================================================
// #79 — رقاص الساعات الملكي (pendulumJump)
// =========================================================================
const PendulumJumpGame: React.FC<GameRuntimeProps> = ({ game, resetSignal, difficulty, level = 1, onScoreChange, onFinish }) => {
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

    type Gear = { x: number; y: number; r: number; speed: number; ang: number };
    const totalGears = Math.min(24, Math.max(8, 8 + Math.floor(bp.targetCount * 0.45)));
    const gears: Gear[] = Array.from({ length: totalGears }, (_, i) => ({
      x: i === 0 ? VW * 0.5 : 130 + rng() * (VW - 260),
      y: VH * 0.68 - i * 165,
      r: 34 + rng() * 14,
      speed: (i % 2 === 0 ? 1 : -1) * (1.8 + rng() * 1.1) * bp.speedMult * 0.72 * (0.85 + df.speed * 0.14),
      ang: rng() * Math.PI * 2,
    }));
    let attached = 0, flying = false;
    let px = gears[0].x, py = gears[0].y - gears[0].r, pvx = 0, pvy = 0;
    let camY = 0, score = 0, time = 0, ended = false;

    const launch = () => {
      if (ended || flying) return;
      soundEngine.unlock();
      const g = gears[attached];
      const next = gears[attached + 1];
      if (!next) return;
      flying = true;
      const spd = 610;
      pvx = Math.cos(g.ang) * spd;
      pvy = Math.sin(g.ang) * spd;
      soundEngine.bowRelease();
    };
    const onDown = () => launch();
    canvas.addEventListener('pointerdown', onDown);

    let raf = 0, last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000); last = now;
      time += dt;
      if (!ended) {
        for (const g of gears) g.ang += g.speed * dt;
        if (!flying) {
          const g = gears[attached];
          px = g.x + Math.cos(g.ang) * (g.r + 14);
          py = g.y + Math.sin(g.ang) * (g.r + 14);
        } else {
          px += pvx * dt; py += pvy * dt;
          const next = gears[attached + 1];
          if (next && Math.hypot(px - next.x, py - next.y) <= next.r + 36) {
            attached++; flying = false; score += 40; scRef.current(score);
            fx.burst(next.x, next.y, bp.palette.accent, 16, 190, 40);
            soundEngine.catchBall(2, attached);
            if (attached >= gears.length - 1) {
              ended = true; soundEngine.levelUp();
              finRef.current({ won: true, score: score + 120, subtitle: `وصلت للقمة! (${attached}/${gears.length - 1})` });
            }
          } else if (px < -30 || px > VW + 30 || py > gears[attached].y + 240 || py < gears[attached].y - 520) {
            ended = true; soundEngine.gameOver();
            finRef.current({ won: false, score, subtitle: `أخطأت الترس التالي (${attached}/${gears.length - 1})` });
          }
        }
        camY += ((gears[attached].y - VH * 0.65) - camY) * Math.min(1, dt * 8);
      }

      fx.step(dt);
      drawArenaFrame(ctx, vp, VW, VH);
      drawStageBackdrop(ctx, VW, VH, bp, time, { grid: true });

      // Guide arrow on active gear toward next gear
      if (!flying && gears[attached + 1]) {
        const g = gears[attached], n = gears[attached + 1];
        ctx.setLineDash([7, 7]); ctx.strokeStyle = `${bp.palette.secondary}66`; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(g.x, g.y - camY); ctx.lineTo(n.x, n.y - camY); ctx.stroke(); ctx.setLineDash([]);
      }
      for (let i = Math.max(0, attached - 1); i < Math.min(gears.length, attached + 4); i++) {
        const g = gears[i], gy = g.y - camY;
        ctx.save(); ctx.translate(g.x, gy); ctx.rotate(g.ang);
        ctx.strokeStyle = i === attached + 1 ? '#34D399' : bp.palette.accent; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.arc(0, 0, g.r, 0, Math.PI * 2); ctx.stroke();
        for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; ctx.fillStyle = bp.palette.accent; ctx.fillRect(Math.cos(a) * g.r - 4, Math.sin(a) * g.r - 4, 8, 8); }
        ctx.restore();
      }
      drawBloomOrb(ctx, px, py - camY, 24, '#38BDF8', 0.65);
      drawGlossySphere(ctx, px, py - camY, 13, '#38BDF8');

      fx.render(ctx);
      drawStageBadge(ctx, VW * 0.5, 34, bp);
      ctx.font = '800 13px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#F4EFE6';
      ctx.fillText(`انقر للانطلاق نحو الترس الأخضر · ${attached}/${gears.length - 1}`, VW * 0.5, VH - 28);
      ctx.restore();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); canvas.removeEventListener('pointerdown', onDown); };
  }, [resetSignal, difficulty, level, game.id]);

  return <div className="relative h-full w-full overflow-hidden"><canvas ref={ref} className="block h-full w-full touch-none" /></div>;
};

export const NewActionPackA: React.FC<GameRuntimeProps> = (props) => {
  switch (props.game.engine) {
    case 'ironDomeDefense': return <IronDomeDefenseGame {...props} />;
    case 'joustKnightDuel': return <JoustKnightDuelGame {...props} />;
    case 'krakenTentacle': return <KrakenTentacleGame {...props} />;
    case 'portalStrike': return <PortalStrikeGame {...props} />;
    case 'helixDestroyer': return <HelixDestroyerGame {...props} />;
    case 'neonPathDraw': return <NeonPathDrawGame {...props} />;
    case 'prismSerpent': return <PrismSerpentGame {...props} />;
    case 'pendulumJump': return <PendulumJumpGame {...props} />;
    default: return <IronDomeDefenseGame {...props} />;
  }
};
