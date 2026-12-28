import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Dices, RefreshCw, Users } from 'lucide-react';
import { soundEngine } from '../../game/sound';
import { GameRuntimeProps } from '../../hub/types';

// Small reusable 3D-shaded Dice face
const DiceBox: React.FC<{ value: number; rolling?: boolean; onClick?: () => void; disabled?: boolean; color?: string }> = ({
  value,
  rolling,
  onClick,
  disabled,
  color = '#E5C17B',
}) => {
  const pips: Record<number, number[][]> = {
    1: [[50, 50]],
    2: [[26, 26], [74, 74]],
    3: [[26, 26], [50, 50], [74, 74]],
    4: [[26, 26], [74, 26], [26, 74], [74, 74]],
    5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]],
    6: [[26, 24], [74, 24], [26, 50], [74, 50], [26, 76], [74, 76]],
  };
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`relative flex h-14 w-14 items-center justify-center rounded-2xl border-2 bg-gradient-to-br from-[#FFFDF7] to-[#E2D5BC] shadow-lg transition-transform active:scale-95 disabled:opacity-60 ${
        rolling ? 'animate-spin' : ''
      }`}
      style={{ borderColor: color }}
      aria-label="رمي النرد"
    >
      <svg viewBox="0 0 100 100" className="h-11 w-11">
        {(pips[value] || pips[1]).map(([cx, cy], i) => (
          <circle key={i} cx={cx} cy={cy} r="10.5" fill="#1E293B" />
        ))}
      </svg>
    </button>
  );
};

// ================= 56. ROYAL SNAKES & LADDERS (1P AI / 2–4 PLAYERS) =================
const SNAKES: Record<number, number> = { 98: 79, 95: 56, 87: 36, 62: 19, 54: 34, 16: 6 };
const LADDERS: Record<number, number> = { 4: 14, 9: 31, 21: 42, 28: 84, 51: 67, 72: 91 };
const SL_COLORS = ['#0EA5E9', '#E05A47', '#10B981', '#E5C17B'];
const SL_NAMES = ['الأزرق', 'الأحمر', 'الأخضر', 'الذهبي'];

function slCoord(cell: number): { x: number; y: number } {
  const idx = Math.max(0, Math.min(99, cell - 1));
  const rowFromBottom = Math.floor(idx / 10);
  const colInRow = idx % 10;
  const col = rowFromBottom % 2 === 0 ? colInRow : 9 - colInRow;
  const row = 9 - rowFromBottom;
  return { x: col * 10 + 5, y: row * 10 + 5 };
}

const SnakesLaddersGame: React.FC<GameRuntimeProps> = ({ resetSignal, onScoreChange, onFinish }) => {
  const [mode, setMode] = useState<'ai' | 2 | 3 | 4>('ai');
  const count = mode === 'ai' ? 2 : mode;
  const [positions, setPositions] = useState<number[]>([1, 1, 1, 1]);
  const [turn, setTurn] = useState(0);
  const [dice, setDice] = useState(6);
  const [rolling, setRolling] = useState(false);
  const [msg, setMsg] = useState('اضغط على النرد للبدء');
  const posRef = useRef<number[]>([1, 1, 1, 1]);
  const rollingRef = useRef(false);
  const timerRef = useRef<number | null>(null);

  const clearT = () => { if (timerRef.current) { window.clearTimeout(timerRef.current); timerRef.current = null; } };

  useEffect(() => {
    clearT();
    const initial = [1, 1, 1, 1];
    posRef.current = initial;
    rollingRef.current = false;
    setPositions(initial);
    setTurn(0);
    setDice(6);
    setRolling(false);
    setMsg(`دور ${SL_NAMES[0]} — ارمِ النرد!`);
    onScoreChange(1);
    return clearT;
  }, [resetSignal, mode, onScoreChange]);

  const rollForTurn = (forcedTurn?: number) => {
    const activeTurn = forcedTurn ?? turn;
    if (rollingRef.current) return;
    soundEngine.unlock();
    soundEngine.woodTap(1.2);
    rollingRef.current = true;
    setRolling(true);
    const val = 1 + Math.floor(Math.random() * 6);
    timerRef.current = window.setTimeout(() => {
      rollingRef.current = false;
      setRolling(false);
      setDice(val);

      const next = [...posRef.current];
      let pos = next[activeTurn] + val;
      if (pos > 100) {
        setMsg(`${SL_NAMES[activeTurn]} رمى ${val} (تحتاج رقماً دقيقاً لـ 100)`);
        pos = next[activeTurn];
      } else {
        soundEngine.tile(val);
        let extra = '';
        if (LADDERS[pos]) {
          const top = LADDERS[pos];
          extra = ` — صعد الدرج إلى ${top}! 🪜`;
          pos = top;
          soundEngine.levelUp();
        } else if (SNAKES[pos]) {
          const tail = SNAKES[pos];
          extra = ` — لدغته الحية إلى ${tail}! 🐍`;
          pos = tail;
          soundEngine.gameOver();
        }
        setMsg(`${SL_NAMES[activeTurn]} رمى ${val} ← خانة ${pos}${extra}`);
      }
      next[activeTurn] = pos;
      posRef.current = next;
      setPositions(next);
      onScoreChange(Math.max(...next.slice(0, count)));

      if (pos === 100) {
        soundEngine.levelUp();
        onFinish({ won: mode !== 'ai' || activeTurn === 0, score: 100, subtitle: `فاز ${SL_NAMES[activeTurn]} بالوصول إلى 100! 🏆` });
        return;
      }
      const nextTurn = (activeTurn + 1) % count;
      setTurn(nextTurn);
      if (mode === 'ai' && nextTurn === 1) {
        timerRef.current = window.setTimeout(() => rollForTurn(1), 850);
      }
    }, 420);
  };

  return (
    <div className="flex h-full w-full flex-col overflow-hidden">
      {/* Non-overlapping mode selector */}
      <div className="flex shrink-0 items-center justify-center border-b border-[#E5C17B]/15 bg-[#081219]/90 py-1.5">
        <div className="flex items-center gap-1 rounded-xl border border-[#E5C17B]/25 bg-[#0B161E] p-1">
          <button type="button" onClick={() => setMode('ai')} className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${mode === 'ai' ? 'bg-[#E5C17B] text-[#0B161E]' : 'text-[#F4EFE6]/70'}`}>ضد الجهاز</button>
          {([2, 3, 4] as const).map((n) => (
            <button key={n} type="button" onClick={() => setMode(n)} className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${mode === n ? 'bg-[#E5C17B] text-[#0B161E]' : 'text-[#F4EFE6]/70'}`}>{n} لاعب</button>
          ))}
        </div>
      </div>

      {/* Board area */}
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 overflow-y-auto px-3 py-2">
        <div className="relative aspect-square w-full max-w-[min(92vw,calc(100dvh-260px),460px)] overflow-hidden rounded-2xl border-4 border-[#8B5A2B] bg-[#F3E7C9] shadow-2xl">
          {/* 10x10 Wooden checkerboard tiles */}
          <div className="grid h-full w-full grid-cols-10 grid-rows-10" dir="ltr">
            {Array.from({ length: 100 }, (_, i) => {
              const r = Math.floor(i / 10);
              const c = i % 10;
              const rowFromBot = 9 - r;
              const num = rowFromBot * 10 + (rowFromBot % 2 === 0 ? c + 1 : 10 - c);
              const dark = (r + c) % 2 === 0;
              return (
                <div
                  key={i}
                  className={`flex items-start justify-start p-0.5 text-[9px] font-extrabold tabular-nums sm:text-[10px] ${
                    num === 100 ? 'bg-[#E5C17B] text-[#0B161E]' : dark ? 'bg-[#DFC99B] text-[#5B3E1F]' : 'bg-[#F8F0DC] text-[#7A5730]'
                  }`}
                >
                  {num}
                </div>
              );
            })}
          </div>

          {/* Crisp SVG overlay for realistic Ladders & Curved Snakes & Pawns */}
          <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 h-full w-full">
            {/* Ladders */}
            {Object.entries(LADDERS).map(([a, b]) => {
              const p1 = slCoord(Number(a));
              const p2 = slCoord(b);
              const dx = p2.x - p1.x;
              const dy = p2.y - p1.y;
              const len = Math.hypot(dx, dy);
              const nx = (-dy / len) * 1.4;
              const ny = (dx / len) * 1.4;
              const steps = Math.max(4, Math.floor(len / 5));
              return (
                <g key={`lad-${a}`}>
                  <line x1={p1.x + nx} y1={p1.y + ny} x2={p2.x + nx} y2={p2.y + ny} stroke="#5C3A1B" strokeWidth="1.4" strokeLinecap="round" />
                  <line x1={p1.x - nx} y1={p1.y - ny} x2={p2.x - nx} y2={p2.y - ny} stroke="#5C3A1B" strokeWidth="1.4" strokeLinecap="round" />
                  <line x1={p1.x + nx} y1={p1.y + ny} x2={p2.x + nx} y2={p2.y + ny} stroke="#D97706" strokeWidth="0.6" />
                  <line x1={p1.x - nx} y1={p1.y - ny} x2={p2.x - nx} y2={p2.y - ny} stroke="#D97706" strokeWidth="0.6" />
                  {Array.from({ length: steps }, (_, s) => {
                    const t = (s + 0.5) / steps;
                    const rx = p1.x + dx * t;
                    const ry = p1.y + dy * t;
                    return <line key={s} x1={rx + nx} y1={ry + ny} x2={rx - nx} y2={ry - ny} stroke="#78350F" strokeWidth="0.95" />;
                  })}
                </g>
              );
            })}

            {/* Curved Snakes */}
            {Object.entries(SNAKES).map(([head, tail], idx) => {
              const p1 = slCoord(Number(head));
              const p2 = slCoord(tail);
              const mx = (p1.x + p2.x) / 2 + (idx % 2 === 0 ? 11 : -11);
              const my = (p1.y + p2.y) / 2;
              const col = idx % 2 === 0 ? '#15803D' : '#B91C1C';
              const stripe = idx % 2 === 0 ? '#86EFAC' : '#FCA5A5';
              return (
                <g key={`snk-${head}`}>
                  <path d={`M ${p1.x} ${p1.y} Q ${mx} ${my} ${p2.x} ${p2.y}`} fill="none" stroke="rgba(0,0,0,0.28)" strokeWidth="3.6" strokeLinecap="round" />
                  <path d={`M ${p1.x} ${p1.y} Q ${mx} ${my} ${p2.x} ${p2.y}`} fill="none" stroke={col} strokeWidth="2.8" strokeLinecap="round" />
                  <path d={`M ${p1.x} ${p1.y} Q ${mx} ${my} ${p2.x} ${p2.y}`} fill="none" stroke={stripe} strokeWidth="1" strokeDasharray="2 3" strokeLinecap="round" />
                  <circle cx={p1.x} cy={p1.y} r="2.6" fill={col} stroke="#0B161E" strokeWidth="0.5" />
                  <circle cx={p1.x - 0.9} cy={p1.y - 0.7} r="0.65" fill="#FEF08A" />
                  <circle cx={p1.x + 0.9} cy={p1.y - 0.7} r="0.65" fill="#FEF08A" />
                </g>
              );
            })}

            {/* Glossy player pawns */}
            {Array.from({ length: count }, (_, idx) => {
              const p = slCoord(positions[idx]);
              const offX = (idx % 2 === 0 ? -1.8 : 1.8);
              const offY = (idx < 2 ? -1.6 : 1.6);
              return (
                <g key={`pawn-${idx}`} style={{ transition: 'transform 0.35s ease-out' }}>
                  <circle cx={p.x + offX + 0.5} cy={p.y + offY + 0.7} r="2.9" fill="rgba(0,0,0,0.35)" />
                  <circle cx={p.x + offX} cy={p.y + offY} r="2.8" fill={SL_COLORS[idx]} stroke="#FFF" strokeWidth="0.8" />
                </g>
              );
            })}
          </svg>
        </div>

        {/* Turn Status + Dice Bar */}
        <div className="flex w-full max-w-[460px] items-center justify-between gap-3 rounded-2xl border border-[#E5C17B]/25 bg-[#0E1B24] px-3 py-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-xs font-extrabold" style={{ color: SL_COLORS[turn] }}>
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: SL_COLORS[turn] }} />
              <span>دور {SL_NAMES[turn]}</span>
            </div>
            <div className="mt-0.5 truncate text-[11px] text-[#F4EFE6]/75">{msg}</div>
          </div>
          <DiceBox
            value={dice}
            rolling={rolling}
            color={SL_COLORS[turn]}
            disabled={rolling || (mode === 'ai' && turn === 1)}
            onClick={() => rollForTurn()}
          />
        </div>
      </div>
    </div>
  );
};

// ================= 57. FAMILY LUDO (1P AI / 2–4 PLAYERS) =================
// Authentic 52-square outer track coordinates on 15x15 grid
const LUDO_PATH: Array<[number, number]> = [
  [6, 13], [6, 12], [6, 11], [6, 10], [6, 9],
  [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
  [0, 7],
  [0, 6], [1, 6], [2, 6], [3, 6], [4, 6], [5, 6],
  [6, 5], [6, 4], [6, 3], [6, 2], [6, 1], [6, 0],
  [7, 0],
  [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5],
  [9, 6], [10, 6], [11, 6], [12, 6], [13, 6], [14, 6],
  [14, 7],
  [14, 8], [13, 8], [12, 8], [11, 8], [10, 8], [9, 8],
  [8, 9], [8, 10], [8, 11], [8, 12], [8, 13], [8, 14],
  [7, 14], [6, 14],
];
const LUDO_HOME_LANE: Array<Array<[number, number]>> = [
  [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9], [7, 8]], // Blue (bottom-left yard)
  [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7]],     // Red (top-left yard)
  [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6]],     // Green (top-right yard)
  [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7], [8, 7]], // Yellow (bottom-right yard)
];
const LUDO_START = [0, 13, 26, 39];
const LUDO_SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
const LUDO_YARDS: Array<Array<[number, number]>> = [
  [[1.5, 10.5], [3.5, 10.5], [1.5, 12.5], [3.5, 12.5]], // Blue
  [[1.5, 1.5], [3.5, 1.5], [1.5, 3.5], [3.5, 3.5]],     // Red
  [[10.5, 1.5], [12.5, 1.5], [10.5, 3.5], [12.5, 3.5]], // Green
  [[10.5, 10.5], [12.5, 10.5], [10.5, 12.5], [12.5, 12.5]], // Yellow
];
const LUDO_COLORS = ['#0EA5E9', '#E05A47', '#10B981', '#EAB308'];
const LUDO_NAMES = ['الأزرق', 'الأحمر', 'الأخضر', 'الأصفر'];

function ludoPawnXY(player: number, pawnIdx: number, step: number): [number, number] {
  if (step === -1) return [LUDO_YARDS[player][pawnIdx][0] + 0.5, LUDO_YARDS[player][pawnIdx][1] + 0.5];
  if (step >= 51) {
    const laneIdx = Math.min(5, step - 51);
    return [LUDO_HOME_LANE[player][laneIdx][0] + 0.5, LUDO_HOME_LANE[player][laneIdx][1] + 0.5];
  }
  const idx = (LUDO_START[player] + step) % 52;
  return [LUDO_PATH[idx][0] + 0.5, LUDO_PATH[idx][1] + 0.5];
}

const FamilyLudoGame: React.FC<GameRuntimeProps> = ({ resetSignal, onScoreChange, onFinish }) => {
  const [mode, setMode] = useState<'ai' | 2 | 4>('ai');
  const activePlayers = mode === 2 ? [0, 2] : [0, 1, 2, 3];
  const [pawns, setPawns] = useState<number[][]>([[-1, -1, -1, -1], [-1, -1, -1, -1], [-1, -1, -1, -1], [-1, -1, -1, -1]]);
  const [turnPtr, setTurnPtr] = useState(0);
  const turn = activePlayers[turnPtr % activePlayers.length];
  const [dice, setDice] = useState(6);
  const [rolling, setRolling] = useState(false);
  const [phase, setPhase] = useState<'roll' | 'move'>('roll');
  const [msg, setMsg] = useState('ارمِ النرد (6 لإخراج قطعة)');
  const timerRef = useRef<number | null>(null);
  const busyRef = useRef(false);
  const pawnsRef = useRef<number[][]>([[-1, -1, -1, -1], [-1, -1, -1, -1], [-1, -1, -1, -1], [-1, -1, -1, -1]]);

  const clearT = () => { if (timerRef.current) { window.clearTimeout(timerRef.current); timerRef.current = null; } };

  useEffect(() => {
    clearT();
    const initial = [[-1, -1, -1, -1], [-1, -1, -1, -1], [-1, -1, -1, -1], [-1, -1, -1, -1]];
    pawnsRef.current = initial;
    busyRef.current = false;
    setRolling(false);
    setPawns(initial);
    setTurnPtr(0); setDice(6); setPhase('roll');
    setMsg(`دور ${LUDO_NAMES[0]} — ارمِ النرد!`);
    onScoreChange(0);
    return clearT;
  }, [resetSignal, mode, onScoreChange]);

  const legalMoves = (pl: number, rollVal: number, curPawns: number[][]): number[] => {
    const out: number[] = [];
    curPawns[pl].forEach((step, idx) => {
      if (step === 56) return;
      if (step === -1) { if (rollVal === 6) out.push(idx); }
      else if (step + rollVal <= 56) out.push(idx);
    });
    return out;
  };

  const advanceTurn = (curPtr: number, gotSix: boolean) => {
    const nextPtr = gotSix ? curPtr : (curPtr + 1) % activePlayers.length;
    setTurnPtr(nextPtr);
    setPhase('roll');
    const nextPl = activePlayers[nextPtr];
    setMsg(gotSix ? `حصل ${LUDO_NAMES[nextPl]} على دور إضافي! 🎲` : `دور ${LUDO_NAMES[nextPl]}`);
    if (mode === 'ai' && nextPl !== 0) {
      busyRef.current = true;
      timerRef.current = window.setTimeout(() => doRoll(nextPtr), 700);
    } else {
      busyRef.current = false;
    }
  };

  const executeMove = (pl: number, pawnIdx: number, rollVal: number, curPtr: number) => {
    const next = pawnsRef.current.map((arr) => [...arr]);
    const oldStep = next[pl][pawnIdx];
    const newStep = oldStep === -1 ? 0 : oldStep + rollVal;
    next[pl][pawnIdx] = newStep;
    soundEngine.tile(pawnIdx + newStep);

    // Check capture on shared outer track
    if (newStep >= 0 && newStep < 51) {
      const absPos = (LUDO_START[pl] + newStep) % 52;
      if (!LUDO_SAFE.has(absPos)) {
        for (const op of activePlayers) {
          if (op === pl) continue;
          next[op].forEach((oStep, oi) => {
            if (oStep >= 0 && oStep < 51 && (LUDO_START[op] + oStep) % 52 === absPos) {
              next[op][oi] = -1;
              soundEngine.explosion(0.5);
              setMsg(`${LUDO_NAMES[pl]} أخرج قطعة ${LUDO_NAMES[op]}! 💥`);
            }
          });
        }
      }
    }
    pawnsRef.current = next;
    setPawns(next);
    const finishedCount = next[0].filter((s) => s === 56).length;
    onScoreChange(finishedCount);

    if (next[pl].every((s) => s === 56)) {
      busyRef.current = true;
      soundEngine.levelUp();
      onFinish({ won: mode !== 'ai' || pl === 0, score: 4, subtitle: `فاز ${LUDO_NAMES[pl]} بجميع قطعه الـ4! 👑` });
      return;
    }
    advanceTurn(curPtr, rollVal === 6);
  };

  const doRoll = (forcedPtr?: number) => {
    if (forcedPtr === undefined && (phase !== 'roll' || busyRef.current)) return;
    busyRef.current = true;
    soundEngine.unlock();
    soundEngine.woodTap(1.1);
    setRolling(true);
    const curPtr = forcedPtr ?? turnPtr;
    const pl = activePlayers[curPtr];
    const val = 1 + Math.floor(Math.random() * 6);
    timerRef.current = window.setTimeout(() => {
      setRolling(false);
      setDice(val);
      const curP = pawnsRef.current;
      const moves = legalMoves(pl, val, curP);
      if (moves.length === 0) {
        setMsg(`${LUDO_NAMES[pl]} رمى ${val} — لا توجد حركة متاحة`);
        timerRef.current = window.setTimeout(() => advanceTurn(curPtr, false), 650);
        return;
      }
      if (mode === 'ai' && pl !== 0) {
        const pick = moves.sort((a, b) => curP[pl][b] - curP[pl][a])[0];
        timerRef.current = window.setTimeout(() => executeMove(pl, pick, val, curPtr), 520);
      } else if (moves.length === 1) {
        timerRef.current = window.setTimeout(() => executeMove(pl, moves[0], val, curPtr), 420);
      } else {
        busyRef.current = false;
        setPhase('move');
        setMsg(`رميت ${val} — اضغط على القطعة المضيئة لتحريكها`);
      }
    }, 340);
  };

  const legalSet = useMemo(() => new Set(phase === 'move' ? legalMoves(turn, dice, pawns) : []), [phase, turn, dice, pawns]);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden">
      <div className="flex shrink-0 items-center justify-center border-b border-[#E5C17B]/15 bg-[#081219]/90 py-1.5">
        <div className="flex items-center gap-1 rounded-xl border border-[#E5C17B]/25 bg-[#0B161E] p-1">
          <button type="button" onClick={() => setMode('ai')} className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${mode === 'ai' ? 'bg-[#E5C17B] text-[#0B161E]' : 'text-[#F4EFE6]/70'}`}>ضد الجهاز</button>
          <button type="button" onClick={() => setMode(2)} className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${mode === 2 ? 'bg-[#E5C17B] text-[#0B161E]' : 'text-[#F4EFE6]/70'}`}>لاعبان</button>
          <button type="button" onClick={() => setMode(4)} className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${mode === 4 ? 'bg-[#E5C17B] text-[#0B161E]' : 'text-[#F4EFE6]/70'}`}>4 لاعبين</button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 overflow-y-auto px-3 py-2">
        <div className="relative aspect-square w-full max-w-[min(92vw,calc(100dvh-260px),460px)] overflow-hidden rounded-2xl border-4 border-[#6B4423] bg-[#F8F3E8] shadow-2xl">
          <svg viewBox="0 0 15 15" className="h-full w-full">
            {/* Base Track Squares */}
            {LUDO_PATH.map(([x, y], i) => (
              <g key={i}>
                <rect x={x} y={y} width="1" height="1" fill={LUDO_SAFE.has(i) ? '#FEF3C7' : '#FFFDF8'} stroke="#CBD5E1" strokeWidth="0.06" />
                {LUDO_SAFE.has(i) && (
                  <text x={x + 0.5} y={y + 0.68} fontSize="0.55" textAnchor="middle" fill="#D97706">★</text>
                )}
              </g>
            ))}
            {/* Home stretch color lanes */}
            {LUDO_HOME_LANE.map((lane, pl) =>
              lane.slice(0, 5).map(([x, y], i) => (
                <rect key={`${pl}-${i}`} x={x} y={y} width="1" height="1" fill={LUDO_COLORS[pl]} opacity="0.88" stroke="#FFF" strokeWidth="0.05" />
              ))
            )}
            {/* Start colored entry tiles */}
            {LUDO_START.map((idx, pl) => {
              const [x, y] = LUDO_PATH[idx];
              return <rect key={`st-${pl}`} x={x} y={y} width="1" height="1" fill={LUDO_COLORS[pl]} opacity="0.72" stroke="#FFF" strokeWidth="0.06" />;
            })}
            {/* 4 Corner Yards */}
            <rect x="0" y="9" width="6" height="6" fill={LUDO_COLORS[0]} />
            <rect x="0.8" y="9.8" width="4.4" height="4.4" rx="0.4" fill="#F8F3E8" />
            <rect x="0" y="0" width="6" height="6" fill={LUDO_COLORS[1]} />
            <rect x="0.8" y="0.8" width="4.4" height="4.4" rx="0.4" fill="#F8F3E8" />
            <rect x="9" y="0" width="6" height="6" fill={LUDO_COLORS[2]} />
            <rect x="9.8" y="0.8" width="4.4" height="4.4" rx="0.4" fill="#F8F3E8" />
            <rect x="9" y="9" width="6" height="6" fill={LUDO_COLORS[3]} />
            <rect x="9.8" y="9.8" width="4.4" height="4.4" rx="0.4" fill="#F8F3E8" />
            {/* Center Crown Home Triangles */}
            <polygon points="6,15 9,15 7.5,7.5" fill="none" />
            <polygon points="6,9 9,9 7.5,7.5" fill={LUDO_COLORS[0]} />
            <polygon points="6,6 6,9 7.5,7.5" fill={LUDO_COLORS[1]} />
            <polygon points="6,6 9,6 7.5,7.5" fill={LUDO_COLORS[2]} />
            <polygon points="9,6 9,9 7.5,7.5" fill={LUDO_COLORS[3]} />
            <circle cx="7.5" cy="7.5" r="0.55" fill="#FFFDF8" stroke="#E5C17B" strokeWidth="0.1" />
            <text x="7.5" y="7.72" fontSize="0.56" textAnchor="middle" fill="#B45309">♛</text>

            {/* Yard pawn rings */}
            {LUDO_YARDS.map((yard, pl) =>
              yard.map(([x, y], i) => (
                <circle key={`yd-${pl}-${i}`} cx={x + 0.5} cy={y + 0.5} r="0.48" fill="none" stroke={LUDO_COLORS[pl]} strokeWidth="0.08" />
              ))
            )}

            {/* Pawns (clickable when legal) */}
            {activePlayers.map((pl) =>
              pawns[pl].map((step, idx) => {
                const [px, py] = ludoPawnXY(pl, idx, step);
                const isLegal = pl === turn && legalSet.has(idx);
                return (
                  <g
                    key={`lp-${pl}-${idx}`}
                    className={isLegal ? 'cursor-pointer' : ''}
                    onClick={() => isLegal && executeMove(pl, idx, dice, turnPtr)}
                  >
                    {isLegal && <circle cx={px} cy={py} r="0.48" fill="none" stroke="#111827" strokeWidth="0.12" strokeDasharray="0.2 0.14" />}
                    <circle cx={px + 0.06} cy={py + 0.08} r="0.34" fill="rgba(0,0,0,0.3)" />
                    <circle cx={px} cy={py} r="0.34" fill={LUDO_COLORS[pl]} stroke="#FFF" strokeWidth="0.09" />
                    <circle cx={px - 0.1} cy={py - 0.1} r="0.09" fill="rgba(255,255,255,0.75)" />
                  </g>
                );
              })
            )}
          </svg>
        </div>

        <div className="flex w-full max-w-[460px] items-center justify-between gap-3 rounded-2xl border border-[#E5C17B]/25 bg-[#0E1B24] px-3 py-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-xs font-extrabold" style={{ color: LUDO_COLORS[turn] }}>
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: LUDO_COLORS[turn] }} />
              <span>دور {LUDO_NAMES[turn]}</span>
            </div>
            <div className="mt-0.5 truncate text-[11px] text-[#F4EFE6]/75">{msg}</div>
          </div>
          <DiceBox
            value={dice}
            rolling={rolling}
            color={LUDO_COLORS[turn]}
            disabled={rolling || phase !== 'roll' || (mode === 'ai' && turn !== 0)}
            onClick={() => doRoll()}
          />
        </div>
      </div>
    </div>
  );
};

// ================= 58. WOULD YOU RATHER (لو خيروك — SOLO & 2–4P GROUP) =================
interface WyrItem { cat: 'funny' | 'power' | 'adventure' | 'life'; a: string; b: string; pctA: number }
const WYR_BANK: WyrItem[] = [
  { cat: 'power', a: 'تطير في السماء بحرية كاملة', b: 'تصبح غير مرئي متى شئت', pctA: 56 },
  { cat: 'power', a: 'تقرأ أفكار الناس حولك', b: 'تسافر عبر الزمن للماضي أو المستقبل', pctA: 39 },
  { cat: 'power', a: 'تتنفس تحت الماء وتكتشف الأعماق', b: 'تتحدث مع جميع الحيوانات', pctA: 48 },
  { cat: 'power', a: 'توقف الزمن ساعة كل يوم', b: 'تتعلم أي لغة جديدة في 5 دقائق', pctA: 64 },
  { cat: 'power', a: 'تمتلك سرعة فائقة كالبرق', b: 'تمتلك قوة خارقة غير محدودة', pctA: 62 },
  { cat: 'funny', a: 'تضحك كلما حاولت أن تكون جاداً', b: 'تعطس كلما قلت كلمة نعم', pctA: 45 },
  { cat: 'funny', a: 'تأكل نفس وجبتك المفضلة طوال السنة', b: 'تجرب كل يوم أكلة جديدة عشوائية', pctA: 51 },
  { cat: 'funny', a: 'ترتدي حذاءً أكبر بـ3 مقاسات يومياً', b: 'تلبس معطف شتاء في عز الصيف', pctA: 72 },
  { cat: 'funny', a: 'صوتك يتحول لصوت روبوت يوم كامل', b: 'تتحدث همساً فقط لمدة أسبوع', pctA: 41 },
  { cat: 'funny', a: 'تعيش يوماً بلا هاتف إطلاقاً', b: 'تعيش يوماً بلا إنترنت على هاتفك', pctA: 33 },
  { cat: 'adventure', a: 'رحلة بحرية فاخرة حول العالم', b: 'مغامرة تخييم فوق جبال الثلج', pctA: 68 },
  { cat: 'adventure', a: 'السفر في رحلة سياحية إلى الفضاء', b: 'استكشاف غابة أمازون الكثيفة', pctA: 74 },
  { cat: 'adventure', a: 'العيش سنة كاملة في جزيرة هادئة', b: 'العيش سنة في مدينة مستقبلية مزدحمة', pctA: 47 },
  { cat: 'adventure', a: 'اكتشاف كنز أثري قديم تحت الأرض', b: 'العثور على كوكب جديد صالح للحياة', pctA: 44 },
  { cat: 'adventure', a: 'قيادة سيارة سباق في حلبة عالمية', b: 'قيادة طائرة خاصة فوق الغيوم', pctA: 42 },
  { cat: 'life', a: 'تستيقظ باكراً بنشاط كل يوم تلقائياً', b: 'تنام في 10 ثوانٍ متى أردت', pctA: 58 },
  { cat: 'life', a: 'تمتلك ذاكرة فوتوغرافية لا تنسى', b: 'تمتلك حظاً سعيداً في كل موقف', pctA: 46 },
  { cat: 'life', a: 'تعمل 3 أيام فقط براتب كامل', b: 'تعمل من المنزل طول العمر', pctA: 63 },
  { cat: 'life', a: 'تشرب قهوة مثالية كل صباح مجاناً', b: 'تسافر تذكرة مجانية كل صيف', pctA: 24 },
  { cat: 'life', a: 'تقضي العطلة مع العائلة في مزرعة', b: 'تقضي العطلة مع الأصدقاء على البحر', pctA: 52 },
  { cat: 'power', a: 'تصلح أي جهاز بمجرد لمسه', b: 'تشفي أي صداع أو تعب فوراً', pctA: 34 },
  { cat: 'adventure', a: 'تزور 10 دول أوروبية في شهر', b: 'تزور اليابان وكوريا في رحلة طويلة', pctA: 55 },
  { cat: 'funny', a: 'تفقد شاحنك دائماً عند 15%', b: 'تنسى كلمة السر كل يومين', pctA: 38 },
  { cat: 'life', a: 'تجيد العزف على كل الآلات الموسيقية', b: 'تجيد الرسم كأعظم الفنانين', pctA: 53 },
  { cat: 'power', a: 'تتحكم في الطقس من حولك', b: 'تنتقل آنياً لأي مكان على الخريطة', pctA: 29 },
  { cat: 'funny', a: 'تأكل البيتزا بدون جبنة للأبد', b: 'تأكل الآيس كريم بدون برودة', pctA: 61 },
  { cat: 'life', a: 'مليون الآن فوراً', b: '50 ألف كل شهر لمدى الحياة', pctA: 19 },
  { cat: 'adventure', a: 'القفز بالمظلة من طائرة', b: 'الغوص الحر قرب الشعاب المرجانية', pctA: 49 },
  { cat: 'power', a: 'تعرف نهاية أي فيلم قبل بدايته', b: 'تعرف من سيرافقك نجاحاً قبل الجميع', pctA: 14 },
  { cat: 'life', a: 'تعيش في بيت ذكي كامل التقنية', b: 'تعيش في كوخ خشبي دافئ بالطبيعة', pctA: 54 },
  { cat: 'funny', a: 'يُقرأ صوتك في إعلانات التلفزيون', b: 'تظهر صورتك على علبة عصير مشهورة', pctA: 66 },
  { cat: 'adventure', a: 'ركوب منطاد هوائي فوق الصحراء', b: 'رحلة قطار سريعة عبر جبال الألب', pctA: 41 },
];

const WouldYouRatherGame: React.FC<GameRuntimeProps> = ({ resetSignal, onScoreChange }) => {
  const [players, setPlayers] = useState<1 | 2 | 3 | 4>(1);
  const [cat, setCat] = useState<'all' | WyrItem['cat']>('all');
  const [idx, setIdx] = useState(0);
  const [rounds, setRounds] = useState(0);
  const [picked, setPicked] = useState<'A' | 'B' | null>(null);
  const [votes, setVotes] = useState<Array<'A' | 'B'>>([]);
  const [voterTurn, setVoterTurn] = useState(0);

  const deck = useMemo(
    () => (cat === 'all' ? WYR_BANK : WYR_BANK.filter((i) => i.cat === cat)),
    [cat]
  );
  const current = deck[idx % deck.length];

  useEffect(() => {
    setIdx(0); setRounds(0); setPicked(null); setVotes([]); setVoterTurn(0);
    onScoreChange(0);
  }, [resetSignal, cat, players]);

  const choose = (side: 'A' | 'B') => {
    soundEngine.unlock();
    soundEngine.catchBall(side === 'A' ? 2 : 3, rounds);
    if (players === 1) {
      if (picked) return;
      setPicked(side);
      const nr = rounds + 1;
      setRounds(nr); onScoreChange(nr);
    } else {
      if (votes.length >= players) return;
      const nv = [...votes, side];
      setVotes(nv);
      setVoterTurn(nv.length);
      if (nv.length === players) {
        const nr = rounds + 1;
        setRounds(nr); onScoreChange(nr);
        soundEngine.levelUp();
      }
    }
  };

  const nextQ = () => {
    setIdx((i) => (i + 1) % deck.length);
    setPicked(null);
    setVotes([]);
    setVoterTurn(0);
    soundEngine.tick(true);
  };

  const doneVoting = players === 1 ? picked !== null : votes.length === players;
  const pctA = players === 1 ? current.pctA : Math.round((votes.filter((v) => v === 'A').length / Math.max(1, votes.length)) * 100);
  const pctB = 100 - pctA;

  return (
    <div className="flex h-full w-full flex-col overflow-hidden">
      {/* Mode + Category bars */}
      <div className="flex shrink-0 flex-wrap items-center justify-center gap-2 border-b border-[#E5C17B]/15 bg-[#081219]/90 px-2 py-1.5">
        <div className="flex items-center gap-1 rounded-xl border border-[#E5C17B]/25 bg-[#0B161E] p-1">
          {([1, 2, 3, 4] as const).map((n) => (
            <button key={n} type="button" onClick={() => setPlayers(n)} className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold ${players === n ? 'bg-[#E5C17B] text-[#0B161E]' : 'text-[#F4EFE6]/70'}`}>
              {n === 1 ? 'فردي' : <><Users className="h-3 w-3" />{n}</>}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1 overflow-x-auto">
          {([['all', 'الكل'], ['funny', 'مضحك'], ['power', 'خارق'], ['adventure', 'مغامرة'], ['life', 'حياة']] as const).map(([id, label]) => (
            <button key={id} type="button" onClick={() => setCat(id)} className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${cat === id ? 'bg-[#38BDF8] text-[#081117]' : 'bg-[#12222D] text-[#F4EFE6]/70'}`}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Dilemma Cards */}
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 overflow-y-auto px-4 py-4">
        <div className="text-center">
          <div className="text-xs font-bold text-[#E5C17B]">
            {players > 1 && !doneVoting
              ? `دور اللاعب ${voterTurn + 1} من ${players} للتصويت`
              : `السؤال ${idx + 1} من ${deck.length}`}
          </div>
          <h2 className="mt-1 text-2xl font-extrabold text-[#F4EFE6]">لو خيروك...</h2>
        </div>

        <div className="grid w-full max-w-2xl grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => choose('A')}
            className={`relative flex min-h-[155px] flex-col items-center justify-center overflow-hidden rounded-3xl border-2 p-5 text-center transition-transform active:scale-95 ${
              picked === 'A'
                ? 'border-[#FFF4DC] bg-gradient-to-br from-[#0284C7] to-[#0F4C81] shadow-2xl'
                : 'border-[#38BDF8]/50 bg-gradient-to-br from-[#0C4A6E] to-[#082F49] hover:border-[#7DD3FC]'
            }`}
          >
            <span className="text-lg font-extrabold leading-relaxed text-[#F4EFE6] sm:text-xl">{current.a}</span>
            {doneVoting && (
              <div className="mt-4 w-full animate-tile-pop">
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/35">
                  <div className="h-full rounded-full bg-[#7DD3FC] transition-all duration-500" style={{ width: `${pctA}%` }} />
                </div>
                <div className="mt-1 text-sm font-extrabold text-[#E0F2FE] tabular-nums">{pctA}%</div>
              </div>
            )}
          </button>

          <button
            type="button"
            onClick={() => choose('B')}
            className={`relative flex min-h-[155px] flex-col items-center justify-center overflow-hidden rounded-3xl border-2 p-5 text-center transition-transform active:scale-95 ${
              picked === 'B'
                ? 'border-[#FFF4DC] bg-gradient-to-br from-[#DC2626] to-[#9A3412] shadow-2xl'
                : 'border-[#FB923C]/50 bg-gradient-to-br from-[#7C2D12] to-[#451A03] hover:border-[#FDBA74]'
            }`}
          >
            <span className="text-lg font-extrabold leading-relaxed text-[#F4EFE6] sm:text-xl">{current.b}</span>
            {doneVoting && (
              <div className="mt-4 w-full animate-tile-pop">
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/35">
                  <div className="h-full rounded-full bg-[#FDBA74] transition-all duration-500" style={{ width: `${pctB}%` }} />
                </div>
                <div className="mt-1 text-sm font-extrabold text-[#FFEDD5] tabular-nums">{pctB}%</div>
              </div>
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={nextQ}
          className="mt-2 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#E5C17B] px-6 text-sm font-extrabold text-[#0B161E] active:scale-95"
        >
          {doneVoting ? <Dices className="h-4 w-4" /> : <RefreshCw className="h-4 w-4" />}
          <span>{doneVoting ? 'السؤال التالي' : 'تخطي'}</span>
        </button>
      </div>
    </div>
  );
};

export const PartyBoardGames: React.FC<GameRuntimeProps> = (props) => {
  switch (props.game.engine) {
    case 'snakesLadders': return <SnakesLaddersGame {...props} />;
    case 'familyLudo': return <FamilyLudoGame {...props} />;
    default: return <WouldYouRatherGame {...props} />;
  }
};
