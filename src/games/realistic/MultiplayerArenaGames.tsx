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

// ================= 48. TANK DUEL (1P vs AI / 2P LOCAL) =================
const TankDuelGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [twoPlayer, setTwoPlayer] = useState(false);
  const onScoreRef = useRef(onScoreChange);
  const onFinishRef = useRef(onFinish);
  onScoreRef.current = onScoreChange;
  onFinishRef.current = onFinish;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const VW = 520; const VH = 700;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const fx = new JuiceFX();
    const df = diffFactor(difficulty);
    const walls = [
      { x: 140, y: 210, w: 240, h: 24 },
      { x: 140, y: 466, w: 240, h: 24 },
      { x: 90, y: 310, w: 24, h: 80 },
      { x: VW - 114, y: 310, w: 24, h: 80 },
    ];

    interface Tank { x: number; y: number; a: number; color: string; hp: number; cd: number; }
    let t1: Tank = { x: VW / 2, y: 600, a: -Math.PI / 2, color: '#38BDF8', hp: 1, cd: 0 };
    let t2: Tank = { x: VW / 2, y: 120, a: Math.PI / 2, color: '#E05A47', hp: 1, cd: 0 };
    const shells: Array<{ x: number; y: number; vx: number; vy: number; b: number; owner: 1 | 2 }> = [];
    let s1 = 0; let s2 = 0; let ended = false;
    const keys: Record<string, boolean> = {};
    const touchP1 = { x: 0, fire: false };
    const touchP2 = { x: 0, fire: false };

    const resetRound = () => {
      t1 = { x: VW / 2, y: 600, a: -Math.PI / 2, color: '#38BDF8', hp: 1, cd: 0.4 };
      t2 = { x: VW / 2, y: 120, a: Math.PI / 2, color: '#E05A47', hp: 1, cd: 0.4 };
      shells.length = 0;
    };

    const fire = (owner: 1 | 2) => {
      const t = owner === 1 ? t1 : t2;
      if (t.cd > 0 || ended) return;
      t.cd = 0.55;
      shells.push({ x: t.x + Math.cos(t.a) * 28, y: t.y + Math.sin(t.a) * 28, vx: Math.cos(t.a) * 340, vy: Math.sin(t.a) * 340, b: 3, owner });
      soundEngine.kickThud(0.5);
    };

    const onKD = (e: KeyboardEvent) => {
      soundEngine.unlock();
      keys[e.key.toLowerCase()] = true;
      if (e.key === ' ') { e.preventDefault(); fire(1); }
      if (e.key === 'Enter' && twoPlayer) fire(2);
    };
    const onKU = (e: KeyboardEvent) => { keys[e.key.toLowerCase()] = false; };
    window.addEventListener('keydown', onKD);
    window.addEventListener('keyup', onKU);

    // Intuitive touch zones: bottom half controls P1, top half controls P2 (or auto-fire P1 in 1P!)
    const activePtrs = new Map<number, { x: number; y: number }>();
    const toWorld = (cxp: number, cyp: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: (cxp - r.left - vp.ox) / vp.scale, y: (cyp - r.top - vp.oy) / vp.scale };
    };
    const onPD = (e: PointerEvent) => {
      soundEngine.unlock();
      const pt = toWorld(e.clientX, e.clientY);
      activePtrs.set(e.pointerId, pt);
      if (pt.y > VH / 2) fire(1);
      else if (twoPlayer) fire(2);
    };
    const onPM = (e: PointerEvent) => { if (activePtrs.has(e.pointerId)) activePtrs.set(e.pointerId, toWorld(e.clientX, e.clientY)); };
    const onPU = (e: PointerEvent) => { activePtrs.delete(e.pointerId); };
    canvas.addEventListener('pointerdown', onPD);
    window.addEventListener('pointermove', onPM);
    window.addEventListener('pointerup', onPU);
    onScoreRef.current(0);

    const collideWalls = (t: Tank) => {
      t.x = Math.max(36, Math.min(VW - 36, t.x));
      t.y = Math.max(76, Math.min(VH - 40, t.y));
      for (const w of walls) {
        const cx = Math.max(w.x, Math.min(w.x + w.w, t.x));
        const cy = Math.max(w.y, Math.min(w.y + w.h, t.y));
        const dx = t.x - cx; const dy = t.y - cy; const d = Math.hypot(dx, dy);
        if (d < 22 && d > 0.001) { t.x += (dx / d) * (22 - d); t.y += (dy / d) * (22 - d); }
      }
    };

    let rafId = 0; let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - last) / 1000)); last = now;
      if (!ended) {
        t1.cd = Math.max(0, t1.cd - dt); t2.cd = Math.max(0, t2.cd - dt);

        // P1 input
        let move1 = 0;
        if (keys['arrowleft'] || touchP1.x < 0) t1.a -= 3.2 * dt;
        if (keys['arrowright'] || touchP1.x > 0) t1.a += 3.2 * dt;
        if (keys['arrowup']) move1 = 1;
        if (keys['arrowdown']) move1 = -0.7;
        for (const pt of activePtrs.values()) {
          if (pt.y > VH / 2) {
            const ang = Math.atan2(pt.y - t1.y, pt.x - t1.x);
            t1.a = ang;
            if (Math.hypot(pt.x - t1.x, pt.y - t1.y) > 36) move1 = 1;
          }
        }
        t1.x += Math.cos(t1.a) * move1 * 175 * dt;
        t1.y += Math.sin(t1.a) * move1 * 175 * dt;
        collideWalls(t1);

        // P2 or smart AI
        if (twoPlayer) {
          let move2 = 0;
          if (keys['a'] || touchP2.x < 0) t2.a -= 3.2 * dt;
          if (keys['d'] || touchP2.x > 0) t2.a += 3.2 * dt;
          if (keys['w']) move2 = 1;
          if (keys['s']) move2 = -0.7;
          for (const pt of activePtrs.values()) {
            if (pt.y <= VH / 2) {
              t2.a = Math.atan2(pt.y - t2.y, pt.x - t2.x);
              if (Math.hypot(pt.x - t2.x, pt.y - t2.y) > 36) move2 = 1;
            }
          }
          t2.x += Math.cos(t2.a) * move2 * 175 * dt;
          t2.y += Math.sin(t2.a) * move2 * 175 * dt;
        } else {
          const desired = Math.atan2(t1.y - t2.y, t1.x - t2.x);
          const diff = Math.atan2(Math.sin(desired - t2.a), Math.cos(desired - t2.a));
          t2.a += Math.max(-2.6 * df.ai * dt, Math.min(2.6 * df.ai * dt, diff));
          const strafe = Math.sin(now * 0.0014 * df.ai);
          t2.x += strafe * 115 * df.ai * dt;
          if (Math.abs(diff) < 0.25 && t2.cd <= 0) fire(2);
        }
        collideWalls(t2);

        // Shells with wall ricochet
        for (let i = shells.length - 1; i >= 0; i--) {
          const s = shells[i];
          s.x += s.vx * dt; s.y += s.vy * dt;
          let bounced = false;
          if (s.x < 18) { s.x = 18; s.vx = Math.abs(s.vx); bounced = true; }
          if (s.x > VW - 18) { s.x = VW - 18; s.vx = -Math.abs(s.vx); bounced = true; }
          if (s.y < 58) { s.y = 58; s.vy = Math.abs(s.vy); bounced = true; }
          if (s.y > VH - 18) { s.y = VH - 18; s.vy = -Math.abs(s.vy); bounced = true; }
          for (const w of walls) {
            if (s.x > w.x - 5 && s.x < w.x + w.w + 5 && s.y > w.y - 5 && s.y < w.y + w.h + 5) {
              const ox = Math.min(s.x - (w.x - 5), w.x + w.w + 5 - s.x);
              const oy = Math.min(s.y - (w.y - 5), w.y + w.h + 5 - s.y);
              if (ox < oy) s.vx = -s.vx; else s.vy = -s.vy;
              bounced = true; break;
            }
          }
          if (bounced) { s.b--; soundEngine.clink(0.45); if (s.b < 0) { shells.splice(i, 1); continue; } }

          // Hit detection
          if (s.owner !== 1 && Math.hypot(s.x - t1.x, s.y - t1.y) < 22) {
            soundEngine.explosion(0.9); fx.kickShake(10); fx.burst(t1.x, t1.y, '#E05A47', 24, 260, 40);
            s2++; shells.splice(i, 1);
            if (s2 >= 5) { ended = true; onFinishRef.current({ won: false, score: s1, subtitle: twoPlayer ? `فاز الأحمر ${s2}-${s1}` : `فاز الجهاز ${s2}-${s1}` }); }
            else resetRound();
            break;
          }
          if (s.owner !== 2 && Math.hypot(s.x - t2.x, s.y - t2.y) < 22) {
            soundEngine.explosion(0.9); fx.kickShake(10); fx.burst(t2.x, t2.y, '#38BDF8', 24, 260, 40);
            s1++; onScoreRef.current(s1); shells.splice(i, 1);
            if (s1 >= 5) { ended = true; onFinishRef.current({ won: true, score: s1, subtitle: twoPlayer ? `فاز الأزرق ${s1}-${s2}` : `سحقت الخصم ${s1}-${s2}!` }); }
            else resetRound();
            break;
          }
        }
      }

      fx.step(dt);
      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);

      ctx.fillStyle = getSurfacePattern(ctx, 'slate') ?? '#15242E';
      ctx.fillRect(0, 0, VW, VH);

      // Stone walls
      for (const w of walls) {
        ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(w.x + 4, w.y + 6, w.w, w.h);
        ctx.fillStyle = '#334155'; ctx.fillRect(w.x, w.y, w.w, w.h);
        ctx.strokeStyle = '#E5C17B'; ctx.lineWidth = 1.5; ctx.strokeRect(w.x, w.y, w.w, w.h);
      }

      // Draw realistic tanks with shadows & turret
      for (const t of [t1, t2]) {
        ctx.save();
        ctx.translate(t.x, t.y);
        ctx.rotate(t.a);
        ctx.fillStyle = 'rgba(0,0,0,0.42)';
        ctx.beginPath(); ctx.roundRect(-18, -16, 40, 36, 7); ctx.fill();
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(-20, -18, 40, 7); ctx.fillRect(-20, 11, 40, 7);
        ctx.fillStyle = t.color;
        ctx.beginPath(); ctx.roundRect(-16, -13, 32, 26, 6); ctx.fill();
        ctx.fillStyle = '#0B161E';
        ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#E5C17B';
        ctx.fillRect(0, -3.5, 28, 7);
        ctx.restore();
      }

      for (const s of shells) {
        drawGlossySphere(ctx, s.x, s.y, 6, '#F59E0B', { shadowOffset: 1 });
      }

      ctx.font = '800 16px "Cairo", sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = '#38BDF8'; ctx.fillText(`الأزرق: ${s1}`, VW * 0.28, 42);
      ctx.fillStyle = '#E05A47'; ctx.fillText(`الأحمر: ${s2}`, VW * 0.72, 42);

      fx.render(ctx); ctx.restore();
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKD);
      window.removeEventListener('keyup', onKU);
      canvas.removeEventListener('pointerdown', onPD);
      window.removeEventListener('pointermove', onPM);
      window.removeEventListener('pointerup', onPU);
      window.removeEventListener('resize', onResize);
    };
  }, [resetSignal, twoPlayer, difficulty]);

  return (
    <div className="flex h-full w-full flex-col touch-none select-none">
      <div className="flex shrink-0 items-center justify-center border-b border-[#E5C17B]/12 bg-[#081219]/85 py-1.5">
        <div className="flex items-center gap-1 rounded-xl border border-[#E5C17B]/25 bg-[#0B161E] p-1">
          <button type="button" onClick={() => setTwoPlayer(false)} className={`rounded-lg px-3 py-1 text-[11px] font-bold ${!twoPlayer ? 'bg-[#E5C17B] text-[#0B161E]' : 'text-[#F4EFE6]/70'}`}>ضد الجهاز</button>
          <button type="button" onClick={() => setTwoPlayer(true)} className={`rounded-lg px-3 py-1 text-[11px] font-bold ${twoPlayer ? 'bg-[#E5C17B] text-[#0B161E]' : 'text-[#F4EFE6]/70'}`}>لاعبان (2P)</button>
        </div>
      </div>
      <div className="relative min-h-0 w-full flex-1 overflow-hidden">
        <canvas ref={canvasRef} className="block h-full w-full" />
      </div>
    </div>
  );
};

// ================= 49. SUMO BUMPER ARENA (2–4 PLAYERS) =================
const SumoArenaGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [playerCount, setPlayerCount] = useState<2 | 3 | 4>(4);
  const onScoreRef = useRef(onScoreChange);
  const onFinishRef = useRef(onFinish);
  onScoreRef.current = onScoreChange;
  onFinishRef.current = onFinish;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const VW = 520; const VH = 700;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const cx = VW / 2; const cy = VH / 2;
    let arenaR = 225;
    const fx = new JuiceFX();
    const df = diffFactor(difficulty);
    const colors = ['#38BDF8', '#E05A47', '#10B981', '#E5C17B'];
    const names = ['الأزرق', 'الأحمر', 'الأخضر', 'الذهبي'];
    const keysHint = ['Q', 'P', 'Z', 'M'];

    const fighters = Array.from({ length: playerCount }, (_, i) => {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / playerCount;
      return {
        id: i, x: cx + Math.cos(a) * 115, y: cy + Math.sin(a) * 115, vx: 0, vy: 0, r: 26,
        color: colors[i], name: names[i], key: keysHint[i].toLowerCase(), alive: true, cd: 0,
      };
    });

    const dashFighter = (i: number) => {
      const f = fighters[i];
      if (!f || !f.alive || f.cd > 0) return;
      // Dash directly toward nearest living opponent!
      let best: typeof f | null = null; let bestD = Infinity;
      for (const o of fighters) {
        if (o.id === f.id || !o.alive) continue;
        const d = Math.hypot(o.x - f.x, o.y - f.y);
        if (d < bestD) { bestD = d; best = o; }
      }
      if (!best) return;
      const a = Math.atan2(best.y - f.y, best.x - f.x);
      f.vx += Math.cos(a) * 440;
      f.vy += Math.sin(a) * 440;
      f.cd = 0.36;
      soundEngine.kickThud(0.55);
      fx.ring(f.x, f.y, 44, f.color);
    };

    const onKD = (e: KeyboardEvent) => {
      soundEngine.unlock();
      const k = e.key.toLowerCase();
      fighters.forEach((f, idx) => { if (k === f.key) dashFighter(idx); });
    };
    const onPD = (e: PointerEvent) => {
      soundEngine.unlock();
      const r = canvas.getBoundingClientRect();
      const wx = (e.clientX - r.left - vp.ox) / vp.scale;
      const wy = (e.clientY - r.top - vp.oy) / vp.scale;
      // Pick closest corner zone!
      let idx = 0;
      if (playerCount === 2) idx = wy > cy ? 0 : 1;
      else {
        if (wx < cx && wy < cy) idx = 0;
        else if (wx >= cx && wy < cy) idx = 1;
        else if (wx < cx && wy >= cy) idx = 2;
        else idx = 3;
      }
      if (idx < playerCount) dashFighter(idx);
    };

    window.addEventListener('keydown', onKD);
    canvas.addEventListener('pointerdown', onPD);

    let ended = false;
    onScoreRef.current(0);

    let rafId = 0; let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - last) / 1000)); last = now;
      if (!ended) {
        arenaR = Math.max(96, arenaR - 6.5 * df.speed * dt);
        for (const f of fighters) {
          if (!f.alive) continue;
          f.cd = Math.max(0, f.cd - dt);
          f.x += f.vx * dt; f.y += f.vy * dt;
          f.vx *= Math.pow(0.18, dt); f.vy *= Math.pow(0.18, dt);
          // Ring out check
          if (Math.hypot(f.x - cx, f.y - cy) > arenaR + f.r * 0.45) {
            f.alive = false;
            soundEngine.explosion(0.8); fx.kickShake(9);
            fx.burst(f.x, f.y, f.color, 22, 240, 80);
            fx.text(f.x, f.y, `خرج ${f.name}!`, f.color, 22);
          }
        }
        // Heavy elastic bumper collisions
        for (let i = 0; i < fighters.length; i++) {
          const a = fighters[i]; if (!a.alive) continue;
          for (let j = i + 1; j < fighters.length; j++) {
            const b = fighters[j]; if (!b.alive) continue;
            const dx = b.x - a.x; const dy = b.y - a.y; const d = Math.hypot(dx, dy);
            if (d < a.r + b.r && d > 0.001) {
              const nx = dx / d; const ny = dy / d;
              const ov = (a.r + b.r - d) * 0.5;
              a.x -= nx * ov; a.y -= ny * ov; b.x += nx * ov; b.y += ny * ov;
              const dvx = b.vx - a.vx; const dvy = b.vy - a.vy;
              const vn = dvx * nx + dvy * ny;
              if (vn < 0) {
                const imp = -vn * 1.48;
                a.vx -= imp * nx; a.vy -= imp * ny; b.vx += imp * nx; b.vy += imp * ny;
                soundEngine.billiardHit(Math.min(1, Math.abs(vn) / 360));
                fx.kickShake(4.5);
                fx.burst((a.x + b.x) / 2, (a.y + b.y) / 2, '#FFF4D6', 6, 150, 0);
              }
            }
          }
        }

        const alive = fighters.filter((f) => f.alive);
        if (alive.length <= 1) {
          ended = true;
          soundEngine.levelUp();
          const win = alive[0];
          onScoreRef.current(1);
          onFinishRef.current({ won: true, score: 1, subtitle: win ? `فاز ${win.name}!` : 'سقط الجميع!' });
        }
      }

      fx.step(dt);
      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);

      // Deep lava pit around ring
      const pit = ctx.createRadialGradient(cx, cy, arenaR * 0.6, cx, cy, 420);
      pit.addColorStop(0, '#0F1C26'); pit.addColorStop(1, '#2D1111');
      ctx.fillStyle = pit; ctx.fillRect(0, 0, VW, VH);

      // Sumo ring mat
      ctx.fillStyle = getSurfacePattern(ctx, 'sand') ?? '#C9A86A';
      ctx.beginPath(); ctx.arc(cx, cy, arenaR, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#E5C17B'; ctx.lineWidth = 8; ctx.stroke();
      ctx.strokeStyle = 'rgba(139,69,19,0.45)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy, arenaR * 0.55, 0, Math.PI * 2); ctx.stroke();

      // Corner tap zones labels
      ctx.font = '800 13px "Cairo", sans-serif'; ctx.textAlign = 'center';
      if (playerCount === 2) {
        ctx.fillStyle = '#E05A47'; ctx.fillText('اضغط هنا للأحمر (P)', cx, 38);
        ctx.fillStyle = '#38BDF8'; ctx.fillText('اضغط هنا للأزرق (Q)', cx, VH - 28);
      } else {
        ctx.fillStyle = colors[0]; ctx.fillText('أزرق (Q)', 82, 38);
        ctx.fillStyle = colors[1]; ctx.fillText('أحمر (P)', VW - 82, 38);
        ctx.fillStyle = colors[2]; ctx.fillText('أخضر (Z)', 82, VH - 28);
        if (playerCount === 4) { ctx.fillStyle = colors[3]; ctx.fillText('ذهبي (M)', VW - 82, VH - 28); }
      }

      for (const f of fighters) {
        if (!f.alive) continue;
        drawGlossySphere(ctx, f.x, f.y, f.r, f.color, { rimColor: '#FFF4D6' });
        ctx.fillStyle = '#081117'; ctx.font = '800 13px "Cairo", sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(keysHint[f.id], f.x, f.y + 1);
      }

      fx.render(ctx); ctx.restore();
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKD);
      canvas.removeEventListener('pointerdown', onPD);
      window.removeEventListener('resize', onResize);
    };
  }, [resetSignal, playerCount, difficulty]);

  return (
    <div className="flex h-full w-full flex-col touch-none select-none">
      <div className="flex shrink-0 items-center justify-center border-b border-[#E5C17B]/12 bg-[#081219]/85 py-1.5">
        <div className="flex items-center gap-1 rounded-xl border border-[#E5C17B]/25 bg-[#0B161E] p-1">
          {([2, 3, 4] as const).map((n) => (
            <button key={n} type="button" onClick={() => setPlayerCount(n)} className={`rounded-lg px-3 py-1 text-[11px] font-bold ${playerCount === n ? 'bg-[#E5C17B] text-[#0B161E]' : 'text-[#F4EFE6]/70'}`}>{n} لاعبين</button>
          ))}
        </div>
      </div>
      <div className="relative min-h-0 w-full flex-1 overflow-hidden">
        <canvas ref={canvasRef} className="block h-full w-full" />
      </div>
    </div>
  );
};

// ================= 50. PARTY REFLEX SHOWDOWN (2–4 PLAYERS) =================
const PartyReflexGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const [playerCount, setPlayerCount] = useState<2 | 3 | 4>(4);
  const [scores, setScores] = useState<number[]>([0, 0, 0, 0]);
  const [phase, setPhase] = useState<'wait' | 'go' | 'trap' | 'point'>('wait');
  const [banner, setBanner] = useState('استعد...');
  const timerRef = useRef<number | null>(null);
  const colors = ['#38BDF8', '#E05A47', '#10B981', '#E5C17B'];
  const names = ['الأزرق', 'الأحمر', 'الأخضر', 'الذهبي'];

  const clearT = () => { if (timerRef.current) { window.clearTimeout(timerRef.current); timerRef.current = null; } };

  const startRound = () => {
    clearT();
    setPhase('wait'); setBanner('انتظر الإشارة الخضراء!');
    const wait = (1400 + Math.random() * 2200) / diffFactor(difficulty).speed;
    timerRef.current = window.setTimeout(() => {
      const isTrap = Math.random() < (difficulty === 'pro' ? 0.34 : 0.22);
      if (isTrap) {
        setPhase('trap'); setBanner('فخ! لا تضغط!'); soundEngine.tick(false);
        timerRef.current = window.setTimeout(startRound, 1150);
      } else {
        setPhase('go'); setBanner('اضغط الآن! ⚡'); soundEngine.levelUp();
      }
    }, wait);
  };

  useEffect(() => {
    setScores([0, 0, 0, 0]);
    onScoreChange(0);
    startRound();
    return clearT;
  }, [resetSignal, playerCount, difficulty]);

  const tapPlayer = (idx: number) => {
    if (phase === 'point') return;
    soundEngine.unlock();
    const next = [...scores];
    if (phase === 'go') {
      clearT();
      next[idx] += 1; setScores(next); setPhase('point');
      setBanner(`نقطة للاعب ${names[idx]}!`);
      soundEngine.catchBall(4, idx);
      onScoreChange(Math.max(...next));
      if (next[idx] >= 5) {
        onFinish({ won: true, score: next[idx], subtitle: `فاز ${names[idx]} بـ 5 نقاط!` });
      } else {
        timerRef.current = window.setTimeout(startRound, 1100);
      }
    } else {
      // Early / trap tap penalty
      next[idx] = Math.max(0, next[idx] - 1);
      setScores(next);
      soundEngine.gameOver();
      setBanner(`تسرّع ${names[idx]}! (-1)`);
    }
  };

  return (
    <div className="flex h-full w-full flex-col items-center justify-between px-3 py-3">
      <div className="flex items-center gap-1 rounded-xl border border-[#E5C17B]/25 bg-[#0B161E]/90 p-1">
        {([2, 3, 4] as const).map((n) => (
          <button key={n} type="button" onClick={() => setPlayerCount(n)} className={`rounded-lg px-3 py-1 text-[11px] font-bold ${playerCount === n ? 'bg-[#E5C17B] text-[#0B161E]' : 'text-[#F4EFE6]/70'}`}>{n} لاعبين</button>
        ))}
      </div>

      {/* Center Signal Arena */}
      <div className={`my-3 flex w-full max-w-md flex-1 flex-col items-center justify-center rounded-3xl border-2 text-center transition-colors ${
        phase === 'go' ? 'border-[#34D399] bg-[#064E3B]' :
        phase === 'trap' ? 'border-[#E05A47] bg-[#450A0A]' :
        'border-[#E5C17B]/30 bg-[#10202A]'
      }`}>
        <div className="text-4xl font-extrabold text-[#F4EFE6]">{banner}</div>
        <div className="mt-2 text-xs text-[#F4EFE6]/70">أول لاعب يصل إلى 5 نقاط يفوز</div>
      </div>

      {/* Split Player Buttons */}
      <div className={`grid w-full max-w-lg gap-3 ${playerCount === 2 ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'}`}>
        {Array.from({ length: playerCount }, (_, idx) => (
          <button
            key={idx}
            type="button"
            onPointerDown={() => tapPlayer(idx)}
            className="flex min-h-[104px] flex-col items-center justify-center rounded-2xl border-2 bg-[#0F202A] font-extrabold text-[#F4EFE6] active:scale-95"
            style={{ borderColor: colors[idx] }}
          >
            <span className="text-xs opacity-80">{names[idx]}</span>
            <span className="mt-1 text-3xl tabular-nums" style={{ color: colors[idx] }}>{scores[idx]}</span>
          </button>
        ))}
      </div>
    </div>
  );
};

export const MultiplayerArenaGames: React.FC<GameRuntimeProps> = (props) => {
  switch (props.game.engine) {
    case 'tankDuel': return <TankDuelGame {...props} />;
    case 'sumoArena': return <SumoArenaGame {...props} />;
    default: return <PartyReflexGame {...props} />;
  }
};
