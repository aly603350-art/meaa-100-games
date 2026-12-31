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

function drawTopBanner(
  ctx: CanvasRenderingContext2D,
  vw: number,
  text: string,
  subText: string,
  accent: string
): void {
  ctx.save();
  ctx.fillStyle = 'rgba(8,17,32,0.78)';
  ctx.strokeStyle = `${accent}AA`;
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

// ================= #113 TUG OF WAR PRO (شدّ الحبل الخارق) =================
const TugOfWarProGame: React.FC<GameRuntimeProps> = ({
  game,
  resetSignal,
  difficulty,
  level: rawLevel = 1,
  onScoreChange,
  onFinish,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [twoHuman, setTwoHuman] = useState(false);
  const pullP1Ref = useRef(0);
  const pullP2Ref = useRef(0);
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
    const df = diffFactor(difficulty, stage);
    const fx = new JuiceFX();

    // ropePos: -1 (P2/Red wins at top) .. +1 (P1/Blue wins at bottom)
    let ropePos = 0;
    let ropeVel = 0;
    let tapsP1 = 0;
    let tapsP2 = 0;
    let feverTimer = 0;
    let aiAccum = 0;
    let lastP1 = pullP1Ref.current;
    let lastP2 = pullP2Ref.current;
    let ended = false;

    const doPull = (side: 1 | 2) => {
      if (ended) return;
      const mult = feverTimer > 0 ? 1.55 : 1;
      if (side === 1) {
        tapsP1++;
        ropeVel += 0.28 * mult;
        fx.burst(VW / 2, VH * 0.5 + ropePos * 200 + 26, '#38BDF8', 7, 150, 40);
        soundEngine.woodTap(1.15);
        onScoreRef.current(tapsP1 * 5);
      } else {
        tapsP2++;
        ropeVel -= 0.28 * mult;
        fx.burst(VW / 2, VH * 0.5 + ropePos * 200 - 26, '#EF4444', 7, 150, -40);
        soundEngine.woodTap(0.9);
      }
      fx.kickShake(3.5);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowDown' || e.code === 'Space' || e.code === 'KeyM') {
        e.preventDefault();
        doPull(1);
      } else if (twoHuman && (e.code === 'ArrowUp' || e.code === 'KeyW')) {
        e.preventDefault();
        doPull(2);
      }
    };
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);

    const lavaPat = getSurfacePattern(ctx, 'lava');
    let raf = 0;
    let last = performance.now();
    let elapsed = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      elapsed += dt;

      if (!ended) {
        if (pullP1Ref.current !== lastP1) { lastP1 = pullP1Ref.current; doPull(1); }
        if (pullP2Ref.current !== lastP2) { lastP2 = pullP2Ref.current; doPull(2); }

        // Periodic Golden Fever bonus window
        if (Math.floor(elapsed) % 9 === 5 && feverTimer <= 0) feverTimer = 2.6;
        feverTimer = Math.max(0, feverTimer - dt);

        if (!twoHuman) {
          const aiRate = Math.min(9.5, 3.6 + df.ai * 1.65 + stage * 0.02);
          aiAccum += dt * aiRate;
          if (aiAccum >= 1) {
            aiAccum -= 1;
            doPull(2);
          }
        }

        ropeVel *= Math.pow(0.14, dt);
        ropePos = clamp(ropePos + ropeVel * dt, -1, 1);

        if (ropePos >= 0.98) {
          ended = true;
          soundEngine.levelUp();
          onFinishRef.current({ won: true, score: Math.max(100, tapsP1 * 8 + Math.round(stage * 5)), subtitle: `انتصار اللاعب الأزرق! (${tapsP1} نقرة)` });
        } else if (ropePos <= -0.98) {
          ended = true;
          if (twoHuman) soundEngine.levelUp();
          else soundEngine.gameOver();
          onFinishRef.current({
            won: false,
            score: tapsP1 * 5,
            subtitle: twoHuman ? `انتصار اللاعب الأحمر! (${tapsP2} نقرة)` : 'سحبك الخصم نحو الحمم! انقر أسرع!',
          });
        }
      }

      fx.step(dt);
      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);

      const midY = VH * 0.5;
      // Top Red side & Bottom Blue side
      ctx.fillStyle = '#331118';
      ctx.fillRect(0, 0, VW, midY - 58);
      ctx.fillStyle = '#0D2642';
      ctx.fillRect(0, midY + 58, VW, midY);

      // Bubbling Lava Chasm across center
      ctx.fillStyle = lavaPat || '#B91C1C';
      ctx.fillRect(0, midY - 58, VW, 116);
      const glow = 0.5 + 0.5 * Math.sin(elapsed * 5);
      ctx.fillStyle = `rgba(249,115,22,${0.25 + glow * 0.25})`;
      ctx.fillRect(0, midY - 58, VW, 116);

      // Victory lines
      ctx.strokeStyle = '#EF4444';
      ctx.setLineDash([12, 8]);
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(28, midY - 205); ctx.lineTo(VW - 28, midY - 205); ctx.stroke();
      ctx.strokeStyle = '#38BDF8';
      ctx.beginPath(); ctx.moveTo(28, midY + 205); ctx.lineTo(VW - 28, midY + 205); ctx.stroke();
      ctx.setLineDash([]);

      // Thick braided rope
      const knotY = midY + ropePos * 205;
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = 22;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(VW / 2, knotY - 220); ctx.lineTo(VW / 2, knotY + 220); ctx.stroke();
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 14;
      ctx.beginPath(); ctx.moveTo(VW / 2, knotY - 220); ctx.lineTo(VW / 2, knotY + 220); ctx.stroke();
      ctx.strokeStyle = '#FDE68A';
      ctx.setLineDash([8, 12]);
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(VW / 2, knotY - 220); ctx.lineTo(VW / 2, knotY + 220); ctx.stroke();
      ctx.setLineDash([]);

      // Fighters gripping the rope
      drawGlossySphere(ctx, VW / 2, knotY - 125, 34, '#EF4444', { rimColor: '#FCA5A5', number: '2' });
      drawGlossySphere(ctx, VW / 2, knotY + 125, 34, '#38BDF8', { rimColor: '#BAE6FD', number: '1' });

      // Golden Center Knot
      drawBloomOrb(ctx, VW / 2, knotY, feverTimer > 0 ? 52 : 34, feverTimer > 0 ? '#FACC15' : '#FFFFFF', 0.65);
      drawGlossySphere(ctx, VW / 2, knotY, 22, '#FACC15', { rimColor: '#FFFFFF' });

      fx.render(ctx);
      drawSpotlightVignette(ctx, VW, VH, 0.22);
      drawTopBanner(
        ctx,
        VW,
        feverTimer > 0 ? '🔥 قوة نارية مزدوجة ×1.5!' : `شدّ الحبل الخارق · الأزرق ${tapsP1} - ${tapsP2} الأحمر`,
        twoHuman ? 'الأعلى يضغط زر الأحمر · الأسفل زر الأزرق' : 'انقر زر الشدّ الأزرق بأقصى سرعة!',
        feverTimer > 0 ? '#FACC15' : game.accent
      );
      ctx.restore();
      if (!ended) raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
    };
  }, [difficulty, game.accent, rawLevel, resetSignal, twoHuman]);

  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden">
      <canvas ref={canvasRef} className="h-full w-full touch-none select-none" />
      <button
        type="button"
        onClick={() => setTwoHuman((v) => !v)}
        className="pointer-events-auto absolute top-16 left-1/2 z-10 -translate-x-1/2 rounded-xl border border-[#F4C44E]/50 bg-[#081326]/85 px-3 py-1 text-[11px] font-extrabold text-[#F4C44E]"
      >
        {twoHuman ? 'الوضع: لاعبان على نفس الشاشة (اضغط للتغيير)' : 'الوضع: ضد ذكاء اصطناعي (اضغط لـ 2 لاعبين)'}
      </button>
      {twoHuman && (
        <button
          type="button"
          onPointerDown={() => { pullP2Ref.current += 1; }}
          className="pointer-events-auto absolute top-28 left-1/2 z-10 h-16 w-[84%] max-w-sm -translate-x-1/2 rounded-2xl border-2 border-[#FCA5A5] bg-gradient-to-b from-[#EF4444]/85 to-[#B91C1C]/90 text-base font-extrabold text-white shadow-xl active:scale-95"
        >
          اسحب! (اللاعب الأحمر ↑)
        </button>
      )}
      <button
        type="button"
        onPointerDown={() => { pullP1Ref.current += 1; }}
        className="pointer-events-auto absolute bottom-5 left-1/2 z-10 h-20 w-[86%] max-w-sm -translate-x-1/2 rounded-2xl border-2 border-[#BAE6FD] bg-gradient-to-b from-[#38BDF8]/90 to-[#0284C7]/95 text-lg font-extrabold text-white shadow-[0_10px_28px_rgba(56,189,248,0.45)] active:scale-95"
      >
        اسحب! (اللاعب الأزرق ↓ / Space)
      </button>
    </div>
  );
};

// ================= #117 DODGEBALL ARENA (كرة التفادي المشتعلة) =================
const DodgeBallArenaGame: React.FC<GameRuntimeProps> = ({
  game,
  resetSignal,
  difficulty,
  level: rawLevel = 1,
  onScoreChange,
  onFinish,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { playerCount, setPlayerCount, twoHuman, setTwoHuman } = useCompactModeControls(4, false);
  const throwTriggerRef = useRef(0);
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

    const arena = { x: 24, y: 112, w: VW - 48, h: VH - 168 };
    const players = Array.from({ length: playerCount }, (_, i) => ({
      id: i,
      x: arena.x + (i % 2 === 0 ? 75 : arena.w - 75),
      y: arena.y + (i < 2 ? 85 : arena.h - 85),
      vx: 0,
      vy: 0,
      r: 22,
      color: PLAYER_COLORS[i],
      name: PLAYER_NAMES[i],
      alive: true,
      holding: -1,
    }));

    const balls = [0, 1].map((i) => ({
      id: i,
      x: VW / 2 + (i === 0 ? -52 : 52),
      y: arena.y + arena.h / 2,
      vx: 0,
      vy: 0,
      r: 14,
      hot: false,
      owner: -1,
      bounces: 0,
    }));

    let score = 0;
    let ended = false;
    let pointerActive = false;
    let px = VW / 2;
    let py = VH / 2;
    let lastThrow = throwTriggerRef.current;
    const keys = new Set<string>();

    const fireBall = (pId: number, tx?: number, ty?: number) => {
      const p = players[pId];
      if (!p || !p.alive || p.holding < 0) return;
      const b = balls[p.holding];
      let targetX = tx;
      let targetY = ty;
      if (targetX === undefined || targetY === undefined) {
        let bestD = Infinity;
        for (const o of players) {
          if (!o.alive || o.id === p.id) continue;
          const d = Math.hypot(o.x - p.x, o.y - p.y);
          if (d < bestD) { bestD = d; targetX = o.x; targetY = o.y; }
        }
      }
      if (targetX === undefined || targetY === undefined) return;
      const dx = targetX - p.x;
      const dy = targetY - p.y;
      const d = Math.hypot(dx, dy) || 1;
      b.x = p.x + (dx / d) * (p.r + b.r + 6);
      b.y = p.y + (dy / d) * (p.r + b.r + 6);
      b.vx = (dx / d) * 520;
      b.vy = (dy / d) * 520;
      b.hot = true;
      b.owner = p.id;
      b.bounces = 0;
      p.holding = -1;
      fx.ring(b.x, b.y, 34, '#FB923C');
      soundEngine.bowRelease();
    };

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
    const onMove = (e: PointerEvent) => { if (!pointerActive) return; const pt = toLocal(e.clientX, e.clientY); px = pt.x; py = pt.y; };
    const onUp = () => { pointerActive = false; };
    const onKeyDown = (e: KeyboardEvent) => {
      keys.add(e.code);
      if (e.code === 'Space') { e.preventDefault(); fireBall(0); }
      if ((e.code === 'ShiftLeft' || e.code === 'KeyE') && twoHuman) fireBall(1);
    };
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };

    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', onResize);

    const floorPat = getSurfacePattern(ctx, 'wood');
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (!ended) {
        if (throwTriggerRef.current !== lastThrow) {
          lastThrow = throwTriggerRef.current;
          fireBall(0);
        }

        // Players move
        for (const p of players) {
          if (!p.alive) continue;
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
              if (Math.hypot(dx, dy) > 10) { ax = dx / Math.hypot(dx, dy); ay = dy / Math.hypot(dx, dy); }
            }
          } else if (p.id === 1 && twoHuman) {
            if (keys.has('KeyA')) ax -= 1;
            if (keys.has('KeyD')) ax += 1;
            if (keys.has('KeyW')) ay -= 1;
            if (keys.has('KeyS')) ay += 1;
          } else {
            // AI: grab idle ball or throw or dodge hot ball
            const hotBall = balls.find((b) => b.hot && b.owner !== p.id);
            if (hotBall && Math.hypot(hotBall.x - p.x, hotBall.y - p.y) < 170) {
              ax = -(hotBall.vy);
              ay = hotBall.vx;
            } else if (p.holding >= 0) {
              if (Math.random() < 0.032 * df.ai) fireBall(p.id);
            } else {
              const freeBall = balls.find((b) => !b.hot && !players.some((o) => o.holding === b.id));
              if (freeBall) {
                ax = freeBall.x - p.x;
                ay = freeBall.y - p.y;
              }
            }
          }
          const len = Math.hypot(ax, ay);
          const sp = p.id === 0 || (p.id === 1 && twoHuman) ? 255 : 210 * Math.min(1.1, 0.8 + df.ai * 0.14);
          if (len > 0.01) {
            p.vx += ((ax / len) * sp - p.vx) * Math.min(1, dt * 10);
            p.vy += ((ay / len) * sp - p.vy) * Math.min(1, dt * 10);
          } else {
            p.vx *= 0.82; p.vy *= 0.82;
          }
          p.x = clamp(p.x + p.vx * dt, arena.x + p.r, arena.x + arena.w - p.r);
          p.y = clamp(p.y + p.vy * dt, arena.y + p.r, arena.y + arena.h - p.r);
        }

        // Balls step
        for (const b of balls) {
          const holder = players.find((p) => p.alive && p.holding === b.id);
          if (holder) {
            b.x = holder.x;
            b.y = holder.y - holder.r - 4;
            continue;
          }
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.vx *= Math.pow(b.hot ? 0.86 : 0.25, dt);
          b.vy *= Math.pow(b.hot ? 0.86 : 0.25, dt);

          if (b.x < arena.x + b.r || b.x > arena.x + arena.w - b.r) {
            b.x = clamp(b.x, arena.x + b.r, arena.x + arena.w - b.r);
            b.vx = -b.vx * 0.82;
            b.bounces++;
          }
          if (b.y < arena.y + b.r || b.y > arena.y + arena.h - b.r) {
            b.y = clamp(b.y, arena.y + b.r, arena.y + arena.h - b.r);
            b.vy = -b.vy * 0.82;
            b.bounces++;
          }
          if (Math.hypot(b.vx, b.vy) < 165 || b.bounces >= 2) {
            b.hot = false;
            b.owner = -1;
          }

          for (const p of players) {
            if (!p.alive) continue;
            if (Math.hypot(p.x - b.x, p.y - b.y) < p.r + b.r) {
              if (b.hot && b.owner !== p.id) {
                p.alive = false;
                b.hot = false;
                b.vx *= -0.3;
                b.vy *= -0.3;
                fx.burst(p.x, p.y, '#FB923C', 24, 280, 70);
                fx.ring(p.x, p.y, 76, p.color);
                fx.text(p.x, p.y - 26, `أُقصي ${p.name}!`, '#FDE68A', 20);
                fx.kickShake(11);
                soundEngine.explosion(0.75);
                if (b.owner === 0) { score += 60 * df.mult; onScoreRef.current(Math.round(score)); }
              } else if (!b.hot && p.holding === -1) {
                p.holding = b.id;
                soundEngine.catchBall(1, 1);
              }
            }
          }
        }

        const alive = players.filter((p) => p.alive);
        if (alive.length <= 1 || (!players[0].alive && !twoHuman)) {
          ended = true;
          const winner = alive[0];
          const won = Boolean(winner && (winner.id === 0 || (twoHuman && winner.id === 1)));
          if (won) { score += 100 * df.mult; soundEngine.levelUp(); }
          else soundEngine.gameOver();
          onScoreRef.current(Math.round(score));
          onFinishRef.current({ won, score: Math.round(score), subtitle: winner ? `الناجي البطـل: ${winner.name}!` : 'جولة نارية!' });
        }
      }

      fx.step(dt);
      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);

      ctx.fillStyle = floorPat || bp.palette.bgMid;
      ctx.beginPath();
      ctx.roundRect(arena.x, arena.y, arena.w, arena.h, 20);
      ctx.fill();
      ctx.strokeStyle = '#FB923C';
      ctx.lineWidth = 4;
      ctx.stroke();

      // Court markings
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(arena.x, arena.y + arena.h / 2); ctx.lineTo(arena.x + arena.w, arena.y + arena.h / 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(VW / 2, arena.y + arena.h / 2, 58, 0, Math.PI * 2); ctx.stroke();

      for (const p of players) {
        if (!p.alive) continue;
        drawGlossySphere(ctx, p.x, p.y, p.r, p.color, { rimColor: p.holding >= 0 ? '#FACC15' : '#FFFFFF66', number: `${p.id + 1}` });
      }
      for (const b of balls) {
        if (b.hot) drawBloomOrb(ctx, b.x, b.y, 32, '#FB923C', 0.72);
        drawGlossySphere(ctx, b.x, b.y, b.r, b.hot ? '#EA580C' : '#FDE68A', { rimColor: '#FFFFFF' });
      }

      fx.render(ctx);
      drawSpotlightVignette(ctx, VW, VH, 0.22);
      drawTopBanner(
        ctx,
        VW,
        `🏐 كرة التفادي · الناجون: ${players.filter((p) => p.alive).length}/${playerCount}`,
        players[0].holding >= 0 ? 'معك الكرة! اضغط زر القذف الآن!' : 'التقط الكرة وتفادَ الكرات المشتعلة',
        '#FB923C'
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
        onClick={() => { throwTriggerRef.current += 1; }}
        className="pointer-events-auto absolute bottom-3.5 left-1/2 z-10 -translate-x-1/2 rounded-2xl border-2 border-[#FED7AA] bg-gradient-to-b from-[#FB923C] to-[#C2410C] px-7 py-2 text-sm font-extrabold text-white shadow-xl active:scale-95"
      >
        🔥 اقذف الكرة (Space)
      </button>
    </div>
  );
};

// ================= #118 ICE KNOCKOUT (حرب الجليد والانزلاق) =================
const IceKnockoutGame: React.FC<GameRuntimeProps> = ({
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
    const df = diffFactor(difficulty, stage);
    const fx = new JuiceFX();

    const cx = VW / 2;
    const cy = VH * 0.54;
    let iceR = 228;
    const shrink = 4.6 + stage * 0.04;

    const skaters = Array.from({ length: playerCount }, (_, i) => {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / playerCount;
      return {
        id: i,
        x: cx + Math.cos(a) * 112,
        y: cy + Math.sin(a) * 112,
        vx: 0,
        vy: 0,
        r: 23,
        color: PLAYER_COLORS[i],
        name: PLAYER_NAMES[i],
        alive: true,
        lastHitBy: -1,
      };
    });

    let score = 0;
    let kos = 0;
    let ended = false;
    let pointerActive = false;
    let px = cx;
    let py = cy;
    const keys = new Set<string>();

    const toLocal = (cx0: number, cy0: number) => {
      const rect = canvas.getBoundingClientRect();
      return { x: (cx0 - rect.left - vp.ox) / vp.scale, y: (cy0 - rect.top - vp.oy) / vp.scale };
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

    const icePat = getSurfacePattern(ctx, 'ice');
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (!ended) {
        iceR = Math.max(82, iceR - shrink * dt);
        score += dt * 5 * df.mult;
        onScoreRef.current(Math.round(score));

        for (const s of skaters) {
          if (!s.alive) continue;
          let ax = 0;
          let ay = 0;
          if (s.id === 0) {
            if (keys.has('ArrowLeft') || (!twoHuman && keys.has('KeyA'))) ax -= 1;
            if (keys.has('ArrowRight') || (!twoHuman && keys.has('KeyD'))) ax += 1;
            if (keys.has('ArrowUp') || (!twoHuman && keys.has('KeyW'))) ay -= 1;
            if (keys.has('ArrowDown') || (!twoHuman && keys.has('KeyS'))) ay += 1;
            if (pointerActive && ax === 0 && ay === 0) {
              const dx = px - s.x;
              const dy = py - s.y;
              if (Math.hypot(dx, dy) > 10) { ax = dx / Math.hypot(dx, dy); ay = dy / Math.hypot(dx, dy); }
            }
          } else if (s.id === 1 && twoHuman) {
            if (keys.has('KeyA')) ax -= 1;
            if (keys.has('KeyD')) ax += 1;
            if (keys.has('KeyW')) ay -= 1;
            if (keys.has('KeyS')) ay += 1;
          } else {
            const distC = Math.hypot(s.x - cx, s.y - cy);
            if (distC > iceR * 0.68) {
              ax = (cx - s.x) / (distC || 1);
              ay = (cy - s.y) / (distC || 1);
            } else {
              let target = skaters.find((o) => o.alive && o.id !== s.id);
              if (target) {
                const dx = target.x - s.x;
                const dy = target.y - s.y;
                const d = Math.hypot(dx, dy) || 1;
                ax = dx / d; ay = dy / d;
              }
            }
          }
          const len = Math.hypot(ax, ay);
          if (len > 0.01) {
            const accel = 420 * (s.id === 0 || (s.id === 1 && twoHuman) ? 1.08 : 0.85 + df.ai * 0.14);
            s.vx += (ax / len) * accel * dt;
            s.vy += (ay / len) * accel * dt;
          }
          // Slippery ice friction!
          const iceDrag = Math.pow(0.45, dt);
          s.vx *= iceDrag;
          s.vy *= iceDrag;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
        }

        // Bouncy slippery knockback!
        for (let i = 0; i < skaters.length; i++) {
          for (let j = i + 1; j < skaters.length; j++) {
            const a = skaters[i];
            const b = skaters[j];
            if (!a.alive || !b.alive) continue;
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const d = Math.hypot(dx, dy);
            const minD = a.r + b.r;
            if (d < minD && d > 0.001) {
              const nx = dx / d;
              const ny = dy / d;
              const ov = (minD - d) * 0.52;
              a.x -= nx * ov; a.y -= ny * ov;
              b.x += nx * ov; b.y += ny * ov;
              const boost = Math.max(185, Math.hypot(b.vx - a.vx, b.vy - a.vy) * 1.15);
              a.vx -= nx * boost; a.vy -= ny * boost;
              b.vx += nx * boost; b.vy += ny * boost;
              a.lastHitBy = b.id; b.lastHitBy = a.id;
              fx.burst((a.x + b.x) / 2, (a.y + b.y) / 2, '#E0F2FE', 10, 200, 0);
              fx.kickShake(6);
              soundEngine.clink(0.8);
            }
          }
        }

        for (const s of skaters) {
          if (!s.alive) continue;
          if (Math.hypot(s.x - cx, s.y - cy) > iceR + 6) {
            s.alive = false;
            fx.burst(s.x, s.y, '#BAE6FD', 24, 260, 80);
            fx.ring(s.x, s.y, 72, '#38BDF8');
            fx.text(clamp(s.x, 70, VW - 70), clamp(s.y, 120, VH - 90), `غطس ${s.name}!`, '#BAE6FD', 21);
            soundEngine.pocketDrop();
            if (s.lastHitBy === 0 && s.id !== 0) { kos++; score += 55 * df.mult; }
          }
        }

        const alive = skaters.filter((s) => s.alive);
        if (alive.length <= 1 || (!skaters[0].alive && !twoHuman)) {
          ended = true;
          const winner = alive[0];
          const won = Boolean(winner && (winner.id === 0 || (twoHuman && winner.id === 1)));
          if (won) { score += 100 * df.mult; soundEngine.levelUp(); }
          else soundEngine.gameOver();
          onScoreRef.current(Math.round(score));
          onFinishRef.current({ won, score: Math.round(score), subtitle: winner ? `ملك الجليد: ${winner.name}! · إقصاءاتك: ${kos}` : 'انزلق الجميع!' });
        }
      }

      fx.step(dt);
      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);

      // Deep arctic ocean background
      const ocean = ctx.createRadialGradient(cx, cy, iceR * 0.8, cx, cy, VW);
      ocean.addColorStop(0, '#0284C7');
      ocean.addColorStop(1, '#082F49');
      ctx.fillStyle = ocean;
      ctx.fillRect(0, 0, VW, VH);

      // Floating hexagonal iceberg
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.5)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 12;
      ctx.fillStyle = icePat || '#E0F2FE';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const rx = cx + Math.cos(a) * iceR;
        const ry = cy + Math.sin(a) * iceR;
        if (i === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#BAE6FD';
      ctx.stroke();
      ctx.restore();

      for (const s of skaters) {
        if (!s.alive) continue;
        drawGlossySphere(ctx, s.x, s.y, s.r, s.color, { rimColor: '#FFFFFF', number: `${s.id + 1}` });
      }

      fx.render(ctx);
      drawSpotlightVignette(ctx, VW, VH, 0.16);
      drawTopBanner(
        ctx,
        VW,
        `🧊 حرب الجليد · الباقون: ${skaters.filter((s) => s.alive).length}/${playerCount}`,
        `احفظ توازنك فوق الجليد المنزلق وادفع الخصوم للبحر!`,
        '#7DD3FC'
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

// ================= #119 COIN VAULT RUSH (سباق خزنة الذهب) =================
const CoinVaultRushGame: React.FC<GameRuntimeProps> = ({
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
    const rng = createStageRng(game.id * 41 + stage * 19);
    const df = diffFactor(difficulty, stage);
    const fx = new JuiceFX();

    const arena = { x: 26, y: 146, w: VW - 52, h: VH - 178 };
    const cx = VW / 2;
    const cy = arena.y + arena.h / 2;

    const robbers = Array.from({ length: playerCount }, (_, i) => ({
      id: i,
      x: arena.x + (i % 2 === 0 ? 60 : arena.w - 60),
      y: arena.y + (i < 2 ? 60 : arena.h - 60),
      vx: 0,
      vy: 0,
      r: 20,
      color: PLAYER_COLORS[i],
      name: PLAYER_NAMES[i],
      gold: 0,
      stun: 0,
      bumpCd: 0,
    }));

    interface Coin { x: number; y: number; val: number; gem: boolean; }
    const coins: Coin[] = [];
    const spawnCoin = (gem = false, x?: number, y?: number) => {
      coins.push({
        x: x ?? arena.x + 36 + rng() * (arena.w - 72),
        y: y ?? arena.y + 36 + rng() * (arena.h - 72),
        val: gem ? 25 : 10,
        gem,
      });
    };
    for (let i = 0; i < 12; i++) spawnCoin(i === 0);

    let laserAngle = 0;
    const laserSpeed = 0.65 + stage * 0.008;
    const laserLen = 165;
    let remaining = 34;
    let ended = false;
    let pointerActive = false;
    let px = cx;
    let py = cy;
    const keys = new Set<string>();

    const toLocal = (cx0: number, cy0: number) => {
      const rect = canvas.getBoundingClientRect();
      return { x: (cx0 - rect.left - vp.ox) / vp.scale, y: (cy0 - rect.top - vp.oy) / vp.scale };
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

    const floorPat = getSurfacePattern(ctx, 'carbon');
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (!ended) {
        remaining = Math.max(0, remaining - dt);
        laserAngle += laserSpeed * dt;
        if (coins.length < 11) spawnCoin(Math.random() < 0.22);

        const lx2 = cx + Math.cos(laserAngle) * laserLen;
        const ly2 = cy + Math.sin(laserAngle) * laserLen;

        for (const r of robbers) {
          r.stun = Math.max(0, r.stun - dt);
          r.bumpCd = Math.max(0, r.bumpCd - dt);
          let ax = 0;
          let ay = 0;
          if (r.stun <= 0) {
            if (r.id === 0) {
              if (keys.has('ArrowLeft') || (!twoHuman && keys.has('KeyA'))) ax -= 1;
              if (keys.has('ArrowRight') || (!twoHuman && keys.has('KeyD'))) ax += 1;
              if (keys.has('ArrowUp') || (!twoHuman && keys.has('KeyW'))) ay -= 1;
              if (keys.has('ArrowDown') || (!twoHuman && keys.has('KeyS'))) ay += 1;
              if (pointerActive && ax === 0 && ay === 0) {
                const dx = px - r.x;
                const dy = py - r.y;
                if (Math.hypot(dx, dy) > 8) { ax = dx / Math.hypot(dx, dy); ay = dy / Math.hypot(dx, dy); }
              }
            } else if (r.id === 1 && twoHuman) {
              if (keys.has('KeyA')) ax -= 1;
              if (keys.has('KeyD')) ax += 1;
              if (keys.has('KeyW')) ay -= 1;
              if (keys.has('KeyS')) ay += 1;
            } else {
              let best: Coin | null = null;
              let bd = Infinity;
              for (const c of coins) {
                const d = Math.hypot(c.x - r.x, c.y - r.y) * (c.gem ? 0.65 : 1);
                if (d < bd) { bd = d; best = c; }
              }
              if (best) {
                const dx = best.x - r.x;
                const dy = best.y - r.y;
                const d = Math.hypot(dx, dy) || 1;
                ax = dx / d; ay = dy / d;
              }
            }
          }

          const len = Math.hypot(ax, ay);
          const sp = r.id === 0 || (r.id === 1 && twoHuman) ? 262 : 210 * Math.min(1.12, 0.78 + df.ai * 0.16);
          if (len > 0.01) {
            r.vx = (ax / len) * sp;
            r.vy = (ay / len) * sp;
          } else {
            r.vx *= 0.8; r.vy *= 0.8;
          }
          r.x = clamp(r.x + r.vx * dt, arena.x + r.r, arena.x + arena.w - r.r);
          r.y = clamp(r.y + r.vy * dt, arena.y + r.r, arena.y + arena.h - r.r);

          // Collect loot
          for (let i = coins.length - 1; i >= 0; i--) {
            const c = coins[i];
            if (Math.hypot(r.x - c.x, r.y - c.y) < r.r + 16) {
              r.gold += c.val;
              coins.splice(i, 1);
              fx.burst(c.x, c.y, c.gem ? '#22D3EE' : '#FACC15', 8, 130, 0);
              if (r.id === 0) {
                soundEngine.clink(c.gem ? 1 : 0.6);
                onScoreRef.current(r.gold);
              }
            }
          }

          // Laser beam stun check (distance to segment cx,cy -> lx2,ly2)
          const dx = lx2 - cx;
          const dy = ly2 - cy;
          const t = clamp(((r.x - cx) * dx + (r.y - cy) * dy) / (dx * dx + dy * dy), 0, 1);
          const distL = Math.hypot(r.x - (cx + dx * t), r.y - (cy + dy * t));
          if (distL < r.r + 5 && r.stun <= 0) {
            r.stun = 0.7;
            if (r.gold >= 10) { r.gold -= 10; spawnCoin(false, r.x + 28, r.y); }
            fx.burst(r.x, r.y, '#EF4444', 12, 200, 0);
            fx.kickShake(6);
            soundEngine.explosion(0.45);
          }
        }

        // Bumping steals coins!
        for (let i = 0; i < robbers.length; i++) {
          for (let j = i + 1; j < robbers.length; j++) {
            const a = robbers[i];
            const b = robbers[j];
            const d = Math.hypot(b.x - a.x, b.y - a.y);
            if (d < a.r + b.r && a.bumpCd <= 0 && b.bumpCd <= 0) {
              a.bumpCd = 0.85; b.bumpCd = 0.85;
              const loser = a.gold >= b.gold ? a : b;
              const winner = loser === a ? b : a;
              if (loser.gold >= 15) {
                loser.gold -= 15;
                winner.gold += 15;
                fx.burst((a.x + b.x) / 2, (a.y + b.y) / 2, '#FACC15', 10, 180, 0);
                fx.text(winner.x, winner.y - 26, '+15 نهب!', '#FACC15', 16);
                soundEngine.clink(0.85);
              }
            }
          }
        }

        if (remaining <= 0) {
          ended = true;
          let winId = 0;
          for (let i = 1; i < playerCount; i++) if (robbers[i].gold > robbers[winId].gold) winId = i;
          const won = winId === 0 || (twoHuman && winId === 1);
          if (won) soundEngine.levelUp();
          else soundEngine.gameOver();
          onScoreRef.current(robbers[0].gold);
          onFinishRef.current({ won, score: robbers[0].gold, subtitle: `ملك الخزنة: ${PLAYER_NAMES[winId]} (${robbers[winId].gold} ذهب)` });
        }
      }

      fx.step(dt);
      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);

      ctx.fillStyle = floorPat || bp.palette.bgMid;
      ctx.beginPath();
      ctx.roundRect(arena.x, arena.y, arena.w, arena.h, 20);
      ctx.fill();
      ctx.strokeStyle = '#EAB308';
      ctx.lineWidth = 4;
      ctx.stroke();

      // Rotating security laser
      const lx2 = cx + Math.cos(laserAngle) * laserLen;
      const ly2 = cy + Math.sin(laserAngle) * laserLen;
      ctx.strokeStyle = 'rgba(239,68,68,0.45)';
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(lx2, ly2); ctx.stroke();
      ctx.strokeStyle = '#FEF2F2';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(lx2, ly2); ctx.stroke();
      drawGlossySphere(ctx, cx, cy, 18, '#EF4444', { rimColor: '#FEF2F2' });

      // Coins & Diamonds
      for (const c of coins) {
        if (c.gem) drawBloomOrb(ctx, c.x, c.y, 20, '#22D3EE', 0.55);
        ctx.font = c.gem ? '22px serif' : '20px serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(c.gem ? '💎' : '🪙', c.x, c.y);
      }

      for (const r of robbers) {
        drawGlossySphere(ctx, r.x, r.y, r.r, r.color, { rimColor: r.stun > 0 ? '#EF4444' : '#FACC15', number: `${r.id + 1}` });
      }

      // Live loot strip
      const bw = arena.w / playerCount;
      for (let i = 0; i < playerCount; i++) {
        ctx.fillStyle = 'rgba(8,17,32,0.85)';
        ctx.beginPath();
        ctx.roundRect(arena.x + i * bw + 2, 114, bw - 4, 24, 7);
        ctx.fill();
        ctx.fillStyle = PLAYER_COLORS[i];
        ctx.font = '800 12.5px "Cairo", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${PLAYER_NAMES[i]}: ${robbers[i].gold}`, arena.x + i * bw + bw / 2, 127);
      }

      fx.render(ctx);
      drawSpotlightVignette(ctx, VW, VH, 0.22);
      drawTopBanner(
        ctx,
        VW,
        `💰 سباق خزنة الذهب · المتبقي: ${Math.ceil(remaining)}ث`,
        `تفادَ الليزر الأحمر واصدم خصومك لنهب ذهبهم!`,
        '#EAB308'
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

// ================= #120 HOT POTATO SPIN (روليت الحظ والسيف) =================
interface WheelSlice {
  label: string;
  icon: string;
  color: string;
  effect: 'hit1' | 'hitAll' | 'shield' | 'heal' | 'hit2' | 'gold' | 'reverse' | 'bomb';
}

const WHEEL_SLICES: WheelSlice[] = [
  { label: 'هجوم', icon: '⚔️', color: '#EF4444', effect: 'hit1' },
  { label: 'درع', icon: '🛡', color: '#38BDF8', effect: 'shield' },
  { label: 'صاعقة الكل', icon: '⚡', color: '#A855F7', effect: 'hitAll' },
  { label: 'شفاء', icon: '💚', color: '#10B981', effect: 'heal' },
  { label: 'ضربة نارية', icon: '🔥', color: '#F97316', effect: 'hit2' },
  { label: 'ذهب +30', icon: '💎', color: '#EAB308', effect: 'gold' },
  { label: 'عكس الدور', icon: '🔄', color: '#06B6D4', effect: 'reverse' },
  { label: 'قنبلة', icon: '💣', color: '#64748B', effect: 'bomb' },
];

interface RoulettePlayer {
  id: number;
  name: string;
  color: string;
  hp: number;
  shield: number;
  pts: number;
  alive: boolean;
}

const HotPotatoSpinGame: React.FC<GameRuntimeProps> = ({
  resetSignal,
  onScoreChange,
  onFinish,
}) => {
  const [playerCount, setPlayerCount] = useState(4);
  const [allHumans, setAllHumans] = useState(false);
  const [players, setPlayers] = useState<RoulettePlayer[]>(() =>
    Array.from({ length: 4 }, (_, i) => ({
      id: i, name: PLAYER_NAMES[i], color: PLAYER_COLORS[i], hp: 4, shield: 0, pts: 0, alive: true,
    }))
  );
  const [turnIdx, setTurnIdx] = useState(0);
  const [dir, setDir] = useState(1);
  const [spinning, setSpinning] = useState(false);
  const [statusMsg, setStatusMsg] = useState('اضغط تدوير العجلة لبدء المعركة!');
  const [angle, setAngle] = useState(0);
  const angleRef = useRef(0);
  const finishedRef = useRef(false);
  const aiTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  const playersRef = useRef(players);
  playersRef.current = players;
  const finishTimerRef = useRef<number | null>(null);

  const onScoreRef = useRef(onScoreChange);
  const onFinishRef = useRef(onFinish);
  onScoreRef.current = onScoreChange;
  onFinishRef.current = onFinish;

  // Reset cleanly on resetSignal or playerCount change
  useEffect(() => {
    if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current);
    if (finishTimerRef.current) window.clearTimeout(finishTimerRef.current);
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    finishedRef.current = false;
    setPlayers(
      Array.from({ length: playerCount }, (_, i) => ({
        id: i, name: PLAYER_NAMES[i], color: PLAYER_COLORS[i], hp: 4, shield: 0, pts: 0, alive: true,
      }))
    );
    setTurnIdx(0);
    setDir(1);
    setSpinning(false);
    setStatusMsg('دور اللاعب الأزرق! أدر العجلة الذهبية');
  }, [playerCount, resetSignal]);

  useEffect(() => {
    return () => {
      if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current);
      if (finishTimerRef.current) window.clearTimeout(finishTimerRef.current);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const applySlice = (actorId: number, slice: WheelSlice, nextDirRef: number) => {
    const copy = playersRef.current.map((p) => ({ ...p }));
    const actor = copy[actorId];
    if (!actor || !actor.alive) return;

    const strike = (target: RoulettePlayer, dmg: number) => {
      if (!target.alive) return;
      let rem = dmg;
      if (target.shield > 0) {
        const blocked = Math.min(target.shield, rem);
        target.shield -= blocked;
        rem -= blocked;
      }
      target.hp = Math.max(0, target.hp - rem);
      if (target.hp === 0) target.alive = false;
    };

    const rivals = copy.filter((p) => p.alive && p.id !== actorId);
    const strongest = rivals.sort((a, b) => b.hp - a.hp)[0];
    let msg = `${actor.name}: ${slice.icon} ${slice.label}`;
    let usedDir = nextDirRef;

    if (slice.effect === 'hit1' && strongest) {
      strike(strongest, 1);
      actor.pts += 25;
      msg = `${actor.name} هاجم ${strongest.name} بـ ⚔️!`;
      soundEngine.kickThud(0.8);
    } else if (slice.effect === 'hit2' && strongest) {
      strike(strongest, 2);
      actor.pts += 45;
      msg = `${actor.name} أشعل ${strongest.name} بـ 🔥 (-2)!`;
      soundEngine.explosion(0.7);
    } else if (slice.effect === 'hitAll') {
      for (const r of rivals) strike(r, 1);
      actor.pts += 35;
      msg = `⚡ صاعقة من ${actor.name} أصابت الجميع!`;
      soundEngine.explosion(0.65);
    } else if (slice.effect === 'shield') {
      actor.shield = Math.min(3, actor.shield + 1);
      actor.pts += 15;
      msg = `🛡 ${actor.name} حصل على درع ذهبي!`;
      soundEngine.gate(true);
    } else if (slice.effect === 'heal') {
      actor.hp = Math.min(5, actor.hp + 1);
      actor.pts += 15;
      msg = `💚 ${actor.name} استعاد نقطة حياة!`;
      soundEngine.levelUp();
    } else if (slice.effect === 'gold') {
      actor.pts += 30;
      msg = `💎 ${actor.name} فاز بـ +30 ذهب!`;
      soundEngine.clink(1);
    } else if (slice.effect === 'reverse') {
      usedDir = -nextDirRef;
      setDir(usedDir);
      actor.pts += 10;
      msg = `🔄 ${actor.name} عكس اتجاه الدور!`;
      soundEngine.tick(true);
    } else if (slice.effect === 'bomb') {
      const pool = copy.filter((p) => p.alive);
      const unlucky = pool[Math.floor(Math.random() * pool.length)];
      if (unlucky) {
        strike(unlucky, 1);
        msg = `💣 قنبلة مفاجئة أصابت ${unlucky.name}!`;
      }
      soundEngine.explosion(0.75);
    }

    setPlayers(copy);
    setStatusMsg(msg);
    if (copy[0]) onScoreRef.current(copy[0].pts);

    const alive = copy.filter((p) => p.alive);
    if (alive.length <= 1 && !finishedRef.current) {
      finishedRef.current = true;
      const winner = alive[0];
      const won = Boolean(winner && (winner.id === 0 || allHumans));
      if (won) soundEngine.levelUp();
      else soundEngine.gameOver();
      finishTimerRef.current = window.setTimeout(() => {
        onFinishRef.current({
          won,
          score: winner ? winner.pts + 100 : copy[0]?.pts ?? 0,
          subtitle: winner ? `انتصر ${winner.name} برصيد ${winner.pts} نقطة!` : 'انتهت معركة الروليت!',
        });
      }, 700);
    } else {
      let next = (actorId + usedDir + copy.length) % copy.length;
      for (let k = 0; k < copy.length; k++) {
        if (copy[next].alive) break;
        next = (next + usedDir + copy.length) % copy.length;
      }
      setTurnIdx(next);
    }
  };

  const spinWheel = () => {
    if (spinning || finishedRef.current) return;
    soundEngine.unlock();
    setSpinning(true);
    let vel = 14 + Math.random() * 8;
    let lastSliceIdx = -1;
    let lastTime = performance.now();
    const curActor = turnIdx;
    const curDir = dir;

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      vel *= Math.pow(0.24, dt);
      angleRef.current += vel * dt;
      setAngle(angleRef.current);

      const sliceArc = (Math.PI * 2) / WHEEL_SLICES.length;
      const norm = ((-angleRef.current - Math.PI / 2) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      const sIdx = Math.floor(norm / sliceArc) % WHEEL_SLICES.length;
      if (sIdx !== lastSliceIdx) {
        lastSliceIdx = sIdx;
        soundEngine.tick(false);
      }

      if (vel > 0.14) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        setSpinning(false);
        applySlice(curActor, WHEEL_SLICES[sIdx], curDir);
      }
    };
    rafRef.current = requestAnimationFrame(step);
  };

  // Auto-spin for AI rivals
  useEffect(() => {
    if (allHumans || spinning || finishedRef.current) return;
    const current = players[turnIdx];
    if (!current || !current.alive || current.id === 0) return;
    aiTimerRef.current = window.setTimeout(() => spinWheel(), 750);
    return () => {
      if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current);
    };
  });

  const activePlayer = players[turnIdx];
  const canClickSpin = !spinning && !finishedRef.current && (allHumans || turnIdx === 0);

  return (
    <div className="flex h-full w-full flex-col items-center justify-between overflow-hidden bg-[radial-gradient(circle_at_50%_35%,#1E293B,#090D1C_75%)] p-3 text-center">
      {/* Mode selector */}
      <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-xl border border-[#F4C44E]/25 bg-[#0B1730]/85 px-2.5 py-1.5">
        {[2, 3, 4].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setPlayerCount(n)}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold ${
              playerCount === n ? 'bg-[#F4C44E] text-[#081326]' : 'bg-white/5 text-white/75'
            }`}
          >
            {n} لاعبين
          </button>
        ))}
        <button
          type="button"
          onClick={() => setAllHumans((v) => !v)}
          className={`rounded-lg border px-2.5 py-1 text-[11px] font-extrabold ${
            allHumans ? 'border-[#F472B6] bg-[#F472B6]/20 text-[#FCE7F3]' : 'border-white/15 bg-white/5 text-white/75'
          }`}
        >
          {allHumans ? 'كلهم أصدقاء (أدوار)' : 'أنت + ذكاء اصطناعي'}
        </button>
      </div>

      {/* Player Cards */}
      <div className={`grid w-full max-w-md gap-2 ${playerCount === 2 ? 'grid-cols-2' : playerCount === 3 ? 'grid-cols-3' : 'grid-cols-4'}`}>
        {players.map((p) => {
          const isTurn = p.id === turnIdx && p.alive;
          return (
            <div
              key={p.id}
              className={`rounded-xl border p-2 text-center transition-all ${
                !p.alive
                  ? 'border-white/10 bg-black/35 opacity-40'
                  : isTurn
                  ? 'scale-105 border-[#FEF08A] bg-white/12 shadow-[0_0_18px_rgba(250,204,21,0.35)]'
                  : 'border-white/15 bg-black/30'
              }`}
            >
              <div className="text-[11px] font-extrabold" style={{ color: p.color }}>{p.name}</div>
              <div className="mt-0.5 text-xs font-bold text-white tabular-nums">
                {'❤️'.repeat(Math.max(0, p.hp))}
                {p.shield > 0 && <span className="mr-0.5 text-[#38BDF8]">🛡{p.shield}</span>}
              </div>
              <div className="text-[10px] font-bold text-[#FACC15] tabular-nums">{p.pts} نقطة</div>
            </div>
          );
        })}
      </div>

      {/* Golden Roulette Wheel */}
      <div className="relative flex items-center justify-center">
        {/* Pointer */}
        <div className="absolute -top-3 left-1/2 z-10 -translate-x-1/2 text-3xl drop-shadow-lg">🔻</div>
        <button
          type="button"
          onClick={spinWheel}
          disabled={!canClickSpin}
          aria-label="تدوير العجلة"
          className="relative h-60 w-60 rounded-full border-4 border-[#FACC15] shadow-[0_0_40px_rgba(250,204,21,0.28)] transition-transform active:scale-95 sm:h-68 sm:w-68"
        >
          <svg
            viewBox="-120 -120 240 240"
            className="h-full w-full"
            style={{ transform: `rotate(${(angle * 180) / Math.PI}deg)` }}
          >
            {WHEEL_SLICES.map((sl, i) => {
              const step = (Math.PI * 2) / WHEEL_SLICES.length;
              const a1 = i * step;
              const a2 = a1 + step;
              const x1 = Math.cos(a1) * 116;
              const y1 = Math.sin(a1) * 116;
              const x2 = Math.cos(a2) * 116;
              const y2 = Math.sin(a2) * 116;
              const mid = a1 + step / 2;
              const tx = Math.cos(mid) * 72;
              const ty = Math.sin(mid) * 72;
              return (
                <g key={sl.label}>
                  <path
                    d={`M 0 0 L ${x1} ${y1} A 116 116 0 0 1 ${x2} ${y2} Z`}
                    fill={sl.color}
                    stroke="#0F172A"
                    strokeWidth="2.5"
                  />
                  <g transform={`translate(${tx}, ${ty}) rotate(${(mid * 180) / Math.PI + 90})`}>
                    <text textAnchor="middle" dominantBaseline="middle" fontSize="18" y="-8">
                      {sl.icon}
                    </text>
                    <text textAnchor="middle" dominantBaseline="middle" fontSize="9.5" fontWeight="800" fill="#FFFFFF" y="10">
                      {sl.label}
                    </text>
                  </g>
                </g>
              );
            })}
            <circle cx="0" cy="0" r="24" fill="#FACC15" stroke="#0F172A" strokeWidth="4" />
            <text x="0" y="1" textAnchor="middle" dominantBaseline="middle" fontSize="15" fontWeight="900" fill="#0F172A">
              ★
            </text>
          </svg>
        </button>
      </div>

      {/* Status + Big Spin Button */}
      <div className="w-full max-w-md space-y-2 pb-1">
        <div className="rounded-xl border border-[#F4C44E]/25 bg-black/45 px-3 py-2 text-xs font-extrabold text-[#FEF08A]">
          {statusMsg}
        </div>
        <button
          type="button"
          onClick={spinWheel}
          disabled={!canClickSpin}
          className="flex min-h-[48px] w-full items-center justify-center rounded-2xl bg-gradient-to-b from-[#FDE047] via-[#F4C44E] to-[#CA8A04] text-base font-extrabold text-[#0A1428] shadow-xl transition disabled:opacity-45 active:scale-95"
        >
          {spinning
            ? 'العجلة تدور...'
            : canClickSpin
            ? `أدر العجلة — دور ${activePlayer?.name ?? ''}!`
            : `دور ${activePlayer?.name ?? ''} (ذكاء اصطناعي)...`}
        </button>
      </div>
    </div>
  );
};

export const PartyArenaPackB: React.FC<GameRuntimeProps> = (props) => {
  switch (props.game.engine) {
    case 'tugOfWarPro':
      return <TugOfWarProGame {...props} />;
    case 'dodgeBallArena':
      return <DodgeBallArenaGame {...props} />;
    case 'iceKnockout':
      return <IceKnockoutGame {...props} />;
    case 'coinVaultRush':
      return <CoinVaultRushGame {...props} />;
    case 'hotPotatoSpin':
      return <HotPotatoSpinGame {...props} />;
    default:
      return <TugOfWarProGame {...props} />;
  }
};
