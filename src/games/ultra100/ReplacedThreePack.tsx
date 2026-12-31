import React, { useEffect, useRef, useState } from 'react';
import {
  JuiceFX,
  clampStage,
  diffFactor,
  drawArenaFrame,
  drawBloomOrb,
  drawGlossySphere,
  drawSpotlightVignette,
  effStage,
  fitViewport,
  getSurfacePattern,
} from '../../game/realEngine';
import { soundEngine } from '../../game/sound';
import { GameRuntimeProps } from '../../hub/types';

const VW = 540;
const VH = 820;

// ================= #15 KNIFE THROW MASTER (SPINNING ROYAL SHIELD) =================
const KnifeThrowMasterGame: React.FC<GameRuntimeProps> = ({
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
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const realStage = clampStage(rawLevel);
    const lv = effStage(realStage);
    const df = diffFactor(difficulty, realStage);

    let vp = fitViewport(canvas, VW, VH);
    const fx = new JuiceFX();
    const onResize = () => {
      vp = fitViewport(canvas, VW, VH);
    };
    window.addEventListener('resize', onResize);

    const cx = VW * 0.5;
    const cy = 278;
    const shieldR = 112;
    const needKnives = Math.min(12, 6 + Math.floor((lv - 1) * 0.65));
    const initStuckCount = Math.min(5, Math.floor((lv - 1) / 2.2));
    const initRubies = 2 + (realStage % 3);

    let rot = 0;
    let shatterTimer = 0;
    let rotSpeed = (1.55 + lv * 0.16) * df.speed * (realStage % 2 === 0 ? -1 : 1);
    let reverseTimer = Math.max(1.8, 3.8 - lv * 0.14);
    let thrown: { y: number; vy: number } | null = null;
    const stuck: number[] = Array.from({ length: initStuckCount }, (_, i) => (i / initStuckCount) * Math.PI * 2);
    const rubies: Array<{ a: number; hit: boolean }> = Array.from({ length: initRubies }, (_, i) => ({
      a: ((i + 0.5) / initRubies) * Math.PI * 2 + 0.25,
      hit: false,
    }));
    const shards: Array<{ x: number; y: number; vx: number; vy: number; r: number; rot: number; c: string }> = [];

    let knivesLeft = needKnives;
    let score = 0;
    let ended = false;
    let shattered = false;
    let time = 0;

    const normAngle = (a: number) => {
      let x = a % (Math.PI * 2);
      if (x < 0) x += Math.PI * 2;
      return x;
    };
    const angleDiff = (a: number, b: number) => {
      const d = Math.abs(normAngle(a) - normAngle(b));
      return Math.min(d, Math.PI * 2 - d);
    };

    const throwKnife = () => {
      if (ended || thrown || knivesLeft <= 0) return;
      soundEngine.unlock();
      thrown = { y: VH - 140, vy: -1450 };
      soundEngine.bowRelease();
    };

    const onDown = (e: PointerEvent) => {
      e.preventDefault();
      throwKnife();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp') {
        e.preventDefault();
        throwKnife();
      }
    };
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);

    const drawKnife = (x: number, y: number, angle = 0) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      // Damascus steel blade
      const blade = ctx.createLinearGradient(-7, 0, 7, 0);
      blade.addColorStop(0, '#94A3B8');
      blade.addColorStop(0.5, '#F8FAFC');
      blade.addColorStop(1, '#475569');
      ctx.fillStyle = blade;
      ctx.beginPath();
      ctx.moveTo(0, -48);
      ctx.lineTo(8, 2);
      ctx.lineTo(-8, 2);
      ctx.closePath();
      ctx.fill();
      // Gold guard
      ctx.fillStyle = '#E5C17B';
      ctx.beginPath();
      ctx.roundRect(-14, 0, 28, 7, 3);
      ctx.fill();
      // Leather grip
      ctx.fillStyle = '#7C2D12';
      ctx.beginPath();
      ctx.roundRect(-5, 7, 10, 30, 4);
      ctx.fill();
      ctx.fillStyle = '#E5C17B';
      ctx.beginPath();
      ctx.arc(0, 39, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.033, Math.max(0.001, (now - last) / 1000));
      last = now;
      time += dt;

      if (!ended && !shattered) {
        if (lv >= 2) {
          reverseTimer -= dt;
          if (reverseTimer <= 0) {
            reverseTimer = Math.max(1.5, 3.6 - lv * 0.14) + Math.random() * 1.1;
            rotSpeed = -rotSpeed * (0.85 + Math.random() * 0.35);
            const cap = (3.4 + lv * 0.18) * df.speed;
            rotSpeed = Math.max(-cap, Math.min(cap, rotSpeed));
          }
        }
        rot += rotSpeed * dt;

        if (thrown) {
          thrown.y += thrown.vy * dt;
          if (thrown.y <= cy + shieldR + 18) {
            const impactA = normAngle(Math.PI * 0.5 - rot);
            // Check ruby hits
            for (const rb of rubies) {
              if (!rb.hit && angleDiff(rb.a, impactA) < 0.28) {
                rb.hit = true;
                const bonus = Math.round(80 * df.mult);
                score += bonus;
                fx.burst(cx, cy + shieldR, '#EF4444', 14, 240, 120);
                fx.text(cx, cy + shieldR - 25, `ياقوتة! +${bonus}`, '#FCA5A5', 24);
                soundEngine.pocketDrop();
              }
            }
            // Check collision with stuck knives
            const collided = stuck.some((sa) => angleDiff(sa, impactA) < 0.21);
            if (collided) {
              thrown = null;
              ended = true;
              fx.kickShake(14);
              fx.burst(cx, cy + shieldR + 12, '#FDE047', 18, 280, 180);
              soundEngine.gameOver();
              onScoreRef.current(score);
              onFinishRef.current({ won: false, score, subtitle: `اصطدمت السكين بأخرى · المرحلة ${realStage}` });
            } else {
              stuck.push(impactA);
              thrown = null;
              knivesLeft--;
              const pts = Math.round(35 * df.mult);
              score += pts;
              onScoreRef.current(score);
              fx.kickShake(4);
              fx.burst(cx, cy + shieldR, '#E5C17B', 8, 170, 110);
              fx.ring(cx, cy + shieldR, 38, '#E5C17B');
              soundEngine.woodTap(1.1);

              if (knivesLeft <= 0) {
                shattered = true;
                const clearBonus = Math.round(180 * df.mult);
                score += clearBonus;
                onScoreRef.current(score);
                fx.kickShake(15);
                soundEngine.levelUp();
                for (let i = 0; i < 12; i++) {
                  const a = (i / 12) * Math.PI * 2;
                  shards.push({
                    x: cx + Math.cos(a) * 45,
                    y: cy + Math.sin(a) * 45,
                    vx: Math.cos(a) * (180 + Math.random() * 200),
                    vy: Math.sin(a) * (180 + Math.random() * 200) - 100,
                    r: 22 + Math.random() * 18,
                    rot: a,
                    c: i % 2 === 0 ? '#8B5A2B' : '#E5C17B',
                  });
                }
                shatterTimer = window.setTimeout(() => {
                  if (!ended) {
                    ended = true;
                    onFinishRef.current({ won: true, score, subtitle: `حطّمت درع المرحلة ${realStage}!` });
                  }
                }, 480);
              }
            }
          }
        }
      }

      for (const sh of shards) {
        sh.vy += 650 * dt;
        sh.x += sh.vx * dt;
        sh.y += sh.vy * dt;
        sh.rot += dt * 6;
      }

      fx.step(dt);
      const shk = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shk.x, shk.y);

      ctx.fillStyle = getSurfacePattern(ctx, 'marble') ?? '#0E1726';
      ctx.fillRect(0, 0, VW, VH);
      const bg = ctx.createRadialGradient(cx, cy, 40, cx, cy, 480);
      bg.addColorStop(0, 'rgba(229,193,123,0.16)');
      bg.addColorStop(1, 'rgba(4,9,16,0.92)');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, VW, VH);

      // HUD
      ctx.fillStyle = 'rgba(8,17,26,0.82)';
      ctx.beginPath();
      ctx.roundRect(24, 20, VW - 48, 46, 14);
      ctx.fill();
      ctx.strokeStyle = 'rgba(229,193,123,0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#E5C17B';
      ctx.font = '800 17px "Cairo", sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(`المرحلة ${realStage}`, VW - 42, 43);
      ctx.fillStyle = '#F4EFE6';
      ctx.textAlign = 'left';
      ctx.fillText(`السكاكين: ${knivesLeft}/${needKnives}`, 42, 43);

      // Stuck knives rotating with shield
      if (!shattered) {
        for (const sa of stuck) {
          const wa = sa + rot;
          drawKnife(cx + Math.cos(wa) * (shieldR + 28), cy + Math.sin(wa) * (shieldR + 28), wa - Math.PI * 0.5);
        }
        // Rubies embedded on rim
        for (const rb of rubies) {
          if (rb.hit) continue;
          const wa = rb.a + rot;
          const rx = cx + Math.cos(wa) * (shieldR + 12);
          const ry = cy + Math.sin(wa) * (shieldR + 12);
          drawBloomOrb(ctx, rx, ry, 24, '#EF4444', 0.45);
          drawGlossySphere(ctx, rx, ry, 13, '#EF4444', { rimColor: '#FDE047' });
        }

        // Royal shield wheel
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rot);
        drawBloomOrb(ctx, 0, 0, shieldR * 1.4, '#E5C17B', 0.16);
        const wood = ctx.createRadialGradient(-20, -25, 10, 0, 0, shieldR);
        wood.addColorStop(0, '#A16236');
        wood.addColorStop(0.75, '#5C3415');
        wood.addColorStop(1, '#2D1708');
        ctx.fillStyle = wood;
        ctx.beginPath();
        ctx.arc(0, 0, shieldR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#E5C17B';
        ctx.lineWidth = 10;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,244,214,0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, shieldR * 0.72, 0, Math.PI * 2);
        ctx.stroke();
        // Ornate emerald royal cross emblem
        ctx.fillStyle = '#10B981';
        for (let i = 0; i < 4; i++) {
          ctx.save();
          ctx.rotate((i * Math.PI) / 2);
          ctx.beginPath();
          ctx.moveTo(0, -18);
          ctx.lineTo(14, -52);
          ctx.lineTo(0, -70);
          ctx.lineTo(-14, -52);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        ctx.fillStyle = '#E5C17B';
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        for (const sh of shards) {
          ctx.save();
          ctx.translate(sh.x, sh.y);
          ctx.rotate(sh.rot);
          ctx.fillStyle = sh.c;
          ctx.beginPath();
          ctx.roundRect(-sh.r * 0.6, -sh.r * 0.4, sh.r * 1.2, sh.r * 0.8, 5);
          ctx.fill();
          ctx.restore();
        }
      }

      // Active thrown knife
      if (thrown) {
        drawBloomOrb(ctx, cx, thrown.y, 26, '#38BDF8', 0.3);
        drawKnife(cx, thrown.y, 0);
      } else if (knivesLeft > 0 && !ended && !shattered) {
        drawKnife(cx, VH - 135 + Math.sin(time * 5) * 4, 0);
      }

      // Left knife magazine dots
      for (let i = 0; i < needKnives; i++) {
        ctx.fillStyle = i < knivesLeft ? '#E5C17B' : 'rgba(255,255,255,0.16)';
        ctx.beginPath();
        ctx.roundRect(44, VH - 80 - i * 18, 22, 8, 4);
        ctx.fill();
      }

      ctx.fillStyle = 'rgba(244,239,230,0.72)';
      ctx.font = '700 14px "Cairo", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('انقر الشاشة أو المسافة لرمي السكين في المكان الفارغ', cx, VH - 32);

      drawSpotlightVignette(ctx, VW, VH, 0.25);
      fx.render(ctx);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      if (shatterTimer) clearTimeout(shatterTimer);
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#07111A]" />;
};

// ================= #49 CROWN GRAB PARTY (2–4P SAME-SCREEN BATTLE) =================
const P_COLORS = ['#38BDF8', '#EF4444', '#10B981', '#F59E0B'];
const P_NAMES = ['الأزرق', 'الأحمر', 'الأخضر', 'الذهبي'];

const CrownGrabPartyGame: React.FC<GameRuntimeProps> = ({
  resetSignal,
  difficulty,
  level: rawLevel = 1,
  onScoreChange,
  onFinish,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [humanCount, setHumanCount] = useState<1 | 2 | 3 | 4>(1);
  const dashRef = useRef<(idx: number) => void>(() => {});
  const onScoreRef = useRef(onScoreChange);
  const onFinishRef = useRef(onFinish);
  onScoreRef.current = onScoreChange;
  onFinishRef.current = onFinish;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const realStage = clampStage(rawLevel);
    const lv = effStage(realStage);
    const df = diffFactor(difficulty, realStage);

    let vp = fitViewport(canvas, VW, VH);
    const fx = new JuiceFX();
    const onResize = () => {
      vp = fitViewport(canvas, VW, VH);
    };
    window.addEventListener('resize', onResize);

    const bounds = { left: 32, right: VW - 32, top: 88, bottom: VH - 88 };
    const cx = VW * 0.5;
    const cy = (bounds.top + bounds.bottom) * 0.5;
    const targetHold = Math.min(20, 12 + Math.floor(lv * 0.7));

    const players = Array.from({ length: 4 }, (_, i) => ({
      id: i,
      x: cx + (i % 2 === 0 ? -130 : 130),
      y: cy + (i < 2 ? -170 : 170),
      vx: 0,
      vy: 0,
      r: 24,
      hold: 0,
      stun: 0,
      dashCd: 0,
      ang: 0,
      isBot: i >= humanCount,
    }));
    const pillars = [
      { x: cx - 120, y: cy, r: 28 },
      { x: cx + 120, y: cy, r: 28 },
    ];
    let crown = { x: cx, y: cy, vx: 0, vy: 0, holder: -1, dropCd: 0 };
    let ended = false;
    let time = 0;
    let dragTarget: { x: number; y: number } | null = null;

    const dash = (idx: number) => {
      if (ended) return;
      const p = players[idx];
      if (!p || p.dashCd > 0 || p.stun > 0) return;
      p.dashCd = 0.75;
      let tx = crown.x;
      let ty = crown.y;
      if (crown.holder === idx) {
        // Run away from nearest foe
        let nearest = players[0];
        let bestD = Infinity;
        for (const o of players) {
          if (o.id === idx) continue;
          const d = Math.hypot(o.x - p.x, o.y - p.y);
          if (d < bestD) { bestD = d; nearest = o; }
        }
        tx = p.x + (p.x - nearest.x);
        ty = p.y + (p.y - nearest.y);
      }
      const dx = tx - p.x;
      const dy = ty - p.y;
      const d = Math.hypot(dx, dy) || 1;
      p.vx = (dx / d) * 560;
      p.vy = (dy / d) * 560;
      fx.ring(p.x, p.y, 44, P_COLORS[idx]);
      soundEngine.kickThud(0.5);
    };
    dashRef.current = dash;

    const toArena = (x: number, y: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: (x - r.left - vp.ox) / vp.scale, y: (y - r.top - vp.oy) / vp.scale };
    };
    const onDown = (e: PointerEvent) => {
      soundEngine.unlock();
      dragTarget = toArena(e.clientX, e.clientY);
    };
    const onMove = (e: PointerEvent) => {
      if (dragTarget) dragTarget = toArena(e.clientX, e.clientY);
    };
    const onUp = () => { dragTarget = null; };
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.033, Math.max(0.001, (now - last) / 1000));
      last = now;
      time += dt;

      if (!ended) {
        if (crown.dropCd > 0) crown.dropCd -= dt;
        if (crown.holder >= 0) {
          const h = players[crown.holder];
          h.hold += dt;
          crown.x = h.x;
          crown.y = h.y - 26;
          onScoreRef.current(Math.round(players[0].hold * 100));
          if (h.hold >= targetHold) {
            ended = true;
            const p1Won = h.id === 0;
            soundEngine.levelUp();
            onFinishRef.current({
              won: p1Won,
              score: Math.round(players[0].hold * 100 + (p1Won ? 500 : 0)),
              subtitle: `فاز اللاعب ${P_NAMES[h.id]} بالتاج الملكي · المرحلة ${realStage}`,
            });
          }
        } else {
          crown.x += crown.vx * dt;
          crown.y += crown.vy * dt;
          crown.vx *= Math.pow(0.18, dt);
          crown.vy *= Math.pow(0.18, dt);
          crown.x = Math.max(bounds.left + 20, Math.min(bounds.right - 20, crown.x));
          crown.y = Math.max(bounds.top + 20, Math.min(bounds.bottom - 20, crown.y));
        }

        for (const p of players) {
          p.dashCd = Math.max(0, p.dashCd - dt);
          p.stun = Math.max(0, p.stun - dt);

          if (p.stun <= 0) {
            if (p.id === 0 && dragTarget) {
              const dx = dragTarget.x - p.x;
              const dy = dragTarget.y - p.y;
              const d = Math.hypot(dx, dy);
              if (d > 8) {
                p.vx += (dx / d) * 980 * dt;
                p.vy += (dy / d) * 980 * dt;
              }
            } else if (p.isBot) {
              let gx = crown.x;
              let gy = crown.y;
              if (crown.holder === p.id) {
                gx = cx + Math.cos(time * 1.4 + p.id) * 185;
                gy = cy + Math.sin(time * 1.1 + p.id) * 230;
              }
              const dx = gx - p.x;
              const dy = gy - p.y;
              const d = Math.hypot(dx, dy) || 1;
              const botAccel = (680 + lv * 22) * df.ai;
              p.vx += (dx / d) * botAccel * dt;
              p.vy += (dy / d) * botAccel * dt;
              if (d < 130 && crown.holder !== p.id && p.dashCd <= 0 && Math.random() < 0.04) dash(p.id);
            }
          }

          p.vx *= Math.pow(0.08, dt);
          p.vy *= Math.pow(0.08, dt);
          p.x += p.vx * dt;
          p.y += p.vy * dt;

          // Anti-stick wall bounce
          if (p.x < bounds.left + p.r) { p.x = bounds.left + p.r; p.vx = Math.abs(p.vx) * 0.7 + 30; }
          if (p.x > bounds.right - p.r) { p.x = bounds.right - p.r; p.vx = -Math.abs(p.vx) * 0.7 - 30; }
          if (p.y < bounds.top + p.r) { p.y = bounds.top + p.r; p.vy = Math.abs(p.vy) * 0.7 + 30; }
          if (p.y > bounds.bottom - p.r) { p.y = bounds.bottom - p.r; p.vy = -Math.abs(p.vy) * 0.7 - 30; }

          // Pillar collisions
          for (const pl of pillars) {
            const dx = p.x - pl.x;
            const dy = p.y - pl.y;
            const d = Math.hypot(dx, dy) || 1;
            const minD = p.r + pl.r;
            if (d < minD) {
              const nx = dx / d, ny = dy / d;
              p.x = pl.x + nx * minD;
              p.y = pl.y + ny * minD;
              p.vx += nx * 160;
              p.vy += ny * 160;
            }
          }

          // Crown pickup
          if (crown.holder === -1 && crown.dropCd <= 0 && Math.hypot(p.x - crown.x, p.y - crown.y) < p.r + 22) {
            crown.holder = p.id;
            fx.burst(p.x, p.y, '#FDE047', 12, 200, 80);
            soundEngine.pocketDrop();
          }
        }

        // Player-player bump & crown steal
        for (let i = 0; i < 4; i++) {
          for (let j = i + 1; j < 4; j++) {
            const a = players[i];
            const b = players[j];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const d = Math.hypot(dx, dy) || 1;
            const minD = a.r + b.r;
            if (d < minD) {
              const nx = dx / d, ny = dy / d;
              const overlap = (minD - d) * 0.5;
              a.x -= nx * overlap; a.y -= ny * overlap;
              b.x += nx * overlap; b.y += ny * overlap;
              a.vx -= nx * 240; a.vy -= ny * 240;
              b.vx += nx * 240; b.vy += ny * 240;
              if (crown.holder === a.id && b.stun <= 0) {
                crown.holder = b.id; a.stun = 0.55; crown.dropCd = 0.35;
                fx.ring(b.x, b.y, 48, '#FDE047'); fx.kickShake(6); soundEngine.clink(0.7);
              } else if (crown.holder === b.id && a.stun <= 0) {
                crown.holder = a.id; b.stun = 0.55; crown.dropCd = 0.35;
                fx.ring(a.x, a.y, 48, '#FDE047'); fx.kickShake(6); soundEngine.clink(0.7);
              }
            }
          }
        }
      }

      fx.step(dt);
      const shk = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shk.x, shk.y);

      ctx.fillStyle = getSurfacePattern(ctx, 'marble') ?? '#152230';
      ctx.fillRect(0, 0, VW, VH);

      // Court boundary
      ctx.strokeStyle = '#E5C17B';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.roundRect(bounds.left, bounds.top, bounds.right - bounds.left, bounds.bottom - bounds.top, 26);
      ctx.stroke();

      // Scoreboard top bar
      for (let i = 0; i < 4; i++) {
        const bx = 30 + i * 122;
        ctx.fillStyle = 'rgba(8,17,26,0.85)';
        ctx.beginPath();
        ctx.roundRect(bx, 18, 114, 52, 12);
        ctx.fill();
        ctx.strokeStyle = crown.holder === i ? '#FDE047' : P_COLORS[i];
        ctx.lineWidth = crown.holder === i ? 3 : 1.5;
        ctx.stroke();
        ctx.fillStyle = P_COLORS[i];
        ctx.font = '800 12px "Cairo", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(P_NAMES[i], bx + 57, 36);
        ctx.fillStyle = '#F4EFE6';
        ctx.font = '800 15px "Cairo", sans-serif';
        ctx.fillText(`${players[i].hold.toFixed(1)}/${targetHold}ث`, bx + 57, 56);
      }

      // Bumper pillars
      for (const pl of pillars) {
        drawGlossySphere(ctx, pl.x, pl.y, pl.r, '#475569', { rimColor: '#E5C17B' });
      }

      // Players
      for (const p of players) {
        if (crown.holder === p.id) {
          drawBloomOrb(ctx, p.x, p.y, 48 + Math.sin(time * 8) * 5, '#FDE047', 0.45);
        }
        drawGlossySphere(ctx, p.x, p.y, p.r, P_COLORS[p.id], {
          rimColor: p.stun > 0 ? '#FFFFFF' : crown.holder === p.id ? '#FDE047' : 'rgba(255,255,255,0.45)',
          number: String(p.id + 1),
        });
      }

      // Golden Crown
      ctx.save();
      ctx.translate(crown.x, crown.y);
      drawBloomOrb(ctx, 0, 0, 26, '#FDE047', 0.55);
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-16, 8);
      ctx.lineTo(-14, -10);
      ctx.lineTo(-5, -1);
      ctx.lineTo(0, -14);
      ctx.lineTo(5, -1);
      ctx.lineTo(14, -10);
      ctx.lineTo(16, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = 'rgba(244,239,230,0.72)';
      ctx.font = '700 13px "Cairo", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`المرحلة ${realStage} · اسحب لتحريك اللاعب 1 · اضغط أزرار الاندفاع لخطف التاج`, cx, VH - 28);

      drawSpotlightVignette(ctx, VW, VH, 0.24);
      fx.render(ctx);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [resetSignal, difficulty, rawLevel, humanCount]);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#07111A]">
      <div className="flex shrink-0 items-center justify-center gap-1.5 border-b border-[#E5C17B]/15 bg-[#081219] px-2 py-1.5">
        {([1, 2, 3, 4] as const).map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setHumanCount(n)}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold ${
              humanCount === n ? 'bg-[#E5C17B] text-[#0B161E]' : 'bg-[#12222D] text-[#F4EFE6]/75'
            }`}
          >
            {n === 1 ? '1 ضد 3 بوت' : `${n} لاعبين`}
          </button>
        ))}
      </div>
      <div className="relative min-h-0 flex-1">
        <canvas ref={canvasRef} className="block h-full w-full touch-none" />
      </div>
      <div className="grid shrink-0 grid-cols-4 gap-1.5 border-t border-[#E5C17B]/15 bg-[#081219] p-1.5">
        {P_NAMES.map((nm, i) => (
          <button
            key={i}
            type="button"
            onPointerDown={() => dashRef.current(i)}
            className="min-h-[38px] rounded-xl text-[11px] font-extrabold text-[#081117] active:scale-95"
            style={{ backgroundColor: P_COLORS[i] }}
          >
            اندفاع {nm}
          </button>
        ))}
      </div>
    </div>
  );
};

// ================= #51 DIAMOND DRILL (SUBTERRANEAN DIGGER) =================
const DiamondDrillGame: React.FC<GameRuntimeProps> = ({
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
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const realStage = clampStage(rawLevel);
    const lv = effStage(realStage);
    const df = diffFactor(difficulty, realStage);

    let vp = fitViewport(canvas, VW, VH);
    const fx = new JuiceFX();
    const onResize = () => {
      vp = fitViewport(canvas, VW, VH);
    };
    window.addEventListener('resize', onResize);

    let px = VW * 0.5;
    let tx = px;
    const py = 240;
    let depth = 0;
    const goalDepth = Math.min(2400, 900 + Math.round(lv * 145));
    let fuel = 100;
    let hp = 5;
    let score = 0;
    let ended = false;
    let time = 0;
    let spawnT = 0.25;

    const trail: Array<{ x: number; y: number }> = [];
    const items: Array<{ x: number; y: number; r: number; kind: 'diamond' | 'gold' | 'fuel' | 'rock' | 'lava' }> = [];

    const toArena = (x: number, y: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: (x - r.left - vp.ox) / vp.scale, y: (y - r.top - vp.oy) / vp.scale };
    };
    const steer = (e: PointerEvent) => {
      tx = Math.max(54, Math.min(VW - 54, toArena(e.clientX, e.clientY).x));
    };
    const onDown = (e: PointerEvent) => {
      soundEngine.unlock();
      steer(e);
    };
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', steer);

    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.033, Math.max(0.001, (now - last) / 1000));
      last = now;
      time += dt;

      const digSpeed = (225 + lv * 18) * df.speed;

      if (!ended) {
        px += (tx - px) * Math.min(1, dt * 11);
        depth += digSpeed * dt * 0.42;
        fuel -= dt * (4.2 + lv * 0.22);
        trail.push({ x: px, y: py - 12 });
        if (trail.length > 42) trail.shift();
        for (const t of trail) t.y -= digSpeed * dt;

        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = Math.max(0.28, 0.56 - lv * 0.025);
          const r = Math.random();
          const kind =
            r < 0.24 ? 'diamond' :
            r < 0.46 ? 'gold' :
            r < 0.62 ? 'fuel' :
            r < 0.84 ? 'rock' : 'lava';
          items.push({
            x: 56 + Math.random() * (VW - 112),
            y: VH + 40,
            r: kind === 'rock' || kind === 'lava' ? 28 : 20,
            kind,
          });
        }

        for (let i = items.length - 1; i >= 0; i--) {
          const it = items[i];
          it.y -= digSpeed * dt;
          if (Math.hypot(it.x - px, it.y - py) < it.r + 24) {
            if (it.kind === 'diamond') {
              const g = Math.round(90 * df.mult);
              score += g;
              fx.burst(it.x, it.y, '#38BDF8', 12, 220, 80);
              fx.text(it.x, it.y, `+${g}`, '#7DD3FC', 22);
              soundEngine.pocketDrop();
            } else if (it.kind === 'gold') {
              const g = Math.round(45 * df.mult);
              score += g;
              fx.burst(it.x, it.y, '#FACC15', 8, 170, 80);
              soundEngine.clink(0.5);
            } else if (it.kind === 'fuel') {
              fuel = Math.min(100, fuel + 28);
              fx.burst(it.x, it.y, '#10B981', 10, 180, 60);
              fx.text(it.x, it.y, 'وقود +', '#6EE7B7', 20);
              soundEngine.tile(3);
            } else {
              hp--;
              fx.kickShake(12);
              fx.burst(it.x, it.y, '#EF4444', 14, 260, 120);
              soundEngine.explosion(0.75);
              if (hp <= 0) {
                ended = true;
                soundEngine.gameOver();
                onScoreRef.current(score);
                onFinishRef.current({ won: false, score, subtitle: `تحطم الحفار عند عمق ${Math.round(depth)}م` });
              }
            }
            items.splice(i, 1);
            onScoreRef.current(score);
            continue;
          }
          if (it.y < -60) items.splice(i, 1);
        }

        if (fuel <= 0 && !ended) {
          ended = true;
          soundEngine.gameOver();
          onFinishRef.current({ won: false, score, subtitle: `نفد الوقود عند عمق ${Math.round(depth)}م` });
        } else if (depth >= goalDepth && !ended) {
          ended = true;
          score += Math.round(260 * df.mult);
          onScoreRef.current(score);
          soundEngine.levelUp();
          onFinishRef.current({ won: true, score, subtitle: `بلغت عمق ${goalDepth}م · المرحلة ${realStage}!` });
        }
      }

      fx.step(dt);
      const shk = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shk.x, shk.y);

      // Layered underground strata gradient based on progress
      const prog = Math.min(1, depth / goalDepth);
      const bg = ctx.createLinearGradient(0, 0, 0, VH);
      if (prog < 0.4) {
        bg.addColorStop(0, '#3D2516');
        bg.addColorStop(1, '#1F130D');
      } else if (prog < 0.78) {
        bg.addColorStop(0, '#231636');
        bg.addColorStop(1, '#100B1C');
      } else {
        bg.addColorStop(0, '#3B110B');
        bg.addColorStop(1, '#1B0604');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, VW, VH);

      // Subtle strata scroll lines
      ctx.strokeStyle = 'rgba(255,230,190,0.06)';
      ctx.lineWidth = 3;
      const off = (depth * 4) % 90;
      for (let y = -off; y < VH + 90; y += 90) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(VW * 0.3, y + 18, VW * 0.7, y - 18, VW, y);
        ctx.stroke();
      }

      // Carved tunnel trail
      ctx.fillStyle = 'rgba(4,6,10,0.68)';
      for (const t of trail) {
        ctx.beginPath();
        ctx.arc(t.x, t.y, 30, 0, Math.PI * 2);
        ctx.fill();
      }

      // Underground items
      for (const it of items) {
        if (it.kind === 'diamond') {
          drawBloomOrb(ctx, it.x, it.y, 32, '#38BDF8', 0.45);
          ctx.fillStyle = '#38BDF8';
          ctx.beginPath();
          ctx.moveTo(it.x, it.y - 18);
          ctx.lineTo(it.x + 16, it.y);
          ctx.lineTo(it.x, it.y + 18);
          ctx.lineTo(it.x - 16, it.y);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#E0F2FE';
          ctx.lineWidth = 2;
          ctx.stroke();
        } else if (it.kind === 'gold') {
          drawGlossySphere(ctx, it.x, it.y, 16, '#FACC15', { rimColor: '#FEF9C3' });
        } else if (it.kind === 'fuel') {
          ctx.fillStyle = '#10B981';
          ctx.beginPath();
          ctx.roundRect(it.x - 14, it.y - 18, 28, 36, 7);
          ctx.fill();
          ctx.fillStyle = '#ECFDF5';
          ctx.font = '800 16px "Cairo", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('⚡', it.x, it.y);
        } else if (it.kind === 'rock') {
          drawGlossySphere(ctx, it.x, it.y, it.r, '#475569', { rimColor: '#94A3B8' });
        } else {
          drawBloomOrb(ctx, it.x, it.y, 40, '#F97316', 0.55);
          drawGlossySphere(ctx, it.x, it.y, it.r, '#DC2626', { rimColor: '#FDE047' });
        }
      }

      // Golden plasma drill rig
      ctx.save();
      ctx.translate(px, py);
      drawBloomOrb(ctx, 0, 18, 36, '#F59E0B', 0.35);
      // Chassis
      ctx.fillStyle = '#E5C17B';
      ctx.beginPath();
      ctx.roundRect(-22, -26, 44, 34, 10);
      ctx.fill();
      ctx.fillStyle = '#0EA5E9';
      ctx.beginPath();
      ctx.roundRect(-14, -18, 28, 16, 6);
      ctx.fill();
      // Spinning auger cone
      ctx.fillStyle = '#CBD5E1';
      ctx.beginPath();
      ctx.moveTo(-20, 8);
      ctx.lineTo(20, 8);
      ctx.lineTo(0, 44);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3;
      const stripe = (time * 30) % 10;
      for (let sy = 10 + stripe; sy < 38; sy += 10) {
        const hw = ((44 - sy) / 36) * 20;
        ctx.beginPath();
        ctx.moveTo(-hw, sy);
        ctx.lineTo(hw, sy + 4);
        ctx.stroke();
      }
      ctx.restore();

      // HUD
      ctx.fillStyle = 'rgba(8,17,26,0.85)';
      ctx.beginPath();
      ctx.roundRect(22, 18, VW - 44, 58, 14);
      ctx.fill();
      ctx.strokeStyle = 'rgba(229,193,123,0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#E5C17B';
      ctx.font = '800 15px "Cairo", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`العمق: ${Math.round(depth)} / ${goalDepth}م`, VW - 36, 38);
      ctx.fillStyle = '#FCA5A5';
      ctx.textAlign = 'left';
      ctx.fillText(`الدرع: ${'♥'.repeat(Math.max(0, hp))}`, 36, 38);

      // Fuel bar
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.beginPath();
      ctx.roundRect(36, 54, VW - 72, 10, 5);
      ctx.fill();
      ctx.fillStyle = fuel > 35 ? '#10B981' : '#EF4444';
      ctx.beginPath();
      ctx.roundRect(36, 54, ((VW - 72) * Math.max(0, fuel)) / 100, 10, 5);
      ctx.fill();

      ctx.fillStyle = 'rgba(244,239,230,0.72)';
      ctx.font = '700 13px "Cairo", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`المرحلة ${realStage} · اسحب لتوجيه الحفار الماسي نحو الكنوز`, VW * 0.5, VH - 24);

      drawSpotlightVignette(ctx, VW, VH, 0.25);
      fx.render(ctx);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', steer);
    };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#1B100A]" />;
};

export const ReplacedThreePack: React.FC<GameRuntimeProps> = (props) => {
  switch (props.game.engine) {
    case 'knifeThrowMaster':
      return <KnifeThrowMasterGame {...props} />;
    case 'diamondDrill':
    default:
      return <DiamondDrillGame {...props} />;
  }
};
