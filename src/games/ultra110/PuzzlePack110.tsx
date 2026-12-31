import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Lightbulb, RotateCcw, Shuffle } from 'lucide-react';
import { soundEngine } from '../../game/sound';
import { effStage } from '../../game/realEngine';
import { GameRuntimeProps } from '../../hub/types';

// ================= #104 PAO PAO - ONET (باو باو - توصيل الأزواج) =================
const ONET_ICONS = ['🍓', '🍋', '🥝', '🍇', '🍒', '🍑', '🍍', '🍉', '⭐', '💎', '🔔', '🍀'];
const ONET_COLORS = [
  '#EF4444', '#EAB308', '#84CC16', '#A855F7', '#F43F5E', '#FB923C',
  '#FACC15', '#22C55E', '#FDE047', '#38BDF8', '#F59E0B', '#10B981',
];

interface GridPt {
  r: number;
  c: number;
}

function findOnetPath(grid: number[][], rows: number, cols: number, a: GridPt, b: GridPt): GridPt[] | null {
  if (a.r === b.r && a.c === b.c) return null;
  if (grid[a.r][a.c] <= 0 || grid[a.r][a.c] !== grid[b.r][b.c]) return null;

  // Padded coordinates 0..rows+1, 0..cols+1 so outside edges act as valid lanes!
  const H = rows + 2;
  const W = cols + 2;
  const sr = a.r + 1;
  const sc = a.c + 1;
  const tr = b.r + 1;
  const tc = b.c + 1;

  const isEmpty = (r: number, c: number) => {
    if (r === sr && c === sc) return true;
    if (r === tr && c === tc) return true;
    if (r === 0 || r === H - 1 || c === 0 || c === W - 1) return true;
    return grid[r - 1][c - 1] === 0;
  };

  // BFS state: (r, c, dir, turns)
  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  const bestTurns = Array.from({ length: H }, () =>
    Array.from({ length: W }, () => [9, 9, 9, 9])
  );
  interface Node {
    r: number;
    c: number;
    dir: number;
    turns: number;
    path: GridPt[];
  }
  const q: Node[] = [];
  for (let d = 0; d < 4; d++) {
    const nr = sr + dirs[d][0];
    const nc = sc + dirs[d][1];
    if (nr >= 0 && nr < H && nc >= 0 && nc < W && isEmpty(nr, nc)) {
      bestTurns[nr][nc][d] = 0;
      q.push({
        r: nr,
        c: nc,
        dir: d,
        turns: 0,
        path: [
          { r: sr, c: sc },
          { r: nr, c: nc },
        ],
      });
    }
  }

  let head = 0;
  while (head < q.length) {
    const cur = q[head++];
    if (cur.r === tr && cur.c === tc) {
      return cur.path;
    }
    for (let d = 0; d < 4; d++) {
      const nt = cur.dir === d ? cur.turns : cur.turns + 1;
      if (nt > 2) continue;
      const nr = cur.r + dirs[d][0];
      const nc = cur.c + dirs[d][1];
      if (nr < 0 || nr >= H || nc < 0 || nc >= W || !isEmpty(nr, nc)) continue;
      if (bestTurns[nr][nc][d] <= nt) continue;
      bestTurns[nr][nc][d] = nt;
      const np =
        cur.dir === d
          ? [...cur.path.slice(0, -1), { r: nr, c: nc }]
          : [...cur.path, { r: nr, c: nc }];
      q.push({ r: nr, c: nc, dir: d, turns: nt, path: np });
    }
  }
  return null;
}

function findAnyOnetPair(grid: number[][], rows: number, cols: number): [GridPt, GridPt, GridPt[]] | null {
  const byVal = new Map<number, GridPt[]>();
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const v = grid[r][c];
      if (v <= 0) continue;
      if (!byVal.has(v)) byVal.set(v, []);
      byVal.get(v)!.push({ r, c });
    }
  }
  for (const pts of byVal.values()) {
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const p = findOnetPath(grid, rows, cols, pts[i], pts[j]);
        if (p) return [pts[i], pts[j], p];
      }
    }
  }
  return null;
}

function shuffleArr<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const PaoPaoOnetGame: React.FC<GameRuntimeProps> = ({
  resetSignal,
  difficulty,
  level: rawLevel = 1,
  onScoreChange,
  onFinish,
}) => {
  const st = Math.round(effStage(rawLevel));
  const rawN = Math.max(1, Math.round(rawLevel));
  const shapeIdx = (rawN - 1) % 7;
  // Distinct board footprints per stage while always fitting cleanly on mobile portrait
  const rows = rawN === 1 ? 4 : rawN <= 3 ? 4 : shapeIdx === 4 ? 7 : 6;
  const cols = rawN === 1 ? 4 : 6;
  const kindsCount = Math.min(ONET_ICONS.length, Math.max(5, (difficulty === 'pro' ? 11 : 8) + Math.floor((rawN - 1) / 8)));
  const iconShift = ((rawN - 1) * 3) % ONET_ICONS.length;

  const buildGrid = useCallback(() => {
    const active: GridPt[] = [];
    const midR = (rows - 1) * 0.5;
    const midC = (cols - 1) * 0.5;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        let keep = true;
        if (rawN >= 3) {
          if (shapeIdx === 1) {
            // Hollow corners frame
            keep = !((r === 0 || r === rows - 1) && (c === 0 || c === cols - 1));
          } else if (shapeIdx === 2) {
            // Courtyard ring (empty center)
            keep = !(Math.abs(r - midR) < 0.9 && Math.abs(c - midC) < 0.9);
          } else if (shapeIdx === 3) {
            // Twin side alleys
            keep = !(c === 2 && (r === 1 || r === rows - 2)) && !(c === 3 && (r === 1 || r === rows - 2));
          } else if (shapeIdx === 5) {
            // Diamond plaza
            keep = Math.abs(r - midR) + Math.abs(c - midC) <= midR + midC - 1.2;
          } else if (shapeIdx === 6) {
            // Split bridge lanes
            keep = !(r === Math.floor(rows / 2) && (c === 1 || c === cols - 2));
          }
        }
        if (keep) active.push({ r, c });
      }
    }
    if (active.length % 2 === 1) active.pop();
    const pairCount = active.length / 2;
    const pool: number[] = [];
    for (let i = 0; i < pairCount; i++) {
      const val = ((i + iconShift) % kindsCount) + 1;
      pool.push(val, val);
    }
    const mixed = shuffleArr(pool);
    const g: number[][] = Array.from({ length: rows }, () => Array(cols).fill(0));
    active.forEach((pt, idx) => {
      g[pt.r][pt.c] = mixed[idx];
    });
    return g;
  }, [rows, cols, kindsCount, iconShift, rawN, shapeIdx]);

  const [grid, setGrid] = useState<number[][]>(() => buildGrid());
  const [selected, setSelected] = useState<GridPt | null>(null);
  const [hintPair, setHintPair] = useState<[GridPt, GridPt] | null>(null);
  const [flashPath, setFlashPath] = useState<GridPt[] | null>(null);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(110);
  const [done, setDone] = useState(false);
  const finishedRef = useRef(false);
  const timerIdRef = useRef<number | null>(null);

  useEffect(() => {
    finishedRef.current = false;
    setGrid(buildGrid());
    setSelected(null);
    setHintPair(null);
    setFlashPath(null);
    setScore(0);
    setTimeLeft(Math.max(80, difficulty === 'pro' ? 95 : 120 - Math.min(25, st * 2)));
    setDone(false);
    onScoreChange(0);
  }, [resetSignal, rawLevel, difficulty, st, buildGrid, onScoreChange]);

  useEffect(() => {
    if (done) return;
    const id = window.setInterval(() => {
      setTimeLeft((t) => (t <= 1 ? 0 : t - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [done]);

  useEffect(() => {
    if (done || timeLeft > 0 || finishedRef.current) return;
    finishedRef.current = true;
    setDone(true);
    soundEngine.gameOver();
    onFinish({ won: false, score, subtitle: 'انتهى الوقت قبل إزالة كل الأزواج!' });
  }, [timeLeft, done, score, onFinish]);

  useEffect(() => {
    return () => {
      if (timerIdRef.current) window.clearTimeout(timerIdRef.current);
    };
  }, []);

  const reshuffleRemaining = (curGrid: number[][]) => {
    const vals: number[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (curGrid[r][c] > 0) vals.push(curGrid[r][c]);
      }
    }
    const mixed = shuffleArr(vals);
    let idx = 0;
    const ng = curGrid.map((row) => row.map((v) => (v > 0 ? mixed[idx++] : 0)));
    setGrid(ng);
    setSelected(null);
    setHintPair(null);
    soundEngine.clink(0.6);
  };

  const handleCell = (r: number, c: number) => {
    if (done || finishedRef.current || grid[r][c] <= 0) return;
    soundEngine.unlock();
    if (!selected) {
      setSelected({ r, c });
      soundEngine.tick(true);
      return;
    }
    if (selected.r === r && selected.c === c) {
      setSelected(null);
      return;
    }
    const path = findOnetPath(grid, rows, cols, selected, { r, c });
    if (path) {
      const a = selected;
      const ng = grid.map((row) => [...row]);
      ng[a.r][a.c] = 0;
      ng[r][c] = 0;
      const ns = score + 50;
      setSelected(null);
      setHintPair(null);
      setFlashPath(path);
      setScore(ns);
      onScoreChange(ns);
      soundEngine.catchBall(2, Math.floor(ns / 50));

      if (timerIdRef.current) window.clearTimeout(timerIdRef.current);
      timerIdRef.current = window.setTimeout(() => {
        setFlashPath(null);
        setGrid(ng);
        const left = ng.flat().filter((v) => v > 0).length;
        if (left === 0 && !finishedRef.current) {
          finishedRef.current = true;
          const bonus = ns + timeLeft * 5;
          setScore(bonus);
          setDone(true);
          onScoreChange(bonus);
          soundEngine.levelUp();
          onFinish({ won: true, score: bonus, subtitle: `ممتاز! طابقت جميع الأزواج وبقي ${timeLeft}ث` });
        } else if (left > 0 && !findAnyOnetPair(ng, rows, cols)) {
          reshuffleRemaining(ng);
        }
      }, 220);
    } else {
      setSelected({ r, c });
      soundEngine.tick(false);
    }
  };

  const showHint = () => {
    const found = findAnyOnetPair(grid, rows, cols);
    if (found) {
      setHintPair([found[0], found[1]]);
      setFlashPath(found[2]);
      soundEngine.tick(true);
      if (timerIdRef.current) window.clearTimeout(timerIdRef.current);
      timerIdRef.current = window.setTimeout(() => setFlashPath(null), 650);
    } else {
      reshuffleRemaining(grid);
    }
  };

  const remainingPairs = Math.floor(grid.flat().filter((v) => v > 0).length / 2);

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[#091520] p-3 select-none">
      <div className="flex w-full max-w-[380px] items-center justify-between text-xs font-extrabold">
        <span className="text-[#FDE047] tabular-nums">⏱ {timeLeft}ث · أزواج: {remainingPairs}</span>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={showHint}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#F59E0B]/45 bg-[#1B2C3B] px-2.5 text-[11px] font-bold text-[#FDE68A] active:scale-95"
          >
            <Lightbulb className="h-3.5 w-3.5" />
            تلميح
          </button>
          <button
            type="button"
            onClick={() => reshuffleRemaining(grid)}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#38BDF8]/40 bg-[#1B2C3B] px-2.5 text-[11px] font-bold text-[#BAE6FD] active:scale-95"
          >
            <Shuffle className="h-3.5 w-3.5" />
            خلط
          </button>
        </div>
      </div>

      {/* Board with padded SVG connector path */}
      <div className="relative w-full max-w-[380px] rounded-2xl border border-[#E5C17B]/30 bg-[#0D1E2C] p-3">
        {flashPath && (
          <svg
            className="pointer-events-none absolute inset-0 z-10 h-full w-full"
            viewBox={`0 0 ${cols + 2} ${rows + 2}`}
            preserveAspectRatio="none"
          >
            <polyline
              fill="none"
              stroke="#FDE047"
              strokeWidth="0.14"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={flashPath.map((p) => `${p.c + 0.5},${p.r + 0.5}`).join(' ')}
            />
          </svg>
        )}
        <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {grid.map((row, r) =>
            row.map((val, c) => {
              const isSel = selected?.r === r && selected?.c === c;
              const isHint =
                hintPair &&
                ((hintPair[0].r === r && hintPair[0].c === c) ||
                  (hintPair[1].r === r && hintPair[1].c === c));
              if (val === 0) {
                return <div key={`${r}-${c}`} className="aspect-square" />;
              }
              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => handleCell(r, c)}
                  className={`flex aspect-square items-center justify-center rounded-xl border-2 text-2xl transition-transform active:scale-95 ${
                    isSel
                      ? 'scale-105 border-[#FDE047] bg-[#2D4559]'
                      : isHint
                      ? 'border-[#38BDF8] bg-[#18384F]'
                      : 'border-white/15 bg-[#152838] hover:border-[#E5C17B]/60'
                  }`}
                  style={{ boxShadow: `inset 0 -3px 0 ${ONET_COLORS[(val - 1) % ONET_COLORS.length]}55` }}
                >
                  {ONET_ICONS[(val - 1) % ONET_ICONS.length]}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

// ================= #105 ARROW GO (سهم الانطلاق) =================
type Dir = 'up' | 'down' | 'left' | 'right';
const DIR_DELTA: Record<Dir, [number, number]> = {
  up: [-1, 0],
  down: [1, 0],
  left: [0, -1],
  right: [0, 1],
};
const DIR_SYMBOL: Record<Dir, string> = {
  up: '↑',
  down: '↓',
  left: '←',
  right: '→',
};

function canArrowEscape(board: (Dir | null)[][], n: number, r: number, c: number): boolean {
  const dir = board[r][c];
  if (!dir) return false;
  const [dr, dc] = DIR_DELTA[dir];
  let nr = r + dr;
  let nc = c + dc;
  while (nr >= 0 && nr < n && nc >= 0 && nc < n) {
    if (board[nr][nc] !== null) return false;
    nr += dr;
    nc += dc;
  }
  return true;
}

function generateSolvableArrows(n: number): (Dir | null)[][] {
  const allDirs: Dir[] = ['up', 'down', 'left', 'right'];
  for (let attempt = 0; attempt < 24; attempt++) {
    const board: (Dir | null)[][] = Array.from({ length: n }, () => Array(n).fill(null));
    const coords = shuffleArr(
      Array.from({ length: n * n }, (_, i) => ({ r: Math.floor(i / n), c: i % n }))
    );
    // Keep ~80% filled so player sees juicy open lanes immediately
    const fillCount = Math.max(n * n - 3, Math.floor(n * n * 0.85));
    const chosen = coords.slice(0, fillCount);

    for (const pt of chosen) {
      // Pick a direction that currently has NO arrows blocking it forward (reverse insertion!)
      const validDirs = allDirs.filter((d) => {
        const [dr, dc] = DIR_DELTA[d];
        let nr = pt.r + dr;
        let nc = pt.c + dc;
        while (nr >= 0 && nr < n && nc >= 0 && nc < n) {
          if (board[nr][nc] !== null) return false;
          nr += dr;
          nc += dc;
        }
        return true;
      });
      board[pt.r][pt.c] = validDirs.length > 0
        ? validDirs[Math.floor(Math.random() * validDirs.length)]
        : allDirs[Math.floor(Math.random() * 4)];
    }

    // Verify 100% solvable by greedy peel
    const test = board.map((r) => [...r]);
    let changed = true;
    while (changed) {
      changed = false;
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          if (canArrowEscape(test, n, r, c)) {
            test[r][c] = null;
            changed = true;
          }
        }
      }
    }
    if (test.flat().every((v) => v === null)) return board;
  }

  // Deterministic guaranteed-solvable fallback (all pointing outward cleanly)
  return Array.from({ length: n }, (_, r) =>
    Array.from({ length: n }, (_, c) => (c < n / 2 ? 'left' : r < n / 2 ? 'up' : 'right'))
  );
}

const ArrowGoGame: React.FC<GameRuntimeProps> = ({
  resetSignal,
  difficulty,
  level: rawLevel = 1,
  onScoreChange,
  onFinish,
}) => {
  const st = Math.round(effStage(rawLevel));
  const size = difficulty === 'pro' || st >= 7 ? 7 : 6;
  const [board, setBoard] = useState<(Dir | null)[][]>(() => generateSolvableArrows(size));
  const [hearts, setHearts] = useState(3);
  const [score, setScore] = useState(0);
  const [shakeKey, setShakeKey] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const finishedRef = useRef(false);

  useEffect(() => {
    finishedRef.current = false;
    setBoard(generateSolvableArrows(size));
    setHearts(3);
    setScore(0);
    setShakeKey(null);
    setDone(false);
    onScoreChange(0);
  }, [resetSignal, rawLevel, size, onScoreChange]);

  const tap = (r: number, c: number) => {
    if (done || finishedRef.current || !board[r][c]) return;
    soundEngine.unlock();
    if (canArrowEscape(board, size, r, c)) {
      const nb = board.map((row) => [...row]);
      nb[r][c] = null;
      const ns = score + 30;
      setBoard(nb);
      setScore(ns);
      onScoreChange(ns);
      soundEngine.tile(Math.floor(ns / 30));

      if (nb.flat().every((v) => v === null)) {
        finishedRef.current = true;
        const bonus = ns + hearts * 80;
        setScore(bonus);
        setDone(true);
        onScoreChange(bonus);
        soundEngine.levelUp();
        onFinish({ won: true, score: bonus, subtitle: `أطلقت جميع الأسهم بنجاح! (${hearts} قلوب متبقية)` });
      }
    } else {
      const nh = hearts - 1;
      setHearts(nh);
      setShakeKey(`${r}-${c}`);
      window.setTimeout(() => setShakeKey(null), 260);
      soundEngine.tick(false);
      if (nh <= 0) {
        finishedRef.current = true;
        setDone(true);
        soundEngine.gameOver();
        onFinish({ won: false, score, subtitle: 'نفدت الفرص بسبب النقر على أسهم محجوزة!' });
      }
    }
  };

  const leftCount = board.flat().filter(Boolean).length;

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-4 bg-[#07131E] p-4 select-none">
      <div className="flex w-full max-w-[360px] items-center justify-between text-xs font-extrabold">
        <span className="text-[#22D3EE] tabular-nums">الأسهم المتبقية: {leftCount}</span>
        <span className="text-[#FCA5A5]">{'❤'.repeat(Math.max(0, hearts))}{'♡'.repeat(Math.max(0, 3 - hearts))}</span>
      </div>

      <div
        className="grid w-full max-w-[360px] gap-2 rounded-2xl border border-[#22D3EE]/30 bg-[#0D1E2E] p-3"
        style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
      >
        {board.map((row, r) =>
          row.map((dir, c) => {
            if (!dir) return <div key={`${r}-${c}`} className="aspect-square rounded-xl bg-white/[0.03]" />;
            const isShake = shakeKey === `${r}-${c}`;
            const dirColor =
              dir === 'up' ? '#38BDF8' : dir === 'down' ? '#A78BFA' : dir === 'left' ? '#FBBF24' : '#34D399';
            return (
              <button
                key={`${r}-${c}`}
                type="button"
                onClick={() => tap(r, c)}
                className={`flex aspect-square items-center justify-center rounded-xl border-2 bg-[#142B3E] text-2xl font-black transition-transform active:scale-90 ${
                  isShake ? 'translate-x-1 border-[#EF4444] bg-[#451A1A]' : 'border-white/15 hover:border-white/50'
                }`}
                style={{ color: dirColor }}
                aria-label={`سهم ${dir}`}
              >
                {DIR_SYMBOL[dir]}
              </button>
            );
          })
        )}
      </div>
      <p className="text-center text-[11px] font-bold text-[#F4EFE6]/65">
        انقر السهم الذي أمامه طريق فارغ نحو الحافة لينطلق خارج اللوحة
      </p>
    </div>
  );
};

// ================= #106 SLIDE OUT PUZZLE (لغز الإخراج والانزلاق) =================
interface SlideBlock {
  id: string;
  r: number;
  c: number;
  len: number;
  horiz: boolean;
  target?: boolean;
  color: string;
}

const SLIDE_PRESETS: SlideBlock[][] = [
  // Preset 1: Classic warm-up solved cleanly via right exit on row 2
  [
    { id: 'T', r: 2, c: 0, len: 2, horiz: true, target: true, color: '#EF4444' },
    { id: 'A', r: 0, c: 2, len: 3, horiz: false, color: '#38BDF8' },
    { id: 'B', r: 1, c: 4, len: 3, horiz: false, color: '#F59E0B' },
    { id: 'C', r: 3, c: 1, len: 2, horiz: true, color: '#10B981' },
    { id: 'D', r: 0, c: 0, len: 2, horiz: false, color: '#A78BFA' },
    { id: 'E', r: 5, c: 0, len: 2, horiz: true, color: '#64748B' },
  ],
  // Preset 2
  [
    { id: 'T', r: 2, c: 1, len: 2, horiz: true, target: true, color: '#EF4444' },
    { id: 'A', r: 0, c: 0, len: 2, horiz: true, color: '#10B981' },
    { id: 'B', r: 0, c: 3, len: 3, horiz: false, color: '#38BDF8' },
    { id: 'C', r: 2, c: 4, len: 2, horiz: false, color: '#F59E0B' },
    { id: 'D', r: 3, c: 0, len: 3, horiz: false, color: '#A78BFA' },
    { id: 'E', r: 4, c: 2, len: 2, horiz: true, color: '#FB923C' },
    { id: 'F', r: 1, c: 5, len: 2, horiz: false, color: '#14B8A6' },
  ],
  // Preset 3
  [
    { id: 'T', r: 2, c: 0, len: 2, horiz: true, target: true, color: '#EF4444' },
    { id: 'A', r: 0, c: 2, len: 2, horiz: false, color: '#38BDF8' },
    { id: 'B', r: 1, c: 3, len: 3, horiz: false, color: '#F59E0B' },
    { id: 'C', r: 0, c: 4, len: 2, horiz: true, color: '#10B981' },
    { id: 'D', r: 2, c: 5, len: 3, horiz: false, color: '#A78BFA' },
    { id: 'E', r: 4, c: 1, len: 2, horiz: true, color: '#64748B' },
    { id: 'F', r: 3, c: 0, len: 2, horiz: false, color: '#FB7185' },
  ],
  // Preset 4
  [
    { id: 'T', r: 2, c: 1, len: 2, horiz: true, target: true, color: '#EF4444' },
    { id: 'A', r: 0, c: 1, len: 2, horiz: true, color: '#14B8A6' },
    { id: 'B', r: 0, c: 4, len: 3, horiz: false, color: '#38BDF8' },
    { id: 'C', r: 1, c: 3, len: 2, horiz: false, color: '#F59E0B' },
    { id: 'D', r: 3, c: 2, len: 3, horiz: true, color: '#A78BFA' },
    { id: 'E', r: 4, c: 0, len: 2, horiz: true, color: '#10B981' },
    { id: 'F', r: 1, c: 0, len: 3, horiz: false, color: '#64748B' },
  ],
  // Preset 5: Dual Lock Gate
  [
    { id: 'T', r: 2, c: 0, len: 2, horiz: true, target: true, color: '#EF4444' },
    { id: 'A', r: 0, c: 3, len: 3, horiz: false, color: '#38BDF8' },
    { id: 'B', r: 3, c: 2, len: 2, horiz: true, color: '#10B981' },
    { id: 'C', r: 5, c: 3, len: 2, horiz: true, color: '#F59E0B' },
    { id: 'D', r: 0, c: 0, len: 2, horiz: true, color: '#A78BFA' },
    { id: 'E', r: 2, c: 5, len: 2, horiz: false, color: '#FB7185' },
    { id: 'F', r: 3, c: 0, len: 2, horiz: false, color: '#64748B' },
  ],
  // Preset 6: Twin Pillar Vault
  [
    { id: 'T', r: 2, c: 1, len: 2, horiz: true, target: true, color: '#EF4444' },
    { id: 'A', r: 0, c: 0, len: 3, horiz: false, color: '#64748B' },
    { id: 'B', r: 0, c: 3, len: 3, horiz: false, color: '#38BDF8' },
    { id: 'C', r: 1, c: 4, len: 2, horiz: false, color: '#F59E0B' },
    { id: 'D', r: 3, c: 1, len: 3, horiz: true, color: '#10B981' },
    { id: 'E', r: 5, c: 1, len: 2, horiz: true, color: '#A78BFA' },
    { id: 'F', r: 4, c: 0, len: 2, horiz: true, color: '#14B8A6' },
    { id: 'G', r: 0, c: 4, len: 2, horiz: true, color: '#FB923C' },
  ],
  // Preset 7: Triple Exit Barrier
  [
    { id: 'T', r: 2, c: 0, len: 2, horiz: true, target: true, color: '#EF4444' },
    { id: 'A', r: 0, c: 2, len: 3, horiz: false, color: '#38BDF8' },
    { id: 'B', r: 0, c: 4, len: 2, horiz: false, color: '#F59E0B' },
    { id: 'C', r: 2, c: 4, len: 2, horiz: false, color: '#FB7185' },
    { id: 'D', r: 3, c: 2, len: 2, horiz: true, color: '#10B981' },
    { id: 'E', r: 4, c: 0, len: 2, horiz: true, color: '#A78BFA' },
    { id: 'F', r: 2, c: 5, len: 2, horiz: false, color: '#14B8A6' },
    { id: 'G', r: 5, c: 3, len: 3, horiz: true, color: '#64748B' },
  ],
  // Preset 8: Grand Vault Master
  [
    { id: 'T', r: 2, c: 0, len: 2, horiz: true, target: true, color: '#EF4444' },
    { id: 'A', r: 0, c: 2, len: 3, horiz: false, color: '#38BDF8' },
    { id: 'B', r: 0, c: 3, len: 2, horiz: true, color: '#14B8A6' },
    { id: 'C', r: 1, c: 3, len: 2, horiz: false, color: '#F59E0B' },
    { id: 'D', r: 2, c: 5, len: 2, horiz: false, color: '#FB7185' },
    { id: 'E', r: 3, c: 1, len: 2, horiz: true, color: '#10B981' },
    { id: 'F', r: 4, c: 0, len: 2, horiz: false, color: '#64748B' },
    { id: 'G', r: 4, c: 4, len: 2, horiz: true, color: '#A78BFA' },
    { id: 'H', r: 5, c: 3, len: 2, horiz: true, color: '#FB923C' },
  ],
];

const SlideOutPuzzleGame: React.FC<GameRuntimeProps> = ({
  resetSignal,
  level: rawLevel = 1,
  onScoreChange,
  onFinish,
}) => {
  const N = 6;
  const presetIdx = (Math.max(1, Math.round(rawLevel)) - 1) % SLIDE_PRESETS.length;
  const [blocks, setBlocks] = useState<SlideBlock[]>(() => SLIDE_PRESETS[presetIdx].map((b) => ({ ...b })));
  const [moves, setMoves] = useState(0);
  const [done, setDone] = useState(false);
  const dragRef = useRef<{ id: string; startX: number; startY: number; origR: number; origC: number } | null>(null);
  const boardRef = useRef<HTMLDivElement | null>(null);
  const finishedRef = useRef(false);

  useEffect(() => {
    finishedRef.current = false;
    setBlocks(SLIDE_PRESETS[presetIdx].map((b) => ({ ...b })));
    setMoves(0);
    setDone(false);
    onScoreChange(0);
  }, [resetSignal, presetIdx, onScoreChange]);

  const canPlace = (list: SlideBlock[], moving: SlideBlock, nr: number, nc: number): boolean => {
    if (moving.horiz) {
      if (nc < 0 || nc + moving.len > N) return false;
    } else {
      if (nr < 0 || nr + moving.len > N) return false;
    }
    for (const o of list) {
      if (o.id === moving.id) continue;
      for (let i = 0; i < moving.len; i++) {
        const ar = moving.horiz ? nr : nr + i;
        const ac = moving.horiz ? nc + i : nc;
        for (let j = 0; j < o.len; j++) {
          const br = o.horiz ? o.r : o.r + j;
          const bc = o.horiz ? o.c + j : o.c;
          if (ar === br && ac === bc) return false;
        }
      }
    }
    return true;
  };

  const slideStep = (id: string, delta: number) => {
    if (done || finishedRef.current) return;
    soundEngine.unlock();
    const cur = blocks.find((b) => b.id === id);
    if (!cur) return;
    const nr = cur.horiz ? cur.r : cur.r + delta;
    const nc = cur.horiz ? cur.c + delta : cur.c;
    if (!canPlace(blocks, cur, nr, nc)) return;
    const next = blocks.map((b) => (b.id === id ? { ...b, r: nr, c: nc } : b));
    const nm = moves + 1;
    setBlocks(next);
    setMoves(nm);
    onScoreChange(nm);
    soundEngine.woodTap(1.0);

    const target = next.find((b) => b.target);
    if (target && target.c + target.len === N) {
      finishedRef.current = true;
      setDone(true);
      soundEngine.levelUp();
      onFinish({ won: true, score: nm, subtitle: `أخرجت القطعة الذهبية في ${nm} حركة!` });
    }
  };

  const onBlockDown = (ev: React.PointerEvent, b: SlideBlock) => {
    if (done || finishedRef.current) return;
    ev.stopPropagation();
    soundEngine.unlock();
    dragRef.current = { id: b.id, startX: ev.clientX, startY: ev.clientY, origR: b.r, origC: b.c };
    (ev.currentTarget as HTMLElement).setPointerCapture?.(ev.pointerId);
  };

  const onBoardMove = (ev: React.PointerEvent) => {
    const drag = dragRef.current;
    const el = boardRef.current;
    if (!drag || !el || done || finishedRef.current) return;
    const cur = blocks.find((b) => b.id === drag.id);
    if (!cur) return;
    const cellPx = el.getBoundingClientRect().width / N;
    const diff = cur.horiz ? ev.clientX - drag.startX : ev.clientY - drag.startY;
    const steps = Math.round(diff / Math.max(24, cellPx));
    if (steps === 0) return;

    const sign = steps > 0 ? 1 : -1;
    const nextPos = cur.horiz ? cur.c + sign : cur.r + sign;
    const nr = cur.horiz ? cur.r : nextPos;
    const nc = cur.horiz ? nextPos : cur.c;
    if (canPlace(blocks, cur, nr, nc)) {
      drag.startX = ev.clientX;
      drag.startY = ev.clientY;
      slideStep(cur.id, sign);
    }
  };

  const onBoardUp = () => {
    dragRef.current = null;
  };

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[#1A120B] p-4 select-none">
      <div className="flex w-full max-w-[356px] items-center justify-between text-xs font-extrabold">
        <span className="text-[#FDE047] tabular-nums">الحركات: {moves}</span>
        <button
          type="button"
          onClick={() => {
            finishedRef.current = false;
            setBlocks(SLIDE_PRESETS[presetIdx].map((b) => ({ ...b })));
            setMoves(0);
            setDone(false);
            onScoreChange(0);
          }}
          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#E5C17B]/40 bg-[#2C1F14] px-2.5 text-[11px] font-bold text-[#FDE68A]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          إعادة
        </button>
      </div>

      <div
        ref={boardRef}
        onPointerMove={onBoardMove}
        onPointerUp={onBoardUp}
        onPointerCancel={onBoardUp}
        className="relative aspect-square w-full max-w-[356px] touch-none rounded-2xl border-4 border-[#92400E] bg-[#2D1E13] p-1"
      >
        {/* Right-edge exit gate marker on row 2 */}
        <div
          className="pointer-events-none absolute -right-2 z-10 flex items-center justify-center rounded-r-md bg-[#FACC15] px-1 text-[10px] font-black text-[#1A120B]"
          style={{ top: `${(2 / N) * 100}%`, height: `${(1 / N) * 100}%` }}
        >
          ←
        </div>

        {/* Subtle grid cells */}
        <div className="grid h-full w-full grid-cols-6 grid-rows-6 gap-1">
          {Array.from({ length: N * N }, (_, i) => (
            <div key={i} className="rounded-md bg-black/25" />
          ))}
        </div>

        {/* Sliding blocks */}
        {blocks.map((b) => (
          <div
            key={b.id}
            onPointerDown={(e) => onBlockDown(e, b)}
            className="absolute flex cursor-grab items-center justify-center rounded-xl border-2 border-white/25 font-black text-white shadow-lg transition-all duration-100 active:cursor-grabbing"
            style={{
              left: `calc(${(b.c / N) * 100}% + 3px)`,
              top: `calc(${(b.r / N) * 100}% + 3px)`,
              width: `calc(${((b.horiz ? b.len : 1) / N) * 100}% - 6px)`,
              height: `calc(${((b.horiz ? 1 : b.len) / N) * 100}% - 6px)`,
              backgroundColor: b.color,
              borderColor: b.target ? '#FEF08A' : 'rgba(255,255,255,0.28)',
            }}
          >
            {b.target ? '★→' : b.horiz ? '↔' : '↕'}
          </div>
        ))}
      </div>
      <p className="text-center text-[11px] font-bold text-[#FDE68A]/75">
        اسحب الكتل لإخراج القطعة الحمراء الذهبية من البوابة اليمنى
      </p>
    </div>
  );
};

export const PuzzlePack110: React.FC<GameRuntimeProps> = (props) => {
  switch (props.game.engine) {
    case 'paoPaoOnet':
      return <PaoPaoOnetGame {...props} />;
    case 'arrowGo':
      return <ArrowGoGame {...props} />;
    case 'slideOutPuzzle':
      return <SlideOutPuzzleGame {...props} />;
    default:
      return null;
  }
};
