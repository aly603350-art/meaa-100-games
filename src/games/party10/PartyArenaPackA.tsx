import React, { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../../game/sound';
import {
  diffFactor,
  drawArenaFrame,
  drawBloomOrb,
  drawGlossySphere,
  drawSpotlightVignette,
  effStage,
  fitViewport,
  getSurfacePattern,
  JuiceFX,
} from '../../game/realEngine';
import { createStageRng, getStageBlueprint } from '../../game/stageBlueprints';
import { GameRuntimeProps } from '../../hub/types';

const PLAYER_COLORS = ['#38BDF8', '#EF4444', '#10B981', '#F59E0B'] as const;
const PLAYER_NAMES = ['الأزرق', 'الأحمر', 'الأخضر', 'الذهبي'] as const;

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function drawPlayerBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  color: string,
  highlight = false
): void {
  ctx.save();
  ctx.font = '800 13px "Cairo", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const w = Math.max(46, ctx.measureText(text).width + 14);
  ctx.fillStyle = highlight ? color : 'rgba(8,17,30,0.78)';
  ctx.strokeStyle = highlight ? '#FFFFFF' : color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - 10, w, 20, 7);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = highlight ? '#08111E' : '#F8FAFC';
  ctx.fillText(text, x, y + 0.5);
  ctx.restore();
}

function drawTopBanner(
  ctx: CanvasRenderingContext2D,
  vw: number,
  text: string,
  subText: string,
  accent: string
): void {
  ctx.save();
  ctx.fillStyle = 'rgba(8,17,32,0.74)';
  ctx.strokeStyle = `${accent}99`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(24, 14, vw - 48, 54, 14);
  ctx.fill();
  ctx.stroke();
  ctx.font = '800 18px "Cairo", sans-serif';
  ctx.fillStyle = '#F8FAFC';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, vw / 2, 33);
  ctx.font = '700 12.5px "Cairo", sans-serif';
  ctx.fillStyle = accent;
  ctx.fillText(subText, vw / 2, 54);
  ctx.restore();
}

function useCompactModeControls(
  initialCount = 4,
  initialHuman2 = false
): {
  playerCount: number;
  setPlayerCount: (n: number) => void;
  twoHuman: boolean;
  setTwoHuman: (v: boolean) => void;
} {
  const [playerCount, setPlayerCount] = useState(initialCount);
  const [twoHuman, setTwoHuman] = useState(initialHuman2);
  return { playerCount, setPlayerCount, twoHuman, setTwoHuman };
}

const ModeBar: React.FC<{
  playerCount: number;
  onCount: (n: number) => void;
  twoHuman: boolean;
  onTwoHuman: (v: boolean) => void;
}> = ({ playerCount, onCount, twoHuman, onTwoHuman }) => (
  <div className="pointer-events-auto absolute top-16 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 rounded-xl border border-white/15 bg-[#081326]/80 px-2 py-1 backdrop-blur-sm">
    {[2, 3, 4].map((n) => (
      <button
        key={n}
        type="button"
        onClick={() => onCount(n)}
        className={`rounded-lg px-2 py-0.5 text-[10px] font-extrabold transition ${
          playerCount === n
            ? 'bg-[#F4C44E] text-[#081326]'
            : 'bg-white/5 text-white/70 hover:bg-white/15'
        }`}
      >
        {n} لاعبين
      </button>
    ))}
    <button
      type="button"
      onClick={() => onTwoHuman(!twoHuman)}
      className={`mr-1 rounded-lg border px-2 py-0.5 text-[10px] font-extrabold transition ${
        twoHuman
          ? 'border-[#38BDF8] bg-[#38BDF8]/25 text-[#BAE6FD]'
          : 'border-white/15 bg-white/5 text-white/70'
      }`}
    >
      {twoHuman ? 'شاشة مشتركة 2P' : 'أنت + ذكاء'}
    </button>
  </div>
);

// ================= #111 SUMO RING (حلبة السومو الملكية) =================
const SumoRingGame: React.FC<GameRuntimeProps> = ({
  game,
  resetSignal,
  difficulty,
  level: rawLevel = 1,
  onScoreChange,
  onFinish,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { playerCount, setPlayerCount, twoHuman, setTwoHuman } = useCompactModeControls(4, false);
  const dashTriggerRef = useRef(0);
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
    const VH = 740;
    let vp = fitViewport(canvas, VW, VH);
    const stage = effStage(rawLevel);
    const bp = getStageBlueprint(game.id, stage);
    const rng = createStageRng(game.id * 97 + stage * 31);
    const df = diffFactor(difficulty, stage);
    const fx = new JuiceFX();

    const cx = VW / 2;
    const cy = VH * 0.54;
    let ringR = 228;
    const minRingR = 88;
    const shrinkRate = 5.2 + stage * 0.045;

    interface Fighter {
      id: number;
      x: number;
      y: number;
      vx: number;
      vy: number;
      r: number;
      color: string;
      name: string;
      alive: boolean;
      dashCd: number;
      dashTime: number;
      angle: number;
      lastHitBy: number;
    }

    const fighters: Fighter[] = [];
    for (let i = 0; i < playerCount; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / playerCount + Math.PI / 4;
      fighters.push({
        id: i,
        x: cx + Math.cos(a) * 118,
        y: cy + Math.sin(a) * 118,
        vx: 0,
        vy: 0,
        r: 25,
        color: PLAYER_COLORS[i],
        name: PLAYER_NAMES[i],
        alive: true,
        dashCd: 0,
        dashTime: 0,
        angle: a + Math.PI,
        lastHitBy: -1,
      });
    }

    // Stage-unique bumpers inside the ring
    const bumperCount = stage < 4 ? 0 : Math.min(3, 1 + (stage % 3));
    const bumpers = Array.from({ length: bumperCount }, (_, i) => {
      const a = rng() * Math.PI * 2 + (i * Math.PI * 2) / Math.max(1, bumperCount);
      const dist = 58 + rng() * 44;
      return { x: cx + Math.cos(a) * dist, y: cy + Math.sin(a) * dist, r: 16 };
    });

    const keys = new Set<string>();
    let pointerActive = false;
    let pointerX = cx;
    let pointerY = cy;
    let score = 0;
    let kos = 0;
    let elapsed = 0;
    let ended = false;
    let lastDashSeen = dashTriggerRef.current;

    const triggerDash = (f: Fighter, dirX: number, dirY: number) => {
      if (!f.alive || f.dashCd > 0) return;
      const len = Math.hypot(dirX, dirY) || 1;
      f.vx += (dirX / len) * 510;
      f.vy += (dirY / len) * 510;
      f.dashCd = 1.65;
      f.dashTime = 0.22;
      fx.ring(f.x, f.y, 44, f.color);
      fx.burst(f.x, f.y, '#FFF7ED', 8, 160, 0);
      soundEngine.kickThud(0.6);
    };

    const toLocal = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (clientX - rect.left - vp.ox) / vp.scale,
        y: (clientY - rect.top - vp.oy) / vp.scale,
      };
    };

    const onDown = (e: PointerEvent) => {
      soundEngine.unlock();
      const pt = toLocal(e.clientX, e.clientY);
      pointerActive = true;
      pointerX = pt.x;
      pointerY = pt.y;
    };
    const onMove = (e: PointerEvent) => {
      if (!pointerActive) return;
      const pt = toLocal(e.clientX, e.clientY);
      pointerX = pt.x;
      pointerY = pt.y;
    };
    const onUp = () => { pointerActive = false; };
    const onKeyDown = (e: KeyboardEvent) => {
      keys.add(e.code);
      if (e.code === 'Space') {
        e.preventDefault();
        const p1 = fighters[0];
        if (p1) triggerDash(p1, Math.cos(p1.angle), Math.sin(p1.angle));
      }
      if ((e.code === 'ShiftLeft' || e.code === 'KeyE') && twoHuman && fighters[1]) {
        const p2 = fighters[1];
        triggerDash(p2, Math.cos(p2.angle), Math.sin(p2.angle));
      }
    };
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };

    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', onResize);

    const floorPat = getSurfacePattern(ctx, stage % 2 === 0 ? 'marble' : 'slate');
    let raf = 0;
    let last = performance.now();

    const finishMatch = (won: boolean, subtitle: string) => {
      if (ended) return;
      ended = true;
      onScoreRef.current(Math.round(score));
      onFinishRef.current({ won, score: Math.round(score), subtitle });
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (!ended) {
        elapsed += dt;
        ringR = Math.max(minRingR, ringR - shrinkRate * dt);
        score += dt * 4 * df.mult;
        onScoreRef.current(Math.round(score));

        if (dashTriggerRef.current !== lastDashSeen) {
          lastDashSeen = dashTriggerRef.current;
          const p1 = fighters[0];
          if (p1) triggerDash(p1, Math.cos(p1.angle), Math.sin(p1.angle));
        }

        // Inputs & AI
        for (const f of fighters) {
          if (!f.alive) continue;
          f.dashCd = Math.max(0, f.dashCd - dt);
          f.dashTime = Math.max(0, f.dashTime - dt);
          let ax = 0;
          let ay = 0;

          if (f.id === 0) {
            if (keys.has('ArrowLeft') || (!twoHuman && keys.has('KeyA'))) ax -= 1;
            if (keys.has('ArrowRight') || (!twoHuman && keys.has('KeyD'))) ax += 1;
            if (keys.has('ArrowUp') || (!twoHuman && keys.has('KeyW'))) ay -= 1;
            if (keys.has('ArrowDown') || (!twoHuman && keys.has('KeyS'))) ay += 1;
            if (pointerActive && ax === 0 && ay === 0) {
              const dx = pointerX - f.x;
              const dy = pointerY - f.y;
              if (Math.hypot(dx, dy) > 12) {
                ax = dx / Math.hypot(dx, dy);
                ay = dy / Math.hypot(dx, dy);
              }
            }
          } else if (f.id === 1 && twoHuman) {
            if (keys.has('KeyA')) ax -= 1;
            if (keys.has('KeyD')) ax += 1;
            if (keys.has('KeyW')) ay -= 1;
            if (keys.has('KeyS')) ay += 1;
          } else {
            // Smart sumo AI: stay inside ring, push nearest opponent toward edge
            const distC = Math.hypot(f.x - cx, f.y - cy);
            if (distC > ringR * 0.72) {
              ax = (cx - f.x) / (distC || 1);
              ay = (cy - f.y) / (distC || 1);
            } else {
              let bestT: Fighter | null = null;
              let bestD = Infinity;
              for (const other of fighters) {
                if (other.id === f.id || !other.alive) continue;
                const d = Math.hypot(other.x - f.x, other.y - f.y);
                if (d < bestD) { bestD = d; bestT = other; }
              }
              if (bestT) {
                ax = (bestT.x - f.x) / (bestD || 1);
                ay = (bestT.y - f.y) / (bestD || 1);
                const otherDistEdge = ringR - Math.hypot(bestT.x - cx, bestT.y - cy);
                if (bestD < 105 && otherDistEdge < 100 && f.dashCd <= 0 && Math.random() < 0.045 * df.ai) {
                  triggerDash(f, ax, ay);
                }
              }
            }
          }

          const len = Math.hypot(ax, ay);
          if (len > 0.01) {
            const accel = f.id === 0 || (f.id === 1 && twoHuman) ? 740 : 620 * Math.min(1.25, 0.8 + df.ai * 0.25);
            f.vx += (ax / len) * accel * dt;
            f.vy += (ay / len) * accel * dt;
            f.angle = Math.atan2(ay, ax);
          }

          const drag = Math.pow(0.16, dt);
          f.vx *= drag;
          f.vy *= drag;
          f.x += f.vx * dt;
          f.y += f.vy * dt;

          // Bumper bounces
          for (const b of bumpers) {
            const dx = f.x - b.x;
            const dy = f.y - b.y;
            const d = Math.hypot(dx, dy);
            if (d < f.r + b.r && d > 0.001) {
              const nx = dx / d;
              const ny = dy / d;
              f.x = b.x + nx * (f.r + b.r);
              f.y = b.y + ny * (f.r + b.r);
              f.vx = f.vx * -0.45 + nx * 160;
              f.vy = f.vy * -0.45 + ny * 160;
              fx.ring(b.x, b.y, 34, bp.palette.accent);
            }
          }
        }

        // Elastic sumo collisions with dash bonus!
        for (let i = 0; i < fighters.length; i++) {
          for (let j = i + 1; j < fighters.length; j++) {
            const a = fighters[i];
            const b = fighters[j];
            if (!a.alive || !b.alive) continue;
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const d = Math.hypot(dx, dy);
            const minD = a.r + b.r;
            if (d < minD && d > 0.001) {
              const nx = dx / d;
              const ny = dy / d;
              const overlap = (minD - d) * 0.52;
              a.x -= nx * overlap;
              a.y -= ny * overlap;
              b.x += nx * overlap;
              b.y += ny * overlap;

              const aBoost = a.dashTime > 0 ? 1.85 : 1.05;
              const bBoost = b.dashTime > 0 ? 1.85 : 1.05;
              const rvx = b.vx - a.vx;
              const rvy = b.vy - a.vy;
              const velN = rvx * nx + rvy * ny;
              if (velN < 0) {
                const imp = Math.max(150, -velN * 1.15);
                a.vx -= nx * imp * bBoost;
                a.vy -= ny * imp * bBoost;
                b.vx += nx * imp * aBoost;
                b.vy += ny * imp * aBoost;
                a.lastHitBy = b.id;
                b.lastHitBy = a.id;
                fx.burst((a.x + b.x) / 2, (a.y + b.y) / 2, '#FDE68A', 8, 220, 0);
                fx.kickShake(a.dashTime > 0 || b.dashTime > 0 ? 9 : 4);
                soundEngine.billiardHit(0.75);
              }
            }
          }
        }

        // Ring-out checks
        for (const f of fighters) {
          if (!f.alive) continue;
          const dist = Math.hypot(f.x - cx, f.y - cy);
          if (dist > ringR + 8) {
            f.alive = false;
            fx.burst(f.x, f.y, f.color, 22, 280, 90);
            fx.ring(f.x, f.y, 70, f.color);
            fx.text(clamp(f.x, 70, VW - 70), clamp(f.y, 120, VH - 90), `سقط ${f.name}!`, f.color, 22);
            fx.kickShake(10);
            soundEngine.explosion(0.7);
            if (f.lastHitBy === 0 && f.id !== 0) {
              kos += 1;
              score += 55 * df.mult;
              fx.text(cx, cy - 30, '+55 إقصاء!', '#34D399', 26);
            }
          }
        }

        const alive = fighters.filter((f) => f.alive);
        if (alive.length <= 1) {
          const winner = alive[0];
          const won = winner ? winner.id === 0 || (twoHuman && winner.id === 1) : false;
          if (winner && winner.id === 0) score += 100 * df.mult;
          if (won) soundEngine.levelUp();
          else soundEngine.gameOver();
          finishMatch(
            won,
            winner
              ? `البطل: ${winner.name} · الإقصاءات: ${kos} · الصمود: ${Math.round(elapsed)}ث`
              : 'تعادل مذهل خارج الحلبة!'
          );
        } else if (!fighters[0].alive && !twoHuman) {
          soundEngine.gameOver();
          finishMatch(false, `سقطت خارج الحلبة بعد ${Math.round(elapsed)}ث · الإقصاءات: ${kos}`);
        }
      }

      fx.step(dt);
      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);

      // Abyss outer glowing sea/lava
      const bgGrad = ctx.createRadialGradient(cx, cy, ringR * 0.7, cx, cy, VW * 0.9);
      bgGrad.addColorStop(0, bp.palette.bgMid);
      bgGrad.addColorStop(1, '#040812');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, VW, VH);

      // Animated water/lava danger ripple around ring
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 4.5);
      ctx.strokeStyle = `rgba(239,68,68,${0.18 + pulse * 0.22})`;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(cx, cy, ringR + 14 + pulse * 10, 0, Math.PI * 2);
      ctx.stroke();

      // Main sculpted marble sumo ring
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.65)';
      ctx.shadowBlur = 28;
      ctx.shadowOffsetY = 14;
      ctx.fillStyle = floorPat || bp.palette.bgMid;
      ctx.beginPath();
      ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Inner rings & gold rim
      ctx.strokeStyle = bp.palette.accent;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(cx, cy, ringR - 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, ringR * 0.62, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, ringR * 0.26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - ringR, cy);
      ctx.lineTo(cx + ringR, cy);
      ctx.stroke();

      // Stage bumpers
      for (const b of bumpers) {
        drawGlossySphere(ctx, b.x, b.y, b.r, bp.palette.secondary, { rimColor: bp.palette.accent });
      }

      // Wrestlers
      for (const f of fighters) {
        if (!f.alive) continue;
        if (f.dashTime > 0) drawBloomOrb(ctx, f.x, f.y, f.r * 2.1, f.color, 0.55);
        // Dash direction beak
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(f.x + Math.cos(f.angle) * (f.r - 3), f.y + Math.sin(f.angle) * (f.r - 3), 5, 0, Math.PI * 2);
        ctx.fill();
        drawGlossySphere(ctx, f.x, f.y, f.r, f.color, {
          rimColor: f.dashCd <= 0 ? '#FEF08A' : 'rgba(255,255,255,0.2)',
          number: f.id === 0 ? '1' : f.id === 1 ? '2' : f.id === 2 ? '3' : '4',
        });
        // Small cooldown arc under P1
        if (f.id === 0 && f.dashCd > 0) {
          ctx.strokeStyle = 'rgba(254,240,138,0.6)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - f.dashCd / 1.65));
          ctx.stroke();
        }
        drawPlayerBadge(ctx, f.x, f.y - f.r - 16, f.name, f.color, f.id === 0);
      }

      fx.render(ctx);
      drawSpotlightVignette(ctx, VW, VH, 0.25);
      const aliveCount = fighters.filter((f) => f.alive).length;
      drawTopBanner(
        ctx,
        VW,
        `حلبة السومو الملكية · المتبقين: ${aliveCount}/${playerCount}`,
        `قطر الحلبة: ${Math.round(ringR)} · إقصاءاتك: ${kos}`,
        bp.palette.accent
      );
      ctx.restore();

      if (!ended) raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
    };
  }, [difficulty, game.id, playerCount, rawLevel, resetSignal, twoHuman]);

  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden">
      <canvas ref={canvasRef} className="h-full w-full touch-none select-none" />
      <ModeBar playerCount={playerCount} onCount={setPlayerCount} twoHuman={twoHuman} onTwoHuman={setTwoHuman} />
      <button
        type="button"
        onClick={() => { dashTriggerRef.current += 1; }}
        className="pointer-events-auto absolute bottom-5 left-1/2 z-10 -translate-x-1/2 rounded-2xl border-2 border-[#FEF08A] bg-gradient-to-b from-[#38BDF8] to-[#0284C7] px-6 py-2.5 text-sm font-extrabold text-white shadow-[0_8px_24px_rgba(56,189,248,0.45)] active:scale-95"
      >
        ⚡ اندفاع قوي (Space)
      </button>
    </div>
  );
};

// ================= #112 BOMB RELAY (تمرير القنبلة الموقوتة) =================
const BombRelayGame: React.FC<GameRuntimeProps> = ({
  game,
  resetSignal,
  difficulty,
  level: rawLevel = 1,
  onScoreChange,
  onFinish,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { playerCount, setPlayerCount, twoHuman, setTwoHuman } = useCompactModeControls(4, false);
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
    const VH = 740;
    let vp = fitViewport(canvas, VW, VH);
    const stage = effStage(rawLevel);
    const bp = getStageBlueprint(game.id, stage);
    const rng = createStageRng(game.id * 53 + stage * 47);
    const df = diffFactor(difficulty, stage);
    const fx = new JuiceFX();

    const arena = { x: 28, y: 112, w: VW - 56, h: VH - 146 };
    const pillars = Array.from({ length: 3 + (stage % 3) }, (_, i) => {
      const col = i % 2 === 0 ? 0.3 : 0.7;
      const row = 0.25 + (Math.floor(i / 2) * 0.28) + rng() * 0.08;
      return {
        x: arena.x + arena.w * col + (rng() - 0.5) * 40,
        y: arena.y + arena.h * row,
        r: 26 + rng() * 8,
      };
    });

    interface Runner {
      id: number;
      x: number;
      y: number;
      vx: number;
      vy: number;
      r: number;
      color: string;
      name: string;
      alive: boolean;
      speedBoost: number;
    }

    const runners: Runner[] = Array.from({ length: playerCount }, (_, i) => ({
      id: i,
      x: arena.x + (i % 2 === 0 ? 85 : arena.w - 85),
      y: arena.y + (i < 2 ? 90 : arena.h - 90),
      vx: 0,
      vy: 0,
      r: 22,
      color: PLAYER_COLORS[i],
      name: PLAYER_NAMES[i],
      alive: true,
      speedBoost: 0,
    }));

    let holderId = Math.floor(rng() * playerCount);
    let fuseMax = Math.max(6.5, 11.5 - stage * 0.03);
    let fuse = fuseMax;
    let passCd = 0;
    let tickTimer = 0;
    let score = 0;
    let ended = false;
    let pointerActive = false;
    let px = VW / 2;
    let py = VH / 2;
    const keys = new Set<string>();

    const toLocal = (cx: number, cy: number) => {
      const rect = canvas.getBoundingClientRect();
      return { x: (cx - rect.left - vp.ox) / vp.scale, y: (cy - rect.top - vp.oy) / vp.scale };
    };
    const onDown = (e: PointerEvent) => {
      soundEngine.unlock();
      pointerActive = true;
      const pt = toLocal(e.clientX, e.clientY);
      px = pt.x; py = pt.y;
    };
    const onMove = (e: PointerEvent) => {
      if (!pointerActive) return;
      const pt = toLocal(e.clientX, e.clientY);
      px = pt.x; py = pt.y;
    };
    const onUp = () => { pointerActive = false; };
    const onKeyDown = (e: KeyboardEvent) => keys.add(e.code);
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };

    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', onResize);

    const floorPat = getSurfacePattern(ctx, stage % 2 === 0 ? 'carbon' : 'slate');
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (!ended) {
        passCd = Math.max(0, passCd - dt);
        fuse -= dt;
        tickTimer -= dt;
        if (tickTimer <= 0) {
          tickTimer = Math.max(0.14, fuse * 0.14);
          soundEngine.tick(fuse < 3.2);
        }

        if (holderId !== 0) {
          score += dt * 7 * df.mult;
          onScoreRef.current(Math.round(score));
        }

        for (const r of runners) {
          if (!r.alive) continue;
          let ax = 0;
          let ay = 0;
          if (r.id === 0) {
            if (keys.has('ArrowLeft') || (!twoHuman && keys.has('KeyA'))) ax -= 1;
            if (keys.has('ArrowRight') || (!twoHuman && keys.has('KeyD'))) ax += 1;
            if (keys.has('ArrowUp') || (!twoHuman && keys.has('KeyW'))) ay -= 1;
            if (keys.has('ArrowDown') || (!twoHuman && keys.has('KeyS'))) ay += 1;
            if (pointerActive && ax === 0 && ay === 0) {
              const dx = px - r.x;
              const dy = py - r.y;
              if (Math.hypot(dx, dy) > 10) {
                ax = dx / Math.hypot(dx, dy);
                ay = dy / Math.hypot(dx, dy);
              }
            }
          } else if (r.id === 1 && twoHuman) {
            if (keys.has('KeyA')) ax -= 1;
            if (keys.has('KeyD')) ax += 1;
            if (keys.has('KeyW')) ay -= 1;
            if (keys.has('KeyS')) ay += 1;
          } else {
            const holder = runners[holderId];
            if (r.id === holderId) {
              let best: Runner | null = null;
              let bd = Infinity;
              for (const o of runners) {
                if (!o.alive || o.id === r.id) continue;
                const d = Math.hypot(o.x - r.x, o.y - r.y);
                if (d < bd) { bd = d; best = o; }
              }
              if (best) {
                ax = (best.x - r.x) / (bd || 1);
                ay = (best.y - r.y) / (bd || 1);
              }
            } else if (holder && holder.alive) {
              const dx = r.x - holder.x;
              const dy = r.y - holder.y;
              const d = Math.hypot(dx, dy) || 1;
              ax = dx / d;
              ay = dy / d;
              // Gently avoid walls while fleeing
              if (r.x < arena.x + 65) ax += 0.9;
              if (r.x > arena.x + arena.w - 65) ax -= 0.9;
              if (r.y < arena.y + 65) ay += 0.9;
              if (r.y > arena.y + arena.h - 65) ay -= 0.9;
            }
          }

          const len = Math.hypot(ax, ay);
          const isHolder = r.id === holderId;
          const speed = (isHolder ? 255 : 218) * (r.id === 0 || (r.id === 1 && twoHuman) ? 1.06 : Math.min(1.12, 0.8 + df.ai * 0.16));
          if (len > 0.01) {
            r.vx += ((ax / len) * speed - r.vx) * Math.min(1, dt * 11);
            r.vy += ((ay / len) * speed - r.vy) * Math.min(1, dt * 11);
          } else {
            r.vx *= Math.pow(0.05, dt);
            r.vy *= Math.pow(0.05, dt);
          }
          r.x = clamp(r.x + r.vx * dt, arena.x + r.r, arena.x + arena.w - r.r);
          r.y = clamp(r.y + r.vy * dt, arena.y + r.r, arena.y + arena.h - r.r);

          for (const p of pillars) {
            const dx = r.x - p.x;
            const dy = r.y - p.y;
            const d = Math.hypot(dx, dy);
            if (d < r.r + p.r && d > 0.001) {
              r.x = p.x + (dx / d) * (r.r + p.r);
              r.y = p.y + (dy / d) * (r.r + p.r);
            }
          }
        }

        // Bomb passing
        const holder = runners[holderId];
        if (holder && holder.alive && passCd <= 0) {
          for (const o of runners) {
            if (!o.alive || o.id === holderId) continue;
            const d = Math.hypot(o.x - holder.x, o.y - holder.y);
            if (d < o.r + holder.r + 4) {
              holderId = o.id;
              passCd = 0.72;
              fx.ring(o.x, o.y, 56, '#EF4444');
              fx.text(o.x, o.y - 34, 'مرّرت القنبلة!', '#FEF08A', 18);
              soundEngine.gate(true);
              if (holder.id === 0) score += 25 * df.mult;
              break;
            }
          }
        }

        // Explosion!
        if (fuse <= 0 && holder && holder.alive) {
          holder.alive = false;
          fx.burst(holder.x, holder.y, '#EF4444', 32, 320, 80);
          fx.burst(holder.x, holder.y, '#FACC15', 18, 220, 40);
          fx.ring(holder.x, holder.y, 120, '#F97316');
          fx.kickShake(16);
          soundEngine.explosion(1);
          const alive = runners.filter((r) => r.alive);
          if (alive.length <= 1 || (!runners[0].alive && !twoHuman)) {
            ended = true;
            const winner = alive[0];
            const won = Boolean(winner && (winner.id === 0 || (twoHuman && winner.id === 1)));
            if (winner && winner.id === 0) score += 120 * df.mult;
            if (won) soundEngine.levelUp();
            else soundEngine.gameOver();
            onScoreRef.current(Math.round(score));
            onFinishRef.current({
              won,
              score: Math.round(score),
              subtitle: winner ? `الناجي الوحيد: ${winner.name}!` : `انفجرت القنبلة بيد ${holder.name}!`,
            });
          } else {
            const nextHolder = alive[Math.floor(Math.random() * alive.length)];
            holderId = nextHolder.id;
            fuseMax = Math.max(5.5, fuseMax - 1.2);
            fuse = fuseMax;
            passCd = 0.8;
            fx.text(nextHolder.x, nextHolder.y - 34, 'جولة جديدة!', '#FACC15', 22);
          }
        }
      }

      fx.step(dt);
      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);

      ctx.fillStyle = floorPat || bp.palette.bgMid;
      ctx.beginPath();
      ctx.roundRect(arena.x, arena.y, arena.w, arena.h, 20);
      ctx.fill();
      ctx.strokeStyle = `${bp.palette.accent}AA`;
      ctx.lineWidth = 4;
      ctx.stroke();

      // Pillars
      for (const p of pillars) {
        drawGlossySphere(ctx, p.x, p.y, p.r, bp.palette.bgTop, { rimColor: bp.palette.accent });
      }

      // Runners
      for (const r of runners) {
        if (!r.alive) continue;
        const isHolder = r.id === holderId;
        if (isHolder) {
          const pulse = 0.5 + 0.5 * Math.sin(now * (fuse < 3 ? 0.025 : 0.01));
          drawBloomOrb(ctx, r.x, r.y, r.r * 2.5 + pulse * 14, '#EF4444', 0.48 + pulse * 0.25);
        }
        drawGlossySphere(ctx, r.x, r.y, r.r, r.color, {
          rimColor: isHolder ? '#EF4444' : '#FFFFFF66',
          number: `${r.id + 1}`,
        });
        if (isHolder) {
          ctx.font = '24px serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('💣', r.x, r.y - r.r - 12);
          // Fuse arc
          ctx.strokeStyle = fuse < 3 ? '#EF4444' : '#FACC15';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(r.x, r.y, r.r + 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, fuse / fuseMax));
          ctx.stroke();
        } else {
          drawPlayerBadge(ctx, r.x, r.y - r.r - 15, r.name, r.color, r.id === 0);
        }
      }

      fx.render(ctx);
      drawSpotlightVignette(ctx, VW, VH, 0.25);
      const holder = runners[holderId];
      drawTopBanner(
        ctx,
        VW,
        `💣 القنبلة مع: ${holder?.alive ? holder.name : '—'} · ${Math.max(0, fuse).toFixed(1)}ث`,
        `الناجون: ${runners.filter((r) => r.alive).length}/${playerCount} · نقاطك: ${Math.round(score)}`,
        fuse < 3 ? '#EF4444' : bp.palette.accent
      );
      ctx.restore();
      if (!ended) raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
    };
  }, [difficulty, game.id, playerCount, rawLevel, resetSignal, twoHuman]);

  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden">
      <canvas ref={canvasRef} className="h-full w-full touch-none select-none" />
      <ModeBar playerCount={playerCount} onCount={setPlayerCount} twoHuman={twoHuman} onTwoHuman={setTwoHuman} />
    </div>
  );
};

// ================= #114 TRON LIGHT DUEL (درّاجات الضوء النيونية) =================
const TronLightDuelGame: React.FC<GameRuntimeProps> = ({
  game,
  resetSignal,
  difficulty,
  level: rawLevel = 1,
  onScoreChange,
  onFinish,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { playerCount, setPlayerCount, twoHuman, setTwoHuman } = useCompactModeControls(4, false);
  const dirCmdRef = useRef<number | null>(null);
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
    const VH = 740;
    let vp = fitViewport(canvas, VW, VH);
    const stage = effStage(rawLevel);
    const bp = getStageBlueprint(game.id, stage);
    const df = diffFactor(difficulty, stage);
    const fx = new JuiceFX();

    const cols = 40;
    const rows = 48;
    const cell = 12;
    const ox = (VW - cols * cell) / 2;
    const oy = 118;
    const grid = new Int8Array(cols * rows).fill(-1);

    const DIRS = [
      { dx: 1, dy: 0 },
      { dx: 0, dy: 1 },
      { dx: -1, dy: 0 },
      { dx: 0, dy: -1 },
    ];

    interface Cycle {
      id: number;
      gx: number;
      gy: number;
      dir: number;
      nextDir: number;
      alive: boolean;
      color: string;
      name: string;
    }

    const starts = [
      { gx: 7, gy: 38, dir: 3 },
      { gx: cols - 8, gy: 9, dir: 1 },
      { gx: cols - 8, gy: 38, dir: 2 },
      { gx: 7, gy: 9, dir: 0 },
    ];
    const cycles: Cycle[] = Array.from({ length: playerCount }, (_, i) => {
      const s = starts[i];
      grid[s.gy * cols + s.gx] = i;
      return { id: i, gx: s.gx, gy: s.gy, dir: s.dir, nextDir: s.dir, alive: true, color: PLAYER_COLORS[i], name: PLAYER_NAMES[i] };
    });

    const isFree = (gx: number, gy: number) =>
      gx >= 0 && gx < cols && gy >= 0 && gy < rows && grid[gy * cols + gx] === -1;

    const stepInterval = Math.max(0.055, 0.115 - stage * 0.0005 - (difficulty === 'pro' ? 0.014 : difficulty === 'hard' ? 0.007 : 0));
    let accum = 0;
    let score = 0;
    let ended = false;
    let swipeStart: { x: number; y: number } | null = null;

    const trySetDir = (c: Cycle, d: number) => {
      if ((c.dir + 2) % 4 !== d) c.nextDir = d;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const p1 = cycles[0];
      if (p1) {
        if (e.code === 'ArrowRight' || (!twoHuman && e.code === 'KeyD')) trySetDir(p1, 0);
        if (e.code === 'ArrowDown' || (!twoHuman && e.code === 'KeyS')) trySetDir(p1, 1);
        if (e.code === 'ArrowLeft' || (!twoHuman && e.code === 'KeyA')) trySetDir(p1, 2);
        if (e.code === 'ArrowUp' || (!twoHuman && e.code === 'KeyW')) trySetDir(p1, 3);
      }
      if (twoHuman && cycles[1]) {
        const p2 = cycles[1];
        if (e.code === 'KeyD') trySetDir(p2, 0);
        if (e.code === 'KeyS') trySetDir(p2, 1);
        if (e.code === 'KeyA') trySetDir(p2, 2);
        if (e.code === 'KeyW') trySetDir(p2, 3);
      }
    };
    const onDown = (e: PointerEvent) => {
      soundEngine.unlock();
      swipeStart = { x: e.clientX, y: e.clientY };
    };
    const onUp = (e: PointerEvent) => {
      if (!swipeStart || !cycles[0]) return;
      const dx = e.clientX - swipeStart.x;
      const dy = e.clientY - swipeStart.y;
      swipeStart = null;
      if (Math.hypot(dx, dy) > 18) {
        if (Math.abs(dx) > Math.abs(dy)) trySetDir(cycles[0], dx > 0 ? 0 : 2);
        else trySetDir(cycles[0], dy > 0 ? 1 : 3);
      }
    };
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };

    window.addEventListener('keydown', onKeyDown);
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('resize', onResize);

    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (!ended) {
        if (dirCmdRef.current !== null && cycles[0]) {
          trySetDir(cycles[0], dirCmdRef.current);
          dirCmdRef.current = null;
        }
        accum += dt;
        while (accum >= stepInterval && !ended) {
          accum -= stepInterval;
          score += 2 * df.mult;
          onScoreRef.current(Math.round(score));

          for (const c of cycles) {
            if (!c.alive) continue;
            // AI lookahead
            if (c.id !== 0 && !(twoHuman && c.id === 1)) {
              const fwd = DIRS[c.dir];
              const nx = c.gx + fwd.dx;
              const ny = c.gy + fwd.dy;
              if (!isFree(nx, ny) || Math.random() < 0.04) {
                const candidates = [c.dir, (c.dir + 1) % 4, (c.dir + 3) % 4].filter((d) =>
                  isFree(c.gx + DIRS[d].dx, c.gy + DIRS[d].dy)
                );
                if (candidates.length > 0) {
                  let best = candidates[0];
                  let bestRoom = -1;
                  for (const d of candidates) {
                    let room = 0;
                    for (let k = 1; k <= 8; k++) {
                      if (isFree(c.gx + DIRS[d].dx * k, c.gy + DIRS[d].dy * k)) room++;
                      else break;
                    }
                    if (room > bestRoom) { bestRoom = room; best = d; }
                  }
                  c.nextDir = best;
                }
              }
            }
            c.dir = c.nextDir;
            c.gx += DIRS[c.dir].dx;
            c.gy += DIRS[c.dir].dy;
            if (!isFree(c.gx, c.gy)) {
              c.alive = false;
              const wx = ox + clamp(c.gx, 0, cols - 1) * cell + cell / 2;
              const wy = oy + clamp(c.gy, 0, rows - 1) * cell + cell / 2;
              fx.burst(wx, wy, c.color, 20, 240, 20);
              fx.ring(wx, wy, 56, c.color);
              fx.kickShake(9);
              soundEngine.explosion(0.65);
            } else {
              grid[c.gy * cols + c.gx] = c.id;
            }
          }

          const alive = cycles.filter((c) => c.alive);
          if (alive.length <= 1 || (!cycles[0].alive && !twoHuman)) {
            ended = true;
            const winner = alive[0];
            const won = Boolean(winner && (winner.id === 0 || (twoHuman && winner.id === 1)));
            if (won) { score += 110 * df.mult; soundEngine.levelUp(); }
            else soundEngine.gameOver();
            onScoreRef.current(Math.round(score));
            onFinishRef.current({
              won,
              score: Math.round(score),
              subtitle: winner ? `انتصرت درّاجة ${winner.name}!` : 'تصادم نيوني مزدوج!',
            });
          }
        }
      }

      fx.step(dt);
      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);

      ctx.fillStyle = '#040A17';
      ctx.fillRect(ox, oy, cols * cell, rows * cell);

      // Subtle neon grid lines
      ctx.strokeStyle = `${bp.palette.accent}1C`;
      ctx.lineWidth = 1;
      for (let x = 0; x <= cols; x += 2) {
        ctx.beginPath(); ctx.moveTo(ox + x * cell, oy); ctx.lineTo(ox + x * cell, oy + rows * cell); ctx.stroke();
      }
      for (let y = 0; y <= rows; y += 2) {
        ctx.beginPath(); ctx.moveTo(ox, oy + y * cell); ctx.lineTo(ox + cols * cell, oy + y * cell); ctx.stroke();
      }

      // Solid light trails
      for (let gy = 0; gy < rows; gy++) {
        for (let gx = 0; gx < cols; gx++) {
          const val = grid[gy * cols + gx];
          if (val >= 0) {
            ctx.fillStyle = PLAYER_COLORS[val];
            ctx.fillRect(ox + gx * cell + 1, oy + gy * cell + 1, cell - 2, cell - 2);
          }
        }
      }

      // Bike heads with additive bloom
      for (const c of cycles) {
        if (!c.alive) continue;
        const hx = ox + c.gx * cell + cell / 2;
        const hy = oy + c.gy * cell + cell / 2;
        drawBloomOrb(ctx, hx, hy, 24, c.color, 0.72);
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(hx, hy, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.strokeStyle = bp.palette.accent;
      ctx.lineWidth = 3;
      ctx.strokeRect(ox, oy, cols * cell, rows * cell);

      fx.render(ctx);
      drawSpotlightVignette(ctx, VW, VH, 0.2);
      drawTopBanner(
        ctx,
        VW,
        `درّاجات الضوء · الصامدون: ${cycles.filter((c) => c.alive).length}/${playerCount}`,
        `اسحب للشاشه أو استخدم الأسهم للتوجيه`,
        '#22D3EE'
      );
      ctx.restore();
      if (!ended) raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('resize', onResize);
    };
  }, [difficulty, game.id, playerCount, rawLevel, resetSignal, twoHuman]);

  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden">
      <canvas ref={canvasRef} className="h-full w-full touch-none select-none" />
      <ModeBar playerCount={playerCount} onCount={setPlayerCount} twoHuman={twoHuman} onTwoHuman={setTwoHuman} />
      {/* Compact D-Pad for instant mobile turning */}
      <div className="pointer-events-auto absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2">
        {[
          { label: '↑', dir: 3 },
          { label: '←', dir: 2 },
          { label: '↓', dir: 1 },
          { label: '→', dir: 0 },
        ].map((b) => (
          <button
            key={b.dir}
            type="button"
            onPointerDown={() => { dirCmdRef.current = b.dir; }}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#22D3EE]/50 bg-[#08172D]/85 text-lg font-extrabold text-[#BAE6FD] active:scale-90 active:bg-[#22D3EE]/30"
          >
            {b.label}
          </button>
        ))}
      </div>
    </div>
  );
};

// ================= #115 COLOR CLASH FLOOR (حرب البلاط الملوّن) =================
const ColorClashFloorGame: React.FC<GameRuntimeProps> = ({
  game,
  resetSignal,
  difficulty,
  level: rawLevel = 1,
  onScoreChange,
  onFinish,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { playerCount, setPlayerCount, twoHuman, setTwoHuman } = useCompactModeControls(4, false);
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
    const VH = 740;
    let vp = fitViewport(canvas, VW, VH);
    const stage = effStage(rawLevel);
    const bp = getStageBlueprint(game.id, stage);
    const df = diffFactor(difficulty, stage);
    const fx = new JuiceFX();

    const cols = 10;
    const rows = 11;
    const tile = 46;
    const ox = (VW - cols * tile) / 2;
    const oy = 148;
    const tiles = new Int8Array(cols * rows).fill(-1);

    const painters = Array.from({ length: playerCount }, (_, i) => ({
      id: i,
      x: ox + (i % 2 === 0 ? tile * 1.5 : (cols - 1.5) * tile),
      y: oy + (i < 2 ? tile * 1.5 : (rows - 1.5) * tile),
      vx: 0,
      vy: 0,
      r: 20,
      color: PLAYER_COLORS[i],
      name: PLAYER_NAMES[i],
      targetX: 0,
      targetY: 0,
      aiTimer: 0,
    }));

    let bombOrb: { x: number; y: number; active: boolean; timer: number } = { x: VW / 2, y: oy + rows * tile / 2, active: true, timer: 5 };
    let remaining = 35;
    let ended = false;
    let pointerActive = false;
    let px = VW / 2;
    let py = VH / 2;
    const keys = new Set<string>();

    const toLocal = (cx: number, cy: number) => {
      const rect = canvas.getBoundingClientRect();
      return { x: (cx - rect.left - vp.ox) / vp.scale, y: (cy - rect.top - vp.oy) / vp.scale };
    };
    const onDown = (e: PointerEvent) => { soundEngine.unlock(); pointerActive = true; const pt = toLocal(e.clientX, e.clientY); px = pt.x; py = pt.y; };
    const onMove = (e: PointerEvent) => { if (!pointerActive) return; const pt = toLocal(e.clientX, e.clientY); px = pt.x; py = pt.y; };
    const onUp = () => { pointerActive = false; };
    const onKeyDown = (e: KeyboardEvent) => keys.add(e.code);
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };

    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', onResize);

    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const counts = [0, 0, 0, 0];
      for (let i = 0; i < tiles.length; i++) if (tiles[i] >= 0) counts[tiles[i]]++;

      if (!ended) {
        remaining = Math.max(0, remaining - dt);
        if (!bombOrb.active) {
          bombOrb.timer -= dt;
          if (bombOrb.timer <= 0) {
            bombOrb.active = true;
            bombOrb.x = ox + (1 + Math.floor(Math.random() * (cols - 2)) + 0.5) * tile;
            bombOrb.y = oy + (1 + Math.floor(Math.random() * (rows - 2)) + 0.5) * tile;
          }
        }

        for (const p of painters) {
          let ax = 0;
          let ay = 0;
          if (p.id === 0) {
            if (keys.has('ArrowLeft') || (!twoHuman && keys.has('KeyA'))) ax -= 1;
            if (keys.has('ArrowRight') || (!twoHuman && keys.has('KeyD'))) ax += 1;
            if (keys.has('ArrowUp') || (!twoHuman && keys.has('KeyW'))) ay -= 1;
            if (keys.has('ArrowDown') || (!twoHuman && keys.has('KeyS'))) ay += 1;
            if (pointerActive && ax === 0 && ay === 0) {
              const dx = px - p.x;
              const dy = py - p.y;
              if (Math.hypot(dx, dy) > 8) { ax = dx / Math.hypot(dx, dy); ay = dy / Math.hypot(dx, dy); }
            }
          } else if (p.id === 1 && twoHuman) {
            if (keys.has('KeyA')) ax -= 1;
            if (keys.has('KeyD')) ax += 1;
            if (keys.has('KeyW')) ay -= 1;
            if (keys.has('KeyS')) ay += 1;
          } else {
            p.aiTimer -= dt;
            if (p.aiTimer <= 0) {
              p.aiTimer = 0.7 + Math.random() * 0.7;
              if (bombOrb.active && Math.random() < 0.45) {
                p.targetX = bombOrb.x; p.targetY = bombOrb.y;
              } else {
                const rgx = Math.floor(Math.random() * cols);
                const rgy = Math.floor(Math.random() * rows);
                p.targetX = ox + (rgx + 0.5) * tile;
                p.targetY = oy + (rgy + 0.5) * tile;
              }
            }
            const dx = p.targetX - p.x;
            const dy = p.targetY - p.y;
            const d = Math.hypot(dx, dy) || 1;
            ax = dx / d;
            ay = dy / d;
          }

          const len = Math.hypot(ax, ay);
          const speed = p.id === 0 || (p.id === 1 && twoHuman) ? 285 : 225 * Math.min(1.12, 0.78 + df.ai * 0.16);
          if (len > 0.01) {
            p.vx = (ax / len) * speed;
            p.vy = (ay / len) * speed;
          } else {
            p.vx *= 0.8; p.vy *= 0.8;
          }
          p.x = clamp(p.x + p.vx * dt, ox + 18, ox + cols * tile - 18);
          p.y = clamp(p.y + p.vy * dt, oy + 18, oy + rows * tile - 18);

          const gx = clamp(Math.floor((p.x - ox) / tile), 0, cols - 1);
          const gy = clamp(Math.floor((p.y - oy) / tile), 0, rows - 1);
          const idx = gy * cols + gx;
          if (tiles[idx] !== p.id) {
            tiles[idx] = p.id;
            fx.burst(ox + gx * tile + tile / 2, oy + gy * tile + tile / 2, p.color, 3, 95, 0);
            if (p.id === 0) soundEngine.woodTap(1 + (gx + gy) * 0.03);
          }

          if (bombOrb.active && Math.hypot(p.x - bombOrb.x, p.y - bombOrb.y) < 32) {
            bombOrb.active = false;
            bombOrb.timer = 6.5;
            for (let dy = -1; dy <= 1; dy++) {
              for (let dx = -1; dx <= 1; dx++) {
                const tx = gx + dx;
                const ty = gy + dy;
                if (tx >= 0 && tx < cols && ty >= 0 && ty < rows) tiles[ty * cols + tx] = p.id;
              }
            }
            fx.ring(p.x, p.y, 90, p.color);
            fx.burst(p.x, p.y, p.color, 20, 240, 0);
            fx.text(p.x, p.y - 28, 'انفجار ألوان!', '#FEF08A', 20);
            fx.kickShake(8);
            soundEngine.explosion(0.6);
          }
        }

        onScoreRef.current(counts[0]);
        if (remaining <= 0) {
          ended = true;
          let winId = 0;
          for (let i = 1; i < playerCount; i++) if (counts[i] > counts[winId]) winId = i;
          const won = winId === 0 || (twoHuman && winId === 1);
          if (won) soundEngine.levelUp();
          else soundEngine.gameOver();
          onFinishRef.current({
            won,
            score: counts[0] * 10,
            subtitle: `البطل: ${PLAYER_NAMES[winId]} (${counts[winId]} مربع) · مربعاتك: ${counts[0]}`,
          });
        }
      }

      fx.step(dt);
      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);

      // Painted tile floor
      for (let gy = 0; gy < rows; gy++) {
        for (let gx = 0; gx < cols; gx++) {
          const val = tiles[gy * cols + gx];
          ctx.fillStyle = val >= 0 ? PLAYER_COLORS[val] : '#17253B';
          ctx.beginPath();
          ctx.roundRect(ox + gx * tile + 2, oy + gy * tile + 2, tile - 4, tile - 4, 8);
          ctx.fill();
          if (val >= 0) {
            ctx.fillStyle = 'rgba(255,255,255,0.16)';
            ctx.fillRect(ox + gx * tile + 6, oy + gy * tile + 5, tile - 16, 6);
          }
        }
      }

      // Splash bomb orb
      if (bombOrb.active) {
        drawBloomOrb(ctx, bombOrb.x, bombOrb.y, 26, '#FACC15', 0.65);
        ctx.font = '24px serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🎨', bombOrb.x, bombOrb.y);
      }

      // Painters
      for (const p of painters) {
        drawGlossySphere(ctx, p.x, p.y, p.r, p.color, { rimColor: '#FFFFFF', number: `${p.id + 1}` });
      }

      // Live score pills bar above board
      const bw = (cols * tile) / playerCount;
      for (let i = 0; i < playerCount; i++) {
        ctx.fillStyle = 'rgba(8,17,32,0.8)';
        ctx.beginPath();
        ctx.roundRect(ox + i * bw + 2, 114, bw - 4, 26, 7);
        ctx.fill();
        ctx.fillStyle = PLAYER_COLORS[i];
        ctx.font = '800 13px "Cairo", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${PLAYER_NAMES[i]}: ${counts[i]}`, ox + i * bw + bw / 2, 127.5);
      }

      fx.render(ctx);
      drawSpotlightVignette(ctx, VW, VH, 0.2);
      drawTopBanner(
        ctx,
        VW,
        `حرب البلاط الملوّن · المتبقي: ${Math.ceil(remaining)}ث`,
        `التقط أيقونة 🎨 لصبغ 9 مربعات دفعة واحدة!`,
        bp.palette.accent
      );
      ctx.restore();
      if (!ended) raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
    };
  }, [difficulty, game.id, playerCount, rawLevel, resetSignal, twoHuman]);

  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden">
      <canvas ref={canvasRef} className="h-full w-full touch-none select-none" />
      <ModeBar playerCount={playerCount} onCount={setPlayerCount} twoHuman={twoHuman} onTwoHuman={setTwoHuman} />
    </div>
  );
};

// ================= #116 CROWN THIEF (سرقة التاج الذهبي) =================
const CrownThiefGame: React.FC<GameRuntimeProps> = ({
  game,
  resetSignal,
  difficulty,
  level: rawLevel = 1,
  onScoreChange,
  onFinish,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { playerCount, setPlayerCount, twoHuman, setTwoHuman } = useCompactModeControls(4, false);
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
    const VH = 740;
    let vp = fitViewport(canvas, VW, VH);
    const stage = effStage(rawLevel);
    const bp = getStageBlueprint(game.id, stage);
    const df = diffFactor(difficulty, stage);
    const fx = new JuiceFX();

    const arena = { x: 26, y: 146, w: VW - 52, h: VH - 178 };
    const pillars = [
      { x: arena.x + arena.w * 0.28, y: arena.y + arena.h * 0.3, r: 26 },
      { x: arena.x + arena.w * 0.72, y: arena.y + arena.h * 0.3, r: 26 },
      { x: arena.x + arena.w * 0.28, y: arena.y + arena.h * 0.7, r: 26 },
      { x: arena.x + arena.w * 0.72, y: arena.y + arena.h * 0.7, r: 26 },
    ];

    const players = Array.from({ length: playerCount }, (_, i) => ({
      id: i,
      x: arena.x + (i % 2 === 0 ? 70 : arena.w - 70),
      y: arena.y + (i < 2 ? 70 : arena.h - 70),
      vx: 0,
      vy: 0,
      r: 22,
      color: PLAYER_COLORS[i],
      name: PLAYER_NAMES[i],
      pts: 0,
    }));

    const crown = { x: VW / 2, y: arena.y + arena.h / 2, holder: -1, stealCd: 0 };
    const targetPts = 100;
    let ended = false;
    let pointerActive = false;
    let px = VW / 2;
    let py = VH / 2;
    const keys = new Set<string>();

    const toLocal = (cx: number, cy: number) => {
      const rect = canvas.getBoundingClientRect();
      return { x: (cx - rect.left - vp.ox) / vp.scale, y: (cy - rect.top - vp.oy) / vp.scale };
    };
    const onDown = (e: PointerEvent) => { soundEngine.unlock(); pointerActive = true; const pt = toLocal(e.clientX, e.clientY); px = pt.x; py = pt.y; };
    const onMove = (e: PointerEvent) => { if (!pointerActive) return; const pt = toLocal(e.clientX, e.clientY); px = pt.x; py = pt.y; };
    const onUp = () => { pointerActive = false; };
    const onKeyDown = (e: KeyboardEvent) => keys.add(e.code);
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };

    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', onResize);

    const floorPat = getSurfacePattern(ctx, 'marble');
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (!ended) {
        crown.stealCd = Math.max(0, crown.stealCd - dt);
        if (crown.holder >= 0) {
          const hp = players[crown.holder];
          hp.pts = Math.min(targetPts, hp.pts + 10.5 * dt);
          crown.x = hp.x;
          crown.y = hp.y - hp.r - 12;
          if (hp.id === 0) onScoreRef.current(Math.round(hp.pts));
          if (hp.pts >= targetPts) {
            ended = true;
            const won = hp.id === 0 || (twoHuman && hp.id === 1);
            if (won) soundEngine.levelUp();
            else soundEngine.gameOver();
            onFinishRef.current({ won, score: Math.round(players[0].pts), subtitle: `تُوّج الملك: ${hp.name}!` });
          }
        }

        for (const p of players) {
          let ax = 0;
          let ay = 0;
          if (p.id === 0) {
            if (keys.has('ArrowLeft') || (!twoHuman && keys.has('KeyA'))) ax -= 1;
            if (keys.has('ArrowRight') || (!twoHuman && keys.has('KeyD'))) ax += 1;
            if (keys.has('ArrowUp') || (!twoHuman && keys.has('KeyW'))) ay -= 1;
            if (keys.has('ArrowDown') || (!twoHuman && keys.has('KeyS'))) ay += 1;
            if (pointerActive && ax === 0 && ay === 0) {
              const dx = px - p.x;
              const dy = py - p.y;
              if (Math.hypot(dx, dy) > 8) { ax = dx / Math.hypot(dx, dy); ay = dy / Math.hypot(dx, dy); }
            }
          } else if (p.id === 1 && twoHuman) {
            if (keys.has('KeyA')) ax -= 1;
            if (keys.has('KeyD')) ax += 1;
            if (keys.has('KeyW')) ay -= 1;
            if (keys.has('KeyS')) ay += 1;
          } else {
            if (crown.holder === p.id) {
              // Flee from closest opponent
              let closest = players[0];
              let bestD = Infinity;
              for (const o of players) {
                if (o.id === p.id) continue;
                const d = Math.hypot(o.x - p.x, o.y - p.y);
                if (d < bestD) { bestD = d; closest = o; }
              }
              ax = (p.x - closest.x) / (bestD || 1);
              ay = (p.y - closest.y) / (bestD || 1);
              if (p.x < arena.x + 70) ax += 1;
              if (p.x > arena.x + arena.w - 70) ax -= 1;
              if (p.y < arena.y + 70) ay += 1;
              if (p.y > arena.y + arena.h - 70) ay -= 1;
            } else {
              const tx = crown.holder >= 0 ? players[crown.holder].x : crown.x;
              const ty = crown.holder >= 0 ? players[crown.holder].y : crown.y;
              const dx = tx - p.x;
              const dy = ty - p.y;
              const d = Math.hypot(dx, dy) || 1;
              ax = dx / d; ay = dy / d;
            }
          }

          const len = Math.hypot(ax, ay);
          const isCrown = crown.holder === p.id;
          const speed = (isCrown ? 212 : 244) * (p.id === 0 || (p.id === 1 && twoHuman) ? 1.07 : Math.min(1.12, 0.8 + df.ai * 0.16));
          if (len > 0.01) {
            p.vx += ((ax / len) * speed - p.vx) * Math.min(1, dt * 10);
            p.vy += ((ay / len) * speed - p.vy) * Math.min(1, dt * 10);
          } else {
            p.vx *= 0.82; p.vy *= 0.82;
          }
          p.x = clamp(p.x + p.vx * dt, arena.x + p.r, arena.x + arena.w - p.r);
          p.y = clamp(p.y + p.vy * dt, arena.y + p.r, arena.y + arena.h - p.r);

          for (const pl of pillars) {
            const dx = p.x - pl.x;
            const dy = p.y - pl.y;
            const d = Math.hypot(dx, dy);
            if (d < p.r + pl.r && d > 0.001) {
              p.x = pl.x + (dx / d) * (p.r + pl.r);
              p.y = pl.y + (dy / d) * (p.r + pl.r);
            }
          }

          // Pick up loose crown
          if (crown.holder === -1 && Math.hypot(p.x - crown.x, p.y - crown.y) < p.r + 22) {
            crown.holder = p.id;
            crown.stealCd = 0.7;
            fx.ring(p.x, p.y, 58, '#FACC15');
            soundEngine.levelUp();
          }
        }

        // Stealing crown on bump
        if (crown.holder >= 0 && crown.stealCd <= 0) {
          const hp = players[crown.holder];
          for (const o of players) {
            if (o.id === hp.id) continue;
            if (Math.hypot(o.x - hp.x, o.y - hp.y) < o.r + hp.r + 2) {
              crown.holder = o.id;
              crown.stealCd = 0.75;
              const dx = hp.x - o.x;
              const dy = hp.y - o.y;
              const d = Math.hypot(dx, dy) || 1;
              hp.vx = (dx / d) * 320;
              hp.vy = (dy / d) * 320;
              fx.burst(o.x, o.y, '#FACC15', 16, 220, 40);
              fx.text(o.x, o.y - 34, `خطفها ${o.name}!`, '#FACC15', 18);
              fx.kickShake(7);
              soundEngine.clink(0.9);
              break;
            }
          }
        }
      }

      fx.step(dt);
      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);

      ctx.fillStyle = floorPat || bp.palette.bgMid;
      ctx.beginPath();
      ctx.roundRect(arena.x, arena.y, arena.w, arena.h, 20);
      ctx.fill();
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 4;
      ctx.stroke();

      for (const pl of pillars) {
        drawGlossySphere(ctx, pl.x, pl.y, pl.r, bp.palette.bgTop, { rimColor: bp.palette.accent });
      }

      for (const p of players) {
        if (crown.holder === p.id) drawBloomOrb(ctx, p.x, p.y, 44, '#FACC15', 0.55);
        drawGlossySphere(ctx, p.x, p.y, p.r, p.color, { rimColor: crown.holder === p.id ? '#FACC15' : '#FFFFFF66', number: `${p.id + 1}` });
      }

      // Draw sparkling golden crown
      drawBloomOrb(ctx, crown.x, crown.y, 26, '#FACC15', 0.6);
      ctx.font = '26px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('👑', crown.x, crown.y);

      // Score progress bars above arena
      const bw = arena.w / playerCount;
      for (let i = 0; i < playerCount; i++) {
        ctx.fillStyle = 'rgba(8,17,32,0.82)';
        ctx.beginPath();
        ctx.roundRect(arena.x + i * bw + 2, 114, bw - 4, 24, 7);
        ctx.fill();
        ctx.fillStyle = PLAYER_COLORS[i];
        ctx.beginPath();
        ctx.roundRect(arena.x + i * bw + 4, 116, ((bw - 8) * players[i].pts) / targetPts, 20, 6);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '800 11.5px "Cairo", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${PLAYER_NAMES[i]} ${Math.floor(players[i].pts)}`, arena.x + i * bw + bw / 2, 127);
      }

      fx.render(ctx);
      drawSpotlightVignette(ctx, VW, VH, 0.2);
      drawTopBanner(
        ctx,
        VW,
        `👑 سرقة التاج · الهدف: ${targetPts} نقطة`,
        crown.holder >= 0 ? `التاج مع: ${PLAYER_NAMES[crown.holder]}` : 'التقط التاج من وسط القصر!',
        '#FACC15'
      );
      ctx.restore();
      if (!ended) raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
    };
  }, [difficulty, game.id, playerCount, rawLevel, resetSignal, twoHuman]);

  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden">
      <canvas ref={canvasRef} className="h-full w-full touch-none select-none" />
      <ModeBar playerCount={playerCount} onCount={setPlayerCount} twoHuman={twoHuman} onTwoHuman={setTwoHuman} />
    </div>
  );
};

export const PartyArenaPackA: React.FC<GameRuntimeProps> = (props) => {
  switch (props.game.engine) {
    case 'sumoRing':
      return <SumoRingGame {...props} />;
    case 'bombRelay':
      return <BombRelayGame {...props} />;
    case 'tronLightDuel':
      return <TronLightDuelGame {...props} />;
    case 'colorClashFloor':
      return <ColorClashFloorGame {...props} />;
    case 'crownThief':
      return <CrownThiefGame {...props} />;
    default:
      return <SumoRingGame {...props} />;
  }
};
