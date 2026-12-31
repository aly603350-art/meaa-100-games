import React, { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../../game/sound';
import {
  diffFactor,
  drawArenaFrame,
  drawBloomOrb,
  drawGlossySphere,
  fitViewport,
  getSurfacePattern,
  JuiceFX,
  effStage,
} from '../../game/realEngine';
import { GameRuntimeProps } from '../../hub/types';

// ================= #94 PIPE FLOW (ROTATE COPPER PIPES) =================
const PipeFlowGame: React.FC<GameRuntimeProps> = ({ resetSignal, level: rawLevel = 1, onScoreChange, onFinish }) => {
  const level = Math.round(effStage(rawLevel));
  const [pipes, setPipes] = useState<number[]>(() => [0, 1, 2, 0, 1, 2, 1, 0, 2]);
  const [timer, setTimer] = useState(25);
  const [done, setDone] = useState(false);
  const finishedRef = useRef(false);

  useEffect(() => {
    finishedRef.current = false;
    setPipes([0, 1, 2, 0, 1, 2, 1, 0, 2]);
    setTimer(Math.max(12, 26 - level));
    setDone(false);
  }, [resetSignal, rawLevel, level]);

  useEffect(() => {
    if (done) return;
    const id = window.setInterval(() => {
      setTimer((t) => (t <= 1 ? 0 : t - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [done]);

  useEffect(() => {
    if (done || timer > 0 || finishedRef.current) return;
    finishedRef.current = true;
    setDone(true);
    soundEngine.gameOver();
    onFinish({ won: false, score: 0, subtitle: 'نفد الوقت وتسرّب الماء!' });
  }, [timer, done, onFinish]);

  const rotate = (i: number) => {
    if (done || finishedRef.current) return;
    soundEngine.unlock();
    soundEngine.clink(0.5);
    const next = [...pipes];
    next[i] = (next[i] + 1) % 2;
    setPipes(next);
    if (next.every((v) => v === 0)) {
      finishedRef.current = true;
      const pts = 180 + timer * 10 + level * 20;
      setDone(true);
      onScoreChange(pts);
      soundEngine.levelUp();
      onFinish({ won: true, score: pts, subtitle: 'تدفقت المياه للمحطة بنجاح!' });
    }
  };

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-5 bg-[#081520] p-4">
      <div className="text-sm font-extrabold text-[#E5C17B]">اضبط جميع الأنابيب أفقياً · ⏱ {timer}ث</div>
      <div className="grid grid-cols-3 gap-3 rounded-2xl border-2 border-[#E5C17B]/40 bg-[#0F2433] p-4">
        {pipes.map((p, i) => (
          <button key={i} type="button" onClick={() => rotate(i)} className="flex h-20 w-20 items-center justify-center rounded-xl border border-[#38BDF8]/30 bg-[#081219] active:scale-95">
            <div className={`h-4 w-16 rounded-full transition-transform ${p === 0 ? 'bg-[#38BDF8] shadow-[0_0_12px_#38BDF8]' : 'rotate-90 bg-[#E5C17B]/70'}`} />
          </button>
        ))}
      </div>
    </div>
  );
};

// ================= #95 SAFE CRACKER (ROTARY BRASS DIAL) =================
const SafeCrackerGame: React.FC<GameRuntimeProps> = ({ resetSignal, level: rawLevel = 1, onScoreChange, onFinish }) => {
  const level = Math.round(effStage(rawLevel));
  const [dial, setDial] = useState(0);
  const [code, setCode] = useState<number[]>(() => [3, 7, 1]);
  const [step, setStep] = useState(0);
  const [done, setDone] = useState(false);

  useEffect(() => {
    setDial(0); setStep(0); setDone(false);
    setCode(Array.from({ length: Math.min(5, 2 + Math.ceil(level / 2)) }, () => Math.floor(Math.random() * 10)));
  }, [resetSignal, rawLevel]);

  const check = () => {
    if (done) return;
    soundEngine.unlock();
    if (dial === code[step]) {
      soundEngine.clink(0.95);
      const next = step + 1; setStep(next); onScoreChange(next * 80);
      if (next >= code.length) { setDone(true); soundEngine.levelUp(); onFinish({ won: true, score: next * 100, subtitle: 'فُتحت الخزنة الذهبية!' }); }
    } else { soundEngine.tick(false); }
  };

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-6 bg-[#0B1218] p-5">
      <div className="text-sm font-bold text-[#E5C17B]">التسلسل المطلوب: {code.map((n, i) => (i < step ? '✓' : n)).join(' · ')}</div>
      <div className="flex h-40 w-40 items-center justify-center rounded-full border-4 border-[#E5C17B] bg-gradient-to-br from-[#2C3A47] to-[#0E1721] text-5xl font-black text-[#FFF4DC] shadow-2xl">
        {dial}
      </div>
      <div className="flex gap-3">
        <button type="button" onClick={() => setDial((d) => (d + 9) % 10)} className="h-12 w-20 rounded-xl bg-[#1C2F3E] text-xl font-bold text-[#F4EFE6]">−</button>
        <button type="button" onClick={check} className="h-12 px-6 rounded-xl bg-[#E5C17B] text-sm font-extrabold text-[#0B161E]">تأكيد القفل</button>
        <button type="button" onClick={() => setDial((d) => (d + 1) % 10)} className="h-12 w-20 rounded-xl bg-[#1C2F3E] text-xl font-bold text-[#F4EFE6]">+</button>
      </div>
    </div>
  );
};

// ================= #96 TRAFFIC DIRECTOR (INTERSECTION LIGHTS) =================
const TrafficDirectorGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, level: rawLevel = 1, onScoreChange, onFinish }) => {
  const level = Math.round(effStage(rawLevel));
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
    const VW = 540, VH = 700;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const df = diffFactor(difficulty, rawLevel);
    const fx = new JuiceFX();
    let vertGreen = true, score = 0, spawnT = 0.7, ended = false;
    const cars: Array<{ x: number; y: number; vert: boolean; sp: number }> = [];
    const toggle = () => { if (!ended) { soundEngine.unlock(); vertGreen = !vertGreen; soundEngine.clink(0.5); } };
    canvas.addEventListener('pointerdown', toggle);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      if (!ended) {
        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = Math.max(0.85, 1.55 / df.speed);
          const v = Math.random() > 0.5;
          cars.push(v ? { x: VW / 2, y: -28, vert: true, sp: 165 * df.speed } : { x: -28, y: VH / 2, vert: false, sp: 165 * df.speed });
        }
        for (let i = cars.length - 1; i >= 0; i--) {
          const c = cars[i];
          const nearCross = c.vert ? c.y > VH / 2 - 90 && c.y < VH / 2 - 58 : c.x > VW / 2 - 90 && c.x < VW / 2 - 58;
          const canGo = c.vert ? vertGreen : !vertGreen;
          if (!nearCross || canGo) { if (c.vert) c.y += c.sp * dt; else c.x += c.sp * dt; }
          if (c.y > VH + 40 || c.x > VW + 40) {
            score += 40; onScoreRef.current(score); cars.splice(i, 1);
            if (score >= 360 + level * 80) { ended = true; soundEngine.levelUp(); onFinishRef.current({ won: true, score, subtitle: 'أدرت المرور بنجاح!' }); }
          }
        }
        for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
          if (cars[i].vert !== cars[j].vert && Math.hypot(cars[i].x - cars[j].x, cars[i].y - cars[j].y) < 34) {
            ended = true; fx.kickShake(14); soundEngine.explosion(0.8); onFinishRef.current({ won: false, score, subtitle: 'وقع حادث عند التقاطع!' });
          }
        }
        fx.step(dt);
      }
      drawArenaFrame(ctx, vp, VW, VH);
      ctx.fillStyle = '#14532D'; ctx.fillRect(0, 0, VW, VH);
      ctx.fillStyle = getSurfacePattern(ctx, 'asphalt') ?? '#1E2530';
      ctx.fillRect(VW / 2 - 54, 0, 108, VH); ctx.fillRect(0, VH / 2 - 54, VW, 108);
      ctx.fillStyle = vertGreen ? '#34D399' : '#EF4444'; ctx.beginPath(); ctx.arc(VW / 2 - 72, VH / 2 - 72, 14, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = !vertGreen ? '#34D399' : '#EF4444'; ctx.beginPath(); ctx.arc(VW / 2 + 72, VH / 2 + 72, 14, 0, Math.PI * 2); ctx.fill();
      for (const c of cars) { ctx.fillStyle = c.vert ? '#38BDF8' : '#E5C17B'; ctx.beginPath(); ctx.roundRect(c.x - (c.vert ? 16 : 24), c.y - (c.vert ? 24 : 16), c.vert ? 32 : 48, c.vert ? 48 : 32, 8); ctx.fill(); }
      fx.render(ctx); ctx.restore(); raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', toggle); };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#14532D]" />;
};

// ================= #97 ALCHEMY MATCH (GLOWING VIAL COMBOS) =================
const AlchemyMatchGame: React.FC<GameRuntimeProps> = ({ resetSignal, level: rawLevel = 1, onScoreChange, onFinish }) => {
  const level = Math.round(effStage(rawLevel));
  const colors = ['#EF4444', '#38BDF8', '#34D399', '#E5C17B'];
  const [grid, setGrid] = useState<number[]>(() => Array.from({ length: 16 }, () => Math.floor(Math.random() * 4)));
  const [score, setScore] = useState(0);
  const [moves, setMoves] = useState(12);
  const [done, setDone] = useState(false);

  useEffect(() => {
    setGrid(Array.from({ length: 16 }, () => Math.floor(Math.random() * 4)));
    setScore(0); setMoves(Math.max(8, 13 - Math.floor(level / 2))); setDone(false);
  }, [resetSignal, rawLevel]);

  const pop = (i: number) => {
    if (done) return;
    soundEngine.unlock();
    const col = grid[i];
    const next = [...grid];
    let matched = 0;
    [i, i - 1, i + 1, i - 4, i + 4].forEach((k) => {
      if (k >= 0 && k < 16 && next[k] === col) { next[k] = Math.floor(Math.random() * 4); matched++; }
    });
    const add = matched * 35;
    const ns = score + add; setScore(ns); onScoreChange(ns); setGrid(next);
    const nm = moves - 1; setMoves(nm);
    soundEngine.catchBall(2, matched + 2);
    if (ns >= 320 + level * 60) { setDone(true); soundEngine.levelUp(); onFinish({ won: true, score: ns, subtitle: 'اكتمل التفاعل الذهبي!' }); }
    else if (nm <= 0) { setDone(true); onFinish({ won: false, score: ns, subtitle: 'نفدت الحركات!' }); }
  };

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-4 bg-[#0D1322] p-4">
      <div className="text-sm font-extrabold text-[#E5C17B]">الحركات: {moves} · الهدف: {320 + level * 60}</div>
      <div className="grid grid-cols-4 gap-3">
        {grid.map((c, i) => (
          <button key={i} type="button" onClick={() => pop(i)} className="h-16 w-16 rounded-2xl border border-white/25 shadow-lg active:scale-90" style={{ background: `radial-gradient(circle at 30% 25%, #FFFFFF, ${colors[c]} 55%, ${colors[c]})` }} />
        ))}
      </div>
    </div>
  );
};

// ================= #98 SHEEP HERDER (STEER FLOCK INTO PEN) =================
const SheepHerderGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, level: rawLevel = 1, onScoreChange, onFinish }) => {
  const level = Math.round(effStage(rawLevel));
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
    const VW = 540, VH = 700;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const fx = new JuiceFX();
    let dog = { x: VW / 2, y: VH - 140 }, score = 0, ended = false;
    const sheep = Array.from({ length: 4 + Math.min(4, level) }, (_, i) => ({ x: 100 + i * 50, y: 360 + (i % 2) * 50, penned: false }));
    const toArena = (x: number, y: number) => { const r = canvas.getBoundingClientRect(); return { x: (x - r.left - vp.ox) / vp.scale, y: (y - r.top - vp.oy) / vp.scale }; };
    const move = (e: PointerEvent) => { const p = toArena(e.clientX, e.clientY); dog = { x: p.x, y: p.y }; };
    const onDownMove = (e: PointerEvent) => { soundEngine.unlock(); move(e); };
    canvas.addEventListener('pointerdown', onDownMove);
    window.addEventListener('pointermove', move);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      if (!ended) {
        for (const s of sheep) {
          if (s.penned) continue;
          const dx = s.x - dog.x, dy = s.y - dog.y, d = Math.hypot(dx, dy);
          if (d < 110 && d > 1) { s.x = Math.max(36, Math.min(VW - 36, s.x + (dx / d) * 190 * dt)); s.y = Math.max(36, Math.min(VH - 36, s.y + (dy / d) * 190 * dt)); }
          if (s.y < 140 && Math.abs(s.x - VW / 2) < 120) {
            s.penned = true; score += 100; onScoreRef.current(score); soundEngine.catchBall(2, 6);
            if (sheep.every((sh) => sh.penned)) { ended = true; soundEngine.levelUp(); onFinishRef.current({ won: true, score, subtitle: 'أدخلت كامل القطيع إلى الحظيرة!' }); }
          }
        }
        fx.step(dt);
      }
      drawArenaFrame(ctx, vp, VW, VH);
      ctx.fillStyle = getSurfacePattern(ctx, 'grass') ?? '#1E5F34'; ctx.fillRect(0, 0, VW, VH);
      ctx.fillStyle = 'rgba(229,193,123,0.28)'; ctx.fillRect(VW / 2 - 120, 26, 240, 120);
      ctx.strokeStyle = '#78350F'; ctx.lineWidth = 6; ctx.strokeRect(VW / 2 - 120, 26, 240, 120);
      for (const s of sheep) drawGlossySphere(ctx, s.x, s.y, 18, s.penned ? '#34D399' : '#F8FAFC');
      drawGlossySphere(ctx, dog.x, dog.y, 18, '#B45309', { number: '🐕' });
      fx.render(ctx); ctx.restore(); raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onDownMove); window.removeEventListener('pointermove', move); };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#1E5F34]" />;
};

// ================= #99 SOLAR BALANCE (SEESAW BEAM EQUILIBRIUM) =================
const SolarBalanceGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, level: rawLevel = 1, onScoreChange, onFinish }) => {
  const level = Math.round(effStage(rawLevel));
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
    const VW = 540, VH = 700;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const df = diffFactor(difficulty, rawLevel);
    const fx = new JuiceFX();
    let tilt = 0, bx = 0, bvx = 0, score = 0, timer = 18 + level * 2, ended = false;
    const toArena = (x: number, y: number) => { const r = canvas.getBoundingClientRect(); return { x: (x - r.left - vp.ox) / vp.scale, y: (y - r.top - vp.oy) / vp.scale }; };
    const steer = (e: PointerEvent) => { tilt = Math.max(-0.42, Math.min(0.42, (toArena(e.clientX, e.clientY).x - VW / 2) / 360)); };
    const onDownSolar = (e: PointerEvent) => { soundEngine.unlock(); steer(e); };
    canvas.addEventListener('pointerdown', onDownSolar);
    window.addEventListener('pointermove', steer);

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      if (!ended) {
        timer -= dt; score += Math.round(dt * 40); onScoreRef.current(score);
        bvx += (Math.sin(tilt) * 440 + (Math.random() - 0.5) * 180 * df.speed) * dt;
        bx += bvx * dt;
        if (Math.abs(bx) > 175) { ended = true; fx.kickShake(14); soundEngine.explosion(0.7); onFinishRef.current({ won: false, score, subtitle: 'سقطت الكرة الذهبية!' }); }
        if (timer <= 0) { ended = true; soundEngine.levelUp(); onFinishRef.current({ won: true, score, subtitle: 'حافظت على التوازن ببراعة!' }); }
        fx.step(dt);
      }
      drawArenaFrame(ctx, vp, VW, VH);
      ctx.fillStyle = '#090F1D'; ctx.fillRect(0, 0, VW, VH);
      ctx.save(); ctx.translate(VW / 2, VH / 2 + 40); ctx.rotate(tilt);
      ctx.fillStyle = '#E5C17B'; ctx.fillRect(-190, -10, 380, 20);
      drawBloomOrb(ctx, bx, -30, 36, '#FDE047', 0.5);
      drawGlossySphere(ctx, bx, -30, 20, '#FDE047');
      ctx.restore();
      ctx.fillStyle = '#FFF4DC'; ctx.font = '800 18px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.fillText(`وازن الكرة الذهبية · ⏱ ${Math.max(0, timer).toFixed(0)}ث`, VW / 2, 74);
      fx.render(ctx); ctx.restore(); raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); canvas.removeEventListener('pointerdown', onDownSolar); window.removeEventListener('pointermove', steer); };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#090F1D]" />;
};

// ================= #100 GRAND MASTER CHESS (ONE-MOVE CHECKMATE PUZZLES) =================
const GrandMasterChessGame: React.FC<GameRuntimeProps> = ({ resetSignal, level: rawLevel = 1, onScoreChange, onFinish }) => {
  const level = Math.round(effStage(rawLevel));
  const puzzles = [
    { q: 'انقر المربع لإعطاء كش ملك بالرخ (♜)!', winIdx: 0, board: ['·', '·', '♚', '·', '·', '·', '·', '·', '·', '·', '♔', '·', '♜', '·', '·', '·'] },
    { q: 'أين تتحرك الوزير (♛) لإعطاء كش ملك محمي؟', winIdx: 5, board: ['·', '♚', '·', '·', '·', '·', '·', '·', '·', '♔', '·', '·', '·', '·', '·', '♛'] },
    { q: 'ضع الوزير (♛) في المربع القاضي لحصار الملك!', winIdx: 5, board: ['♚', '·', '·', '·', '·', '·', '·', '·', '·', '♔', '·', '·', '·', '·', '·', '♛'] },
    { q: 'حرّك الرخ (♜) لتنفيذ كش ملك على الحافة!', winIdx: 15, board: ['·', '·', '·', '·', '·', '♔', '·', '♚', '·', '·', '·', '·', '·', '·', '♜', '·'] },
    { q: 'اضرب الصف الأخير بالرخ (♜) لإسقاط الملك!', winIdx: 12, board: ['♜', '·', '·', '·', '·', '·', '♔', '·', '·', '·', '·', '·', '·', '·', '♚', '·'] },
    { q: 'انقل الوزير (♛) أمام الملك مباشرة لكش ملك!', winIdx: 9, board: ['·', '·', '·', '♛', '·', '·', '·', '·', '♚', '·', '♔', '·', '·', '·', '·', '·'] },
    { q: 'أنهِ المباراة بالوزير (♛) في صف الزاوية!', winIdx: 6, board: ['·', '·', '·', '♚', '·', '·', '·', '·', '·', '♛', '♔', '·', '·', '·', '·', '·'] },
    { q: 'اختر مربع الكش ملك المحمي بالوزير (♛)!', winIdx: 6, board: ['·', '·', '♚', '·', '·', '·', '·', '·', '·', '·', '♔', '·', '♛', '·', '·', '·'] },
    { q: 'اقفل كل منافذ الهروب بالرخ (♜)!', winIdx: 12, board: ['·', '·', '·', '·', '♚', '·', '♔', '·', '·', '·', '·', '·', '·', '♜', '·', '·'] },
    { q: 'أنهِ المباراة بكش ملك بالوزير (♛) في الزاوية!', winIdx: 11, board: ['·', '·', '·', '·', '·', '·', '♔', '·', '♛', '·', '·', '·', '·', '·', '·', '♚'] },
  ];
  const p = puzzles[(Math.max(1, Math.round(rawLevel)) - 1) % puzzles.length];
  const [done, setDone] = useState(false);
  const [msg, setMsg] = useState(p.q);

  useEffect(() => { setDone(false); setMsg(p.q); }, [resetSignal, rawLevel, p.q]);

  const tap = (i: number) => {
    if (done) return;
    soundEngine.unlock();
    if (i === p.winIdx) {
      const pts = 250 + level * 50; onScoreChange(pts); setDone(true); setMsg('كش ملك رائع!'); soundEngine.levelUp();
      onFinish({ won: true, score: pts, subtitle: 'أحسنت! حلّيت اللغز الملكي رقم 100!' });
    } else {
      setMsg('ليست النقلة القاضية، حاول مجدداً!'); soundEngine.tick(false);
    }
  };

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-5 bg-[#0C141E] p-4">
      <div className="text-center text-sm font-extrabold text-[#E5C17B]">{msg}</div>
      <div className="grid grid-cols-4 overflow-hidden rounded-2xl border-4 border-[#E5C17B] shadow-2xl">
        {p.board.map((cell, i) => {
          const dark = (Math.floor(i / 4) + i) % 2 === 1;
          return (
            <button key={i} type="button" onClick={() => tap(i)} className={`flex h-16 w-16 items-center justify-center text-3xl font-bold active:scale-95 ${dark ? 'bg-[#1E3A5F] text-[#F4EFE6]' : 'bg-[#F4EFE6] text-[#0B161E]'}`}>
              {cell === '·' ? '' : cell}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const ApexStrategyPack: React.FC<GameRuntimeProps> = (props) => {
  switch (props.game.engine) {
    case 'safeCracker': return <SafeCrackerGame {...props} />;
    case 'trafficDirector': return <TrafficDirectorGame {...props} />;
    case 'alchemyMatch': return <AlchemyMatchGame {...props} />;
    case 'solarBalance': return <SolarBalanceGame {...props} />;
    case 'grandMasterChess':
    default: return <GrandMasterChessGame {...props} />;
  }
};
