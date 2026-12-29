import React, { useEffect, useRef, useState } from 'react';
import { Shield, Zap } from 'lucide-react';
import { diffFactor, drawArenaFrame, fitViewport, getSurfacePattern, JuiceFX } from '../../game/realEngine';
import { soundEngine } from '../../game/sound';
import { GameRuntimeProps } from '../../hub/types';

// ================= 53. RING WRESTLING (1P AI / 2P LOCAL) =================
interface FighterState {
  x: number;
  vx: number;
  hp: number;
  stamina: number;
  facing: 1 | -1;
  state: 'idle' | 'jab' | 'slam' | 'block' | 'hurt' | 'ko';
  stateT: number;
  hitApplied: boolean;
  color: string;
  trim: string;
}

const RingWrestlingGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [twoPlayer, setTwoPlayer] = useState(false);
  const p1Ctrl = useRef({ left: false, right: false, jab: false, slam: false, block: false });
  const p2Ctrl = useRef({ left: false, right: false, jab: false, slam: false, block: false });
  const onScoreRef = useRef(onScoreChange);
  const onFinishRef = useRef(onFinish);
  onScoreRef.current = onScoreChange;
  onFinishRef.current = onFinish;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const VW = 720;
    const VH = 460;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const df = diffFactor(difficulty);
    const fx = new JuiceFX();

    const floorY = 345;
    const p1: FighterState = {
      x: 240, vx: 0, hp: 100, stamina: 100, facing: 1,
      state: 'idle', stateT: 0, hitApplied: false, color: '#0EA5E9', trim: '#E5C17B',
    };
    const p2: FighterState = {
      x: 480, vx: 0, hp: 100, stamina: 100, facing: -1,
      state: 'idle', stateT: 0, hitApplied: false, color: '#E05A47', trim: '#F4EFE6',
    };
    let aiDecision = 0;
    let ended = false;
    let hitstop = 0;
    let ropeBounce = 0;
    let lastTime = performance.now();
    let rafId = 0;

    const crowd = Array.from({ length: 44 }, (_, i) => ({
      x: (i / 43) * VW,
      y: 120 + Math.sin(i * 2.1) * 18,
      r: 8 + (i % 4) * 2,
      flash: Math.random() * 10,
    }));

    const startMove = (f: FighterState, move: 'jab' | 'slam') => {
      if (f.state !== 'idle' || ended) return;
      const cost = move === 'slam' ? 28 : 12;
      if (f.stamina < cost) return;
      f.stamina -= cost;
      f.state = move;
      f.stateT = move === 'slam' ? 0.44 : 0.24;
      f.hitApplied = false;
      soundEngine.bowRelease();
    };

    const onKD = (e: KeyboardEvent) => {
      soundEngine.unlock();
      if (e.key === 'a' || e.key === 'A') p1Ctrl.current.left = true;
      if (e.key === 'd' || e.key === 'D') p1Ctrl.current.right = true;
      if (e.key === 's' || e.key === 'S') p1Ctrl.current.block = true;
      if (e.key === 'f' || e.key === 'F' || e.key === ' ') { e.preventDefault(); startMove(p1, 'jab'); }
      if (e.key === 'g' || e.key === 'G') startMove(p1, 'slam');

      if (twoPlayer) {
        if (e.key === 'ArrowLeft') p2Ctrl.current.left = true;
        if (e.key === 'ArrowRight') p2Ctrl.current.right = true;
        if (e.key === 'ArrowDown') p2Ctrl.current.block = true;
        if (e.key === 'k' || e.key === 'K' || e.key === 'Enter') startMove(p2, 'jab');
        if (e.key === 'l' || e.key === 'L') startMove(p2, 'slam');
      } else {
        if (e.key === 'ArrowLeft') p1Ctrl.current.left = true;
        if (e.key === 'ArrowRight') p1Ctrl.current.right = true;
        if (e.key === 'ArrowDown') p1Ctrl.current.block = true;
      }
    };
    const onKU = (e: KeyboardEvent) => {
      if (e.key === 'a' || e.key === 'A') p1Ctrl.current.left = false;
      if (e.key === 'd' || e.key === 'D') p1Ctrl.current.right = false;
      if (e.key === 's' || e.key === 'S') p1Ctrl.current.block = false;
      if (e.key === 'ArrowLeft') { p2Ctrl.current.left = false; if (!twoPlayer) p1Ctrl.current.left = false; }
      if (e.key === 'ArrowRight') { p2Ctrl.current.right = false; if (!twoPlayer) p1Ctrl.current.right = false; }
      if (e.key === 'ArrowDown') { p2Ctrl.current.block = false; if (!twoPlayer) p1Ctrl.current.block = false; }
    };
    window.addEventListener('keydown', onKD);
    window.addEventListener('keyup', onKU);

    const resolveHit = (att: FighterState, def: FighterState) => {
      if (att.hitApplied || (att.state !== 'jab' && att.state !== 'slam')) return;
      const mid = att.state === 'slam' ? 0.24 : 0.14;
      if (att.stateT > mid) return;
      att.hitApplied = true;
      const reach = att.state === 'slam' ? 112 : 88;
      if (Math.abs(att.x - def.x) <= reach && Math.sign(def.x - att.x) === att.facing) {
        const isSlam = att.state === 'slam';
        if (def.state === 'block') {
          const chip = isSlam ? 6 : 2;
          def.hp = Math.max(0, def.hp - chip);
          def.vx += att.facing * (isSlam ? 170 : 90);
          soundEngine.clink(0.8);
          fx.burst((att.x + def.x) / 2, floorY - 78, '#93C5FD', 8, 170, 80);
          fx.text(def.x, floorY - 125, 'صدّ!', '#93C5FD', 18);
        } else {
          const dmg = isSlam ? 19 : 9;
          def.hp = Math.max(0, def.hp - dmg);
          def.state = 'hurt';
          def.stateT = isSlam ? 0.34 : 0.18;
          def.vx += att.facing * (isSlam ? 340 : 170);
          hitstop = isSlam ? 0.08 : 0.035;
          ropeBounce = isSlam ? 10 : 4;
          soundEngine.explosion(isSlam ? 0.65 : 0.3);
          fx.kickShake(isSlam ? 11 : 4.5);
          fx.ring((att.x + def.x) / 2, floorY - 82, isSlam ? 70 : 42, isSlam ? '#F59E0B' : '#FFF');
          fx.burst((att.x + def.x) / 2, floorY - 82, isSlam ? '#F59E0B' : '#FCA5A5', isSlam ? 18 : 10, 240, 120);
          if (isSlam) fx.text(def.x, floorY - 135, 'ضربة ساحقة! -19', '#FEF08A', 22);
        }
        onScoreRef.current(Math.round(100 - p2.hp));
      }
    };

    const drawFighter = (f: FighterState, t: number) => {
      ctx.save();
      ctx.translate(f.x, floorY);
      // Ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath(); ctx.ellipse(0, 4, 38, 10, 0, 0, Math.PI * 2); ctx.fill();

      ctx.scale(f.facing, 1);
      if (f.state === 'ko') {
        ctx.translate(0, -14); ctx.rotate(-Math.PI / 2);
      } else if (f.state === 'hurt') {
        ctx.rotate(-0.18);
      } else if (f.state === 'slam') {
        ctx.rotate(0.22);
      }

      const breathe = Math.sin(t * 5 + (f.color === '#0EA5E9' ? 0 : 2)) * 2.5;
      // Legs & boots
      ctx.fillStyle = '#E0A880';
      ctx.fillRect(-20, -48, 14, 36);
      ctx.fillRect(6, -48, 14, 36);
      ctx.fillStyle = '#111827';
      ctx.beginPath(); ctx.roundRect(-24, -18, 22, 18, 5); ctx.fill();
      ctx.beginPath(); ctx.roundRect(4, -18, 22, 18, 5); ctx.fill();
      // Trunks
      ctx.fillStyle = f.color;
      ctx.beginPath(); ctx.roundRect(-24, -64, 48, 24, 6); ctx.fill();
      ctx.fillStyle = f.trim;
      ctx.fillRect(-24, -64, 48, 6);
      // Muscular torso
      ctx.fillStyle = '#D99B72';
      ctx.beginPath(); ctx.roundRect(-27, -112 + breathe, 54, 52, 12); ctx.fill();
      // Head
      ctx.fillStyle = '#E0A880';
      ctx.beginPath(); ctx.arc(2, -130 + breathe, 18, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = f.color === '#0EA5E9' ? '#1E293B' : '#7F1D1D';
      ctx.beginPath(); ctx.arc(0, -135 + breathe, 17, Math.PI, Math.PI * 2); ctx.fill();
      // Front arm + boxing/wrestling tape
      const punchExt = f.state === 'jab' ? 42 : f.state === 'slam' ? 54 : f.state === 'block' ? 12 : 0;
      const punchY = f.state === 'block' ? -116 : -96;
      ctx.strokeStyle = '#E0A880'; ctx.lineWidth = 14; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(14, -98 + breathe);
      ctx.lineTo(28 + punchExt, punchY + breathe);
      ctx.stroke();
      ctx.fillStyle = f.state === 'slam' ? '#F59E0B' : f.trim;
      ctx.beginPath(); ctx.arc(32 + punchExt, punchY + breathe, f.state === 'slam' ? 15 : 11, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    };

    const loop = (now: number) => {
      const dtRaw = Math.min(0.032, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      if (hitstop > 0) { hitstop -= dtRaw; rafId = requestAnimationFrame(loop); return; }
      const dt = dtRaw;
      ropeBounce = Math.max(0, ropeBounce - dt * 24);

      if (!ended) {
        if (p1Ctrl.current.jab) { startMove(p1, 'jab'); p1Ctrl.current.jab = false; }
        if (p1Ctrl.current.slam) { startMove(p1, 'slam'); p1Ctrl.current.slam = false; }
        if (p2Ctrl.current.jab) { startMove(p2, 'jab'); p2Ctrl.current.jab = false; }
        if (p2Ctrl.current.slam) { startMove(p2, 'slam'); p2Ctrl.current.slam = false; }

        // AI for P2 in 1P mode
        if (!twoPlayer) {
          aiDecision -= dt;
          const dist = Math.abs(p1.x - p2.x);
          p2Ctrl.current.left = p1.x < p2.x - 76;
          p2Ctrl.current.right = p1.x > p2.x + 76;
          p2Ctrl.current.block = (p1.state === 'jab' || p1.state === 'slam') && dist < 115 && Math.random() < 0.25 * df.ai;
          if (aiDecision <= 0 && dist < 112 && p2.state === 'idle') {
            startMove(p2, Math.random() < 0.34 * df.ai ? 'slam' : 'jab');
            aiDecision = (0.48 + Math.random() * 0.5) / df.ai;
          }
        }

        const stepF = (f: FighterState, other: FighterState, c: typeof p1Ctrl.current) => {
          f.facing = other.x >= f.x ? 1 : -1;
          f.stamina = Math.min(100, f.stamina + dt * 24);
          if (f.stateT > 0) {
            f.stateT -= dt;
            if (f.stateT <= 0 && f.state !== 'ko') f.state = 'idle';
          }
          if (f.state === 'idle' || f.state === 'block') {
            if (c.block) { f.state = 'block'; f.vx *= 0.7; }
            else {
              f.state = 'idle';
              const dir = (c.right ? 1 : 0) - (c.left ? 1 : 0);
              f.vx = dir * 245;
            }
          }
          f.x = Math.max(82, Math.min(VW - 82, f.x + f.vx * dt));
          f.vx *= Math.pow(0.06, dt);
        };
        stepF(p1, p2, p1Ctrl.current);
        stepF(p2, p1, p2Ctrl.current);
        // Prevent overlap
        const overlap = 56 - Math.abs(p1.x - p2.x);
        if (overlap > 0) {
          const sign = p1.x <= p2.x ? -1 : 1;
          p1.x = Math.max(82, Math.min(VW - 82, p1.x + sign * overlap * 0.5));
          p2.x = Math.max(82, Math.min(VW - 82, p2.x - sign * overlap * 0.5));
        }

        resolveHit(p1, p2);
        resolveHit(p2, p1);

        if (p1.hp <= 0 || p2.hp <= 0) {
          ended = true;
          const p1Won = p2.hp <= 0;
          if (p1Won) p2.state = 'ko'; else p1.state = 'ko';
          soundEngine.levelUp();
          fx.kickShake(14);
          onFinishRef.current({
            won: p1Won,
            score: p1Won ? 100 + Math.round(p1.hp) : Math.round(100 - p2.hp),
            subtitle: p1Won ? 'ضربة قاضية! فاز الأزرق 🏆' : (twoPlayer ? 'فاز الأحمر بالضربة القاضية!' : 'خسرت الجولة!'),
          });
        }
      }

      fx.step(dt);
      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);

      // Dark stadium backdrop + volumetric spotlights
      const bg = ctx.createLinearGradient(0, 0, 0, VH);
      bg.addColorStop(0, '#05080F');
      bg.addColorStop(0.55, '#0F1B2B');
      bg.addColorStop(1, '#091019');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, VW, VH);

      for (const sx of [160, 360, 560]) {
        const beam = ctx.createLinearGradient(sx, 0, sx, floorY);
        beam.addColorStop(0, 'rgba(255,244,214,0.22)');
        beam.addColorStop(1, 'rgba(255,244,214,0)');
        ctx.fillStyle = beam;
        ctx.beginPath(); ctx.moveTo(sx - 24, 0); ctx.lineTo(sx + 24, 0); ctx.lineTo(sx + 115, floorY); ctx.lineTo(sx - 115, floorY); ctx.closePath(); ctx.fill();
      }

      // Crowd bokeh & camera flashes
      for (const cr of crowd) {
        ctx.fillStyle = 'rgba(30,41,59,0.85)';
        ctx.beginPath(); ctx.arc(cr.x, cr.y, cr.r, 0, Math.PI * 2); ctx.fill();
        if (Math.sin(now * 0.008 + cr.flash) > 0.96) {
          ctx.fillStyle = 'rgba(255,255,240,0.85)';
          ctx.beginPath(); ctx.arc(cr.x, cr.y - 6, 4, 0, Math.PI * 2); ctx.fill();
        }
      }

      // Back ropes
      const ropeY = [215, 255, 295];
      ropeY.forEach((ry, i) => {
        ctx.strokeStyle = i === 1 ? '#E5C17B' : '#DC2626';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(50, ry);
        ctx.quadraticCurveTo(VW / 2, ry + Math.sin(now * 0.025) * ropeBounce, VW - 50, ry);
        ctx.stroke();
      });

      // Corner steel posts & turnbuckles
      for (const px of [50, VW - 50]) {
        ctx.fillStyle = '#475569'; ctx.fillRect(px - 8, 195, 16, floorY - 175);
        for (const ry of ropeY) {
          ctx.fillStyle = px < VW / 2 ? '#0EA5E9' : '#DC2626';
          ctx.beginPath(); ctx.roundRect(px - 10, ry - 7, 20, 14, 4); ctx.fill();
        }
      }

      // Ring canvas mat & apron
      ctx.fillStyle = '#E2DDD5';
      ctx.beginPath();
      ctx.moveTo(50, 312); ctx.lineTo(VW - 50, 312); ctx.lineTo(VW - 12, floorY + 34); ctx.lineTo(12, floorY + 34); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(12, floorY + 34, VW - 24, VH - floorY - 40);
      ctx.fillStyle = '#E5C17B';
      ctx.fillRect(12, floorY + 32, VW - 24, 5);

      // Draw wrestlers
      drawFighter(p1, now / 1000);
      drawFighter(p2, now / 1000);

      // HP & Stamina HUD inside ring top
      const drawBar = (x: number, w: number, hp: number, st: number, col: string, label: string, alignLeft: boolean) => {
        ctx.fillStyle = 'rgba(8,17,24,0.82)'; ctx.beginPath(); ctx.roundRect(x, 18, w, 34, 9); ctx.fill();
        const fillW = (w - 8) * Math.max(0, hp / 100);
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.roundRect(alignLeft ? x + 4 : x + 4 + (w - 8 - fillW), 22, fillW, 18, 6); ctx.fill();
        ctx.fillStyle = '#E5C17B';
        ctx.fillRect(alignLeft ? x + 4 : x + 4 + (w - 8) * (1 - st / 100), 43, (w - 8) * (st / 100), 5);
        ctx.fillStyle = '#FFF'; ctx.font = '800 11px "Cairo", sans-serif'; ctx.textAlign = alignLeft ? 'left' : 'right';
        ctx.fillText(label, alignLeft ? x + 10 : x + w - 10, 34);
      };
      drawBar(22, 290, p1.hp, p1.stamina, '#0EA5E9', `الأزرق ${Math.round(p1.hp)}%`, true);
      drawBar(VW - 312, 290, p2.hp, p2.stamina, '#E05A47', `الأحمر ${Math.round(p2.hp)}%`, false);

      ctx.fillStyle = '#E5C17B'; ctx.font = '800 20px "Cairo", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('VS', VW / 2, 38);

      if (ended) {
        ctx.save();
        ctx.fillStyle = 'rgba(229,193,123,0.14)';
        ctx.fillRect(0, 0, VW, VH);
        ctx.font = '900 54px "Cairo", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(8,17,24,0.8)';
        ctx.fillText('ضربة قاضية! K.O', VW / 2 + 3, VH / 2 - 20 + 3);
        ctx.fillStyle = '#FEF08A';
        ctx.fillText('ضربة قاضية! K.O', VW / 2, VH / 2 - 20);
        ctx.restore();
      }

      fx.render(ctx);
      ctx.restore();
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKD);
      window.removeEventListener('keyup', onKU);
      window.removeEventListener('resize', onResize);
    };
  }, [resetSignal, twoPlayer, difficulty]);

  return (
    <div className="flex h-full w-full flex-col touch-none select-none">
      <div className="flex shrink-0 items-center justify-center border-b border-[#E5C17B]/15 bg-[#081219]/90 py-1.5">
        <div className="flex items-center gap-1 rounded-xl border border-[#E5C17B]/25 bg-[#0B161E] p-1">
          <button type="button" onClick={() => setTwoPlayer(false)} className={`rounded-lg px-3 py-1 text-[11px] font-bold ${!twoPlayer ? 'bg-[#E5C17B] text-[#0B161E]' : 'text-[#F4EFE6]/70'}`}>ضد الجهاز</button>
          <button type="button" onClick={() => setTwoPlayer(true)} className={`rounded-lg px-3 py-1 text-[11px] font-bold ${twoPlayer ? 'bg-[#E5C17B] text-[#0B161E]' : 'text-[#F4EFE6]/70'}`}>لاعبان (2P)</button>
        </div>
      </div>

      {twoPlayer && (
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#E05A47]/25 bg-[#1B1012]/95 px-3 py-1.5" dir="ltr">
          <div className="flex items-center gap-1.5">
            <button type="button" onPointerDown={() => { p2Ctrl.current.left = true; }} onPointerUp={() => { p2Ctrl.current.left = false; }} onPointerLeave={() => { p2Ctrl.current.left = false; }} className="flex h-9 w-10 items-center justify-center rounded-xl border border-[#E05A47]/40 bg-[#2C1414] text-sm font-bold text-[#FCA5A5]">◀</button>
            <button type="button" onPointerDown={() => { p2Ctrl.current.right = true; }} onPointerUp={() => { p2Ctrl.current.right = false; }} onPointerLeave={() => { p2Ctrl.current.right = false; }} className="flex h-9 w-10 items-center justify-center rounded-xl border border-[#E05A47]/40 bg-[#2C1414] text-sm font-bold text-[#FCA5A5]">▶</button>
          </div>
          <div className="flex items-center gap-1.5">
            <button type="button" onPointerDown={() => { p2Ctrl.current.block = true; }} onPointerUp={() => { p2Ctrl.current.block = false; }} onPointerLeave={() => { p2Ctrl.current.block = false; }} className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#FCA5A5]/35 bg-[#450A0A] px-2.5 text-[11px] font-extrabold text-[#FECACA]">
              <Shield className="h-3 w-3" /> صد
            </button>
            <button type="button" onPointerDown={() => { p2Ctrl.current.jab = true; }} className="h-9 rounded-xl bg-[#E05A47] px-3 text-[11px] font-extrabold text-[#FFF] active:scale-95">لكمة</button>
            <button type="button" onPointerDown={() => { p2Ctrl.current.slam = true; }} className="inline-flex h-9 items-center gap-1 rounded-xl bg-[#F59E0B] px-3 text-[11px] font-extrabold text-[#081117] active:scale-95">
              <Zap className="h-3 w-3" /> ساحقة
            </button>
          </div>
        </div>
      )}

      <div className="relative min-h-0 w-full flex-1 overflow-hidden">
        <canvas ref={canvasRef} className="block h-full w-full touch-none" />
      </div>

      {/* Non-overlapping touch combat controls bar */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[#E5C17B]/15 bg-[#081219]/95 px-3 py-2" dir="ltr">
        <div className="flex items-center gap-1.5">
          <button type="button" onPointerDown={() => { p1Ctrl.current.left = true; }} onPointerUp={() => { p1Ctrl.current.left = false; }} onPointerLeave={() => { p1Ctrl.current.left = false; }} className="flex h-10 w-12 items-center justify-center rounded-xl border border-[#38BDF8]/35 bg-[#0F2433] text-base font-bold text-[#7DD3FC]">◀</button>
          <button type="button" onPointerDown={() => { p1Ctrl.current.right = true; }} onPointerUp={() => { p1Ctrl.current.right = false; }} onPointerLeave={() => { p1Ctrl.current.right = false; }} className="flex h-10 w-12 items-center justify-center rounded-xl border border-[#38BDF8]/35 bg-[#0F2433] text-base font-bold text-[#7DD3FC]">▶</button>
        </div>
        <div className="flex items-center gap-1.5">
          <button type="button" onPointerDown={() => { p1Ctrl.current.block = true; }} onPointerUp={() => { p1Ctrl.current.block = false; }} onPointerLeave={() => { p1Ctrl.current.block = false; }} className="inline-flex h-10 items-center gap-1 rounded-xl border border-[#93C5FD]/40 bg-[#172554] px-3 text-xs font-extrabold text-[#BFDBFE]">
            <Shield className="h-3.5 w-3.5" /> صد
          </button>
          <button type="button" onPointerDown={() => { p1Ctrl.current.jab = true; }} className="h-10 rounded-xl bg-[#0EA5E9] px-3.5 text-xs font-extrabold text-[#081117] active:scale-95">لكمة</button>
          <button type="button" onPointerDown={() => { p1Ctrl.current.slam = true; }} className="inline-flex h-10 items-center gap-1 rounded-xl bg-[#E5C17B] px-3.5 text-xs font-extrabold text-[#081117] active:scale-95">
            <Zap className="h-3.5 w-3.5" /> ساحقة
          </button>
        </div>
      </div>
    </div>
  );
};

// ================= 54. STADIUM SOCCER MATCH (2v2 · 1P AI / 2P MULTI-TOUCH) =================
const SoccerMatchGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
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

    const VW = 540;
    const VH = 760;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const df = diffFactor(difficulty);
    const fx = new JuiceFX();
    const goalW = 172;
    const pitchL = 32; const pitchR = VW - 32;
    const pitchT = 62; const pitchB = VH - 62;

    const p1 = { x: VW / 2, y: VH - 210, vx: 0, vy: 0, r: 22 };
    const g1 = { x: VW / 2, y: pitchB - 30, r: 19 };
    const p2 = { x: VW / 2, y: 210, vx: 0, vy: 0, r: 22 };
    const g2 = { x: VW / 2, y: pitchT + 30, r: 19 };
    const ball = { x: VW / 2, y: VH / 2, vx: 0, vy: 0, r: 13, spin: 0 };
    const ballTrail: Array<{ x: number; y: number }> = [];

    const crowd = Array.from({ length: 48 }, (_, i) => ({
      x: 24 + (i % 24) * 21.5,
      y: i < 24 ? 18 + (i % 3) * 7 : VH - 18 - (i % 3) * 7,
      col: i % 3 === 0 ? '#0EA5E9' : i % 3 === 1 ? '#E05A47' : '#E5C17B',
      ph: Math.random() * 6,
    }));

    let scoreBlue = 0; let scoreRed = 0;
    let clockSec = 90;
    let goldenGoal = false;
    let ended = false;
    let goalFlash = 0;
    let netRippleTop = 0;
    let netRippleBot = 0;
    const ptrRole = new Map<number, 'p1' | 'p2'>();
    const ptrPos = new Map<number, { x: number; y: number }>();
    const keys = new Set<string>();
    const onKD = (e: KeyboardEvent) => keys.add(e.key);
    const onKU = (e: KeyboardEvent) => keys.delete(e.key);
    const toW = (cx: number, cy: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: (cx - r.left - vp.ox) / vp.scale, y: (cy - r.top - vp.oy) / vp.scale };
    };
    const onPD = (e: PointerEvent) => {
      soundEngine.unlock();
      const pt = toW(e.clientX, e.clientY);
      ptrRole.set(e.pointerId, twoPlayer && pt.y < VH / 2 ? 'p2' : 'p1');
      ptrPos.set(e.pointerId, pt);
    };
    const onPM = (e: PointerEvent) => {
      if (ptrPos.has(e.pointerId)) ptrPos.set(e.pointerId, toW(e.clientX, e.clientY));
    };
    const onPU = (e: PointerEvent) => { ptrRole.delete(e.pointerId); ptrPos.delete(e.pointerId); };
    canvas.addEventListener('pointerdown', onPD);
    canvas.addEventListener('pointermove', onPM);
    window.addEventListener('pointerup', onPU);
    window.addEventListener('keydown', onKD);
    window.addEventListener('keyup', onKU);

    const resetPositions = (kickDir: number) => {
      ball.x = VW / 2; ball.y = VH / 2; ball.vx = (Math.random() - 0.5) * 40; ball.vy = kickDir * 35;
      ballTrail.length = 0;
      p1.x = VW / 2; p1.y = VH - 210; p2.x = VW / 2; p2.y = 210;
    };

    const collideBall = (pl: { x: number; y: number; r: number; vx?: number; vy?: number }, kickPower: number) => {
      const dx = ball.x - pl.x; const dy = ball.y - pl.y;
      const d = Math.hypot(dx, dy);
      if (d < pl.r + ball.r && d > 0.1) {
        const nx = dx / d; const ny = dy / d;
        ball.x = pl.x + nx * (pl.r + ball.r + 1);
        ball.y = pl.y + ny * (pl.r + ball.r + 1);
        ball.vx = nx * kickPower + (pl.vx ?? 0) * 0.48;
        ball.vy = ny * kickPower + (pl.vy ?? 0) * 0.48;
        ball.spin = (pl.vx ?? 0) * 0.024;
        soundEngine.kickThud(0.8);
        fx.burst(ball.x, ball.y, '#FFFFFF', 6, 120, 40);
      }
    };

    const collidePlayers = () => {
      const dx = p2.x - p1.x; const dy = p2.y - p1.y;
      const d = Math.hypot(dx, dy);
      const minD = p1.r + p2.r;
      if (d < minD && d > 0.1) {
        const nx = dx / d; const ny = dy / d;
        const ov = (minD - d) * 0.5;
        p1.x -= nx * ov; p1.y -= ny * ov;
        p2.x += nx * ov; p2.y += ny * ov;
        soundEngine.woodTap(0.5);
      }
    };

    let lastTime = performance.now();
    let rafId = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      goalFlash = Math.max(0, goalFlash - dt * 1.6);
      netRippleTop = Math.max(0, netRippleTop - dt * 2.0);
      netRippleBot = Math.max(0, netRippleBot - dt * 2.0);

      if (!ended) {
        if (!goldenGoal) {
          clockSec = Math.max(0, clockSec - dt);
          if (clockSec <= 0) {
            if (scoreBlue === scoreRed) {
              goldenGoal = true;
              soundEngine.levelUp();
              fx.text(VW / 2, VH / 2, 'الهدف الذهبي! ⚡', '#FEF08A', 28);
            } else {
              ended = true;
              onFinishRef.current({
                won: scoreBlue > scoreRed,
                score: scoreBlue,
                subtitle: scoreBlue > scoreRed ? `فاز الأزرق ${scoreBlue} - ${scoreRed} 🏆` : `فاز الأحمر ${scoreRed} - ${scoreBlue}`,
              });
            }
          }
        }

        // Locked independent multi-touch targets
        let target1: { x: number; y: number } | null = null;
        let target2: { x: number; y: number } | null = null;
        ptrPos.forEach((pt, pid) => {
          if (ptrRole.get(pid) === 'p2') target2 = pt;
          else target1 = pt;
        });

        const ox1 = p1.x; const oy1 = p1.y;
        if (target1) {
          p1.x += ((target1 as { x: number; y: number }).x - p1.x) * Math.min(1, dt * 13);
          p1.y += ((target1 as { x: number; y: number }).y - p1.y) * Math.min(1, dt * 13);
        } else {
          const dx = (keys.has('d') || keys.has('D') || (!twoPlayer && keys.has('ArrowRight')) ? 1 : 0) - (keys.has('a') || keys.has('A') || (!twoPlayer && keys.has('ArrowLeft')) ? 1 : 0);
          const dy = (keys.has('s') || keys.has('S') || (!twoPlayer && keys.has('ArrowDown')) ? 1 : 0) - (keys.has('w') || keys.has('W') || (!twoPlayer && keys.has('ArrowUp')) ? 1 : 0);
          p1.x += dx * 305 * dt; p1.y += dy * 305 * dt;
        }
        p1.x = Math.max(pitchL + 38, Math.min(pitchR - 38, p1.x));
        p1.y = Math.max(pitchT + 86, Math.min(pitchB - 54, p1.y));
        p1.vx = (p1.x - ox1) / dt; p1.vy = (p1.y - oy1) / dt;

        const ox2 = p2.x; const oy2 = p2.y;
        if (twoPlayer && target2) {
          p2.x += ((target2 as { x: number; y: number }).x - p2.x) * Math.min(1, dt * 13);
          p2.y += ((target2 as { x: number; y: number }).y - p2.y) * Math.min(1, dt * 13);
        } else if (twoPlayer) {
          const dx = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
          const dy = (keys.has('ArrowDown') ? 1 : 0) - (keys.has('ArrowUp') ? 1 : 0);
          p2.x += dx * 305 * dt; p2.y += dy * 305 * dt;
        } else {
          const tx = ball.y < p2.y + 40 ? ball.x : (ball.x > VW / 2 ? ball.x - 36 : ball.x + 36);
          const ty = Math.min(VH / 2 + 130, Math.max(pitchT + 66, ball.y - 34));
          p2.x += (tx - p2.x) * Math.min(1, dt * 4.1 * df.ai);
          p2.y += (ty - p2.y) * Math.min(1, dt * 3.6 * df.ai);
        }
        p2.x = Math.max(pitchL + 38, Math.min(pitchR - 38, p2.x));
        p2.y = Math.max(pitchT + 54, Math.min(pitchB - 86, p2.y));
        p2.vx = (p2.x - ox2) / dt; p2.vy = (p2.y - oy2) / dt;
        collidePlayers();

        const gkClampL = VW / 2 - goalW / 2 + 18;
        const gkClampR = VW / 2 + goalW / 2 - 18;
        g1.x += (Math.max(gkClampL, Math.min(gkClampR, ball.x)) - g1.x) * Math.min(1, dt * 5.6);
        g2.x += (Math.max(gkClampL, Math.min(gkClampR, ball.x)) - g2.x) * Math.min(1, dt * (4.6 * df.ai));

        ball.x += ball.vx * dt;
        ball.y += ball.vy * dt;
        ball.vx *= Math.pow(0.32, dt);
        ball.vy *= Math.pow(0.32, dt);
        // Anti-stick corner rescue so ball never stays pinned in stadium corners
        const inCorner = (ball.x < pitchL + 56 || ball.x > pitchR - 56) && (ball.y < pitchT + 56 || ball.y > pitchB - 56);
        if (inCorner) {
          const dxC = VW / 2 - ball.x; const dyC = VH / 2 - ball.y; const dC = Math.hypot(dxC, dyC) || 1;
          ball.vx += (dxC / dC) * 180 * dt + (dxC / dC) * 14;
          ball.vy += (dyC / dC) * 180 * dt + (dyC / dC) * 14;
        }
        if (Math.hypot(ball.vx, ball.vy) > 190) {
          ballTrail.push({ x: ball.x, y: ball.y });
          if (ballTrail.length > 9) ballTrail.shift();
        } else if (ballTrail.length > 0) {
          ballTrail.shift();
        }

        if (ball.x < pitchL + ball.r) { ball.x = pitchL + ball.r + 0.5; ball.vx = Math.max(Math.abs(ball.vx) * 0.88, 95); soundEngine.woodTap(0.8); }
        if (ball.x > pitchR - ball.r) { ball.x = pitchR - ball.r - 0.5; ball.vx = -Math.max(Math.abs(ball.vx) * 0.88, 95); soundEngine.woodTap(0.8); }

        const inGoalX = Math.abs(ball.x - VW / 2) < goalW / 2 - ball.r * 0.35;
        if (ball.y < pitchT + ball.r) {
          if (inGoalX) {
            scoreBlue++; onScoreRef.current(scoreBlue);
            soundEngine.netSwish(); soundEngine.levelUp();
            fx.kickShake(11); goalFlash = 1; netRippleTop = 1;
            fx.burst(ball.x, pitchT, '#34D399', 28, 270, 80);
            fx.text(VW / 2, VH / 2, 'هدف للأزرق! ⚽', '#34D399', 30);
            if (scoreBlue >= 5 || goldenGoal) {
              ended = true;
              onFinishRef.current({ won: true, score: scoreBlue, subtitle: `فاز الأزرق ${scoreBlue} - ${scoreRed} 🏆` });
            } else resetPositions(1);
          } else {
            ball.y = pitchT + ball.r; ball.vy = Math.abs(ball.vy) * 0.85; soundEngine.woodTap(1.1);
          }
        }
        if (ball.y > pitchB - ball.r) {
          if (inGoalX) {
            scoreRed++;
            soundEngine.netSwish(); soundEngine.explosion(0.6);
            fx.kickShake(11); goalFlash = 1; netRippleBot = 1;
            fx.burst(ball.x, pitchB, '#E05A47', 28, 270, 80);
            fx.text(VW / 2, VH / 2, 'هدف للأحمر! ⚽', '#FCA5A5', 30);
            if (scoreRed >= 5 || goldenGoal) {
              ended = true;
              onFinishRef.current({ won: false, score: scoreBlue, subtitle: twoPlayer ? `فاز الأحمر ${scoreRed} - ${scoreBlue} 🏆` : `انتهت ${scoreBlue} - ${scoreRed}` });
            } else resetPositions(-1);
          } else {
            ball.y = pitchB - ball.r; ball.vy = -Math.abs(ball.vy) * 0.85; soundEngine.woodTap(1.1);
          }
        }

        collideBall(p1, 425);
        collideBall(p2, 410);
        collideBall(g1, 355);
        collideBall(g2, 355);
      }

      fx.step(dt);
      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);

      // Stadium stands backdrop
      ctx.fillStyle = '#091410';
      ctx.fillRect(0, 0, VW, VH);
      for (const c of crowd) {
        ctx.fillStyle = c.col;
        ctx.globalAlpha = 0.55 + 0.35 * Math.sin(now * 0.006 + c.ph);
        ctx.beginPath(); ctx.arc(c.x, c.y + Math.sin(now * 0.008 + c.ph) * 1.5, 4.8, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Striped stadium pitch
      ctx.fillStyle = getSurfacePattern(ctx, 'grass') ?? '#1E5F34';
      ctx.fillRect(pitchL, pitchT, pitchR - pitchL, pitchB - pitchT);
      const stripeH = (pitchB - pitchT) / 10;
      for (let i = 0; i < 10; i++) {
        if (i % 2 === 0) {
          ctx.fillStyle = 'rgba(255,255,255,0.055)';
          ctx.fillRect(pitchL, pitchT + i * stripeH, pitchR - pitchL, stripeH);
        }
      }

      // Crisp pitch markings & corner arcs
      ctx.strokeStyle = 'rgba(255,255,255,0.88)'; ctx.lineWidth = 3;
      ctx.strokeRect(pitchL, pitchT, pitchR - pitchL, pitchB - pitchT);
      ctx.beginPath(); ctx.moveTo(pitchL, VH / 2); ctx.lineTo(pitchR, VH / 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(VW / 2, VH / 2, 68, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeRect(VW / 2 - 125, pitchT, 250, 96);
      ctx.strokeRect(VW / 2 - 125, pitchB - 96, 250, 96);
      ctx.beginPath(); ctx.arc(VW / 2, pitchT + 96, 42, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
      ctx.beginPath(); ctx.arc(VW / 2, pitchB - 96, 42, 1.15 * Math.PI, 1.85 * Math.PI); ctx.stroke();
      // Corner arcs
      ctx.beginPath(); ctx.arc(pitchL, pitchT, 18, 0, Math.PI / 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(pitchR, pitchT, 18, Math.PI / 2, Math.PI); ctx.stroke();
      ctx.beginPath(); ctx.arc(pitchL, pitchB, 18, -Math.PI / 2, 0); ctx.stroke();
      ctx.beginPath(); ctx.arc(pitchR, pitchB, 18, Math.PI, Math.PI * 1.5); ctx.stroke();

      // Waving goal nets
      const drawGoal = (yTop: boolean, ripple: number) => {
        const y = yTop ? pitchT - 28 : pitchB;
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fillRect(VW / 2 - goalW / 2, y, goalW, 28);
        ctx.strokeStyle = 'rgba(255,255,255,0.44)'; ctx.lineWidth = 1;
        for (let gx = VW / 2 - goalW / 2 + 12; gx < VW / 2 + goalW / 2; gx += 12) {
          const bend = ripple * Math.sin((gx / VW) * Math.PI * 8 + now * 0.025) * 8;
          ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx + bend, y + 28); ctx.stroke();
        }
        ctx.strokeStyle = '#F8FAFC'; ctx.lineWidth = 5;
        ctx.strokeRect(VW / 2 - goalW / 2, y, goalW, 28);
      };
      drawGoal(true, netRippleTop);
      drawGoal(false, netRippleBot);

      // Center scoreboard watermark + broadcast clock pill
      const mins = Math.floor(clockSec / 60);
      const secs = Math.floor(clockSec % 60);
      ctx.fillStyle = 'rgba(8,17,24,0.86)';
      ctx.beginPath(); ctx.roundRect(VW / 2 - 58, 12, 116, 26, 9); ctx.fill();
      ctx.font = '800 13px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = goldenGoal ? '#FEF08A' : '#F4EFE6';
      ctx.fillText(goldenGoal ? 'هدف ذهبي!' : `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`, VW / 2, 25);

      ctx.font = '800 32px "Cairo", sans-serif';
      ctx.save();
      ctx.translate(VW / 2, VH / 2 - 28);
      if (twoPlayer) ctx.rotate(Math.PI);
      ctx.fillStyle = 'rgba(224,90,71,0.9)'; ctx.fillText(`${scoreRed}`, 0, 0);
      ctx.restore();
      ctx.fillStyle = 'rgba(56,189,248,0.95)'; ctx.fillText(`${scoreBlue}`, VW / 2, VH / 2 + 30);

      // Top-down athlete shoulders & helmet/hair silhouette
      const drawPlayer = (pl: { x: number; y: number; r: number; vx?: number; vy?: number }, body: string, trim: string, num: string, halo = false) => {
        if (halo) {
          ctx.strokeStyle = 'rgba(229,193,123,0.45)'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(pl.x, pl.y, pl.r + 6, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.fillStyle = 'rgba(0,0,0,0.38)';
        ctx.beginPath(); ctx.ellipse(pl.x + 3, pl.y + 7, pl.r + 2, pl.r * 0.85, 0, 0, Math.PI * 2); ctx.fill();
        ctx.save();
        ctx.translate(pl.x, pl.y);
        // Shoulders oval
        ctx.fillStyle = body;
        ctx.beginPath(); ctx.ellipse(0, 0, pl.r + 2, pl.r * 0.82, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = trim; ctx.lineWidth = 2.5; ctx.stroke();
        // Head center
        ctx.fillStyle = '#EAB676';
        ctx.beginPath(); ctx.arc(0, -1, pl.r * 0.48, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1E293B';
        ctx.beginPath(); ctx.arc(0, -3, pl.r * 0.42, Math.PI, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#FFFFFF'; ctx.font = '900 10px "Cairo", sans-serif';
        ctx.fillText(num, 0, 12);
        ctx.restore();
      };
      drawPlayer(p1, '#0EA5E9', '#BAE6FD', '10', true);
      drawPlayer(g1, '#0369A1', '#7DD3FC', 'GK');
      drawPlayer(p2, '#E05A47', '#FECACA', '9', twoPlayer);
      drawPlayer(g2, '#991B1B', '#FCA5A5', 'GK');

      // High-speed ball motion trail
      for (let i = 0; i < ballTrail.length; i++) {
        const pt = ballTrail[i];
        const a = ((i + 1) / (ballTrail.length + 1)) * 0.34;
        const rr = ball.r * (0.45 + 0.5 * (i / ballTrail.length));
        ctx.fillStyle = `rgba(255,255,255,${a})`;
        ctx.beginPath(); ctx.arc(pt.x, pt.y, rr, 0, Math.PI * 2); ctx.fill();
      }

      // Realistic glossy classic soccer ball
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.beginPath(); ctx.ellipse(ball.x + 3, ball.y + 5, ball.r, ball.r * 0.85, 0, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.translate(ball.x, ball.y); ctx.rotate(ball.spin + now * 0.002);
      ctx.fillStyle = '#F8FAFC'; ctx.beginPath(); ctx.arc(0, 0, ball.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        ctx.beginPath(); ctx.arc(Math.cos(a) * 9, Math.sin(a) * 9, 3.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();

      // Corner floodlights
      for (const [fxX, fxY] of [[0, 0], [VW, 0], [0, VH], [VW, VH]] as const) {
        const lg = ctx.createRadialGradient(fxX, fxY, 6, fxX, fxY, 210);
        lg.addColorStop(0, 'rgba(255,248,220,0.14)');
        lg.addColorStop(1, 'rgba(255,248,220,0)');
        ctx.fillStyle = lg;
        ctx.beginPath(); ctx.arc(fxX, fxY, 210, 0, Math.PI * 2); ctx.fill();
      }

      if (goalFlash > 0) {
        ctx.fillStyle = `rgba(255,255,255,${goalFlash * 0.25})`;
        ctx.fillRect(0, 0, VW, VH);
      }

      fx.render(ctx);
      ctx.restore();
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onPD);
      canvas.removeEventListener('pointermove', onPM);
      window.removeEventListener('pointerup', onPU);
      window.removeEventListener('keydown', onKD);
      window.removeEventListener('keyup', onKU);
      window.removeEventListener('resize', onResize);
    };
  }, [resetSignal, twoPlayer, difficulty]);

  return (
    <div className="flex h-full w-full flex-col touch-none select-none">
      <div className="flex shrink-0 items-center justify-center border-b border-[#E5C17B]/15 bg-[#081219]/90 py-1.5">
        <div className="flex items-center gap-1 rounded-xl border border-[#E5C17B]/25 bg-[#0B161E] p-1">
          <button type="button" onClick={() => setTwoPlayer(false)} className={`rounded-lg px-3 py-1 text-[11px] font-bold ${!twoPlayer ? 'bg-[#E5C17B] text-[#0B161E]' : 'text-[#F4EFE6]/70'}`}>ضد الجهاز</button>
          <button type="button" onClick={() => setTwoPlayer(true)} className={`rounded-lg px-3 py-1 text-[11px] font-bold ${twoPlayer ? 'bg-[#E5C17B] text-[#0B161E]' : 'text-[#F4EFE6]/70'}`}>لاعبان (2P)</button>
        </div>
      </div>
      <div className="relative min-h-0 w-full flex-1 overflow-hidden">
        <canvas ref={canvasRef} className="block h-full w-full touch-none" />
      </div>
    </div>
  );
};

export const SportsCombatGames: React.FC<GameRuntimeProps> = (props) => {
  if (props.game.engine === 'ringWrestling') return <RingWrestlingGame {...props} />;
  return <SoccerMatchGame {...props} />;
};
