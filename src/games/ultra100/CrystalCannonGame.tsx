import React, { useEffect, useRef } from 'react';
import {
  JuiceFX,
  clampStage,
  diffFactor,
  drawArenaFrame,
  drawBloomOrb,
  drawGlossySphere,
  drawSpotlightVignette,
  effStage,
  fitViewport,
  getSurfacePattern,
} from '../../game/realEngine';
import { soundEngine } from '../../game/sound';
import { GameRuntimeProps } from '../../hub/types';

const VW = 540;
const VH = 820;
const WALL_L = 34;
const WALL_R = VW - 34;
const TOP_BASE = 84;
const DANGER_Y = VH - 165;
const R = 21;
const HEX_W = R * 2 + 2;
const HEX_H = Math.round(R * 1.78);
const COLS_EVEN = 10;
const COLS_ODD = 9;
const MAX_ROWS = 14;

const CRYSTAL_COLORS = [
  '#EF4444', // Ruby
  '#10B981', // Emerald
  '#38BDF8', // Sapphire
  '#F59E0B', // Amber
  '#A855F7', // Amethyst
  '#F472B6', // Rose Quartz
];

function seededRand(seed: number): () => number {
  let s = (seed * 2654435761) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function rowCols(row: number): number {
  return row % 2 === 0 ? COLS_EVEN : COLS_ODD;
}

function cellCenter(row: number, col: number, dropOffY: number): { x: number; y: number } {
  const cols = rowCols(row);
  const totalW = (cols - 1) * HEX_W;
  const startX = (VW - totalW) * 0.5;
  return {
    x: startX + col * HEX_W,
    y: TOP_BASE + dropOffY + row * HEX_H + R,
  };
}

function getNeighbors(row: number, col: number): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  const even = row % 2 === 0;
  const candidates: Array<[number, number]> = even
    ? [
        [row, col - 1],
        [row, col + 1],
        [row - 1, col - 1],
        [row - 1, col],
        [row + 1, col - 1],
        [row + 1, col],
      ]
    : [
        [row, col - 1],
        [row, col + 1],
        [row - 1, col],
        [row - 1, col + 1],
        [row + 1, col],
        [row + 1, col + 1],
      ];
  for (const [nr, nc] of candidates) {
    if (nr >= 0 && nr < MAX_ROWS && nc >= 0 && nc < rowCols(nr)) {
      out.push([nr, nc]);
    }
  }
  return out;
}

interface FallingGem {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: number;
  rot: number;
}

export const CrystalCannonGame: React.FC<GameRuntimeProps> = ({
  resetSignal,
  difficulty,
  level = 1,
  onScoreChange,
  onFinish,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onScoreRef = useRef(onScoreChange);
  const onFinishRef = useRef(onFinish);
  onScoreRef.current = onScoreChange;
  onFinishRef.current = onFinish;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const realStage = clampStage(level);
    const lv = effStage(realStage);
    const df = diffFactor(difficulty, realStage);
    const rng = seededRand(realStage * 97 + 13);

    const isBoss = realStage % 10 === 0;
    const numColors = Math.min(CRYSTAL_COLORS.length, 3 + Math.floor((lv - 1) / 2.0) + (isBoss ? 1 : 0));
    const initRows = Math.min(8, 4 + Math.floor((lv - 1) / 2.6) + (isBoss ? 1 : 0));
    const shotsPerDrop = Math.max(4, Math.round((10.5 - lv * 0.48 - (isBoss ? 1 : 0)) / (difficulty === 'pro' ? 1.15 : 1)));
    const patternType = (realStage - 1) % 8;

    const grid: number[][] = Array.from({ length: MAX_ROWS }, (_, r) =>
      Array.from({ length: rowCols(r) }, () => -1)
    );

    // Deterministic unique formation per stage (1..100) across 8 architectural silhouettes
    for (let r = 0; r < initRows; r++) {
      const cols = rowCols(r);
      const mid = (cols - 1) * 0.5;
      for (let c = 0; c < cols; c++) {
        let place = true;
        if (patternType === 1) place = Math.abs(c - mid) >= (r < 2 ? 0 : 1.1) || r === initRows - 1;
        else if (patternType === 2) place = (r + c) % 2 === 0 || r <= 1;
        else if (patternType === 3) place = Math.abs(c - mid) <= cols * 0.5 - r * 0.42;
        else if (patternType === 4) place = c <= 2 || c >= cols - 3 || r <= 1;
        else if (patternType === 5) place = rng() > 0.16 || r <= 1;
        else if (patternType === 6) place = Math.abs(c - mid) <= 1.2 + Math.abs(r - initRows * 0.45) * 0.9; // X-hourglass
        else if (patternType === 7) place = r === 0 || Math.abs(c - mid) >= 2.2 || (r >= 2 && r <= initRows - 2 && Math.abs(c - mid) <= 1.1); // Fortress twin arches
        if (place) {
          // Cluster colors gently so openings stay fun and strategic
          const prevColor = c > 0 && grid[r][c - 1] >= 0 ? grid[r][c - 1] : -1;
          const bandColor = (r + (patternType % 3)) % numColors;
          grid[r][c] = prevColor >= 0 && rng() < 0.34 ? prevColor : (patternType === 7 && r % 2 === 0 ? bandColor : Math.floor(rng() * numColors));
        }
      }
    }

    const availableColors = (): number[] => {
      const set = new Set<number>();
      for (let r = 0; r < MAX_ROWS; r++) {
        for (let c = 0; c < rowCols(r); c++) {
          if (grid[r][c] >= 0) set.add(grid[r][c]);
        }
      }
      return set.size > 0 ? Array.from(set) : [0, 1, 2];
    };

    const pickColor = (): number => {
      const pool = availableColors();
      return pool[Math.floor(Math.random() * pool.length)];
    };

    let vp = fitViewport(canvas, VW, VH);
    const fx = new JuiceFX();
    const onResize = () => {
      vp = fitViewport(canvas, VW, VH);
    };
    window.addEventListener('resize', onResize);

    const cannonX = VW * 0.5;
    const cannonY = VH - 82;
    let aimAngle = -Math.PI * 0.5;
    let currentColor = pickColor();
    let nextColor = pickColor();
    let activeShot: { x: number; y: number; vx: number; vy: number; color: number } | null = null;
    const falling: FallingGem[] = [];
    let score = 0;
    let shotsSinceDrop = 0;
    let dropOffY = 0;
    let dropCount = 0;
    let combo = 0;
    let ended = false;
    let time = 0;
    let dragging = false;

    const toArena = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (clientX - rect.left - vp.ox) / vp.scale,
        y: (clientY - rect.top - vp.oy) / vp.scale,
      };
    };

    const updateAim = (clientX: number, clientY: number) => {
      const p = toArena(clientX, clientY);
      const dx = p.x - cannonX;
      const dy = p.y - cannonY;
      let ang = Math.atan2(dy, dx);
      if (ang > -0.18 || ang < -Math.PI + 0.18) {
        if (dx >= 0) ang = -0.18;
        else ang = -Math.PI + 0.18;
      }
      aimAngle = Math.max(-Math.PI + 0.18, Math.min(-0.18, ang));
    };

    const fire = () => {
      if (ended || activeShot) return;
      soundEngine.unlock();
      const spd = 880;
      activeShot = {
        x: cannonX + Math.cos(aimAngle) * 44,
        y: cannonY + Math.sin(aimAngle) * 44,
        vx: Math.cos(aimAngle) * spd,
        vy: Math.sin(aimAngle) * spd,
        color: currentColor,
      };
      currentColor = nextColor;
      nextColor = pickColor();
      soundEngine.clink(0.5);
      fx.burst(activeShot.x, activeShot.y, CRYSTAL_COLORS[activeShot.color], 6, 120, 40);
    };

    const onDown = (e: PointerEvent) => {
      soundEngine.unlock();
      dragging = true;
      updateAim(e.clientX, e.clientY);
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging && e.pointerType === 'touch') return;
      updateAim(e.clientX, e.clientY);
    };
    const onUp = (e: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      updateAim(e.clientX, e.clientY);
      fire();
    };

    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    const checkRemaining = (): number => {
      let n = 0;
      for (let r = 0; r < MAX_ROWS; r++) {
        for (let c = 0; c < rowCols(r); c++) {
          if (grid[r][c] >= 0) n++;
        }
      }
      return n;
    };

    const checkDanger = (): boolean => {
      for (let r = 0; r < MAX_ROWS; r++) {
        for (let c = 0; c < rowCols(r); c++) {
          if (grid[r][c] >= 0 && cellCenter(r, c, dropOffY).y + R >= DANGER_Y) {
            return true;
          }
        }
      }
      return false;
    };

    const snapCrystal = (sx: number, sy: number, color: number) => {
      let bestR = 0;
      let bestC = 0;
      let bestD = Infinity;
      for (let r = 0; r < MAX_ROWS; r++) {
        for (let c = 0; c < rowCols(r); c++) {
          if (grid[r][c] !== -1) continue;
          const pt = cellCenter(r, c, dropOffY);
          const d = Math.hypot(pt.x - sx, pt.y - sy);
          if (d < bestD) {
            bestD = d;
            bestR = r;
            bestC = c;
          }
        }
      }
      grid[bestR][bestC] = color;

      // BFS match same color
      const visited = new Set<string>();
      const queue: Array<[number, number]> = [[bestR, bestC]];
      const matched: Array<[number, number]> = [];
      visited.add(`${bestR},${bestC}`);
      while (queue.length > 0) {
        const [cr, cc] = queue.shift()!;
        matched.push([cr, cc]);
        for (const [nr, nc] of getNeighbors(cr, cc)) {
          const key = `${nr},${nc}`;
          if (!visited.has(key) && grid[nr][nc] === color) {
            visited.add(key);
            queue.push([nr, nc]);
          }
        }
      }

      if (matched.length >= 3) {
        combo++;
        const hex = CRYSTAL_COLORS[color];
        for (const [mr, mc] of matched) {
          const pt = cellCenter(mr, mc, dropOffY);
          grid[mr][mc] = -1;
          fx.burst(pt.x, pt.y, hex, 10, 210, 120);
          fx.ring(pt.x, pt.y, R * 1.9, hex);
        }
        const gain = Math.round(matched.length * 25 * (1 + (combo - 1) * 0.35) * df.mult);
        score += gain;
        const centerPt = cellCenter(bestR, bestC, dropOffY);
        fx.text(centerPt.x, centerPt.y, combo > 1 ? `+${gain} ×${combo}` : `+${gain}`, '#FDE047', 24);
        fx.kickShake(Math.min(10, 3 + matched.length * 0.8));
        soundEngine.catchBall(combo, matched.length);

        // Find connected-to-ceiling crystals via BFS from row 0
        const anchored = new Set<string>();
        const aq: Array<[number, number]> = [];
        for (let c = 0; c < rowCols(0); c++) {
          if (grid[0][c] >= 0) {
            anchored.add(`0,${c}`);
            aq.push([0, c]);
          }
        }
        while (aq.length > 0) {
          const [ar, ac] = aq.shift()!;
          for (const [nr, nc] of getNeighbors(ar, ac)) {
            const key = `${nr},${nc}`;
            if (!anchored.has(key) && grid[nr][nc] >= 0) {
              anchored.add(key);
              aq.push([nr, nc]);
            }
          }
        }

        let dropped = 0;
        for (let r = 0; r < MAX_ROWS; r++) {
          for (let c = 0; c < rowCols(r); c++) {
            if (grid[r][c] >= 0 && !anchored.has(`${r},${c}`)) {
              const pt = cellCenter(r, c, dropOffY);
              falling.push({
                x: pt.x,
                y: pt.y,
                vx: (Math.random() - 0.5) * 140,
                vy: -90 - Math.random() * 80,
                color: grid[r][c],
                rot: Math.random() * 6,
              });
              grid[r][c] = -1;
              dropped++;
            }
          }
        }
        if (dropped > 0) {
          const bonus = Math.round(dropped * 45 * df.mult);
          score += bonus;
          fx.text(VW * 0.5, 290, `سقوط حر! +${bonus}`, '#34D399', 26);
        }
      } else {
        combo = 0;
        soundEngine.clink(0.28);
      }

      onScoreRef.current(score);

      if (checkRemaining() === 0) {
        const clearBonus = Math.round(250 * df.mult);
        score += clearBonus;
        onScoreRef.current(score);
        ended = true;
        soundEngine.levelUp();
        onFinishRef.current({ won: true, score, subtitle: `طهّرت جميع بلورات المرحلة ${realStage}!` });
        return;
      }

      shotsSinceDrop++;
      if (shotsSinceDrop >= shotsPerDrop) {
        shotsSinceDrop = 0;
        dropCount++;
        dropOffY += Math.round(HEX_H * 0.62);
        fx.kickShake(4);
      }

      if (checkDanger()) {
        ended = true;
        soundEngine.gameOver();
        onFinishRef.current({ won: false, score, subtitle: `وصلت البلورات إلى الخط الذهبي · المرحلة ${realStage}` });
        return;
      }

      // Ensure held colors still exist on board
      const pool = availableColors();
      if (!pool.includes(currentColor)) currentColor = pool[0];
      if (!pool.includes(nextColor)) nextColor = pool[pool.length > 1 ? 1 : 0];
    };

    const drawAimLine = () => {
      if (activeShot || ended) return;
      ctx.save();
      let ax = cannonX + Math.cos(aimAngle) * 44;
      let ay = cannonY + Math.sin(aimAngle) * 44;
      let vx = Math.cos(aimAngle);
      let vy = Math.sin(aimAngle);
      ctx.strokeStyle = CRYSTAL_COLORS[currentColor];
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 9]);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      for (let step = 0; step < 34; step++) {
        ax += vx * 16;
        ay += vy * 16;
        if (ax < WALL_L + R) {
          ax = WALL_L + R;
          vx = Math.abs(vx);
        } else if (ax > WALL_R - R) {
          ax = WALL_R - R;
          vx = -Math.abs(vx);
        }
        ctx.lineTo(ax, ay);
        if (ay < TOP_BASE + dropOffY + R) break;
        let hit = false;
        for (let r = 0; r < MAX_ROWS && !hit; r++) {
          for (let c = 0; c < rowCols(r); c++) {
            if (grid[r][c] < 0) continue;
            const pt = cellCenter(r, c, dropOffY);
            if (Math.hypot(pt.x - ax, pt.y - ay) < R * 1.85) {
              hit = true;
              break;
            }
          }
        }
        if (hit) break;
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    };

    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.033, Math.max(0.001, (now - last) / 1000));
      last = now;
      time += dt;

      if (!ended && activeShot) {
        const subSteps = 3;
        const sdt = dt / subSteps;
        for (let s = 0; s < subSteps && activeShot; s++) {
          activeShot.x += activeShot.vx * sdt;
          activeShot.y += activeShot.vy * sdt;
          if (activeShot.x < WALL_L + R) {
            activeShot.x = WALL_L + R;
            activeShot.vx = Math.abs(activeShot.vx);
            soundEngine.clink(0.2);
          } else if (activeShot.x > WALL_R - R) {
            activeShot.x = WALL_R - R;
            activeShot.vx = -Math.abs(activeShot.vx);
            soundEngine.clink(0.2);
          }
          let collided = activeShot.y <= TOP_BASE + dropOffY + R;
          if (!collided) {
            for (let r = 0; r < MAX_ROWS && !collided; r++) {
              for (let c = 0; c < rowCols(r); c++) {
                if (grid[r][c] < 0) continue;
                const pt = cellCenter(r, c, dropOffY);
                if (Math.hypot(pt.x - activeShot.x, pt.y - activeShot.y) <= R * 1.84) {
                  collided = true;
                  break;
                }
              }
            }
          }
          if (collided) {
            const shot = activeShot;
            activeShot = null;
            snapCrystal(shot.x, shot.y, shot.color);
          }
        }
      }

      for (let i = falling.length - 1; i >= 0; i--) {
        const g = falling[i];
        g.vy += 680 * dt;
        g.x += g.vx * dt;
        g.y += g.vy * dt;
        g.rot += dt * 4;
        if (g.y > VH + 60) falling.splice(i, 1);
      }

      fx.step(dt);
      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);

      // Background slate + ambient crystal cavern lighting
      ctx.fillStyle = getSurfacePattern(ctx, 'carbon') ?? '#08121A';
      ctx.fillRect(0, 0, VW, VH);
      const bg = ctx.createLinearGradient(0, 0, 0, VH);
      bg.addColorStop(0, 'rgba(14, 34, 54, 0.9)');
      bg.addColorStop(0.55, 'rgba(7, 15, 25, 0.94)');
      bg.addColorStop(1, 'rgba(19, 14, 28, 0.96)');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, VW, VH);

      // Golden side rails
      ctx.strokeStyle = 'rgba(229,193,123,0.45)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(WALL_L, TOP_BASE - 10);
      ctx.lineTo(WALL_L, DANGER_Y + 40);
      ctx.moveTo(WALL_R, TOP_BASE - 10);
      ctx.lineTo(WALL_R, DANGER_Y + 40);
      ctx.stroke();

      // Ceiling bar
      const ceilY = TOP_BASE + dropOffY;
      const ceilGrad = ctx.createLinearGradient(0, ceilY - 18, 0, ceilY);
      ceilGrad.addColorStop(0, '#4A381D');
      ceilGrad.addColorStop(1, '#E5C17B');
      ctx.fillStyle = ceilGrad;
      ctx.fillRect(WALL_L - 2, ceilY - 12, WALL_R - WALL_L + 4, 12);

      // Danger line
      ctx.save();
      ctx.strokeStyle = 'rgba(239,68,68,0.52)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.moveTo(WALL_L, DANGER_Y);
      ctx.lineTo(WALL_R, DANGER_Y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // HUD bar
      ctx.fillStyle = 'rgba(8,17,26,0.82)';
      ctx.beginPath();
      ctx.roundRect(22, 18, VW - 44, 46, 14);
      ctx.fill();
      ctx.strokeStyle = 'rgba(229,193,123,0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#E5C17B';
      ctx.font = '800 17px "Cairo", sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(`المرحلة ${realStage} · الباقي ${checkRemaining()}`, VW - 38, 41);
      ctx.fillStyle = '#38BDF8';
      ctx.textAlign = 'left';
      ctx.fillText(`السقف بعد: ${shotsPerDrop - shotsSinceDrop} رميات`, 38, 41);

      // Draw hanging hexagonal crystals
      for (let r = 0; r < MAX_ROWS; r++) {
        for (let c = 0; c < rowCols(r); c++) {
          const ci = grid[r][c];
          if (ci < 0) continue;
          const pt = cellCenter(r, c, dropOffY);
          const col = CRYSTAL_COLORS[ci];
          drawBloomOrb(ctx, pt.x, pt.y, R * 1.35, col, 0.22);
          drawGlossySphere(ctx, pt.x, pt.y, R, col, { rimColor: 'rgba(255,255,255,0.45)' });
        }
      }

      // Draw falling detached avalanche crystals
      for (const g of falling) {
        drawGlossySphere(ctx, g.x, g.y, R, CRYSTAL_COLORS[g.color], { rimColor: '#FFF4DC' });
      }

      drawAimLine();

      // Active projectile crystal
      if (activeShot) {
        drawBloomOrb(ctx, activeShot.x, activeShot.y, R * 1.85, CRYSTAL_COLORS[activeShot.color], 0.45);
        drawGlossySphere(ctx, activeShot.x, activeShot.y, R, CRYSTAL_COLORS[activeShot.color], { rimColor: '#FFFFFF' });
      }

      // Next crystal preview chamber
      ctx.fillStyle = 'rgba(12,24,36,0.88)';
      ctx.beginPath();
      ctx.roundRect(42, cannonY - 34, 68, 68, 16);
      ctx.fill();
      ctx.strokeStyle = 'rgba(229,193,123,0.45)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#F4EFE6';
      ctx.font = '700 11px "Cairo", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('التالي', 76, cannonY - 22);
      drawGlossySphere(ctx, 76, cannonY + 8, 15, CRYSTAL_COLORS[nextColor]);

      // Brass-and-gold rotating cannon turret
      ctx.save();
      ctx.translate(cannonX, cannonY);
      ctx.rotate(aimAngle + Math.PI * 0.5);
      const barrel = ctx.createLinearGradient(-16, 0, 16, 0);
      barrel.addColorStop(0, '#8A6325');
      barrel.addColorStop(0.5, '#F6DDA2');
      barrel.addColorStop(1, '#8A6325');
      ctx.fillStyle = barrel;
      ctx.beginPath();
      ctx.roundRect(-14, -52, 28, 52, 8);
      ctx.fill();
      ctx.fillStyle = '#0F1C2A';
      ctx.fillRect(-10, -48, 20, 10);
      ctx.restore();

      // Cannon base pedestal
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.arc(cannonX, cannonY, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#E5C17B';
      ctx.lineWidth = 4;
      ctx.stroke();
      drawBloomOrb(ctx, cannonX, cannonY, 26 + Math.sin(time * 4) * 3, CRYSTAL_COLORS[currentColor], 0.35);
      drawGlossySphere(ctx, cannonX, cannonY, R, CRYSTAL_COLORS[currentColor], { rimColor: '#FFF4DC' });

      // Subtle footer cue
      ctx.fillStyle = 'rgba(244,239,230,0.68)';
      ctx.font = '700 13px "Cairo", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`اسحب للتصويب بالارتداد · أفلت لإطلاق البلورة`, VW * 0.5, VH - 24);
      if (dropCount > 0) {
        ctx.fillStyle = 'rgba(251,191,36,0.6)';
        ctx.font = '700 11px "Cairo", sans-serif';
        ctx.fillText(`نزول السقف: ${dropCount}`, VW - 78, cannonY + 8);
      }

      drawSpotlightVignette(ctx, VW, VH, 0.28);
      fx.render(ctx);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [resetSignal, difficulty, level]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#07111A]" />;
};
