import React, { useEffect, useRef, useState } from 'react';
import { Flame, Gauge, Zap } from 'lucide-react';
import { diffFactor, drawArenaFrame, fitViewport, JuiceFX } from '../../game/realEngine';
import { soundEngine } from '../../game/sound';
import { GameRuntimeProps } from '../../hub/types';

// Shared helper for smooth drag + steer buttons
function makeSteerHandlers(
  canvas: HTMLCanvasElement,
  getVp: () => { ox: number; scale: number },
  minX: number,
  maxX: number,
  setTarget: (x: number | null) => void
) {
  let down = false;
  const toX = (cx: number) => {
    const r = canvas.getBoundingClientRect();
    const vp = getVp();
    return Math.max(minX, Math.min(maxX, (cx - r.left - vp.ox) / vp.scale));
  };
  const onDown = (e: PointerEvent) => { soundEngine.unlock(); down = true; setTarget(toX(e.clientX)); };
  const onMove = (e: PointerEvent) => { if (!down) return; setTarget(toX(e.clientX)); };
  const onUp = () => { down = false; setTarget(null); };
  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  return () => {
    canvas.removeEventListener('pointerdown', onDown);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
  };
}

// ================= #2 MOTO HIGHWAY (SUNSET SUPERBIKE) =================
const MotoHighwayGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const steerRef = useRef(0);
  const wheelieRef = useRef(false);
  const onScoreRef = useRef(onScoreChange);
  const onFinishRef = useRef(onFinish);
  onScoreRef.current = onScoreChange;
  onFinishRef.current = onFinish;
  const [turboPct, setTurboPct] = useState(50);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const VW = 540, VH = 780;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const df = diffFactor(difficulty);
    const fx = new JuiceFX();
    const roadL = 78, roadR = VW - 78, roadW = roadR - roadL;

    let bx = VW / 2;
    const by = VH - 160;
    let bvx = 0;
    let targetX: number | null = null;
    let scroll = 0;
    let speed = 380 * df.speed;
    let turbo = 50;
    let score = 0;
    let hp = 3;
    let invuln = 0;
    let spawnT = 0.65;
    let ended = false;
    let hudT = 0;

    const items: Array<{ x: number; y: number; w: number; h: number; sp: number; color: string; near: boolean; coin?: boolean }> = [];
    const detach = makeSteerHandlers(canvas, () => vp, roadL + 24, roadR - 24, (v) => { targetX = v; });

    const keys = new Set<string>();
    const onKeyD = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'ArrowRight', ' ', 'a', 'd'].includes(e.key)) e.preventDefault();
      keys.add(e.key);
      if (e.key === ' ') wheelieRef.current = true;
    };
    const onKeyU = (e: KeyboardEvent) => {
      keys.delete(e.key);
      if (e.key === ' ') wheelieRef.current = false;
    };
    window.addEventListener('keydown', onKeyD);
    window.addEventListener('keyup', onKeyU);

    let last = performance.now();
    let raf = 0;
    const colors = ['#E05A47', '#38BDF8', '#F4EFE6', '#10B981', '#A78BFA'];

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (!ended) {
        const kd = (keys.has('ArrowRight') || keys.has('d') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('a') ? 1 : 0);
        const dir = kd || steerRef.current;
        if (targetX !== null) bvx = Math.max(-520, Math.min(520, (targetX - bx) * 9));
        else if (dir !== 0) bvx = dir * 410;
        else bvx *= Math.pow(0.04, dt);

        bx = Math.max(roadL + 22, Math.min(roadR - 22, bx + bvx * dt));
        const wheelie = wheelieRef.current && turbo > 2;
        if (wheelie) {
          turbo = Math.max(0, turbo - 34 * dt);
          speed = Math.min(820 * df.speed, speed + 480 * dt);
        } else {
          const cruise = (380 + Math.min(250, score * 0.14)) * df.speed;
          speed += (cruise - speed) * Math.min(1, dt * 3);
          turbo = Math.min(100, turbo + 5 * dt);
        }
        scroll += speed * dt;
        score += speed * dt * (wheelie ? 0.095 : 0.05);
        invuln = Math.max(0, invuln - dt);

        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = Math.max(0.38, (0.86 - Math.min(0.34, score * 0.0004)) / df.speed);
          const lane = Math.floor(Math.random() * 4);
          const lx = roadL + lane * (roadW / 4) + roadW / 8;
          if (Math.random() < 0.25) {
            items.push({ x: lx, y: -30, w: 22, h: 22, sp: 0, color: '#E5C17B', near: true, coin: true });
          } else {
            items.push({
              x: lx, y: -90, w: 46, h: 86,
              sp: 120 + Math.random() * 110,
              color: colors[Math.floor(Math.random() * colors.length)],
              near: false,
            });
          }
        }

        for (let i = items.length - 1; i >= 0; i--) {
          const it = items[i];
          it.y += (speed - it.sp) * dt;
          if (it.y > VH + 110) { items.splice(i, 1); continue; }
          const dx = Math.abs(it.x - bx);
          const dy = Math.abs(it.y - by);
          if (it.coin) {
            if (dx < 34 && dy < 44) {
              score += 35; turbo = Math.min(100, turbo + 12);
              fx.burst(it.x, it.y, '#E5C17B', 8, 160, 0);
              soundEngine.catchBall(2, 4);
              items.splice(i, 1);
            }
          } else {
            if (!it.near && it.y > by + 25 && dx < 62) {
              it.near = true; score += 30; turbo = Math.min(100, turbo + 14);
              fx.text(bx, by - 46, 'تجاوز خاطف +30', '#FDE047', 16);
              soundEngine.tick(true);
            }
            if (invuln <= 0 && dx < 31 && dy < 54) {
              hp -= 1; invuln = 1.3; speed *= 0.55;
              fx.kickShake(14);
              fx.burst(it.x, it.y, '#E05A47', 18, 260, 0);
              soundEngine.explosion(0.75);
              items.splice(i, 1);
              if (hp <= 0) {
                ended = true; soundEngine.gameOver();
                onFinishRef.current({ won: score >= 900, score: Math.round(score), subtitle: `السرعة: ${Math.round(speed * 0.45)} كم/س` });
              }
            }
          }
        }
        fx.step(dt);
        onScoreRef.current(Math.round(score));
        hudT += dt;
        if (hudT > 0.14) { hudT = 0; setTurboPct(Math.round(turbo)); }
      }

      const shk = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shk.x, shk.y);

      // Sunset sky gradient ground shoulders
      const sky = ctx.createLinearGradient(0, 0, 0, VH);
      sky.addColorStop(0, '#4C1D3D');
      sky.addColorStop(0.5, '#1D1830');
      sky.addColorStop(1, '#0A101C');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, VW, VH);

      // Neon highway asphalt
      ctx.fillStyle = '#181C26';
      ctx.fillRect(roadL, 0, roadW, VH);
      ctx.fillStyle = '#F97316';
      ctx.fillRect(roadL - 4, 0, 4, VH);
      ctx.fillRect(roadR, 0, 4, VH);

      // Moving dashes
      ctx.fillStyle = 'rgba(254,243,199,0.5)';
      const dashOff = scroll % 80;
      for (let l = 1; l < 4; l++) {
        const lx = roadL + l * (roadW / 4) - 2;
        for (let y = -80; y < VH + 80; y += 80) ctx.fillRect(lx, y + dashOff, 4, 42);
      }

      // Items
      for (const it of items) {
        if (it.coin) {
          ctx.fillStyle = '#E5C17B'; ctx.beginPath(); ctx.arc(it.x, it.y, 11, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#FFF7D6'; ctx.beginPath(); ctx.arc(it.x - 3, it.y - 3, 4, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.fillStyle = 'rgba(0,0,0,0.42)';
          ctx.beginPath(); ctx.roundRect(it.x - it.w / 2 + 5, it.y - it.h / 2 + 7, it.w, it.h, 10); ctx.fill();
          ctx.fillStyle = it.color;
          ctx.beginPath(); ctx.roundRect(it.x - it.w / 2, it.y - it.h / 2, it.w, it.h, 10); ctx.fill();
          ctx.fillStyle = '#0F172A'; ctx.beginPath(); ctx.roundRect(it.x - 16, it.y - 20, 32, 34, 6); ctx.fill();
          ctx.fillStyle = '#EF4444';
          ctx.fillRect(it.x - 16, it.y + it.h / 2 - 5, 10, 4);
          ctx.fillRect(it.x + 6, it.y + it.h / 2 - 5, 10, 4);
        }
      }

      // Leaning superbike & rider
      if (invuln <= 0 || Math.floor(invuln * 12) % 2 === 0) {
        const lean = Math.max(-0.38, Math.min(0.38, bvx / 700));
        const wheelie = wheelieRef.current && turbo > 2;
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(lean);
        if (wheelie) ctx.scale(1.08, 1.15);
        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(5, 10, 14, 34, 0, 0, Math.PI * 2); ctx.fill();
        // Rear flame
        if (wheelie) {
          ctx.fillStyle = '#38BDF8';
          ctx.beginPath(); ctx.moveTo(-6, 30); ctx.lineTo(0, 62 + Math.random() * 14); ctx.lineTo(6, 30); ctx.fill();
        }
        // Tires & chassis
        ctx.fillStyle = '#0F172A'; ctx.fillRect(-5, -34, 10, 68);
        ctx.fillStyle = '#F97316'; ctx.beginPath(); ctx.roundRect(-12, -24, 24, 48, 8); ctx.fill();
        ctx.fillStyle = '#1E293B'; ctx.beginPath(); ctx.ellipse(0, 4, 12, 16, 0, 0, Math.PI * 2); ctx.fill();
        // Helmet
        ctx.fillStyle = '#F4EFE6'; ctx.beginPath(); ctx.arc(0, -10, 10, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#38BDF8'; ctx.fillRect(-7, -15, 14, 6);
        ctx.restore();
      }

      fx.render(ctx);

      ctx.fillStyle = 'rgba(8,17,24,0.8)'; ctx.beginPath(); ctx.roundRect(16, 16, 140, 36, 10); ctx.fill();
      ctx.fillStyle = '#E5C17B'; ctx.font = '800 18px "Cairo", sans-serif'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      ctx.fillText(`${Math.round(speed * 0.45)} كم/س`, 144, 34);
      ctx.fillStyle = 'rgba(8,17,24,0.8)'; ctx.beginPath(); ctx.roundRect(VW - 118, 16, 102, 36, 10); ctx.fill();
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i < hp ? '#F97316' : 'rgba(255,255,255,0.16)';
        ctx.beginPath(); ctx.arc(VW - 94 + i * 28, 34, 8, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyD);
      window.removeEventListener('keyup', onKeyU);
      detach();
    };
  }, [resetSignal, difficulty]);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#07111A]">
      <div className="relative min-h-0 flex-1"><canvas ref={canvasRef} className="block h-full w-full touch-none" /></div>
      <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[#E5C17B]/20 bg-[#081219] px-3 py-2">
        <div className="flex gap-2">
          <button type="button" onPointerDown={() => { steerRef.current = 1; }} onPointerUp={() => { steerRef.current = 0; }} onPointerLeave={() => { steerRef.current = 0; }} className="h-11 w-16 rounded-xl border border-[#E5C17B]/35 bg-[#122430] text-lg font-extrabold text-[#F4EFE6]">▶</button>
          <button type="button" onPointerDown={() => { steerRef.current = -1; }} onPointerUp={() => { steerRef.current = 0; }} onPointerLeave={() => { steerRef.current = 0; }} className="h-11 w-16 rounded-xl border border-[#E5C17B]/35 bg-[#122430] text-lg font-extrabold text-[#F4EFE6]">◀</button>
        </div>
        <button type="button" onPointerDown={() => { soundEngine.unlock(); wheelieRef.current = true; }} onPointerUp={() => { wheelieRef.current = false; }} onPointerLeave={() => { wheelieRef.current = false; }} className="inline-flex h-11 flex-1 max-w-[200px] items-center justify-center gap-2 rounded-xl border border-[#F97316]/60 bg-[#3B190A] text-xs font-extrabold text-[#FDBA74] active:scale-95">
          <Flame className="h-4 w-4 text-[#F97316]" /><span>ويلـي توربو {turboPct}%</span>
        </button>
      </div>
    </div>
  );
};

// ================= #3 RALLY DUNES 4x4 (DESERT OFF-ROAD) =================
const RallyDunesGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const steerRef = useRef(0);
  const boostRef = useRef(false);
  const onScoreRef = useRef(onScoreChange);
  const onFinishRef = useRef(onFinish);
  onScoreRef.current = onScoreChange;
  onFinishRef.current = onFinish;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const VW = 540, VH = 780;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const df = diffFactor(difficulty);
    const fx = new JuiceFX();
    let x = VW / 2;
    const y = VH - 170;
    let vx = 0, targetX: number | null = null, scroll = 0, score = 0, hp = 3, invuln = 0, airT = 0, boostT = 0, spawnT = 0.6, ended = false;
    const props: Array<{ x: number; y: number; kind: 'rock' | 'cactus' | 'ramp' | 'flag'; r: number; taken?: boolean }> = [];
    const detach = makeSteerHandlers(canvas, () => vp, 58, VW - 58, (v) => { targetX = v; });

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!ended) {
        if (targetX !== null) vx = Math.max(-440, Math.min(440, (targetX - x) * 7.5));
        else if (steerRef.current) vx = steerRef.current * 340;
        else vx *= Math.pow(0.06, dt);
        x = Math.max(54, Math.min(VW - 54, x + vx * dt));
        airT = Math.max(0, airT - dt);
        invuln = Math.max(0, invuln - dt);
        if (boostRef.current) { boostRef.current = false; boostT = 1.6; soundEngine.bowRelease(); }
        boostT = Math.max(0, boostT - dt);

        const speed = (boostT > 0 ? 580 : 340 + Math.min(180, score * 0.12)) * df.speed;
        scroll += speed * dt;
        score += speed * dt * (boostT > 0 ? 0.08 : 0.05);
        if (airT <= 0 && Math.random() < 0.7) {
          fx.burst(x - 16, y + 36, 'rgba(217,168,106,0.72)', 1, 65, 0);
          fx.burst(x + 16, y + 36, 'rgba(217,168,106,0.72)', 1, 65, 0);
        }

        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = Math.max(0.45, 0.9 / df.speed);
          const roll = Math.random();
          const kind = roll < 0.25 ? 'flag' : roll < 0.42 ? 'ramp' : roll < 0.7 ? 'rock' : 'cactus';
          props.push({ x: 65 + Math.random() * (VW - 130), y: -50, kind, r: kind === 'rock' ? 28 : 22 });
        }

        for (let i = props.length - 1; i >= 0; i--) {
          const p = props[i];
          p.y += speed * dt;
          if (p.y > VH + 80) { props.splice(i, 1); continue; }
          if (p.taken) continue;
          const d = Math.hypot(p.x - x, p.y - y);
          if (p.kind === 'flag' && d < 42) {
            p.taken = true; score += 45; fx.text(p.x, p.y - 20, 'بوابة +45', '#FDE047', 18); soundEngine.catchBall(2, 6);
          } else if (p.kind === 'ramp' && airT <= 0 && d < 36) {
            p.taken = true; airT = 0.85; score += 40; fx.text(p.x, p.y - 20, 'قفزة +40!', '#FFFFFF', 20); soundEngine.levelUp();
          } else if ((p.kind === 'rock' || p.kind === 'cactus') && airT <= 0 && invuln <= 0 && d < p.r + 14) {
            p.taken = true; hp -= 1; invuln = 1.25; fx.kickShake(12); fx.burst(p.x, p.y, '#D97706', 16, 220, 0); soundEngine.explosion(0.6);
            if (hp <= 0) { ended = true; soundEngine.gameOver(); onFinishRef.current({ won: score >= 750, score: Math.round(score), subtitle: 'انتهى رالي الصحراء' }); }
          }
        }
        fx.step(dt);
        onScoreRef.current(Math.round(score));
      }

      const shk = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shk.x, shk.y);
      ctx.fillStyle = '#C69553'; ctx.fillRect(0, 0, VW, VH);
      // Dune ripples
      ctx.fillStyle = 'rgba(130,82,28,0.18)';
      const rOff = scroll % 120;
      for (let yy = -120; yy < VH + 120; yy += 120) {
        ctx.beginPath(); ctx.ellipse(VW / 2, yy + rOff, VW * 0.65, 26, 0, 0, Math.PI * 2); ctx.fill();
      }
      // Track ruts
      ctx.fillStyle = 'rgba(92,58,20,0.22)';
      ctx.fillRect(102, 0, 12, VH); ctx.fillRect(VW - 114, 0, 12, VH);

      for (const p of props) {
        if (p.taken) continue;
        if (p.kind === 'rock') {
          ctx.fillStyle = '#574333'; ctx.beginPath(); ctx.ellipse(p.x, p.y, 28, 22, 0.3, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#78614D'; ctx.beginPath(); ctx.ellipse(p.x - 6, p.y - 5, 16, 12, 0.3, 0, Math.PI * 2); ctx.fill();
        } else if (p.kind === 'cactus') {
          ctx.fillStyle = '#15803D'; ctx.beginPath(); ctx.arc(p.x, p.y, 16, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#22C55E'; ctx.beginPath(); ctx.arc(p.x - 4, p.y - 4, 6, 0, Math.PI * 2); ctx.fill();
        } else if (p.kind === 'ramp') {
          ctx.fillStyle = '#92400E'; ctx.beginPath(); ctx.roundRect(p.x - 28, p.y - 26, 56, 52, 6); ctx.fill();
          ctx.fillStyle = '#FDE047'; ctx.fillRect(p.x - 20, p.y - 18, 40, 10);
        } else {
          ctx.fillStyle = '#F97316'; ctx.beginPath(); ctx.arc(p.x, p.y, 18, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#FFF'; ctx.lineWidth = 3; ctx.stroke();
        }
      }

      const sc = airT > 0 ? 1 + Math.sin(airT * Math.PI / 0.85) * 0.35 : 1;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.max(-0.34, Math.min(0.34, vx / 820)));
      ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.beginPath(); ctx.roundRect(airT > 0 ? -12 : -22, airT > 0 ? -24 : -34, 48, 82, 10); ctx.fill();
      ctx.scale(sc, sc);
      ctx.fillStyle = '#111827';
      ctx.fillRect(-26, -32, 9, 20); ctx.fillRect(17, -32, 9, 20); ctx.fillRect(-26, 14, 9, 20); ctx.fillRect(17, 14, 9, 20);
      ctx.fillStyle = '#E05A47'; ctx.beginPath(); ctx.roundRect(-22, -40, 44, 80, 10); ctx.fill();
      ctx.fillStyle = '#FEF3C7'; ctx.fillRect(-6, -38, 12, 76);
      ctx.fillStyle = '#0F172A'; ctx.beginPath(); ctx.roundRect(-16, -16, 32, 26, 6); ctx.fill();
      ctx.restore();

      fx.render(ctx);
      ctx.fillStyle = 'rgba(8,17,24,0.72)'; ctx.beginPath(); ctx.roundRect(16, 16, 106, 34, 10); ctx.fill();
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i < hp ? '#E5C17B' : 'rgba(255,255,255,0.16)';
        ctx.beginPath(); ctx.arc(38 + i * 28, 33, 8, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); detach(); };
  }, [resetSignal, difficulty]);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#07111A]">
      <div className="relative min-h-0 flex-1"><canvas ref={canvasRef} className="block h-full w-full touch-none" /></div>
      <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[#E5C17B]/20 bg-[#081219] px-3 py-2">
        <div className="flex gap-2">
          <button type="button" onPointerDown={() => { steerRef.current = 1; }} onPointerUp={() => { steerRef.current = 0; }} onPointerLeave={() => { steerRef.current = 0; }} className="h-11 w-16 rounded-xl border border-[#E5C17B]/35 bg-[#122430] text-lg font-extrabold text-[#F4EFE6]">▶</button>
          <button type="button" onPointerDown={() => { steerRef.current = -1; }} onPointerUp={() => { steerRef.current = 0; }} onPointerLeave={() => { steerRef.current = 0; }} className="h-11 w-16 rounded-xl border border-[#E5C17B]/35 bg-[#122430] text-lg font-extrabold text-[#F4EFE6]">◀</button>
        </div>
        <button type="button" onClick={() => { soundEngine.unlock(); boostRef.current = true; }} className="inline-flex h-11 flex-1 max-w-[190px] items-center justify-center gap-2 rounded-xl border border-[#F59E0B]/60 bg-[#3A220A] text-xs font-extrabold text-[#FDE68A] active:scale-95">
          <Zap className="h-4 w-4 text-[#F59E0B]" /><span>توربو الرمال</span>
        </button>
      </div>
    </div>
  );
};

// ================= #4 F1 APEX (FORMULA GRAND PRIX) =================
const F1ApexGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drsRef = useRef(false);
  const steerRef = useRef(0);
  const onScoreRef = useRef(onScoreChange);
  const onFinishRef = useRef(onFinish);
  onScoreRef.current = onScoreChange;
  onFinishRef.current = onFinish;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const VW = 540, VH = 780;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const df = diffFactor(difficulty);
    const fx = new JuiceFX();
    let x = VW / 2, vx = 0, targetX: number | null = null, scroll = 0, curve = 0, score = 0, hp = 3, invuln = 0, spawnT = 0.6, ended = false;
    const y = VH - 165;
    const rivals: Array<{ x: number; y: number; sp: number; color: string; drs?: boolean; hit?: boolean }> = [];
    const detach = makeSteerHandlers(canvas, () => vp, 92, VW - 92, (v) => { targetX = v; });

    let last = performance.now(), raf = 0;
    const teamCols = ['#E05A47', '#38BDF8', '#10B981', '#F59E0B', '#F4EFE6'];

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!ended) {
        curve = Math.sin(now * 0.0008) * 32;
        if (targetX !== null) vx = Math.max(-460, Math.min(460, (targetX - x) * 8));
        else if (steerRef.current) vx = steerRef.current * 360;
        else vx *= Math.pow(0.05, dt);

        x = Math.max(92, Math.min(VW - 92, x + vx * dt));
        invuln = Math.max(0, invuln - dt);
        const speed = (drsRef.current ? 660 : 410 + Math.min(200, score * 0.14)) * df.speed;
        scroll += speed * dt;
        score += speed * dt * (drsRef.current ? 0.09 : 0.05);

        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = Math.max(0.45, 0.92 / df.speed);
          const lx = 115 + Math.random() * (VW - 230);
          rivals.push(Math.random() < 0.2 ? { x: lx, y: -40, sp: 0, color: '#38BDF8', drs: true } : { x: lx, y: -90, sp: 160 + Math.random() * 110, color: teamCols[Math.floor(Math.random() * teamCols.length)] });
        }
        for (let i = rivals.length - 1; i >= 0; i--) {
          const r = rivals[i];
          r.y += (speed - r.sp) * dt;
          if (r.y > VH + 100) { rivals.splice(i, 1); continue; }
          if (r.hit) continue;
          const dx = Math.abs(r.x - x), dy = Math.abs(r.y - y);
          if (r.drs && dx < 36 && dy < 44) {
            r.hit = true; score += 50; fx.text(r.x, r.y - 20, 'DRS +50', '#38BDF8', 18); soundEngine.catchBall(3, 5);
          } else if (!r.drs && invuln <= 0 && dx < 32 && dy < 58) {
            r.hit = true; hp -= 1; invuln = 1.3; fx.kickShake(13); fx.burst(r.x, r.y, '#EF4444', 18, 250, 0); soundEngine.explosion(0.75);
            if (hp <= 0) { ended = true; soundEngine.gameOver(); onFinishRef.current({ won: score >= 850, score: Math.round(score), subtitle: 'انتهى سباق الجائزة الكبرى' }); }
          }
        }
        fx.step(dt);
        onScoreRef.current(Math.round(score));
      }

      const shk = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shk.x, shk.y);
      ctx.fillStyle = '#14532D'; ctx.fillRect(0, 0, VW, VH);
      ctx.fillStyle = '#1F2937'; ctx.fillRect(70 + curve * 0.25, 0, VW - 140, VH);

      // Apex curbs
      const ch = 40, coff = scroll % (ch * 2);
      for (let yy = -ch * 2; yy < VH + ch; yy += ch) {
        const idx = Math.floor((yy - coff) / ch);
        ctx.fillStyle = Math.abs(idx) % 2 === 0 ? '#DC2626' : '#F8FAFC';
        ctx.fillRect(58 + curve * 0.25, yy + (coff % ch), 12, ch - 2);
        ctx.fillRect(VW - 70 + curve * 0.25, yy + (coff % ch), 12, ch - 2);
      }

      // Checkered center line marks
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      const dOff = scroll % 80;
      for (let yy = -80; yy < VH + 80; yy += 80) ctx.fillRect(VW / 2 - 2 + curve * 0.25, yy + dOff, 4, 38);

      const drawF1 = (cx: number, cy: number, col: string, player: boolean) => {
        ctx.save(); ctx.translate(cx, cy);
        if (player) ctx.rotate(Math.max(-0.3, Math.min(0.3, vx / 820)));
        ctx.fillStyle = '#0A0D12';
        ctx.fillRect(-20, -28, 7, 16); ctx.fillRect(13, -28, 7, 16); ctx.fillRect(-22, 16, 8, 18); ctx.fillRect(14, 16, 8, 18);
        ctx.fillStyle = col;
        ctx.fillRect(-22, -40, 44, 7); // front wing
        ctx.beginPath(); ctx.moveTo(0, -40); ctx.lineTo(13, 0); ctx.lineTo(11, 34); ctx.lineTo(-11, 34); ctx.lineTo(-13, 0); ctx.closePath(); ctx.fill();
        ctx.fillRect(-20, 32, 40, 8); // rear wing
        ctx.fillStyle = player ? '#E5C17B' : '#0F172A'; ctx.beginPath(); ctx.arc(0, -4, 6, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      };

      for (const r of rivals) {
        if (r.hit) continue;
        if (r.drs) {
          ctx.fillStyle = 'rgba(56,189,248,0.25)'; ctx.beginPath(); ctx.roundRect(r.x - 24, r.y - 24, 48, 48, 8); ctx.fill();
          ctx.fillStyle = '#BAE6FD'; ctx.font = '800 13px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('DRS', r.x, r.y + 4);
        } else { drawF1(r.x, r.y, r.color, false); }
      }
      if (invuln <= 0 || Math.floor(invuln * 12) % 2 === 0) drawF1(x, y, '#E5C17B', true);

      fx.render(ctx);
      ctx.fillStyle = 'rgba(8,17,24,0.8)'; ctx.beginPath(); ctx.roundRect(16, 16, 108, 34, 10); ctx.fill();
      for (let i = 0; i < 3; i++) { ctx.fillStyle = i < hp ? '#10B981' : 'rgba(255,255,255,0.16)'; ctx.beginPath(); ctx.arc(38 + i * 28, 33, 8, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); detach(); };
  }, [resetSignal, difficulty]);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#07111A]">
      <div className="relative min-h-0 flex-1"><canvas ref={canvasRef} className="block h-full w-full touch-none" /></div>
      <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[#E5C17B]/20 bg-[#081219] px-3 py-2">
        <div className="flex gap-2">
          <button type="button" onPointerDown={() => { steerRef.current = 1; }} onPointerUp={() => { steerRef.current = 0; }} onPointerLeave={() => { steerRef.current = 0; }} className="h-11 w-16 rounded-xl border border-[#E5C17B]/35 bg-[#122430] text-lg font-extrabold text-[#F4EFE6]">▶</button>
          <button type="button" onPointerDown={() => { steerRef.current = -1; }} onPointerUp={() => { steerRef.current = 0; }} onPointerLeave={() => { steerRef.current = 0; }} className="h-11 w-16 rounded-xl border border-[#E5C17B]/35 bg-[#122430] text-lg font-extrabold text-[#F4EFE6]">◀</button>
        </div>
        <button type="button" onPointerDown={() => { soundEngine.unlock(); drsRef.current = true; }} onPointerUp={() => { drsRef.current = false; }} onPointerLeave={() => { drsRef.current = false; }} className="inline-flex h-11 flex-1 max-w-[190px] items-center justify-center gap-2 rounded-xl border border-[#38BDF8]/55 bg-[#0C2E42] text-xs font-extrabold text-[#BAE6FD] active:scale-95">
          <Gauge className="h-4 w-4 text-[#38BDF8]" /><span>جناح DRS سرعة قصوى</span>
        </button>
      </div>
    </div>
  );
};

// ================= #6 POLICE CHASE (360° OPEN-PLAZA DRIFT ESCAPE) =================
const PoliceChaseGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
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

    const VW = 540, VH = 740;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const df = diffFactor(difficulty);
    const fx = new JuiceFX();
    let px = VW / 2, py = VH / 2, angle = -Math.PI / 2, speed = 215 * df.speed;
    let targetX: number | null = null, targetY: number | null = null;
    let score = 0, hp = 3, invuln = 0, combo = 0, spawnT = 1.6, cashT = 1.2, ended = false;
    const skidMarks: Array<{ x: number; y: number; a: number; life: number }> = [];
    const cops: Array<{ x: number; y: number; ang: number; sp: number; alive: boolean }> = [];
    const cash: Array<{ x: number; y: number }> = [];
    const pillars = [
      { x: 140, y: 200, r: 28 },
      { x: VW - 140, y: 200, r: 28 },
      { x: 140, y: VH - 200, r: 28 },
      { x: VW - 140, y: VH - 200, r: 28 },
    ];

    const spawnCop = () => {
      const side = Math.floor(Math.random() * 4);
      const x = side === 0 ? 35 : side === 1 ? VW - 35 : 60 + Math.random() * (VW - 120);
      const y = side === 2 ? 35 : side === 3 ? VH - 35 : 60 + Math.random() * (VH - 120);
      cops.push({ x, y, ang: Math.atan2(py - y, px - x), sp: (145 + Math.min(85, score * 0.08)) * df.speed, alive: true });
    };
    spawnCop();
    spawnCop();

    const toArena = (cx: number, cy: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: (cx - r.left - vp.ox) / vp.scale, y: (cy - r.top - vp.oy) / vp.scale };
    };
    let pointerDown = false;
    const onDown = (e: PointerEvent) => { soundEngine.unlock(); pointerDown = true; const p = toArena(e.clientX, e.clientY); targetX = p.x; targetY = p.y; };
    const onMove = (e: PointerEvent) => { if (!pointerDown) return; const p = toArena(e.clientX, e.clientY); targetX = p.x; targetY = p.y; };
    const onUp = () => { pointerDown = false; };
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!ended) {
        if (targetX !== null && targetY !== null && (Math.hypot(targetX - px, targetY - py) > 18)) {
          const desired = Math.atan2(targetY - py, targetX - px);
          let diff = desired - angle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          angle += Math.max(-5.2 * dt, Math.min(5.2 * dt, diff));
          if (Math.abs(diff) > 0.32) {
            skidMarks.push({ x: px, y: py, a: angle, life: 1.3 });
            if (skidMarks.length > 60) skidMarks.shift();
          }
        }
        speed = (218 + Math.min(100, score * 0.06)) * df.speed;
        px += Math.cos(angle) * speed * dt;
        py += Math.sin(angle) * speed * dt;

        // Soft arena wall bounce with inward drift rescue
        if (px < 36) { px = 37; angle = Math.PI - angle; }
        if (px > VW - 36) { px = VW - 37; angle = Math.PI - angle; }
        if (py < 36) { py = 37; angle = -angle; }
        if (py > VH - 36) { py = VH - 37; angle = -angle; }

        // Bounce off plaza pillars
        for (const pl of pillars) {
          const dx = px - pl.x, dy = py - pl.y, d = Math.hypot(dx, dy);
          if (d < pl.r + 18 && d > 0.1) {
            const nx = dx / d, ny = dy / d;
            px = pl.x + nx * (pl.r + 20); py = pl.y + ny * (pl.r + 20);
            angle = Math.atan2(ny, nx);
          }
        }

        invuln = Math.max(0, invuln - dt);
        score += dt * 12;

        spawnT -= dt;
        if (spawnT <= 0 && cops.length < 7) { spawnT = Math.max(1.3, 2.7 / df.speed); spawnCop(); }
        cashT -= dt;
        if (cashT <= 0 && cash.length < 4) {
          cashT = 2.1;
          cash.push({ x: 80 + Math.random() * (VW - 160), y: 90 + Math.random() * (VH - 180) });
        }

        for (let i = cash.length - 1; i >= 0; i--) {
          if (Math.hypot(cash[i].x - px, cash[i].y - py) < 34) {
            score += 65; fx.text(cash[i].x, cash[i].y - 12, 'غنم +65', '#10B981', 18); fx.burst(cash[i].x, cash[i].y, '#10B981', 10, 180, 0); soundEngine.catchBall(2, 6);
            cash.splice(i, 1);
          }
        }

        for (const c of cops) {
          if (!c.alive) continue;
          const desired = Math.atan2(py - c.y, px - c.x);
          let diff = desired - c.ang;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          c.ang += Math.max(-2.6 * dt, Math.min(2.6 * dt, diff));
          c.x += Math.cos(c.ang) * c.sp * dt;
          c.y += Math.sin(c.ang) * c.sp * dt;
          // Cop crashing into pillar explodes for bonus points
          for (const pl of pillars) {
            if (Math.hypot(c.x - pl.x, c.y - pl.y) < pl.r + 16) {
              c.alive = false; combo++; const pts = 80 + combo * 15; score += pts;
              fx.burst(c.x, c.y, '#F97316', 18, 260, 0); fx.ring(c.x, c.y, 58, '#FDE047'); fx.text(c.x, c.y - 18, `تحطم +${pts}!`, '#FDE047', 19); fx.kickShake(8); soundEngine.explosion(0.6);
              break;
            }
          }
          if (c.alive && invuln <= 0 && Math.hypot(c.x - px, c.y - py) < 32) {
            c.alive = false; hp -= 1; invuln = 1.4; combo = 0; fx.kickShake(14); fx.burst(px, py, '#EF4444', 20, 260, 0); soundEngine.explosion(0.8);
            if (hp <= 0) { ended = true; soundEngine.gameOver(); onFinishRef.current({ won: score >= 800, score: Math.round(score), subtitle: 'تمت محاصرتك في الساحة!' }); }
          }
        }

        // Make pursuing police cars slam into each other!
        for (let i = 0; i < cops.length; i++) {
          for (let j = i + 1; j < cops.length; j++) {
            const a = cops[i], b = cops[j];
            if (!a.alive || !b.alive) continue;
            if (Math.hypot(a.x - b.x, a.y - b.y) < 32) {
              a.alive = false; b.alive = false; combo++;
              const pts = 120 + combo * 25; score += pts;
              const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
              fx.burst(mx, my, '#F59E0B', 24, 300, 0); fx.ring(mx, my, 74, '#EF4444'); fx.text(mx, my - 20, `تصادم ×${combo} +${pts}`, '#FDE047', 21); fx.kickShake(11); soundEngine.explosion(0.75);
            }
          }
        }
        for (let i = cops.length - 1; i >= 0; i--) { if (!cops[i].alive) cops.splice(i, 1); }
        for (let i = skidMarks.length - 1; i >= 0; i--) { skidMarks[i].life -= dt; if (skidMarks[i].life <= 0) skidMarks.splice(i, 1); }
        fx.step(dt); onScoreRef.current(Math.round(score));
      }

      const shk = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shk.x, shk.y);
      ctx.fillStyle = '#0B1320'; ctx.fillRect(0, 0, VW, VH);
      // City plaza tiles
      ctx.strokeStyle = 'rgba(56,189,248,0.08)'; ctx.lineWidth = 1;
      for (let gx = 0; gx < VW; gx += 48) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, VH); ctx.stroke(); }
      for (let gy = 0; gy < VH; gy += 48) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(VW, gy); ctx.stroke(); }

      // Drift skid trails
      for (const s of skidMarks) {
        ctx.save(); ctx.globalAlpha = Math.max(0, s.life * 0.35); ctx.translate(s.x, s.y); ctx.rotate(s.a);
        ctx.fillStyle = '#020617'; ctx.fillRect(-10, -10, 12, 4); ctx.fillRect(-10, 6, 12, 4); ctx.restore();
      }

      // Plaza steel pillars
      for (const pl of pillars) {
        ctx.fillStyle = '#1E293B'; ctx.beginPath(); ctx.arc(pl.x, pl.y, pl.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#E5C17B'; ctx.lineWidth = 3; ctx.stroke();
        ctx.fillStyle = '#F59E0B'; ctx.beginPath(); ctx.arc(pl.x, pl.y, pl.r * 0.35, 0, Math.PI * 2); ctx.fill();
      }

      for (const cs of cash) {
        ctx.fillStyle = '#10B981'; ctx.beginPath(); ctx.roundRect(cs.x - 16, cs.y - 10, 32, 20, 5); ctx.fill();
        ctx.strokeStyle = '#D1FAE5'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = '#D1FAE5'; ctx.font = '800 13px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('$', cs.x, cs.y + 4);
      }

      // Player getaway car
      if (invuln <= 0 || Math.floor(invuln * 12) % 2 === 0) {
        ctx.save(); ctx.translate(px, py); ctx.rotate(angle);
        ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.roundRect(-24, -14, 48, 28, 7); ctx.fill();
        ctx.strokeStyle = '#E5C17B'; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.fillStyle = '#E5C17B'; ctx.fillRect(-20, -3, 40, 6);
        ctx.fillStyle = '#FEF08A'; ctx.fillRect(21, -10, 4, 6); ctx.fillRect(21, 4, 4, 6);
        ctx.restore();
      }

      // Flashing police cruisers
      const flash = Math.floor(now / 110) % 2 === 0;
      for (const c of cops) {
        ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.ang);
        ctx.fillStyle = '#0F172A'; ctx.beginPath(); ctx.roundRect(-20, -13, 40, 26, 6); ctx.fill();
        ctx.fillStyle = '#F8FAFC'; ctx.fillRect(-7, -11, 14, 22);
        ctx.fillStyle = flash ? '#EF4444' : '#3B82F6'; ctx.fillRect(-3, -10, 6, 9);
        ctx.fillStyle = flash ? '#3B82F6' : '#EF4444'; ctx.fillRect(-3, 1, 6, 9);
        ctx.restore();
      }

      fx.render(ctx);
      ctx.fillStyle = 'rgba(8,17,24,0.84)'; ctx.beginPath(); ctx.roundRect(16, 16, 108, 34, 10); ctx.fill();
      for (let i = 0; i < 3; i++) { ctx.fillStyle = i < hp ? '#38BDF8' : 'rgba(255,255,255,0.16)'; ctx.beginPath(); ctx.arc(38 + i * 28, 33, 8, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onDown); window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); };
  }, [resetSignal, difficulty]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#07111A]" />;
};

// ================= #7 MONSTER CRUSH (ARENA MONSTER TRUCK) =================
const MonsterCrushGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const jumpRef = useRef(false);
  const onScoreRef = useRef(onScoreChange);
  const onFinishRef = useRef(onFinish);
  onScoreRef.current = onScoreChange;
  onFinishRef.current = onFinish;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const VW = 540, VH = 660;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const df = diffFactor(difficulty);
    const fx = new JuiceFX();
    const groundY = VH - 140;
    let ty = groundY - 50, vy = 0, scroll = 0, score = 0, hp = 3, spawnT = 0.7, ended = false, spin = 0;
    const objs: Array<{ x: number; kind: 'wreck' | 'fire' | 'coin'; hit?: boolean }> = [];

    const triggerJump = () => {
      soundEngine.unlock();
      if (ty >= groundY - 56) { vy = -640; soundEngine.bowRelease(); fx.burst(150, groundY - 4, '#92400E', 10, 180, 320); }
    };
    const onDown = () => triggerJump();
    const onKey = (e: KeyboardEvent) => { if (e.key === ' ' || e.key === 'ArrowUp') { e.preventDefault(); triggerJump(); } };
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!ended) {
        if (jumpRef.current) { jumpRef.current = false; triggerJump(); }
        const sp = (310 + Math.min(180, score * 0.14)) * df.speed;
        scroll += sp * dt;
        spin += sp * dt * 0.04;
        score += dt * 16;

        vy += 1550 * dt;
        ty += vy * dt;
        if (ty >= groundY - 50) { ty = groundY - 50; vy = 0; }

        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = Math.max(0.7, 1.35 / df.speed);
          const r = Math.random();
          objs.push({ x: VW + 70, kind: r < 0.45 ? 'wreck' : r < 0.75 ? 'fire' : 'coin' });
        }

        for (let i = objs.length - 1; i >= 0; i--) {
          const o = objs[i];
          o.x -= sp * dt;
          if (o.x < -90) { objs.splice(i, 1); continue; }
          if (o.hit) continue;
          const dx = Math.abs(o.x - 150);
          if (o.kind === 'coin' && dx < 46 && Math.abs((groundY - 120) - ty) < 58) {
            o.hit = true; score += 40; fx.burst(o.x, groundY - 120, '#E5C17B', 10, 180, 0); soundEngine.catchBall(2, 5);
          } else if (o.kind === 'wreck' && dx < 54 && ty > groundY - 82) {
            o.hit = true;
            if (vy > 0 || ty < groundY - 55) {
              score += 55; vy = -380; fx.kickShake(10); fx.burst(o.x, groundY - 22, '#F59E0B', 16, 240, 260); fx.text(o.x, groundY - 70, 'سحق +55!', '#FDE047', 20); soundEngine.explosion(0.6);
            } else {
              score += 20; fx.kickShake(6); fx.burst(o.x, groundY - 20, '#94A3B8', 8, 160, 260); soundEngine.woodTap(0.7);
            }
          } else if (o.kind === 'fire' && dx < 34 && ty > groundY - 80) {
            o.hit = true; hp -= 1; fx.kickShake(14); fx.burst(o.x, groundY - 25, '#EF4444', 18, 250, 0); soundEngine.explosion(0.8);
            if (hp <= 0) { ended = true; soundEngine.gameOver(); onFinishRef.current({ won: score >= 650, score: Math.round(score), subtitle: 'انتهى عرض شاحنات الوحش' }); }
          }
        }
        fx.step(dt); onScoreRef.current(Math.round(score));
      }

      const shk = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shk.x, shk.y);
      const sky = ctx.createLinearGradient(0, 0, 0, groundY);
      sky.addColorStop(0, '#1E1B4B'); sky.addColorStop(1, '#9A3412');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, VW, groundY);
      ctx.fillStyle = '#451A03'; ctx.fillRect(0, groundY, VW, VH - groundY);
      ctx.fillStyle = '#78350F'; ctx.fillRect(0, groundY, VW, 12);

      for (const o of objs) {
        if (o.hit) continue;
        if (o.kind === 'wreck') {
          ctx.fillStyle = '#64748B'; ctx.beginPath(); ctx.roundRect(o.x - 32, groundY - 28, 64, 28, 6); ctx.fill();
          ctx.fillStyle = '#475569'; ctx.fillRect(o.x - 20, groundY - 40, 34, 14);
        } else if (o.kind === 'fire') {
          ctx.fillStyle = '#EF4444'; ctx.beginPath(); ctx.moveTo(o.x - 20, groundY); ctx.lineTo(o.x, groundY - 56 - Math.sin(now * 0.02) * 8); ctx.lineTo(o.x + 20, groundY); ctx.fill();
          ctx.fillStyle = '#FDE047'; ctx.beginPath(); ctx.moveTo(o.x - 10, groundY); ctx.lineTo(o.x, groundY - 32); ctx.lineTo(o.x + 10, groundY); ctx.fill();
        } else {
          ctx.fillStyle = '#E5C17B'; ctx.beginPath(); ctx.arc(o.x, groundY - 120, 14, 0, Math.PI * 2); ctx.fill();
        }
      }

      // Monster Truck
      ctx.save(); ctx.translate(150, ty);
      ctx.fillStyle = '#DC2626'; ctx.beginPath(); ctx.roundRect(-52, -32, 104, 42, 8); ctx.fill();
      ctx.fillStyle = '#FDE047'; ctx.fillRect(-16, -54, 44, 24);
      ctx.fillStyle = '#0F172A'; ctx.fillRect(4, -50, 20, 16);
      for (const wx of [-32, 32]) {
        ctx.save(); ctx.translate(wx, 22); ctx.rotate(spin);
        ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(0, 0, 28, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#E5C17B'; ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
        ctx.fillRect(-26, -3, 52, 6);
        ctx.restore();
      }
      ctx.restore();

      fx.render(ctx);
      ctx.fillStyle = 'rgba(8,17,24,0.8)'; ctx.beginPath(); ctx.roundRect(16, 16, 106, 34, 10); ctx.fill();
      for (let i = 0; i < 3; i++) { ctx.fillStyle = i < hp ? '#EF4444' : 'rgba(255,255,255,0.16)'; ctx.beginPath(); ctx.arc(38 + i * 28, 33, 8, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onDown); window.removeEventListener('keydown', onKey); };
  }, [resetSignal, difficulty]);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#07111A]">
      <div className="relative min-h-0 flex-1"><canvas ref={canvasRef} className="block h-full w-full touch-none" /></div>
      <div className="flex shrink-0 items-center justify-center border-t border-[#E5C17B]/20 bg-[#081219] px-3 py-2">
        <button type="button" onClick={() => { jumpRef.current = true; }} className="h-11 w-full max-w-[260px] rounded-xl bg-[#E5C17B] text-xs font-extrabold text-[#0B161E] active:scale-95">قفزة سحق السيارات ▲</button>
      </div>
    </div>
  );
};

// ================= #8 SNOW SKI SLALOM (ALPINE DOWNHILL) =================
const SnowSkiGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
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

    const VW = 540, VH = 780;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const df = diffFactor(difficulty);
    const fx = new JuiceFX();
    let x = VW / 2, vx = 0, targetX: number | null = null, score = 0, hp = 3, invuln = 0, spawnT = 0.6, ended = false;
    const y = 210;
    const tracks: Array<{ x: number; y: number }> = [];
    const obs: Array<{ x: number; y: number; kind: 'tree' | 'gate' | 'rock'; hit?: boolean }> = [];
    const detach = makeSteerHandlers(canvas, () => vp, 44, VW - 44, (v) => { targetX = v; });

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!ended) {
        if (targetX !== null) vx = Math.max(-420, Math.min(420, (targetX - x) * 7.5));
        else vx *= Math.pow(0.06, dt);
        x = Math.max(44, Math.min(VW - 44, x + vx * dt));
        invuln = Math.max(0, invuln - dt);
        const sp = (310 + Math.min(200, score * 0.14)) * df.speed;
        score += sp * dt * 0.045;
        tracks.push({ x, y }); if (tracks.length > 40) tracks.shift();
        for (const t of tracks) t.y -= sp * dt;

        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = Math.max(0.45, 0.85 / df.speed);
          const ox = 54 + Math.random() * (VW - 108);
          const r = Math.random();
          obs.push({ x: ox, y: VH + 50, kind: r < 0.3 ? 'gate' : r < 0.72 ? 'tree' : 'rock' });
        }

        for (let i = obs.length - 1; i >= 0; i--) {
          const o = obs[i];
          o.y -= sp * dt;
          if (o.y < -60) { obs.splice(i, 1); continue; }
          if (o.hit) continue;
          const d = Math.hypot(o.x - x, o.y - y);
          if (o.kind === 'gate' && Math.abs(o.y - y) < 24 && Math.abs(o.x - x) < 42) {
            o.hit = true; score += 45; fx.text(o.x, o.y + 18, 'بوابة +45', '#0284C7', 18); soundEngine.catchBall(2, 6);
          } else if (o.kind !== 'gate' && invuln <= 0 && d < 28) {
            o.hit = true; hp -= 1; invuln = 1.2; fx.kickShake(12); fx.burst(o.x, o.y, '#FFFFFF', 14, 200, 0); soundEngine.explosion(0.5);
            if (hp <= 0) { ended = true; soundEngine.gameOver(); onFinishRef.current({ won: score >= 650, score: Math.round(score), subtitle: 'انتهى سباق التزلج الجبلي' }); }
          }
        }
        fx.step(dt); onScoreRef.current(Math.round(score));
      }

      const shk = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shk.x, shk.y);
      ctx.fillStyle = '#E2EEF8'; ctx.fillRect(0, 0, VW, VH);

      // Ski tracks
      ctx.strokeStyle = 'rgba(148,163,184,0.65)'; ctx.lineWidth = 3;
      if (tracks.length > 2) {
        ctx.beginPath(); tracks.forEach((t, i) => (i === 0 ? ctx.moveTo(t.x - 6, t.y) : ctx.lineTo(t.x - 6, t.y))); ctx.stroke();
        ctx.beginPath(); tracks.forEach((t, i) => (i === 0 ? ctx.moveTo(t.x + 6, t.y) : ctx.lineTo(t.x + 6, t.y))); ctx.stroke();
      }

      for (const o of obs) {
        if (o.kind === 'gate') {
          ctx.fillStyle = '#EF4444'; ctx.fillRect(o.x - 42, o.y - 12, 8, 28);
          ctx.fillStyle = '#0284C7'; ctx.fillRect(o.x + 34, o.y - 12, 8, 28);
          ctx.fillStyle = 'rgba(2,132,199,0.18)'; ctx.fillRect(o.x - 34, o.y - 6, 68, 12);
        } else if (o.kind === 'tree') {
          ctx.fillStyle = 'rgba(15,23,42,0.18)'; ctx.beginPath(); ctx.ellipse(o.x + 10, o.y + 12, 22, 12, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#065F46'; ctx.beginPath(); ctx.moveTo(o.x, o.y - 34); ctx.lineTo(o.x + 24, o.y + 12); ctx.lineTo(o.x - 24, o.y + 12); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.moveTo(o.x, o.y - 34); ctx.lineTo(o.x + 11, o.y - 12); ctx.lineTo(o.x - 11, o.y - 12); ctx.closePath(); ctx.fill();
        } else {
          ctx.fillStyle = '#475569'; ctx.beginPath(); ctx.ellipse(o.x, o.y, 22, 15, 0, 0, Math.PI * 2); ctx.fill();
        }
      }

      // Skier
      if (invuln <= 0 || Math.floor(invuln * 12) % 2 === 0) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(Math.max(-0.4, Math.min(0.4, vx / 650)));
        ctx.fillStyle = '#0F172A'; ctx.fillRect(-9, -22, 4, 44); ctx.fillRect(5, -22, 4, 44);
        ctx.fillStyle = '#DC2626'; ctx.beginPath(); ctx.roundRect(-11, -10, 22, 24, 6); ctx.fill();
        ctx.fillStyle = '#F8FAFC'; ctx.beginPath(); ctx.arc(0, -10, 8, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      // Avalanche wall hint at top
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fillRect(0, 0, VW, 26);

      fx.render(ctx);
      ctx.fillStyle = 'rgba(15,23,42,0.8)'; ctx.beginPath(); ctx.roundRect(16, 16, 106, 34, 10); ctx.fill();
      for (let i = 0; i < 3; i++) { ctx.fillStyle = i < hp ? '#EF4444' : 'rgba(255,255,255,0.22)'; ctx.beginPath(); ctx.arc(38 + i * 28, 33, 8, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); detach(); };
  }, [resetSignal, difficulty]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#07111A]" />;
};

export const UltraRacingGames: React.FC<GameRuntimeProps> = (props) => {
  switch (props.game.engine) {
    case 'motoHighway': return <MotoHighwayGame {...props} />;
    case 'rallyDunes': return <RallyDunesGame {...props} />;
    case 'f1Apex': return <F1ApexGame {...props} />;
    case 'policeChase': return <PoliceChaseGame {...props} />;
    case 'monsterCrush': return <MonsterCrushGame {...props} />;
    case 'snowSki':
    default: return <SnowSkiGame {...props} />;
  }
};
