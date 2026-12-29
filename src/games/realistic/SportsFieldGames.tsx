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

// ================= 42. PENALTY SHOOTOUT (1P AI / 2P ROLE-SWAP) =================
const PenaltyGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [twoPlayer, setTwoPlayer] = useState(false);
  const [keeperChoice, setKeeperChoice] = useState<-1 | 0 | 1 | null>(null);
  const [roleTurn, setRoleTurn] = useState<1 | 2>(1);
  const keeperChoiceRef = useRef<-1 | 0 | 1 | null>(null);
  keeperChoiceRef.current = keeperChoice;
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
    const gLeft = 72; const gRight = VW - 72; const gTop = 170; const gBot = 328;
    const crowd = Array.from({ length: 42 }, (_, i) => ({
      x: 16 + (i % 21) * 24,
      y: 120 + Math.floor(i / 21) * 18,
      ph: Math.random() * 6,
      col: i % 3 === 0 ? '#0EA5E9' : i % 3 === 1 ? '#E05A47' : '#E5C17B',
    }));

    let ball = { x: VW / 2, y: 580, vx: 0, vy: 0, z: 0, scale: 1, flying: false };
    let keeper = { x: VW / 2, targetX: VW / 2, diveY: gBot - 52, w: 68 * (difficulty === 'pro' ? 1.18 : 1) };
    let target = { x: VW / 2, y: 240 };
    let round = 1; const maxRounds = 5;
    let p1 = 0; let p2 = 0; let turn: 1 | 2 = 1; let ended = false;
    setRoleTurn(1);
    setKeeperChoice(null);
    let dragStart: { x: number; y: number } | null = null;
    let dragCurr: { x: number; y: number } | null = null;
    let netRipple = 0;

    onScoreRef.current(0);
    const toWorld = (cx: number, cy: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: (cx - r.left - vp.ox) / vp.scale, y: (cy - r.top - vp.oy) / vp.scale };
    };

    const onPD = (e: PointerEvent) => {
      if (ended || ball.flying) return;
      if (twoPlayer && keeperChoiceRef.current === null) return;
      soundEngine.unlock();
      const pt = toWorld(e.clientX, e.clientY);
      if (pt.y > 410) { dragStart = pt; dragCurr = pt; }
      else {
        launch(pt.x, Math.max(gTop + 12, Math.min(gBot - 10, pt.y)));
      }
    };
    const onPM = (e: PointerEvent) => { if (dragStart) dragCurr = toWorld(e.clientX, e.clientY); };
    const onPU = () => {
      if (!dragStart || !dragCurr) return;
      const dx = dragCurr.x - dragStart.x; const dy = dragCurr.y - dragStart.y;
      dragStart = null; dragCurr = null;
      if (dy < -25) {
        const tx = Math.max(gLeft - 24, Math.min(gRight + 24, VW / 2 + dx * 1.9));
        const ty = Math.max(gTop - 16, Math.min(gBot - 6, gBot + dy * 1.1));
        launch(tx, ty);
      }
    };

    const launch = (tx: number, ty: number) => {
      target = { x: tx, y: ty };
      ball.flying = true; ball.z = 0;
      const flight = 0.52;
      ball.vx = (tx - ball.x) / flight;
      ball.vy = (ty - ball.y) / flight;
      if (twoPlayer && keeperChoiceRef.current !== null) {
        const dir = keeperChoiceRef.current;
        keeper.targetX = dir === -1 ? gLeft + 62 : dir === 1 ? gRight - 62 : VW / 2;
      } else {
        const readChance = difficulty === 'pro' ? 0.62 : difficulty === 'hard' ? 0.44 : 0.28;
        if (Math.random() < readChance) keeper.targetX = tx + (Math.random() - 0.5) * 40;
        else keeper.targetX = gLeft + 44 + Math.random() * (gRight - gLeft - 88);
      }
      soundEngine.kickThud(0.95);
    };

    canvas.addEventListener('pointerdown', onPD);
    window.addEventListener('pointermove', onPM);
    window.addEventListener('pointerup', onPU);

    let rafId = 0; let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - last) / 1000)); last = now;
      netRipple = Math.max(0, netRipple - dt * 2.2);

      if (ball.flying) {
        ball.x += ball.vx * dt; ball.y += ball.vy * dt;
        ball.scale = Math.max(0.46, 1 - (580 - ball.y) / 640);
        const kSpd = twoPlayer ? 360 : 260 * df.ai;
        keeper.x += Math.max(-kSpd * dt, Math.min(kSpd * dt, keeper.targetX - keeper.x));

        if (ball.y <= target.y) {
          ball.flying = false;
          const inGoal = ball.x > gLeft + 8 && ball.x < gRight - 8 && ball.y > gTop + 6 && ball.y < gBot + 8;
          const saved = inGoal && Math.abs(ball.x - keeper.x) < keeper.w * 0.58 && Math.abs(ball.y - keeper.diveY) < 66;
          if (inGoal && !saved) {
            soundEngine.netSwish(); soundEngine.levelUp();
            netRipple = 1; fx.kickShake(7);
            fx.burst(ball.x, ball.y, '#E5C17B', 24, 250, 120);
            fx.text(VW / 2, 125, 'هـــدف! ⚽', '#34D399', 36);
            if (turn === 1) p1++; else p2++;
          } else {
            soundEngine.explosion(0.45);
            fx.burst(ball.x, ball.y, '#E05A47', 12, 170, 90);
            fx.text(VW / 2, 125, saved ? 'تصدّى لها الحارس!' : 'خارج المرمى!', '#E05A47', 26);
          }
          if (!twoPlayer) onScoreRef.current(p1); else onScoreRef.current(Math.max(p1, p2));

          ball = { x: VW / 2, y: 580, vx: 0, vy: 0, z: 0, scale: 1, flying: false };
          keeper.x = VW / 2; keeper.targetX = VW / 2;
          setKeeperChoice(null);
          if (twoPlayer) {
            if (turn === 1) turn = 2;
            else { turn = 1; round++; }
            setRoleTurn(turn);
          } else {
            round++;
          }
          if (round > maxRounds && !ended) {
            ended = true;
            if (twoPlayer) {
              onFinishRef.current({ won: p1 !== p2, score: Math.max(p1, p2), subtitle: p1 === p2 ? `تعادل ${p1}-${p2}` : `فاز اللاعب ${p1 > p2 ? 1 : 2} (${p1}-${p2}) 🏆` });
            } else {
              onFinishRef.current({ won: p1 >= 3, score: p1, subtitle: `سجّلت ${p1} من ${maxRounds} ركلات` });
            }
          }
        }
      } else {
        keeper.x = VW / 2 + Math.sin(now * 0.0028 * df.ai) * (twoPlayer ? 18 : 62);
      }

      fx.step(dt);
      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);

      const sky = ctx.createLinearGradient(0, 0, 0, gBot);
      sky.addColorStop(0, '#07111A'); sky.addColorStop(1, '#122638');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, VW, gBot);
      // Crowd silhouettes & camera flashes
      for (const c of crowd) {
        ctx.fillStyle = c.col;
        ctx.globalAlpha = 0.25 + 0.15 * Math.sin(now * 0.005 + c.ph);
        ctx.beginPath(); ctx.arc(c.x, c.y, 6, 0, Math.PI * 2); ctx.fill();
        if (Math.sin(now * 0.009 + c.ph * 2) > 0.96) {
          ctx.fillStyle = '#FFFDF0'; ctx.globalAlpha = 0.9;
          ctx.beginPath(); ctx.arc(c.x, c.y - 3, 3.2, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      for (const sx of [95, VW - 95]) {
        const lg = ctx.createRadialGradient(sx, 58, 4, sx, 58, 120);
        lg.addColorStop(0, 'rgba(255,245,215,0.45)'); lg.addColorStop(1, 'rgba(255,245,215,0)');
        ctx.fillStyle = lg; ctx.fillRect(0, 0, VW, 220);
      }

      ctx.fillStyle = getSurfacePattern(ctx, 'grass') ?? '#1E5F34';
      ctx.fillRect(0, gBot, VW, VH - gBot);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, gBot); ctx.lineTo(VW, gBot); ctx.stroke();
      ctx.strokeRect(110, gBot, VW - 220, 145);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.arc(VW / 2, 580, 5, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(gLeft, gTop, gRight - gLeft, gBot - gTop);
      ctx.strokeStyle = 'rgba(240,245,250,0.34)'; ctx.lineWidth = 1.2;
      for (let x = gLeft; x <= gRight; x += 22) {
        const bend = netRipple * Math.sin((x / VW) * Math.PI * 6) * 8;
        ctx.beginPath(); ctx.moveTo(x, gTop); ctx.lineTo(x + bend, gBot); ctx.stroke();
      }
      for (let y = gTop; y <= gBot; y += 20) {
        const bend = netRipple * Math.sin((y / VH) * Math.PI * 10) * 6;
        ctx.beginPath(); ctx.moveTo(gLeft, y + bend); ctx.lineTo(gRight, y - bend); ctx.stroke();
      }
      ctx.strokeStyle = '#F8F9FA'; ctx.lineWidth = 10; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(gLeft, gBot); ctx.lineTo(gLeft, gTop); ctx.lineTo(gRight, gTop); ctx.lineTo(gRight, gBot); ctx.stroke();

      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath(); ctx.ellipse(keeper.x, gBot + 2, 30, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath(); ctx.roundRect(keeper.x - 16, keeper.diveY - 34, 32, 48, 8); ctx.fill();
      ctx.fillStyle = '#FDE68A';
      ctx.beginPath(); ctx.arc(keeper.x, keeper.diveY - 46, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#F4EFE6';
      ctx.beginPath(); ctx.arc(keeper.x - keeper.w * 0.44, keeper.diveY - 12, 10, 0, Math.PI * 2);
      ctx.arc(keeper.x + keeper.w * 0.44, keeper.diveY - 12, 10, 0, Math.PI * 2); ctx.fill();

      if (dragStart && dragCurr && !ball.flying) {
        const dx = dragCurr.x - dragStart.x; const dy = dragCurr.y - dragStart.y;
        const tx = Math.max(gLeft - 24, Math.min(gRight + 24, VW / 2 + dx * 1.9));
        const ty = Math.max(gTop - 16, Math.min(gBot - 6, gBot + dy * 1.1));
        ctx.strokeStyle = 'rgba(229,193,123,0.85)'; ctx.lineWidth = 2.5; ctx.setLineDash([6, 6]);
        ctx.beginPath(); ctx.moveTo(ball.x, ball.y); ctx.lineTo(tx, ty); ctx.stroke(); ctx.setLineDash([]);
        ctx.beginPath(); ctx.arc(tx, ty, 12, 0, Math.PI * 2); ctx.stroke();
      }

      const br = 24 * ball.scale;
      drawGlossySphere(ctx, ball.x, ball.y, br, '#F8F9FA');
      ctx.fillStyle = '#111827';
      ctx.beginPath(); ctx.arc(ball.x, ball.y, br * 0.34, 0, Math.PI * 2); ctx.fill();

      ctx.font = '800 15px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#E5C17B';
      if (twoPlayer) ctx.fillText(`ركلة ${Math.min(round, maxRounds)}/${maxRounds} · يسدّد لاعب ${turn} · (${p1} - ${p2})`, VW / 2, 86);
      else ctx.fillText(`الركلة ${Math.min(round, maxRounds)} / ${maxRounds}  ·  الأهداف: ${p1}`, VW / 2, 86);

      fx.render(ctx); ctx.restore();
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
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
          <button type="button" onClick={() => setTwoPlayer(false)} className={`rounded-lg px-3 py-1 text-[11px] font-bold ${!twoPlayer ? 'bg-[#E5C17B] text-[#0B161E]' : 'text-[#F4EFE6]/70'}`}>لاعب واحد</button>
          <button type="button" onClick={() => setTwoPlayer(true)} className={`rounded-lg px-3 py-1 text-[11px] font-bold ${twoPlayer ? 'bg-[#E5C17B] text-[#0B161E]' : 'text-[#F4EFE6]/70'}`}>لاعبان (2P)</button>
        </div>
      </div>
      {twoPlayer && keeperChoice === null && (
        <div className="flex shrink-0 flex-wrap items-center justify-center gap-2 border-b border-[#F59E0B]/30 bg-[#1B160C] px-3 py-2">
          <span className="text-[11px] font-extrabold text-[#FEF08A]">
            دور الحارس (لاعب {roleTurn === 1 ? 2 : 1}) — اختر اتجاه القفز سراً:
          </span>
          <div className="flex gap-1.5">
            {([[-1, 'يسار'], [0, 'وسط'], [1, 'يمين']] as const).map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                onClick={() => setKeeperChoice(val)}
                className="rounded-lg bg-[#F59E0B] px-3 py-1 text-xs font-extrabold text-[#0B161E] active:scale-95"
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>
      )}
      {twoPlayer && keeperChoice !== null && (
        <div className="shrink-0 border-b border-[#34D399]/30 bg-[#0A2218] py-1.5 text-center text-[11px] font-extrabold text-[#6EE7B7]">
          استعد الحارس! الآن دور لاعب {roleTurn} للتسديد — اسحب الكرة أو اضغط الزاوية!
        </div>
      )}
      <div className="relative min-h-0 w-full flex-1 overflow-hidden">
        <canvas ref={canvasRef} className="block h-full w-full touch-none" />
      </div>
    </div>
  );
};

// ================= 45. ARCHERY & WIND =================
const ArcheryGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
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

    const VW = 520; const VH = 700;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const fx = new JuiceFX();
    const df = diffFactor(difficulty);
    const cx = VW / 2; const cy = 280;
    let wind = (Math.random() - 0.5) * 2.8 * df.speed;
    let arrowsLeft = 8; let score = 0; let ended = false;
    let aim = { x: cx, y: cy };
    let drawing = false; let drawPower = 0; let t = 0;
    const hits: Array<{ x: number; y: number }> = [];

    onScoreRef.current(0);
    const toWorld = (cxp: number, cyp: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: (cxp - r.left - vp.ox) / vp.scale, y: (cyp - r.top - vp.oy) / vp.scale };
    };

    const onPD = (e: PointerEvent) => {
      if (ended || arrowsLeft <= 0) return;
      soundEngine.unlock();
      drawing = true; drawPower = 0;
      const pt = toWorld(e.clientX, e.clientY);
      aim = { x: pt.x, y: pt.y };
    };
    const onPM = (e: PointerEvent) => {
      if (!drawing) return;
      const pt = toWorld(e.clientX, e.clientY);
      aim = { x: Math.max(70, Math.min(VW - 70, pt.x)), y: Math.max(120, Math.min(440, pt.y)) };
    };
    const onPU = () => {
      if (!drawing) return;
      drawing = false;
      arrowsLeft--;
      const driftX = wind * 28 * (1 - drawPower * 0.25);
      const driftY = (1 - drawPower) * 42;
      const sway = (Math.sin(t * 3.1) * 14) * df.speed;
      const hx = aim.x + driftX + sway;
      const hy = aim.y + driftY;
      hits.push({ x: hx, y: hy });
      if (hits.length > 8) hits.shift();

      const d = Math.hypot(hx - cx, hy - cy);
      let pts = 0;
      if (d <= 22) pts = 10;
      else if (d <= 48) pts = 8;
      else if (d <= 78) pts = 6;
      else if (d <= 108) pts = 4;
      else if (d <= 138) pts = 2;

      score += pts; onScoreRef.current(score);
      soundEngine.bowRelease();
      fx.kickShake(pts >= 8 ? 5 : 2);
      fx.burst(hx, hy, pts === 10 ? '#E5C17B' : pts >= 6 ? '#E05A47' : '#38BDF8', pts >= 8 ? 16 : 8, 160, 80);
      fx.text(hx, hy - 22, pts === 10 ? 'مركز الهدف! +10' : pts > 0 ? `+${pts}` : 'أخطأت الهدف', pts === 10 ? '#E5C17B' : '#F4EFE6', pts === 10 ? 24 : 19);

      wind = (Math.random() - 0.5) * 3.4 * df.speed;
      if (arrowsLeft <= 0) {
        ended = true;
        if (score >= 45) soundEngine.levelUp(); else soundEngine.gameOver();
        onFinishRef.current({ won: score >= 45, score, subtitle: `مجموعك من 8 أسهم: ${score} / 80` });
      }
    };

    canvas.addEventListener('pointerdown', onPD);
    window.addEventListener('pointermove', onPM);
    window.addEventListener('pointerup', onPU);

    let rafId = 0; let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - last) / 1000)); last = now;
      t += dt;
      if (drawing) drawPower = Math.min(1, drawPower + dt * 1.35);
      fx.step(dt);
      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);

      // Dusk meadow backdrop
      const sky = ctx.createLinearGradient(0, 0, 0, 440);
      sky.addColorStop(0, '#0B1D2C'); sky.addColorStop(1, '#26434E');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, VW, 440);
      ctx.fillStyle = getSurfacePattern(ctx, 'grass') ?? '#1E5F34';
      ctx.fillRect(0, 440, VW, VH - 440);

      // Wooden stand
      ctx.strokeStyle = '#6B4226'; ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(cx - 80, 495); ctx.lineTo(cx, 280); ctx.lineTo(cx + 80, 495); ctx.stroke();

      // Concentric straw target
      const rings = [
        { r: 140, c: '#F4EFE6' }, { r: 110, c: '#111827' }, { r: 80, c: '#2563EB' },
        { r: 50, c: '#DC2626' }, { r: 24, c: '#E5C17B' },
      ];
      for (const rg of rings) {
        ctx.fillStyle = rg.c; ctx.beginPath(); ctx.arc(cx, cy, rg.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
      }

      // Stuck arrows
      for (const h of hits) {
        ctx.fillStyle = '#3B2010'; ctx.beginPath(); ctx.arc(h.x, h.y, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#E5C17B'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(h.x, h.y); ctx.lineTo(h.x + 14, h.y - 16); ctx.stroke();
      }

      // Aim reticle when drawing
      if (drawing) {
        const swayX = Math.sin(t * 3.1) * 14 * df.speed;
        ctx.strokeStyle = '#E5C17B'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(aim.x + swayX, aim.y, 26 - drawPower * 16, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#34D399';
        ctx.fillRect(VW / 2 - 70, 560, 140 * drawPower, 10);
        ctx.strokeStyle = 'rgba(229,193,123,0.45)'; ctx.lineWidth = 1.5;
        ctx.strokeRect(VW / 2 - 70, 560, 140, 10);
      }

      // Wind indicator HUD
      const dir = wind >= 0 ? '→' : '←';
      ctx.font = '800 15px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#38BDF8';
      ctx.fillText(`الرياح: ${Math.abs(wind).toFixed(1)} م/ث ${dir}   ·   الأسهم: ${arrowsLeft}`, VW / 2, 74);
      ctx.fillStyle = 'rgba(244,239,230,0.72)'; ctx.font = '700 13px "Cairo", sans-serif';
      ctx.fillText('اضغط واسحب لشد الوتر ثم أفلت للإطلاق', VW / 2, 608);

      fx.render(ctx); ctx.restore();
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onPD);
      window.removeEventListener('pointermove', onPM);
      window.removeEventListener('pointerup', onPU);
      window.removeEventListener('resize', onResize);
    };
  }, [resetSignal, difficulty]);

  return <div className="h-full w-full touch-none select-none"><canvas ref={canvasRef} className="block h-full w-full touch-none" /></div>;
};

// ================= 46. BASKETBALL ARC =================
const BasketballGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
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

    const VW = 520; const VH = 700;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const fx = new JuiceFX();
    const df = diffFactor(difficulty);
    let score = 0; let streak = 0; let timeLeft = 45; let ended = false;
    let hoopX = VW / 2; const hoopY = 210; const rimW = 78;
    let ball = { x: VW / 2, y: 560, vx: 0, vy: 0, r: 24, flying: false, scored: false, hitRim: false };
    let dragStart: { x: number; y: number } | null = null;
    let dragCurr: { x: number; y: number } | null = null;

    onScoreRef.current(0);
    const toWorld = (cxp: number, cyp: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: (cxp - r.left - vp.ox) / vp.scale, y: (cyp - r.top - vp.oy) / vp.scale };
    };
    const resetBall = () => {
      ball = { x: VW / 2, y: 560, vx: 0, vy: 0, r: 24, flying: false, scored: false, hitRim: false };
    };

    const onPD = (e: PointerEvent) => {
      if (ended || ball.flying) return;
      soundEngine.unlock();
      const pt = toWorld(e.clientX, e.clientY);
      if (pt.y > 410) { dragStart = pt; dragCurr = pt; }
    };
    const onPM = (e: PointerEvent) => { if (dragStart) dragCurr = toWorld(e.clientX, e.clientY); };
    const onPU = () => {
      if (!dragStart || !dragCurr) return;
      const dx = dragCurr.x - dragStart.x; const dy = dragCurr.y - dragStart.y;
      dragStart = null; dragCurr = null;
      if (dy < -28) {
        ball.flying = true;
        ball.vx = dx * 3.1;
        ball.vy = Math.max(-1050, dy * 5.2 - 360);
        soundEngine.kickThud(0.6);
      }
    };

    canvas.addEventListener('pointerdown', onPD);
    window.addEventListener('pointermove', onPM);
    window.addEventListener('pointerup', onPU);

    let rafId = 0; let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - last) / 1000)); last = now;
      if (!ended) {
        timeLeft -= dt;
        if (score >= 4 || difficulty === 'pro') {
          hoopX = VW / 2 + Math.sin(now * 0.0015 * df.speed) * (difficulty === 'pro' ? 115 : 80);
        }
        if (timeLeft <= 0) {
          timeLeft = 0; ended = true;
          if (score >= 10) soundEngine.levelUp(); else soundEngine.gameOver();
          onFinishRef.current({ won: score >= 10, score, subtitle: `انتهى الوقت · مجموع النقاط ${score}` });
        }
      }

      if (ball.flying) {
        ball.vy += 1280 * dt;
        ball.x += ball.vx * dt;
        ball.y += ball.vy * dt;
        const distScale = Math.max(0.64, 1 - (560 - ball.y) / 920);
        ball.r = 24 * distScale;

        // Rim pegs bounce
        for (const rx of [hoopX - rimW / 2, hoopX + rimW / 2]) {
          const d = Math.hypot(ball.x - rx, ball.y - hoopY);
          if (d < ball.r + 5) {
            const nx = (ball.x - rx) / Math.max(1, d);
            const ny = (ball.y - hoopY) / Math.max(1, d);
            ball.x = rx + nx * (ball.r + 6); ball.y = hoopY + ny * (ball.r + 6);
            const dot = ball.vx * nx + ball.vy * ny;
            ball.vx -= 1.6 * dot * nx; ball.vy -= 1.6 * dot * ny;
            ball.hitRim = true; soundEngine.clink(0.7);
          }
        }

        // Check swish / score when descending through hoop center
        if (!ball.scored && ball.vy > 0 && ball.y > hoopY - 8 && ball.y < hoopY + 26 && Math.abs(ball.x - hoopX) < rimW * 0.44) {
          ball.scored = true; streak++;
          const pts = ball.hitRim ? 2 : 3;
          score += pts; onScoreRef.current(score);
          soundEngine.netSwish(); fx.kickShake(4);
          fx.burst(hoopX, hoopY, '#E5C17B', 16, 200, 140);
          fx.text(hoopX, hoopY - 36, ball.hitRim ? `+${pts}` : `سويش! +${pts} 🔥`, '#E5C17B', 24);
        }

        if (ball.y > VH + 40 || ball.x < -40 || ball.x > VW + 40) {
          if (!ball.scored) streak = 0;
          resetBall();
        }
      }

      fx.step(dt);
      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);

      // Court wood background
      ctx.fillStyle = '#0F1C26'; ctx.fillRect(0, 0, VW, 420);
      ctx.fillStyle = getSurfacePattern(ctx, 'lane') ?? '#9A6B3A';
      ctx.fillRect(0, 420, VW, VH - 420);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(VW / 2, 560, 140, Math.PI, 0); ctx.stroke();

      // Backboard
      ctx.fillStyle = 'rgba(248,250,252,0.92)';
      ctx.beginPath(); ctx.roundRect(hoopX - 70, hoopY - 96, 140, 96, 8); ctx.fill();
      ctx.strokeStyle = '#E05A47'; ctx.lineWidth = 4; ctx.stroke();
      ctx.strokeRect(hoopX - 28, hoopY - 46, 56, 44);

      // Net lines
      ctx.strokeStyle = 'rgba(244,239,230,0.75)'; ctx.lineWidth = 2;
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath(); ctx.moveTo(hoopX + i * 11, hoopY + 3); ctx.lineTo(hoopX + i * 7, hoopY + 46); ctx.stroke();
      }
      // Rim
      ctx.strokeStyle = '#EA580C'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(hoopX - rimW / 2, hoopY); ctx.lineTo(hoopX + rimW / 2, hoopY); ctx.stroke();

      // Aim preview dots
      if (dragStart && dragCurr && !ball.flying) {
        const vx = (dragCurr.x - dragStart.x) * 3.1;
        const vy = Math.max(-1050, (dragCurr.y - dragStart.y) * 5.2 - 360);
        for (let i = 1; i <= 10; i++) {
          const tt = i * 0.065;
          const px = ball.x + vx * tt; const py = ball.y + vy * tt + 0.5 * 1280 * tt * tt;
          ctx.fillStyle = `rgba(229,193,123,${1 - i * 0.09})`;
          ctx.beginPath(); ctx.arc(px, py, 4.5, 0, Math.PI * 2); ctx.fill();
        }
      }

      // Glossy basketball
      drawGlossySphere(ctx, ball.x, ball.y, ball.r, '#EA580C');
      ctx.strokeStyle = 'rgba(20,10,5,0.55)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(ball.x - ball.r, ball.y); ctx.lineTo(ball.x + ball.r, ball.y); ctx.stroke();

      ctx.font = '800 16px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#E5C17B';
      ctx.fillText(`الوقت: ${Math.ceil(timeLeft)}ث   ·   النقاط: ${score}${streak >= 2 ? `  ·  سلسلة ${streak}` : ''}`, VW / 2, 46);

      fx.render(ctx); ctx.restore();
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onPD);
      window.removeEventListener('pointermove', onPM);
      window.removeEventListener('pointerup', onPU);
      window.removeEventListener('resize', onResize);
    };
  }, [resetSignal, difficulty]);

  return <div className="h-full w-full touch-none select-none"><canvas ref={canvasRef} className="block h-full w-full touch-none" /></div>;
};

export const SportsFieldGames: React.FC<GameRuntimeProps> = (props) => {
  switch (props.game.engine) {
    case 'penalty': return <PenaltyGame {...props} />;
    case 'archery': return <ArcheryGame {...props} />;
    default: return <BasketballGame {...props} />;
  }
};
