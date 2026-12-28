import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Flag } from 'lucide-react';
import { soundEngine } from '../../game/sound';
import { GameRuntimeProps } from '../../hub/types';

// ================= 1. MEMORY MATCH =================
const SYMBOLS = ['★', '◆', '▲', '●', '♣', '♠', '♥', '♦'];

const MemoryMatchGame: React.FC<GameRuntimeProps> = ({ resetSignal, onScoreChange, onFinish }) => {
  const makeDeck = useCallback(() => [...SYMBOLS, ...SYMBOLS].sort(() => Math.random() - 0.5).map((sym, i) => ({ id: i, sym, matched: false })), []);
  const [deck, setDeck] = useState(makeDeck);
  const [open, setOpen] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [locked, setLocked] = useState(false);
  const flipTimer = useRef<number | null>(null);

  useEffect(() => {
    if (flipTimer.current) window.clearTimeout(flipTimer.current);
    setDeck(makeDeck()); setOpen([]); setMoves(0); setLocked(false); onScoreChange(0);
    return () => { if (flipTimer.current) window.clearTimeout(flipTimer.current); };
  }, [resetSignal, makeDeck, onScoreChange]);

  const flip = (idx: number) => {
    if (locked || open.includes(idx) || deck[idx].matched) return;
    soundEngine.unlock(); soundEngine.tick(true);
    const nextOpen = [...open, idx]; setOpen(nextOpen);
    if (nextOpen.length === 2) {
      const nm = moves + 1; setMoves(nm); onScoreChange(nm); setLocked(true);
      const [a, b] = nextOpen;
      if (deck[a].sym === deck[b].sym) {
        soundEngine.catchBall(2, nm);
        const nextDeck = deck.map((c, i) => (i === a || i === b ? { ...c, matched: true } : c));
        setDeck(nextDeck); setOpen([]); setLocked(false);
        if (nextDeck.every((c) => c.matched)) { soundEngine.levelUp(); onFinish({ won: true, score: nm, subtitle: `طابقت كل الأزواج في ${nm} حركة` }); }
      } else {
        flipTimer.current = window.setTimeout(() => { setOpen([]); setLocked(false); }, 620);
      }
    }
  };

  return (
    <div className="flex h-full w-full flex-col items-center justify-center overflow-y-auto px-4 py-3">
      <div className="mb-3 text-xs text-[#F4EFE6]/65 tabular-nums">الحركات: {moves}</div>
      <div className="grid w-full max-w-[min(92vw,420px)] grid-cols-4 gap-2.5" dir="ltr">
        {deck.map((card, i) => {
          const shown = card.matched || open.includes(i);
          return (
            <button key={card.id} type="button" onClick={() => flip(i)} className={`flex aspect-square items-center justify-center rounded-xl border text-3xl font-bold transition-transform active:scale-95 ${card.matched ? 'border-[#10B981]/50 bg-[#10B981]/20 text-[#6EE7B7]' : shown ? 'border-[#E5C17B] bg-[#E5C17B] text-[#0B161E]' : 'border-[#E5C17B]/20 bg-[#152631] text-transparent hover:bg-[#1E3646]'}`}>
              {shown ? card.sym : '؟'}
            </button>
          );
        })}
      </div>
    </div>
  );
};

// ================= 2. MINESWEEPER =================
interface MineCell { mine: boolean; open: boolean; flag: boolean; adj: number; }
const MinesweeperGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const size = 9;
  const mineCount = difficulty === 'pro' ? 18 : difficulty === 'hard' ? 14 : 10;
  const build = useCallback((safeIdx: number) => {
    const cells: MineCell[] = Array.from({ length: size * size }, () => ({ mine: false, open: false, flag: false, adj: 0 }));
    let placed = 0;
    while (placed < mineCount) {
      const i = Math.floor(Math.random() * size * size);
      if (i === safeIdx || cells[i].mine) continue;
      cells[i].mine = true; placed++;
    }
    for (let i = 0; i < cells.length; i++) {
      if (cells[i].mine) continue;
      const r = Math.floor(i / size); const c = i % size; let count = 0;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const nr = r + dr; const nc = c + dc;
        if (nr >= 0 && nr < size && nc >= 0 && nc < size && cells[nr * size + nc].mine) count++;
      }
      cells[i].adj = count;
    }
    return cells;
  }, [mineCount]);

  const [cells, setCells] = useState<MineCell[]>(() => Array.from({ length: 81 }, () => ({ mine: false, open: false, flag: false, adj: 0 })));
  const [generated, setGenerated] = useState(false);
  const [flagMode, setFlagMode] = useState(false);
  const [ended, setEnded] = useState(false);
  const [wins, setWins] = useState(0);

  useEffect(() => {
    setCells(Array.from({ length: 81 }, () => ({ mine: false, open: false, flag: false, adj: 0 })));
    setGenerated(false); setFlagMode(false); setEnded(false);
  }, [resetSignal]);

  const tap = (idx: number) => {
    if (ended) return;
    soundEngine.unlock();
    if (flagMode && generated) {
      if (cells[idx].open) return;
      soundEngine.tick(false);
      setCells((prev) => prev.map((c, i) => (i === idx ? { ...c, flag: !c.flag } : c)));
      return;
    }
    const base = generated ? cells.map((c) => ({ ...c })) : build(idx);
    if (!generated) setGenerated(true);
    if (base[idx].flag || base[idx].open) return;
    if (base[idx].mine) {
      base.forEach((c) => { if (c.mine) c.open = true; });
      setCells(base); setEnded(true); soundEngine.gameOver();
      onFinish({ won: false, score: wins, subtitle: 'انفجر أحد الألغام!' });
      return;
    }
    const stack = [idx];
    while (stack.length > 0) {
      const cur = stack.pop()!;
      if (base[cur].open || base[cur].flag) continue;
      base[cur].open = true;
      if (base[cur].adj === 0) {
        const r = Math.floor(cur / size); const c = cur % size;
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr; const nc = c + dc;
          if (nr >= 0 && nr < size && nc >= 0 && nc < size) { const ni = nr * size + nc; if (!base[ni].open && !base[ni].mine) stack.push(ni); }
        }
      }
    }
    soundEngine.tile(base[idx].adj + 1); setCells(base);
    if (base.filter((c) => !c.mine && !c.open).length === 0) {
      const nw = wins + 1; setWins(nw); onScoreChange(nw); setEnded(true); soundEngine.levelUp();
      onFinish({ won: true, score: nw, subtitle: 'نظّفت حقل الألغام بالكامل!' });
    }
  };

  const numColor = ['', '#38BDF8', '#34D399', '#F87171', '#A78BFA', '#F59E0B', '#2DD4BF', '#F4EFE6', '#E5C17B'];
  return (
    <div className="flex h-full w-full flex-col items-center justify-center overflow-y-auto px-3 py-3">
      <div className="mb-3 flex items-center gap-4">
        <span className="text-xs text-[#F4EFE6]/70 tabular-nums">الألغام: {mineCount - cells.filter((c) => c.flag).length}</span>
        <button type="button" onClick={() => setFlagMode((f) => !f)} className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold ${flagMode ? 'border-[#E05A47] bg-[#E05A47]/25 text-[#FECACA]' : 'border-[#E5C17B]/25 bg-[#152631] text-[#F4EFE6]'}`}>
          <Flag className="h-3.5 w-3.5" /><span>{flagMode ? 'وضع العلم' : 'وضع الكشف'}</span>
        </button>
      </div>
      <div className="grid aspect-square w-full max-w-[min(92vw,calc(100dvh-245px),460px)] grid-cols-9 gap-[3px] rounded-2xl border border-[#E5C17B]/20 bg-[#0B161E] p-2 shadow-2xl" dir="ltr">
        {cells.map((cell, i) => (
          <button key={i} type="button" onClick={() => tap(i)} onContextMenu={(e) => { e.preventDefault(); if (!generated || cell.open || ended) return; setCells((prev) => prev.map((c, idx) => (idx === i ? { ...c, flag: !c.flag } : c))); }} className={`flex aspect-square items-center justify-center rounded-md text-sm font-extrabold tabular-nums ${cell.open ? (cell.mine ? 'bg-[#E05A47] text-white' : 'bg-[#0F202B]') : 'border border-[#E5C17B]/15 bg-[#1A3140] hover:bg-[#224052]'}`} style={{ color: cell.open && !cell.mine ? numColor[cell.adj] : undefined }}>
            {cell.open ? (cell.mine ? '✹' : cell.adj > 0 ? cell.adj : '') : cell.flag ? '⚑' : ''}
          </button>
        ))}
      </div>
    </div>
  );
};

// ================= 3. LIGHTS OUT =================
const LightsOutGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const size = 4;
  const toggleOn = (arr: boolean[], idx: number) => {
    const next = [...arr]; const r = Math.floor(idx / size); const c = idx % size;
    [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dr, dc]) => {
      const nr = r + dr; const nc = c + dc;
      if (nr >= 0 && nr < size && nc >= 0 && nc < size) next[nr * size + nc] = !next[nr * size + nc];
    });
    return next;
  };
  const scramble = difficulty === 'pro' ? 14 : difficulty === 'hard' ? 9 : 5;
  const makeInit = useCallback(() => {
    let arr = new Array<boolean>(16).fill(false);
    for (let i = 0; i < scramble; i++) arr = toggleOn(arr, Math.floor(Math.random() * 16));
    if (arr.every((v) => !v)) arr = toggleOn(arr, 0);
    return arr;
  }, [scramble]);
  const [lit, setLit] = useState<boolean[]>(makeInit);
  const [moves, setMoves] = useState(0);

  useEffect(() => { setLit(makeInit()); setMoves(0); onScoreChange(0); }, [resetSignal, makeInit, onScoreChange]);
  const tap = (idx: number) => {
    soundEngine.unlock();
    const next = toggleOn(lit, idx); const nm = moves + 1;
    setLit(next); setMoves(nm); onScoreChange(nm); soundEngine.tile(nm);
    if (next.every((v) => !v)) { soundEngine.levelUp(); onFinish({ won: true, score: nm, subtitle: `أطفأت جميع الأنوار في ${nm} حركة` }); }
  };

  return (
    <div className="flex h-full w-full flex-col items-center justify-center overflow-y-auto px-4 py-3">
      <div className="mb-3 text-xs text-[#F4EFE6]/65 tabular-nums">الحركات: {moves}</div>
      <div className="grid aspect-square w-full max-w-[min(90vw,390px)] grid-cols-4 gap-2.5 rounded-2xl border border-[#E5C17B]/20 bg-[#0B161E] p-3" dir="ltr">
        {lit.map((on, i) => <button key={i} type="button" onClick={() => tap(i)} className={`aspect-square rounded-xl border transition-all active:scale-95 ${on ? 'border-[#FFF4DC]/70 bg-[#E5C17B]' : 'border-[#E5C17B]/15 bg-[#152631] hover:bg-[#1D3545]'}`} />)}
      </div>
    </div>
  );
};

// ================= 4. SLIDING 15 PUZZLE =================
const SlidingPuzzleGame: React.FC<GameRuntimeProps> = ({ resetSignal, onScoreChange, onFinish }) => {
  const size = 4;
  const shuffle = useCallback(() => {
    const arr = [...Array.from({ length: 15 }, (_, i) => i + 1), 0];
    let empty = 15;
    for (let i = 0; i < 180; i++) {
      const r = Math.floor(empty / size); const c = empty % size; const nbs: number[] = [];
      if (r > 0) nbs.push(empty - size); if (r < size - 1) nbs.push(empty + size);
      if (c > 0) nbs.push(empty - 1); if (c < size - 1) nbs.push(empty + 1);
      const pick = nbs[Math.floor(Math.random() * nbs.length)];
      [arr[empty], arr[pick]] = [arr[pick], arr[empty]]; empty = pick;
    }
    return arr;
  }, []);
  const [tiles, setTiles] = useState<number[]>(shuffle);
  const [moves, setMoves] = useState(0);

  useEffect(() => { setTiles(shuffle()); setMoves(0); onScoreChange(0); }, [resetSignal, shuffle, onScoreChange]);
  const tap = (idx: number) => {
    const empty = tiles.indexOf(0);
    if (Math.abs(Math.floor(idx / size) - Math.floor(empty / size)) + Math.abs((idx % size) - (empty % size)) !== 1) return;
    soundEngine.unlock(); soundEngine.tile(tiles[idx]);
    const next = [...tiles]; [next[empty], next[idx]] = [next[idx], next[empty]];
    const nm = moves + 1; setTiles(next); setMoves(nm); onScoreChange(nm);
    if (next.every((v, i) => v === (i === 15 ? 0 : i + 1))) { soundEngine.levelUp(); onFinish({ won: true, score: nm, subtitle: `رتّبت اللوحة في ${nm} حركة` }); }
  };

  return (
    <div className="flex h-full w-full flex-col items-center justify-center overflow-y-auto px-4 py-3">
      <div className="mb-3 text-xs text-[#F4EFE6]/65 tabular-nums">الحركات: {moves}</div>
      <div className="grid aspect-square w-full max-w-[min(90vw,410px)] grid-cols-4 gap-2 rounded-2xl border border-[#E5C17B]/20 bg-[#0B161E] p-2.5" dir="ltr">
        {tiles.map((v, i) => <button key={i} type="button" onClick={() => tap(i)} disabled={v === 0} className={`flex aspect-square items-center justify-center rounded-xl text-2xl font-extrabold tabular-nums active:scale-95 ${v === 0 ? 'bg-transparent' : 'border border-[#E5C17B]/25 bg-[#183040] text-[#F4EFE6] hover:bg-[#214155]'}`}>{v > 0 ? v : ''}</button>)}
      </div>
    </div>
  );
};

export const PuzzleGames: React.FC<GameRuntimeProps> = (props) => {
  switch (props.game.engine) {
    case 'memory': return <MemoryMatchGame {...props} />;
    case 'mines': return <MinesweeperGame {...props} />;
    case 'lights': return <LightsOutGame {...props} />;
    case 'sliding': default: return <SlidingPuzzleGame {...props} />;
  }
};
