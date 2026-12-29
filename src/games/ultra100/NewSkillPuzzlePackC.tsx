import React, { useEffect, useRef, useState } from 'react';
import {
  JuiceFX,
  drawArenaFrame,
  drawBloomOrb,
  drawGlossySphere,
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
// #93 — كرة اليد الصاروخية (handballBlitz)
// =========================================================================
const HandballBlitzGame: React.FC<GameRuntimeProps> = ({ game, resetSignal, difficulty, level = 1, onScoreChange, onFinish }) => {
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

    let shotsLeft = 10, goals = 0, target = Math.min(8, 4 + Math.floor(bp.level / 75)), score = 0;
    let ball = { x: VW * 0.5, y: 615, vx: 0, vy: 0, active: false };
    let def1X = 180, def2X = 360, keeperX = VW * 0.5, time = 0, ended = false;

    const shoot = (tx: number, ty: number) => {
      if (ended || ball.active || shotsLeft <= 0 || ty > 460) return;
      soundEngine.unlock();
      shotsLeft--;
      const ang = Math.atan2(ty - 615, tx - VW * 0.5);
      ball = { x: VW * 0.5, y: 615, vx: Math.cos(ang) * 700, vy: Math.sin(ang) * 700, active: true };
      soundEngine.bowRelease();
    };
    const onDown = (e: PointerEvent) => { const p = getPt(canvas, e.clientX, e.clientY); shoot(p.x, p.y); };
    canvas.addEventListener('pointerdown', onDown);

    let raf = 0, last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      time += dt;
      if (!ended) {
        const sp = bp.speedMult;
        def1X = 175 + Math.sin(time * 2.1 * sp) * 85;
        def2X = 365 - Math.sin(time * 1.9 * sp) * 85;
        keeperX = VW * 0.5 + Math.cos(time * 2.8 * sp) * 110;
        if (ball.active) {
          ball.x += ball.vx * dt; ball.y += ball.vy * dt;
          if (Math.abs(ball.y - 365) < 20 && (Math.abs(ball.x - def1X) < 34 || Math.abs(ball.x - def2X) < 34)) {
            ball.active = false; fx.kickShake(6); fx.text(ball.x, 340, 'اعترضها المدافع!', '#FCA5A5', 18); soundEngine.kickThud();
          } else if (ball.y <= 210) {
            ball.active = false;
            if (ball.x > 96 && ball.x < VW - 96 && Math.abs(ball.x - keeperX) > 42) {
              const corner = ball.x < 165 || ball.x > VW - 165;
              goals++; score += corner ? 150 : 100; scRef.current(score);
              fx.burst(ball.x, 200, '#FACC15', 22, 240, 80);
              fx.text(ball.x, 250, corner ? 'زاوية قاتلة! +150' : 'هدف! +100', '#34D399', 22);
              soundEngine.netSwish();
            } else {
              fx.text(ball.x, 250, 'تصدى لها الحارس!', '#FCA5A5', 20); soundEngine.kickThud();
            }
          }
          if (!ball.active && shotsLeft === 0) {
            ended = true;
            const won = goals >= target;
            if (won) soundEngine.levelUp(); else soundEngine.gameOver();
            finRef.current({ won, score, subtitle: `سجلت ${goals} من 10 رميات (الهدف ${target})` });
          }
        }
      }

      fx.step(dt);
      const shk = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shk.x, shk.y);
      drawStageBackdrop(ctx, VW, VH, bp, time, { stars: false });
      ctx.fillStyle = '#1E3A8A'; ctx.fillRect(10, 180, VW - 20, VH - 190);
      // 6m arc
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(VW * 0.5, 195, 185, 0.1, Math.PI - 0.1); ctx.stroke();
      // Goal
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 8; ctx.strokeRect(92, 130, VW - 184, 72);
      // Corner target indicators
      drawBloomOrb(ctx, 132, 166, 26, '#FACC15', 0.48);
      drawBloomOrb(ctx, VW - 132, 166, 26, '#FACC15', 0.48);

      drawGlossySphere(ctx, keeperX, 198, 22, '#F97316');
      drawGlossySphere(ctx, def1X, 365, 22, '#EF4444');
      drawGlossySphere(ctx, def2X, 365, 22, '#EF4444');
      drawGlossySphere(ctx, ball.active ? ball.x : VW * 0.5, ball.active ? ball.y : 615, 18, '#FACC15');

      fx.render(ctx);
      drawStageBadge(ctx, VW * 0.5, 34, bp);
      ctx.font = '800 14px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#F4EFE6';
      ctx.fillText(`انقر نحو المرمى للتسديد · الأهداف: ${goals}/${target} · رميات: ${shotsLeft}`, VW * 0.5, VH - 28);
      ctx.restore();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); canvas.removeEventListener('pointerdown', onDown); };
  }, [resetSignal, difficulty, level, game.id]);

  return <div className="relative h-full w-full overflow-hidden"><canvas ref={ref} className="block h-full w-full touch-none" /></div>;
};

// =========================================================================
// #99 — رماية الأطباق الهوائية (skeetClayShoot)
// =========================================================================
const SkeetClayShootGame: React.FC<GameRuntimeProps> = ({ game, resetSignal, difficulty, level = 1, onScoreChange, onFinish }) => {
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

    type Clay = { x: number; y: number; vx: number; vy: number; r: number; gold: boolean };
    const clays: Clay[] = [];
    let score = 0, hits = 0, missed = 0, spawned = 0;
    const total = Math.max(10, Math.min(24, bp.targetCount));
    let spawnT = 0.6, time = 0, ended = false;

    const onDown = (e: PointerEvent) => {
      if (ended) return; soundEngine.unlock();
      const p = getPt(canvas, e.clientX, e.clientY);
      fx.ring(p.x, p.y, 38, '#FFFFFF');
      let hit = false;
      for (let i = clays.length - 1; i >= 0; i--) {
        const c = clays[i];
        if (Math.hypot(c.x - p.x, c.y - p.y) <= c.r + 28) {
          hit = true; hits++;
          const pts = c.gold ? 80 : 35; score += pts; scRef.current(score);
          fx.burst(c.x, c.y, c.gold ? '#FACC15' : '#FB923C', 18, 220, 140);
          fx.text(c.x, c.y - 10, c.gold ? 'ذهبي! +80' : '+35', '#FDE047', 20);
          clays.splice(i, 1); soundEngine.pinCrash();
        }
      }
      if (!hit) soundEngine.bowRelease();
    };
    canvas.addEventListener('pointerdown', onDown);

    let raf = 0, last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      time += dt;
      if (!ended) {
        spawnT -= dt;
        if (spawnT <= 0 && spawned < total) {
          spawned++;
          const fromL = spawned % 2 === 1;
          const isGold = bp.isBonus || spawned % 5 === 0;
          clays.push({
            x: fromL ? -18 : VW + 18,
            y: 440 + Math.random() * 110,
            vx: (fromL ? 1 : -1) * (200 + Math.random() * 85) * Math.min(1.5, bp.speedMult * 0.85) + bp.wind * 30,
            vy: -310 - Math.random() * 75,
            r: isGold ? 18 : 22,
            gold: isGold,
          });
          spawnT = Math.max(0.6, 1.15 / Math.min(1.5, bp.speedMult));
        }
        for (let i = clays.length - 1; i >= 0; i--) {
          const c = clays[i];
          c.vy += 260 * bp.gravityScale * dt;
          c.x += c.vx * dt; c.y += c.vy * dt;
          if (c.y > VH + 30 || c.x < -60 || c.x > VW + 60) { missed++; clays.splice(i, 1); }
        }
        if (spawned >= total && clays.length === 0) {
          ended = true;
          const won = hits >= Math.ceil(total * 0.55);
          if (won) soundEngine.levelUp(); else soundEngine.gameOver();
          finRef.current({ won, score, subtitle: `أصبت ${hits} من ${total} طبقاً (${missed} فائت)` });
        }
      }

      fx.step(dt);
      drawArenaFrame(ctx, vp, VW, VH);
      drawStageBackdrop(ctx, VW, VH, bp, time, { stars: false });
      // Horizon hills
      ctx.fillStyle = '#064E3B'; ctx.beginPath(); ctx.moveTo(0, VH); ctx.lineTo(0, 560); ctx.quadraticCurveTo(VW * 0.5, 495, VW, 560); ctx.lineTo(VW, VH); ctx.closePath(); ctx.fill();
      for (const c of clays) {
        drawBloomOrb(ctx, c.x, c.y, 26, c.gold ? '#FACC15' : '#FB923C', 0.45);
        ctx.fillStyle = c.gold ? '#FACC15' : '#F97316';
        ctx.beginPath(); ctx.ellipse(c.x, c.y, c.r, c.r * 0.48, c.vx * 0.001, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#FFF'; ctx.lineWidth = 2; ctx.stroke();
      }
      fx.render(ctx);
      drawStageBadge(ctx, VW * 0.5, 34, bp);
      ctx.font = '800 14px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#F4EFE6';
      ctx.fillText(`أصبت: ${hits}/${total} · فائت: ${missed}`, VW * 0.5, VH - 28);
      ctx.restore();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); canvas.removeEventListener('pointerdown', onDown); };
  }, [resetSignal, difficulty, level, game.id]);

  return <div className="relative h-full w-full overflow-hidden"><canvas ref={ref} className="block h-full w-full touch-none" /></div>;
};

// =========================================================================
// #77 — مصفوفة الفخاخ (1–2) (hexTerritoryDuel)
// =========================================================================
const HexTerritoryDuelGame: React.FC<GameRuntimeProps> = ({ game, resetSignal, level = 1, onScoreChange, onFinish }) => {
  const [mode, setMode] = useState<'ai' | '2p'>('ai');
  const [board, setBoard] = useState<number[]>([]);
  const [turn, setTurn] = useState<1 | 2>(1);
  const [done, setDone] = useState(false);

  const bp = getStageBlueprint(game.id, level);
  const size = 5;

  const initBoard = () => {
    const rng = createStageRng(bp.seed);
    const b = Array(size * size).fill(0);
    // Stage-unique blocked trap cells (-1)
    const blockCount = Math.min(4, 1 + (bp.patternId % 3));
    for (let k = 0; k < blockCount; k++) {
      const idx = 2 + Math.floor(rng() * (size * size - 4));
      if (idx !== 0 && idx !== size * size - 1) b[idx] = -1;
    }
    b[0] = 1; b[size * size - 1] = 2;
    return b;
  };

  useEffect(() => {
    setBoard(initBoard()); setTurn(1); setDone(false); onScoreChange(0);
  }, [resetSignal, mode, level, game.id]);

  const count = (b: number[], p: number) => b.filter((v) => v === p).length;
  const finishIfFull = (b: number[]) => {
    const empty = b.filter((v) => v === 0).length;
    if (empty === 0) {
      setDone(true);
      const c1 = count(b, 1), c2 = count(b, 2);
      onScoreChange(c1);
      const won = c1 >= c2;
      if (won) soundEngine.levelUp(); else soundEngine.gameOver();
      onFinish({ won, score: c1 * 20, subtitle: `أنت ${c1} مربع — الخصم ${c2} مربع` });
      return true;
    }
    return false;
  };

  const applyMove = (b: number[], idx: number, p: 1 | 2) => {
    const nb = [...b]; nb[idx] = p;
    const r = Math.floor(idx / size), c = idx % size;
    // Capture orthogonal neighbors of opponent!
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const nr = r + dr, nc = c + dc;
      if (nr >= 0 && nr < size && nc >= 0 && nc < size) {
        const ni = nr * size + nc;
        if (nb[ni] === (p === 1 ? 2 : 1)) nb[ni] = p;
      }
    }
    return nb;
  };

  const clickCell = (idx: number) => {
    if (done || board[idx] !== 0) return;
    soundEngine.unlock();
    const nb = applyMove(board, idx, turn);
    soundEngine.tile(idx);
    setBoard(nb);
    onScoreChange(count(nb, 1));
    if (finishIfFull(nb)) return;

    if (mode === 'ai' && turn === 1) {
      setTurn(2);
      window.setTimeout(() => {
        const empties = nb.map((v, i) => (v === 0 ? i : -1)).filter((i) => i >= 0);
        if (!empties.length) return;
        let best = empties[0], bestGain = -1;
        for (const e of empties) {
          const sim = applyMove(nb, e, 2);
          const g = count(sim, 2);
          if (g > bestGain) { bestGain = g; best = e; }
        }
        const nb2 = applyMove(nb, best, 2);
        soundEngine.woodTap();
        setBoard(nb2);
        onScoreChange(count(nb2, 1));
        if (!finishIfFull(nb2)) setTurn(1);
      }, 280);
    } else {
      setTurn(turn === 1 ? 2 : 1);
    }
  };

  const c1 = count(board, 1), c2 = count(board, 2);
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-4" style={{ background: `linear-gradient(180deg, ${bp.palette.bgTop}, ${bp.palette.bgBot})` }}>
      <div className="flex gap-2">
        <button type="button" onClick={() => setMode('ai')} className={`rounded-xl px-4 py-1.5 text-xs font-extrabold ${mode === 'ai' ? 'bg-[#E5C17B] text-[#0B161E]' : 'bg-white/10 text-white'}`}>ضد الجهاز</button>
        <button type="button" onClick={() => setMode('2p')} className={`rounded-xl px-4 py-1.5 text-xs font-extrabold ${mode === '2p' ? 'bg-[#38BDF8] text-[#0B161E]' : 'bg-white/10 text-white'}`}>لاعبين (2P)</button>
      </div>
      <div className="text-xs font-extrabold text-[#FDE68A]">م{bp.level} · {bp.modifierLabel} · دور {turn === 1 ? 'الأزرق' : 'الأحمر'}</div>
      <div className="flex items-center gap-6 text-sm font-extrabold">
        <span className="text-[#38BDF8]">الأزرق: {c1}</span>
        <span className="text-[#FB7185]">الأحمر: {c2}</span>
      </div>
      <div className="grid grid-cols-5 gap-2 rounded-2xl border border-[#E5C17B]/35 bg-[#081219]/75 p-3">
        {board.map((v, i) => (
          <button key={i} type="button" onClick={() => clickCell(i)}
            className={`h-12 w-12 rounded-xl border text-lg font-extrabold transition-transform active:scale-95 sm:h-14 sm:w-14 ${
              v === 1 ? 'border-[#7DD3FC] bg-[#0284C7] text-white' :
              v === 2 ? 'border-[#FDA4AF] bg-[#E11D48] text-white' :
              v === -1 ? 'cursor-not-allowed border-white/10 bg-black/70 text-white/30' :
              'border-white/15 bg-white/10 hover:bg-white/20'
            }`}
          >
            {v === -1 ? '✕' : v === 1 ? '◆' : v === 2 ? '▲' : ''}
          </button>
        ))}
      </div>
      <div className="text-[11px] text-white/70">اختر مربعاً فارغاً للاستحواذ على المربعات المجاورة للخصم!</div>
    </div>
  );
};

// =========================================================================
// #95 — مختبر الكتل المغناطيسية (magnetBlocks)
// =========================================================================
const MagnetBlocksGame: React.FC<GameRuntimeProps> = ({ game, resetSignal, level = 1, onScoreChange, onFinish }) => {
  const bp = getStageBlueprint(game.id, level);
  const [cube, setCube] = useState(1); // 0..4 column
  const [row, setRow] = useState(1); // 0..4 row
  const [target, setTarget] = useState({ r: 3, c: 3 });
  const [polarity, setPolarity] = useState<'N' | 'S'>('N');
  const [moves, setMoves] = useState(0);
  const [maxMoves, setMaxMoves] = useState(10);

  useEffect(() => {
    const rng = createStageRng(bp.seed);
    setCube(1); setRow(1);
    setTarget({ r: 2 + Math.floor(rng() * 3), c: 2 + Math.floor(rng() * 3) });
    setPolarity('N'); setMoves(0);
    setMaxMoves(8 + (bp.patternId % 5));
    onScoreChange(0);
  }, [resetSignal, level, game.id]);

  const pulse = (axis: 'top' | 'bot' | 'left' | 'right', magPol: 'N' | 'S') => {
    soundEngine.unlock();
    const attract = magPol !== polarity;
    const step = attract ? 1 : -1;
    let nr = row, nc = cube;
    if (axis === 'top') nr -= step;
    if (axis === 'bot') nr += step;
    if (axis === 'left') nc -= step;
    if (axis === 'right') nc += step;
    nr = Math.max(0, Math.min(4, nr)); nc = Math.max(0, Math.min(4, nc));
    setRow(nr); setCube(nc);
    const nm = moves + 1; setMoves(nm);
    soundEngine.clink(0.7);
    if (nr === target.r && nc === target.c) {
      const sc = Math.max(100, (maxMoves - nm + 1) * 50);
      onScoreChange(sc); soundEngine.levelUp();
      onFinish({ won: true, score: sc, subtitle: `قفل مغناطيسي ناجح في ${nm} حركات!` });
    } else if (nm >= maxMoves) {
      soundEngine.gameOver();
      onFinish({ won: false, score: 0, subtitle: `انتهت الحركات (${maxMoves})` });
    }
  };

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-4" style={{ background: `linear-gradient(180deg, ${bp.palette.bgTop}, ${bp.palette.bgBot})` }}>
      <div className="text-xs font-extrabold text-[#FDE68A]">م{bp.level} · {bp.modifierLabel} · حركات: {moves}/{maxMoves}</div>
      <div className="flex items-center gap-2">
        <span className="text-xs text-white/80">قطبية المكعب:</span>
        <button type="button" onClick={() => setPolarity((p) => (p === 'N' ? 'S' : 'N'))}
          className={`rounded-xl px-4 py-1 text-xs font-extrabold ${polarity === 'N' ? 'bg-red-500 text-white' : 'bg-sky-500 text-white'}`}>
          {polarity === 'N' ? 'شمالي (N) — اضغط للقلب' : 'جنوبي (S) — اضغط للقلب'}
        </button>
      </div>
      <div className="grid grid-cols-5 gap-1.5 rounded-2xl border border-[#E5C17B]/35 bg-[#081219]/80 p-3">
        {Array.from({ length: 25 }, (_, i) => {
          const r = Math.floor(i / 5), c = i % 5;
          const isCube = r === row && c === cube;
          const isTarget = r === target.r && c === target.c;
          return (
            <div key={i} className={`flex h-11 w-11 items-center justify-center rounded-xl border text-lg font-extrabold sm:h-13 sm:w-13 ${
              isCube ? (polarity === 'N' ? 'border-red-300 bg-red-600 text-white' : 'border-sky-300 bg-sky-600 text-white') :
              isTarget ? 'border-emerald-300 bg-emerald-600/35 text-emerald-300' : 'border-white/10 bg-white/5'
            }`}>
              {isCube ? polarity : isTarget ? '★' : ''}
            </div>
          );
        })}
      </div>
      <div className="grid grid-cols-2 gap-2 text-xs font-extrabold">
        <button type="button" onClick={() => pulse('top', 'S')} className="rounded-xl bg-sky-500/80 px-4 py-2 text-white">↑ مغناطيس علوي (S)</button>
        <button type="button" onClick={() => pulse('bot', 'N')} className="rounded-xl bg-red-500/80 px-4 py-2 text-white">↓ مغناطيس سفلي (N)</button>
        <button type="button" onClick={() => pulse('left', 'S')} className="rounded-xl bg-sky-500/80 px-4 py-2 text-white">← مغناطيس يسار (S)</button>
        <button type="button" onClick={() => pulse('right', 'N')} className="rounded-xl bg-red-500/80 px-4 py-2 text-white">→ مغناطيس يمين (N)</button>
      </div>
    </div>
  );
};

// =========================================================================
// #96 — قاطع الحبال الفيزيائي (ropeCutGold)
// =========================================================================
const RopeCutGoldGame: React.FC<GameRuntimeProps> = ({ game, resetSignal, level = 1, onScoreChange, onFinish }) => {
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

    const anchor = { x: VW * 0.5 + (rng() - 0.5) * 90, y: 120 };
    const chest = { x: VW * 0.5 + (rng() - 0.5) * 140, y: VH - 108 };
    const ropeLen = 215 + rng() * 35;
    let ang = 0.75, angV = 0, cut = false;
    let orb = { x: anchor.x, y: anchor.y + ropeLen, vx: 0, vy: 0, r: 22 };
    let time = 0, ended = false;

    const cutRope = () => {
      if (ended || cut) return; soundEngine.unlock();
      cut = true;
      orb.vx = Math.cos(ang) * angV * ropeLen;
      orb.vy = -Math.sin(ang) * angV * ropeLen;
      fx.burst(anchor.x, anchor.y + 45, '#FACC15', 14, 150, 80);
      soundEngine.bowRelease();
    };
    const onDown = () => cutRope();
    canvas.addEventListener('pointerdown', onDown);

    let raf = 0, last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000); last = now;
      time += dt;
      if (!ended) {
        if (!cut) {
          const grav = 14.5 * bp.gravityScale;
          angV += -grav * Math.sin(ang) * dt * (0.95 + bp.speedMult * 0.1);
          ang += angV * dt;
          orb.x = anchor.x + Math.sin(ang) * ropeLen;
          orb.y = anchor.y + Math.cos(ang) * ropeLen;
        } else {
          orb.vy += 490 * bp.gravityScale * dt;
          orb.vx += bp.wind * 28 * dt;
          orb.x += orb.vx * dt; orb.y += orb.vy * dt;
          if (Math.hypot(orb.x - chest.x, orb.y - chest.y) < 58) {
            ended = true; scRef.current(150); soundEngine.levelUp();
            fx.burst(chest.x, chest.y, '#FACC15', 26, 240, 120);
            finRef.current({ won: true, score: 150, subtitle: 'إسقاط ذهبي مباشر داخل الصندوق!' });
          } else if (orb.y > VH + 30 || orb.x < -30 || orb.x > VW + 30) {
            ended = true; soundEngine.gameOver();
            finRef.current({ won: false, score: 0, subtitle: 'سقطت الجوهرة بجانب الصندوق!' });
          }
        }
      }

      fx.step(dt);
      drawArenaFrame(ctx, vp, VW, VH);
      drawStageBackdrop(ctx, VW, VH, bp, time, { grid: true });
      // Drop prediction dot
      if (!cut) {
        ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.setLineDash([6, 8]);
        ctx.beginPath(); ctx.moveTo(orb.x, orb.y); ctx.lineTo(orb.x, chest.y); ctx.stroke(); ctx.setLineDash([]);
        // Taut rope
        ctx.strokeStyle = '#F5C451'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(anchor.x, anchor.y); ctx.lineTo(orb.x, orb.y); ctx.stroke();
      }
      ctx.fillStyle = '#E5C17B'; ctx.beginPath(); ctx.arc(anchor.x, anchor.y, 12, 0, Math.PI * 2); ctx.fill();
      // Royal Chest
      drawBloomOrb(ctx, chest.x, chest.y, 58, '#FACC15', 0.35);
      ctx.fillStyle = '#92400E'; ctx.strokeStyle = '#FDE047'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect(chest.x - 46, chest.y - 26, 92, 52, 12); ctx.fill(); ctx.stroke();
      // Ruby orb
      drawBloomOrb(ctx, orb.x, orb.y, 32, '#EF4444', 0.55);
      drawGlossySphere(ctx, orb.x, orb.y, orb.r, '#EF4444');

      fx.render(ctx);
      drawStageBadge(ctx, VW * 0.5, 34, bp);
      ctx.font = '800 14px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#F4EFE6';
      ctx.fillText('انقر لقطع الحبل وإسقاط الجوهرة داخل الصندوق!', VW * 0.5, VH - 28);
      ctx.restore();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); canvas.removeEventListener('pointerdown', onDown); };
  }, [resetSignal, level, game.id]);

  return <div className="relative h-full w-full overflow-hidden"><canvas ref={ref} className="block h-full w-full touch-none" /></div>;
};

// =========================================================================
// #97 — سداسي الأرقام المتفجر (hexPulsePuzzle)
// =========================================================================
const HexPulsePuzzleGame: React.FC<GameRuntimeProps> = ({ game, resetSignal, level = 1, onScoreChange, onFinish }) => {
  const bp = getStageBlueprint(game.id, level);
  const COLORS = ['#EF4444', '#38BDF8', '#10B981', '#FACC15'];
  const [ring, setRing] = useState<number[]>([]);
  const [target, setTarget] = useState(0);
  const [blasts, setBlasts] = useState(0);
  const [goal, setGoal] = useState(5);

  const makeRing = (seed: number) => {
    const rng = createStageRng(seed);
    return Array.from({ length: 6 }, () => Math.floor(rng() * 4));
  };

  useEffect(() => {
    setRing(makeRing(bp.seed));
    setTarget(bp.patternId % 4);
    setBlasts(0);
    setGoal(4 + (bp.patternId % 4));
    onScoreChange(0);
  }, [resetSignal, level, game.id]);

  const paint = (i: number) => {
    soundEngine.unlock();
    const nr = [...ring];
    // Cycle clicked + neighbors mod 4 (chain reaction!)
    for (const k of [(i + 5) % 6, i, (i + 1) % 6]) nr[k] = (nr[k] + 1) % 4;
    soundEngine.tile(i);
    if (nr.every((v) => v === target)) {
      const nb = blasts + 1;
      setBlasts(nb);
      const sc = nb * 120; onScoreChange(sc);
      soundEngine.levelUp();
      if (nb >= goal) {
        onFinish({ won: true, score: sc, subtitle: `أكملت ${nb} انفجارات سداسية مثالية!` });
      } else {
        setTarget((t) => (t + 1) % 4);
        setRing(makeRing(bp.seed + nb * 97));
      }
    } else setRing(nr);
  };

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-4 p-4" style={{ background: `linear-gradient(180deg, ${bp.palette.bgTop}, ${bp.palette.bgBot})` }}>
      <div className="text-xs font-extrabold text-[#FDE68A]">م{bp.level} · {bp.modifierLabel} · الانفجارات: {blasts}/{goal}</div>
      <div className="flex items-center gap-2 text-xs font-bold text-white">
        <span>حوّل جميع الجواهر الـ6 إلى اللون:</span>
        <span className="h-5 w-5 rounded-full border-2 border-white" style={{ backgroundColor: COLORS[target] }} />
      </div>
      <div className="relative h-64 w-64">
        {ring.map((val, i) => {
          const a = (i / 6) * Math.PI * 2 - Math.PI * 0.5;
          const x = 128 + Math.cos(a) * 88 - 28;
          const y = 128 + Math.sin(a) * 88 - 28;
          return (
            <button key={i} type="button" onClick={() => paint(i)}
              style={{ left: x, top: y, backgroundColor: COLORS[val] }}
              className="absolute flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-white/80 text-xl font-extrabold text-white shadow-lg transition-transform active:scale-90"
            >
              {val + 1}
            </button>
          );
        })}
      </div>
      <div className="text-[11px] text-white/70">النقر يغيّر لون الجوهرة وجارتيها معاً لصناعة تفاعل متسلسل</div>
    </div>
  );
};

export const NewSkillPuzzlePackC: React.FC<GameRuntimeProps> = (props) => {
  switch (props.game.engine) {
    case 'handballBlitz': return <HandballBlitzGame {...props} />;
    case 'skeetClayShoot': return <SkeetClayShootGame {...props} />;
    case 'hexTerritoryDuel': return <HexTerritoryDuelGame {...props} />;
    case 'magnetBlocks': return <MagnetBlocksGame {...props} />;
    case 'ropeCutGold': return <RopeCutGoldGame {...props} />;
    case 'hexPulsePuzzle': return <HexPulsePuzzleGame {...props} />;
    default: return <HandballBlitzGame {...props} />;
  }
};
