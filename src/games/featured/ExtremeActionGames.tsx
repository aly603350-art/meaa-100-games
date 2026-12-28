import React, { useEffect, useRef, useState } from 'react';
import { Flame, Shield, Zap } from 'lucide-react';
import { diffFactor, drawArenaFrame, fitViewport, JuiceFX } from '../../game/realEngine';
import { soundEngine } from '../../game/sound';
import { GameRuntimeProps } from '../../hub/types';

// ================= 23. DRIFT RACER GT (NIGHT ASPHALT DRIFTING) =================
interface SkidMark {
  x1: number; y1: number; x2: number; y2: number; alpha: number;
}
interface TrafficCar {
  x: number; y: number; lane: number; speed: number; color: string; kind: 'car' | 'cone' | 'coin';
  w: number; h: number; passed: boolean;
}

const DriftRacerGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const nitroReqRef = useRef(false);
  const steerRef = useRef<number>(0); // -1, 0, 1
  const onScoreRef = useRef(onScoreChange);
  const onFinishRef = useRef(onFinish);
  onScoreRef.current = onScoreChange;
  onFinishRef.current = onFinish;
  const [nitroPct, setNitroPct] = useState(50);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const VW = 540;
    const VH = 780;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const df = diffFactor(difficulty);
    const fx = new JuiceFX();

    const roadLeft = 82;
    const roadRight = VW - 82;
    const roadW = roadRight - roadLeft;
    const laneCount = 4;
    const laneW = roadW / laneCount;

    let carX = VW / 2;
    const carY = VH - 165;
    let carVx = 0;
    let carAngle = 0;
    let targetX: number | null = null;
    let scrollY = 0;
    let speed = 340 * df.speed;
    let nitro = 55;
    let nitroActive = false;
    let score = 0;
    let driftCombo = 0;
    let hp = 3;
    let invuln = 0;
    let spawnTimer = 0.7;
    let coinTimer = 1.2;
    let ended = false;
    let hudTimer = 0;
    let prevLeftWheel = { x: carX - 18, y: carY + 24 };
    let prevRightWheel = { x: carX + 18, y: carY + 24 };

    const skids: SkidMark[] = [];
    const entities: TrafficCar[] = [];
    const keys = new Set<string>();
    const rivalColors = ['#E05A47', '#38BDF8', '#A78BFA', '#F4EFE6', '#F59E0B', '#10B981'];

    const spawnTraffic = () => {
      const lane = Math.floor(Math.random() * laneCount);
      const cx = roadLeft + lane * laneW + laneW / 2;
      const roll = Math.random();
      if (roll < 0.22) {
        entities.push({ x: cx, y: -50, lane, speed: 0, color: '#F59E0B', kind: 'cone', w: 28, h: 28, passed: false });
      } else {
        // Avoid spawning right on top of another car in same lane
        if (entities.some((e) => e.lane === lane && e.y < 140)) return;
        const color = rivalColors[Math.floor(Math.random() * rivalColors.length)];
        entities.push({
          x: cx,
          y: -90,
          lane,
          speed: 120 + Math.random() * 90,
          color,
          kind: 'car',
          w: 44,
          h: 82,
          passed: false,
        });
      }
    };

    const spawnCoins = () => {
      const lane = Math.floor(Math.random() * laneCount);
      const cx = roadLeft + lane * laneW + laneW / 2;
      for (let i = 0; i < 3; i++) {
        entities.push({ x: cx, y: -40 - i * 52, lane, speed: 0, color: '#E5C17B', kind: 'coin', w: 24, h: 24, passed: false });
      }
    };

    const toArena = (clientX: number) => {
      const rect = canvas.getBoundingClientRect();
      return (clientX - rect.left - vp.ox) / vp.scale;
    };

    let dragging = false;
    const onPointerDown = (e: PointerEvent) => {
      soundEngine.unlock();
      dragging = true;
      targetX = Math.max(roadLeft + 28, Math.min(roadRight - 28, toArena(e.clientX)));
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      targetX = Math.max(roadLeft + 28, Math.min(roadRight - 28, toArena(e.clientX)));
    };
    const onPointerUp = () => {
      dragging = false;
      targetX = null;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      soundEngine.unlock();
      if (['ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight', 'a', 'd', 'A', 'D'].includes(e.key)) e.preventDefault();
      keys.add(e.key);
      if (e.key === ' ' || e.key === 'Shift') nitroReqRef.current = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.key);
      if (e.key === ' ' || e.key === 'Shift') nitroReqRef.current = false;
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let lastTime = performance.now();
    let raf = 0;

    const drawCar = (x: number, y: number, w: number, h: number, color: string, angle: number, isPlayer: boolean) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      // Contact shadow
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.roundRect(-w / 2 + 4, -h / 2 + 6, w, h, 10);
      ctx.fill();

      // Tires
      ctx.fillStyle = '#0A0D12';
      ctx.fillRect(-w / 2 - 2, -h / 2 + 12, 6, 16);
      ctx.fillRect(w / 2 - 4, -h / 2 + 12, 6, 16);
      ctx.fillRect(-w / 2 - 2, h / 2 - 26, 6, 16);
      ctx.fillRect(w / 2 - 4, h / 2 - 26, 6, 16);

      // Chassis body
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(-w / 2, -h / 2, w, h, 11);
      ctx.fill();
      ctx.strokeStyle = isPlayer ? '#FFF4DC' : 'rgba(255,255,255,0.22)';
      ctx.lineWidth = isPlayer ? 2 : 1;
      ctx.stroke();

      // Racing stripe for player GT
      if (isPlayer) {
        ctx.fillStyle = '#E5C17B';
        ctx.fillRect(-5, -h / 2 + 2, 10, h - 4);
      }

      // Windshield & cabin
      ctx.fillStyle = '#0F1B26';
      ctx.beginPath();
      ctx.roundRect(-w * 0.36, -h * 0.24, w * 0.72, h * 0.42, 7);
      ctx.fill();
      // Roof highlight
      ctx.fillStyle = isPlayer ? '#1E293B' : 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.roundRect(-w * 0.28, -h * 0.1, w * 0.56, h * 0.2, 4);
      ctx.fill();

      // Spoiler
      if (isPlayer) {
        ctx.fillStyle = '#111820';
        ctx.fillRect(-w / 2 - 2, h / 2 - 9, w + 4, 6);
        ctx.fillStyle = '#E5C17B';
        ctx.fillRect(-w / 2 - 2, h / 2 - 9, 4, 6);
        ctx.fillRect(w / 2 - 2, h / 2 - 9, 4, 6);
      }

      // Headlights
      ctx.fillStyle = '#FEF3C7';
      ctx.fillRect(-w * 0.36, -h / 2, 9, 5);
      ctx.fillRect(w * 0.36 - 9, -h / 2, 9, 5);
      if (isPlayer) {
        ctx.fillStyle = nitroActive ? 'rgba(56,189,248,0.22)' : 'rgba(254,243,199,0.13)';
        ctx.beginPath();
        ctx.moveTo(-w * 0.3, -h / 2);
        ctx.lineTo(-w * 0.9, -h / 2 - 140);
        ctx.lineTo(w * 0.9, -h / 2 - 140);
        ctx.lineTo(w * 0.3, -h / 2);
        ctx.closePath();
        ctx.fill();
      }

      // Taillights
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(-w * 0.36, h / 2 - 5, 11, 4);
      ctx.fillRect(w * 0.36 - 11, h / 2 - 5, 11, 4);

      // Nitro flames
      if (isPlayer && nitroActive) {
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.moveTo(-10, h / 2);
        ctx.lineTo(-5, h / 2 + 26 + Math.random() * 14);
        ctx.lineTo(0, h / 2);
        ctx.moveTo(0, h / 2);
        ctx.lineTo(5, h / 2 + 26 + Math.random() * 14);
        ctx.lineTo(10, h / 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(-5, h / 2 + 7, 3.5, 0, Math.PI * 2);
        ctx.arc(5, h / 2 + 7, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (!ended) {
        const keyDir = (keys.has('ArrowRight') || keys.has('d') || keys.has('D') ? 1 : 0) -
                       (keys.has('ArrowLeft') || keys.has('a') || keys.has('A') ? 1 : 0);
        const dir = keyDir !== 0 ? keyDir : steerRef.current;

        if (targetX !== null) {
          const diff = targetX - carX;
          carVx = Math.max(-460, Math.min(460, diff * 7.5));
        } else if (dir !== 0) {
          carVx += dir * 1650 * dt;
          carVx = Math.max(-420, Math.min(420, carVx));
        } else {
          carVx *= Math.pow(0.04, dt);
        }

        carX += carVx * dt;
        if (carX < roadLeft + 26) { carX = roadLeft + 26; carVx = Math.max(0, carVx * -0.2); }
        if (carX > roadRight - 26) { carX = roadRight - 26; carVx = Math.min(0, carVx * -0.2); }

        const targetAngle = Math.max(-0.42, Math.min(0.42, carVx / 760));
        carAngle += (targetAngle - carAngle) * Math.min(1, dt * 12);

        nitroActive = nitroReqRef.current && nitro > 2;
        if (nitroActive) {
          nitro = Math.max(0, nitro - 34 * dt);
          speed = Math.min(760 * df.speed, speed + 450 * dt);
        } else {
          const cruise = (340 + Math.min(240, score * 0.14)) * df.speed;
          speed += (cruise - speed) * Math.min(1, dt * 2.5);
          nitro = Math.min(100, nitro + (Math.abs(carVx) > 150 ? 12 : 4) * dt);
        }

        scrollY += speed * dt;
        score += (speed * dt) * (nitroActive ? 0.08 : 0.045);

        // Drifting skid marks & smoke
        const isDrifting = Math.abs(carAngle) > 0.14 || nitroActive;
        const cos = Math.cos(carAngle), sin = Math.sin(carAngle);
        const lw = { x: carX - 18 * cos - 24 * sin, y: carY - 18 * sin + 24 * cos };
        const rw = { x: carX + 18 * cos - 24 * sin, y: carY + 18 * sin + 24 * cos };
        if (isDrifting) {
          skids.push({ x1: prevLeftWheel.x, y1: prevLeftWheel.y, x2: lw.x, y2: lw.y, alpha: 0.48 });
          skids.push({ x1: prevRightWheel.x, y1: prevRightWheel.y, x2: rw.x, y2: rw.y, alpha: 0.48 });
          if (Math.random() < 0.65) {
            fx.burst(lw.x, lw.y + 4, nitroActive ? '#38BDF8' : '#CBD5E1', 1, 55, 0);
            fx.burst(rw.x, rw.y + 4, nitroActive ? '#38BDF8' : '#CBD5E1', 1, 55, 0);
          }
          driftCombo = Math.min(5, driftCombo + dt * 1.4);
          score += dt * 18 * (1 + driftCombo * 0.2);
        } else {
          driftCombo = Math.max(0, driftCombo - dt * 1.2);
        }
        prevLeftWheel = { x: lw.x, y: lw.y + speed * dt };
        prevRightWheel = { x: rw.x, y: rw.y + speed * dt };

        for (let i = skids.length - 1; i >= 0; i--) {
          skids[i].y1 += speed * dt;
          skids[i].y2 += speed * dt;
          skids[i].alpha -= dt * 0.35;
          if (skids[i].alpha <= 0 || skids[i].y1 > VH + 40) skids.splice(i, 1);
        }
        if (skids.length > 130) skids.splice(0, skids.length - 130);

        invuln = Math.max(0, invuln - dt);
        spawnTimer -= dt;
        if (spawnTimer <= 0) {
          spawnTraffic();
          spawnTimer = Math.max(0.42, (0.98 - Math.min(0.42, score * 0.0005)) / df.speed);
        }
        coinTimer -= dt;
        if (coinTimer <= 0) {
          spawnCoins();
          coinTimer = 2.6 + Math.random() * 1.6;
        }

        for (let i = entities.length - 1; i >= 0; i--) {
          const e = entities[i];
          e.y += (speed - e.speed) * dt;
          if (e.y > VH + 110) { entities.splice(i, 1); continue; }

          const dx = Math.abs(e.x - carX);
          const dy = Math.abs(e.y - carY);
          if (e.kind === 'coin') {
            if (dx < 36 && dy < 46) {
              score += 25;
              nitro = Math.min(100, nitro + 10);
              soundEngine.catchBall(2, Math.floor(score / 100));
              fx.burst(e.x, e.y, '#E5C17B', 8, 160, 0);
              entities.splice(i, 1);
            }
          } else {
            const hitW = (e.w + 42) * 0.42;
            const hitH = (e.h + 76) * 0.42;
            if (!e.passed && e.y > carY + 30 && dx < 85 && e.kind === 'car') {
              e.passed = true;
              score += 15;
              fx.text(carX, carY - 52, 'تجاوز +15', '#34D399', 16);
            }
            if (invuln <= 0 && dx < hitW && dy < hitH) {
              if (nitroActive) {
                // Smash through cones while nitro boosting!
                if (e.kind === 'cone') {
                  fx.burst(e.x, e.y, '#F59E0B', 10, 260, 0);
                  score += 20;
                  entities.splice(i, 1);
                  soundEngine.woodTap(1.3);
                  continue;
                }
              }
              hp -= 1;
              invuln = 1.4;
              driftCombo = 0;
              speed *= 0.62;
              fx.kickShake(14);
              fx.burst(e.x, e.y, '#E05A47', 18, 280, 0);
              fx.ring(e.x, e.y, 70, '#E05A47');
              soundEngine.explosion(0.75);
              entities.splice(i, 1);
              if (hp <= 0) {
                ended = true;
                soundEngine.gameOver();
                onFinishRef.current({ won: score >= 800, score: Math.round(score), subtitle: `السرعة القصوى · ${Math.round(speed * 0.42)} كم/س` });
              }
            }
          }
        }

        fx.step(dt);
        onScoreRef.current(Math.round(score));
        hudTimer += dt;
        if (hudTimer > 0.12) {
          hudTimer = 0;
          setNitroPct(Math.round(nitro));
        }
      }

      // Render night highway scene
      const shk = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shk.x, shk.y);

      // Shoulders (dark emerald grass + glowing streetlamps)
      ctx.fillStyle = '#0B1F1B';
      ctx.fillRect(0, 0, VW, VH);

      // Asphalt surface
      ctx.fillStyle = '#181E27';
      ctx.fillRect(roadLeft, 0, roadW, VH);

      // Alternating red/white rumble curbs
      const curbH = 38;
      const curbOff = scrollY % (curbH * 2);
      for (let y = -curbH * 2; y < VH + curbH; y += curbH) {
        const idx = Math.floor((y - curbOff) / curbH);
        const col = Math.abs(idx) % 2 === 0 ? '#E05A47' : '#F4EFE6';
        ctx.fillStyle = col;
        ctx.fillRect(roadLeft - 10, y + (curbOff % curbH), 10, curbH - 2);
        ctx.fillRect(roadRight, y + (curbOff % curbH), 10, curbH - 2);
      }

      // Dashed lane dividers
      ctx.fillStyle = 'rgba(244,239,230,0.42)';
      const dashOff = scrollY % 72;
      for (let l = 1; l < laneCount; l++) {
        const lx = roadLeft + l * laneW - 2;
        for (let y = -72; y < VH + 72; y += 72) {
          ctx.fillRect(lx, y + dashOff, 4, 38);
        }
      }

      // Roadside glowing lampposts
      const lampOff = scrollY % 190;
      for (let y = -190; y < VH + 190; y += 190) {
        const ly = y + lampOff;
        ctx.fillStyle = 'rgba(229,193,123,0.16)';
        ctx.beginPath(); ctx.arc(42, ly, 36, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(VW - 42, ly, 36, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#FDE68A';
        ctx.beginPath(); ctx.arc(42, ly, 5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(VW - 42, ly, 5, 0, Math.PI * 2); ctx.fill();
      }

      // Tire skid marks
      ctx.lineWidth = 5;
      for (const s of skids) {
        ctx.strokeStyle = `rgba(10,12,16,${s.alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.moveTo(s.x1, s.y1);
        ctx.lineTo(s.x2, s.y2);
        ctx.stroke();
      }

      // Entities
      for (const e of entities) {
        if (e.kind === 'coin') {
          ctx.fillStyle = '#E5C17B';
          ctx.beginPath(); ctx.arc(e.x, e.y, 12, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#FFF7D6';
          ctx.beginPath(); ctx.arc(e.x - 3, e.y - 3, 4, 0, Math.PI * 2); ctx.fill();
        } else if (e.kind === 'cone') {
          ctx.fillStyle = '#F97316';
          ctx.beginPath();
          ctx.moveTo(e.x, e.y - 14);
          ctx.lineTo(e.x + 12, e.y + 10);
          ctx.lineTo(e.x - 12, e.y + 10);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(e.x - 6, e.y - 2, 12, 4);
        } else {
          drawCar(e.x, e.y, e.w, e.h, e.color, 0, false);
        }
      }

      // Player black/gold GT
      if (invuln <= 0 || Math.floor(invuln * 12) % 2 === 0) {
        drawCar(carX, carY, 46, 86, '#141923', carAngle, true);
      }

      // Speed lines during nitro
      if (nitroActive) {
        ctx.strokeStyle = 'rgba(56,189,248,0.45)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 6; i++) {
          const sx = 24 + ((i * 89 + scrollY * 0.3) % (VW - 48));
          const sy = (scrollY * 1.9 + i * 130) % VH;
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx, sy + 56); ctx.stroke();
        }
      }

      fx.render(ctx);

      // Top HUD inside canvas
      ctx.fillStyle = 'rgba(8,17,24,0.78)';
      ctx.beginPath(); ctx.roundRect(18, 18, 138, 38, 10); ctx.fill();
      ctx.fillStyle = '#E5C17B';
      ctx.font = '800 18px "Cairo", sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${Math.round(speed * 0.42)} كم/س`, 144, 37);

      ctx.fillStyle = 'rgba(8,17,24,0.78)';
      ctx.beginPath(); ctx.roundRect(VW - 122, 18, 104, 38, 10); ctx.fill();
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i < hp ? '#E05A47' : 'rgba(255,255,255,0.16)';
        ctx.beginPath(); ctx.arc(VW - 98 + i * 28, 37, 8, 0, Math.PI * 2); ctx.fill();
      }

      ctx.restore();
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [resetSignal, difficulty]);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#07111A]">
      <div className="relative min-h-0 flex-1">
        <canvas ref={canvasRef} className="block h-full w-full touch-none" />
      </div>
      <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[#E5C17B]/20 bg-[#081219] px-3 py-2">
        <div className="flex gap-2">
          <button
            type="button"
            onPointerDown={() => { steerRef.current = 1; }}
            onPointerUp={() => { steerRef.current = 0; }}
            onPointerLeave={() => { steerRef.current = 0; }}
            className="flex h-11 w-16 items-center justify-center rounded-xl border border-[#E5C17B]/35 bg-[#122430] text-lg font-extrabold text-[#F4EFE6] active:scale-95"
          >
            ▶
          </button>
          <button
            type="button"
            onPointerDown={() => { steerRef.current = -1; }}
            onPointerUp={() => { steerRef.current = 0; }}
            onPointerLeave={() => { steerRef.current = 0; }}
            className="flex h-11 w-16 items-center justify-center rounded-xl border border-[#E5C17B]/35 bg-[#122430] text-lg font-extrabold text-[#F4EFE6] active:scale-95"
          >
            ◀
          </button>
        </div>
        <button
          type="button"
          onPointerDown={() => { soundEngine.unlock(); nitroReqRef.current = true; }}
          onPointerUp={() => { nitroReqRef.current = false; }}
          onPointerLeave={() => { nitroReqRef.current = false; }}
          className="inline-flex h-11 flex-1 max-w-[200px] items-center justify-center gap-2 rounded-xl border border-[#38BDF8]/55 bg-[#0C2E42] px-3 text-xs font-extrabold text-[#BAE6FD] active:scale-95"
        >
          <Flame className="h-4 w-4 text-[#38BDF8]" />
          <span>نيترو {nitroPct}%</span>
        </button>
      </div>
    </div>
  );
};

// ================= 24. HELICOPTER STRIKE (DESERT GUNSHIP) =================
interface GunBullet { x: number; y: number; vx: number; vy: number; enemy: boolean; homing?: boolean; life: number; }
interface GunEnemy { x: number; y: number; vx: number; vy: number; hp: number; maxHp: number; kind: 'truck' | 'tower' | 'chopper'; fireT: number; }

const HelicopterStrikeGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const missileBtnRef = useRef(false);
  const flareBtnRef = useRef(false);
  const onScoreRef = useRef(onScoreChange);
  const onFinishRef = useRef(onFinish);
  onScoreRef.current = onScoreChange;
  onFinishRef.current = onFinish;
  const [missiles, setMissiles] = useState(3);
  const [flares, setFlares] = useState(2);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const VW = 540;
    const VH = 780;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const df = diffFactor(difficulty);
    const fx = new JuiceFX();

    let px = VW / 2;
    let py = VH - 170;
    let tx = px;
    let ty = py;
    let rotor = 0;
    let scroll = 0;
    let hp = 100;
    let score = 0;
    let fireT = 0;
    let spawnT = 0.6;
    let missileCount = 3;
    let flareCount = 2;
    let flareTimer = 0;
    let refillT = 0;
    let ended = false;
    let hudT = 0;

    const bullets: GunBullet[] = [];
    const enemies: GunEnemy[] = [];
    const keys = new Set<string>();

    const toArena = (cx: number, cy: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: (cx - r.left - vp.ox) / vp.scale, y: (cy - r.top - vp.oy) / vp.scale };
    };
    let dragging = false;
    const onDown = (e: PointerEvent) => { soundEngine.unlock(); dragging = true; const p = toArena(e.clientX, e.clientY); tx = Math.max(42, Math.min(VW - 42, p.x)); ty = Math.max(110, Math.min(VH - 60, p.y)); };
    const onMove = (e: PointerEvent) => { if (!dragging) return; const p = toArena(e.clientX, e.clientY); tx = Math.max(42, Math.min(VW - 42, p.x)); ty = Math.max(110, Math.min(VH - 60, p.y)); };
    const onUp = () => { dragging = false; };
    const onKeyDown = (e: KeyboardEvent) => {
      soundEngine.unlock();
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) e.preventDefault();
      keys.add(e.key);
      if (e.key === ' ') missileBtnRef.current = true;
    };
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.key);

    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let lastTime = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (!ended) {
        const kx = (keys.has('ArrowRight') || keys.has('d') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('a') ? 1 : 0);
        const ky = (keys.has('ArrowDown') || keys.has('s') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('w') ? 1 : 0);
        if (kx || ky) {
          tx = Math.max(42, Math.min(VW - 42, px + kx * 280 * dt));
          ty = Math.max(110, Math.min(VH - 60, py + ky * 280 * dt));
        }
        px += (tx - px) * Math.min(1, dt * 10);
        py += (ty - py) * Math.min(1, dt * 10);
        rotor += dt * 28;
        scroll += 120 * dt;
        flareTimer = Math.max(0, flareTimer - dt);

        refillT += dt;
        if (refillT >= 11) {
          refillT = 0;
          missileCount = Math.min(4, missileCount + 1);
          flareCount = Math.min(3, flareCount + 1);
        }

        // Fire homing missile
        if (missileBtnRef.current) {
          missileBtnRef.current = false;
          if (missileCount > 0) {
            missileCount -= 1;
            soundEngine.explosion(0.45);
            for (let k = -1; k <= 1; k += 2) {
              bullets.push({ x: px + k * 20, y: py - 10, vx: k * 60, vy: -340, enemy: false, homing: true, life: 3.2 });
            }
            fx.kickShake(4);
          }
        }
        // Deploy heat flares (clears enemy projectiles)
        if (flareBtnRef.current) {
          flareBtnRef.current = false;
          if (flareCount > 0) {
            flareCount -= 1;
            flareTimer = 1.6;
            soundEngine.bowRelease();
            for (let i = bullets.length - 1; i >= 0; i--) {
              if (bullets[i].enemy) { fx.burst(bullets[i].x, bullets[i].y, '#FDE68A', 4, 90, 0); bullets.splice(i, 1); }
            }
            fx.ring(px, py, 140, '#FDE68A');
          }
        }

        // Auto twin autocannon
        fireT -= dt;
        if (fireT <= 0) {
          fireT = 0.14;
          bullets.push({ x: px - 12, y: py - 24, vx: 0, vy: -720, enemy: false, life: 1.5 });
          bullets.push({ x: px + 12, y: py - 24, vx: 0, vy: -720, enemy: false, life: 1.5 });
          soundEngine.tick(true);
        }

        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = Math.max(0.65, 1.45 / df.speed);
          const r = Math.random();
          if (r < 0.35) {
            enemies.push({ x: 75 + Math.random() * (VW - 150), y: -50, vx: 0, vy: 120, hp: 3, maxHp: 3, kind: 'truck', fireT: 1.2 });
          } else if (r < 0.68) {
            enemies.push({ x: 75 + Math.random() * (VW - 150), y: -50, vx: 0, vy: 120, hp: 4, maxHp: 4, kind: 'tower', fireT: 0.9 });
          } else {
            enemies.push({ x: 75 + Math.random() * (VW - 150), y: -60, vx: (Math.random() > 0.5 ? 1 : -1) * 75, vy: 85 * df.speed, hp: 6, maxHp: 6, kind: 'chopper', fireT: 1.1 });
          }
        }

        for (let i = enemies.length - 1; i >= 0; i--) {
          const e = enemies[i];
          e.x += e.vx * dt;
          e.y += e.vy * dt;
          if (e.x < 50 || e.x > VW - 50) e.vx *= -1;
          if (e.y > VH + 80) { enemies.splice(i, 1); continue; }
          e.fireT -= dt;
          if (e.fireT <= 0 && e.y > 40 && e.y < VH - 140) {
            e.fireT = (e.kind === 'tower' ? 1.35 : 1.7) / df.ai;
            const ang = Math.atan2(py - e.y, px - e.x);
            const sp = 250 * df.speed;
            bullets.push({ x: e.x, y: e.y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, enemy: true, life: 4 });
          }
        }

        for (let i = bullets.length - 1; i >= 0; i--) {
          const b = bullets[i];
          b.life -= dt;
          if (b.homing && !b.enemy && enemies.length > 0) {
            let best = enemies[0];
            let bestD = Infinity;
            for (const e of enemies) {
              const d = Math.hypot(e.x - b.x, e.y - b.y);
              if (d < bestD) { bestD = d; best = e; }
            }
            const ang = Math.atan2(best.y - b.y, best.x - b.x);
            b.vx += (Math.cos(ang) * 560 - b.vx) * dt * 8;
            b.vy += (Math.sin(ang) * 560 - b.vy) * dt * 8;
            if (Math.random() < 0.5) fx.burst(b.x, b.y, '#CBD5E1', 1, 20, 0);
          }
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          if (b.life <= 0 || b.y < -60 || b.y > VH + 60 || b.x < -40 || b.x > VW + 40) { bullets.splice(i, 1); continue; }

          if (b.enemy) {
            if (flareTimer <= 0 && Math.hypot(b.x - px, b.y - py) < 24) {
              hp -= 16;
              fx.kickShake(8);
              fx.burst(b.x, b.y, '#E05A47', 10, 180, 0);
              soundEngine.explosion(0.5);
              bullets.splice(i, 1);
              if (hp <= 0) {
                ended = true;
                soundEngine.gameOver();
                onFinishRef.current({ won: score >= 600, score: Math.round(score), subtitle: 'انتهت مهمة الإسناد الجوي' });
              }
            }
          } else {
            let hit = false;
            for (let j = enemies.length - 1; j >= 0; j--) {
              const e = enemies[j];
              if (Math.hypot(b.x - e.x, b.y - e.y) < 30) {
                e.hp -= b.homing ? 4 : 1;
                fx.burst(b.x, b.y, b.homing ? '#F59E0B' : '#FDE68A', b.homing ? 12 : 4, 150, 0);
                if (e.hp <= 0) {
                  const pts = e.kind === 'chopper' ? 120 : e.kind === 'tower' ? 90 : 60;
                  score += pts;
                  fx.burst(e.x, e.y, '#F97316', 18, 260, 0);
                  fx.ring(e.x, e.y, 58, '#FDE68A');
                  fx.text(e.x, e.y - 16, `+${pts}`, '#E5C17B', 18);
                  soundEngine.explosion(0.7);
                  enemies.splice(j, 1);
                }
                hit = true;
                break;
              }
            }
            if (hit) bullets.splice(i, 1);
          }
        }

        fx.step(dt);
        onScoreRef.current(Math.round(score));
        hudT += dt;
        if (hudT > 0.15) { hudT = 0; setMissiles(missileCount); setFlares(flareCount); }
      }

      // Render desert canyon
      const shk = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shk.x, shk.y);

      ctx.fillStyle = '#9C6F44';
      ctx.fillRect(0, 0, VW, VH);

      // Canyon cliffs on sides
      const cliffOff = scroll % 120;
      ctx.fillStyle = '#734B28';
      ctx.fillRect(0, 0, 56, VH);
      ctx.fillRect(VW - 56, 0, 56, VH);
      ctx.fillStyle = '#56361A';
      for (let y = -120; y < VH + 120; y += 120) {
        ctx.beginPath(); ctx.roundRect(8, y + cliffOff, 36, 68, 12); ctx.fill();
        ctx.beginPath(); ctx.roundRect(VW - 44, y + cliffOff + 40, 36, 68, 12); ctx.fill();
      }
      // Winding dry riverbed center
      ctx.fillStyle = '#875D38';
      for (let y = -100; y < VH + 100; y += 100) {
        ctx.fillRect(VW / 2 - 48, y + (scroll % 100), 96, 102);
      }
      // Dirt road tracks
      ctx.strokeStyle = 'rgba(60,35,14,0.38)';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(190, 0); ctx.lineTo(190, VH); ctx.moveTo(VW - 190, 0); ctx.lineTo(VW - 190, VH); ctx.stroke();

      // Enemies
      for (const e of enemies) {
        ctx.save();
        ctx.translate(e.x, e.y);
        if (e.kind === 'truck') {
          ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.fillRect(-16, -24, 38, 56);
          ctx.fillStyle = '#4B5563'; ctx.beginPath(); ctx.roundRect(-16, -26, 32, 52, 5); ctx.fill();
          ctx.fillStyle = '#374151'; ctx.fillRect(-13, -12, 26, 32);
          ctx.fillStyle = '#E05A47'; ctx.fillRect(-8, -24, 16, 8);
        } else if (e.kind === 'tower') {
          ctx.fillStyle = '#292524'; ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#E05A47'; ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#F59E0B'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(rotor * 0.1) * 24, Math.sin(rotor * 0.1) * 24); ctx.stroke();
        } else {
          // Enemy chopper
          ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(16, 22, 16, 26, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#7F1D1D'; ctx.beginPath(); ctx.ellipse(0, 0, 15, 28, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#111827'; ctx.fillRect(-3, 18, 6, 22);
          ctx.strokeStyle = 'rgba(20,20,20,0.75)'; ctx.lineWidth = 4;
          for (let b = 0; b < 2; b++) {
            const a = rotor + b * Math.PI / 2;
            ctx.beginPath(); ctx.moveTo(Math.cos(a) * -38, Math.sin(a) * -38); ctx.lineTo(Math.cos(a) * 38, Math.sin(a) * 38); ctx.stroke();
          }
        }
        // HP bar
        ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(-20, -38, 40, 5);
        ctx.fillStyle = '#10B981'; ctx.fillRect(-20, -38, 40 * Math.max(0, e.hp / e.maxHp), 5);
        ctx.restore();
      }

      // Bullets
      for (const b of bullets) {
        ctx.fillStyle = b.enemy ? '#EF4444' : b.homing ? '#FDE68A' : '#38BDF8';
        ctx.beginPath(); ctx.arc(b.x, b.y, b.homing ? 5.5 : b.enemy ? 6 : 3.5, 0, Math.PI * 2); ctx.fill();
      }

      // Player Apache helicopter with altitude shadow
      ctx.save();
      ctx.translate(px, py);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.ellipse(26, 34, 18, 30, 0, 0, Math.PI * 2); ctx.fill();
      if (flareTimer > 0) {
        ctx.strokeStyle = 'rgba(253,230,138,0.8)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, 44 + Math.sin(rotor) * 4, 0, Math.PI * 2); ctx.stroke();
      }
      // Tail boom & wings
      ctx.fillStyle = '#1F2937'; ctx.fillRect(-4, 18, 8, 32);
      ctx.fillRect(-13, 44, 26, 6);
      ctx.fillStyle = '#374151'; ctx.fillRect(-30, -4, 60, 12);
      // Fuselage
      ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.ellipse(0, 0, 14, 28, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#E5C17B'; ctx.lineWidth = 2; ctx.stroke();
      // Cockpit canopy
      ctx.fillStyle = '#38BDF8'; ctx.beginPath(); ctx.ellipse(0, -10, 8, 12, 0, 0, Math.PI * 2); ctx.fill();
      // Spinning blades
      ctx.strokeStyle = 'rgba(244,239,230,0.58)'; ctx.lineWidth = 4;
      for (let k = 0; k < 2; k++) {
        const a = rotor + k * (Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * -48, Math.sin(a) * -48);
        ctx.lineTo(Math.cos(a) * 48, Math.sin(a) * 48);
        ctx.stroke();
      }
      ctx.fillStyle = '#E5C17B'; ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      fx.render(ctx);

      // Armor bar
      ctx.fillStyle = 'rgba(8,17,24,0.75)'; ctx.beginPath(); ctx.roundRect(18, 18, 146, 20, 8); ctx.fill();
      ctx.fillStyle = hp > 40 ? '#10B981' : '#E05A47';
      ctx.beginPath(); ctx.roundRect(21, 21, 140 * Math.max(0, hp / 100), 14, 6); ctx.fill();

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
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [resetSignal, difficulty]);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#07111A]">
      <div className="relative min-h-0 flex-1">
        <canvas ref={canvasRef} className="block h-full w-full touch-none" />
      </div>
      <div className="flex shrink-0 items-center justify-center gap-3 border-t border-[#E5C17B]/20 bg-[#081219] px-3 py-2">
        <button
          type="button"
          onClick={() => { soundEngine.unlock(); missileBtnRef.current = true; }}
          className="inline-flex h-11 flex-1 max-w-[190px] items-center justify-center gap-2 rounded-xl border border-[#F59E0B]/55 bg-[#3A220A] px-3 text-xs font-extrabold text-[#FDE68A] active:scale-95"
        >
          <Zap className="h-4 w-4 text-[#F59E0B]" />
          <span>صاروخ موجّه ({missiles})</span>
        </button>
        <button
          type="button"
          onClick={() => { soundEngine.unlock(); flareBtnRef.current = true; }}
          className="inline-flex h-11 flex-1 max-w-[190px] items-center justify-center gap-2 rounded-xl border border-[#38BDF8]/55 bg-[#0C2E42] px-3 text-xs font-extrabold text-[#BAE6FD] active:scale-95"
        >
          <Shield className="h-4 w-4 text-[#38BDF8]" />
          <span>مشاعل حماية ({flares})</span>
        </button>
      </div>
    </div>
  );
};

// ================= 26. JET FIGHTER (SUPERSONIC DOGFIGHT) =================
interface JetShot { x: number; y: number; vx: number; vy: number; enemy: boolean; }
interface JetEnemy { x: number; y: number; vx: number; vy: number; hp: number; maxHp: number; boss: boolean; fireT: number; }
interface JetCloud { x: number; y: number; r: number; sp: number; }

const JetFighterGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rollReqRef = useRef(false);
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
    const VH = 780;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const df = diffFactor(difficulty);
    const fx = new JuiceFX();

    let px = VW / 2;
    let py = VH - 140;
    let tx = px, ty = py;
    let rollTimer = 0;
    let rollCool = 0;
    let hp = 4;
    let tripleT = 0;
    let score = 0;
    let wave = 1;
    let fireT = 0;
    let spawnT = 0.5;
    let bossAlive = false;
    let ended = false;

    const shots: JetShot[] = [];
    const enemies: JetEnemy[] = [];
    const clouds: JetCloud[] = Array.from({ length: 12 }, () => ({
      x: Math.random() * VW, y: Math.random() * VH, r: 34 + Math.random() * 54, sp: 60 + Math.random() * 110,
    }));

    const toArena = (cx: number, cy: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: (cx - r.left - vp.ox) / vp.scale, y: (cy - r.top - vp.oy) / vp.scale };
    };
    let drag = false;
    const onDown = (e: PointerEvent) => { soundEngine.unlock(); drag = true; const p = toArena(e.clientX, e.clientY); tx = Math.max(38, Math.min(VW - 38, p.x)); ty = Math.max(120, Math.min(VH - 60, p.y)); };
    const onMove = (e: PointerEvent) => { if (!drag) return; const p = toArena(e.clientX, e.clientY); tx = Math.max(38, Math.min(VW - 38, p.x)); ty = Math.max(120, Math.min(VH - 60, p.y)); };
    const onUp = () => { drag = false; };
    const onKeyDown = (e: KeyboardEvent) => { if (e.key === ' ') { e.preventDefault(); rollReqRef.current = true; } };

    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('keydown', onKeyDown);

    let lastTime = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      for (const c of clouds) {
        c.y += c.sp * dt;
        if (c.y - c.r > VH) { c.y = -c.r; c.x = Math.random() * VW; }
      }

      if (!ended) {
        px += (tx - px) * Math.min(1, dt * 11);
        py += (ty - py) * Math.min(1, dt * 11);
        rollTimer = Math.max(0, rollTimer - dt);
        rollCool = Math.max(0, rollCool - dt);
        tripleT = Math.max(0, tripleT - dt);

        if (rollReqRef.current) {
          rollReqRef.current = false;
          if (rollCool <= 0) {
            rollTimer = 0.52;
            rollCool = 2.0;
            fx.ring(px, py, 60, '#38BDF8');
            soundEngine.bowRelease();
          }
        }

        fireT -= dt;
        if (fireT <= 0) {
          fireT = tripleT > 0 ? 0.12 : 0.14;
          shots.push({ x: px - 14, y: py - 24, vx: 0, vy: -820, enemy: false });
          shots.push({ x: px + 14, y: py - 24, vx: 0, vy: -820, enemy: false });
          if (tripleT > 0) {
            shots.push({ x: px, y: py - 30, vx: -120, vy: -780, enemy: false });
            shots.push({ x: px, y: py - 30, vx: 120, vy: -780, enemy: false });
          }
        }

        spawnT -= dt;
        if (spawnT <= 0 && !bossAlive) {
          if (score >= wave * 420) {
            bossAlive = true;
            enemies.push({ x: VW / 2, y: -90, vx: 95 * df.speed, vy: 50, hp: 22 + wave * 8, maxHp: 22 + wave * 8, boss: true, fireT: 1.0 });
          } else {
            spawnT = Math.max(0.45, 0.95 / df.speed);
            enemies.push({
              x: 55 + Math.random() * (VW - 110),
              y: -45,
              vx: (Math.random() - 0.5) * 90,
              vy: (155 + Math.random() * 75) * df.speed,
              hp: 2,
              maxHp: 2,
              boss: false,
              fireT: 0.9 + Math.random() * 0.8,
            });
          }
        }

        for (let i = enemies.length - 1; i >= 0; i--) {
          const e = enemies[i];
          e.x += e.vx * dt;
          if (e.boss) {
            if (e.y < 140) e.y += e.vy * dt;
            if (e.x < 95 || e.x > VW - 95) e.vx *= -1;
          } else {
            e.y += e.vy * dt;
            if (e.x < 40 || e.x > VW - 40) e.vx *= -1;
            if (e.y > VH + 60) { enemies.splice(i, 1); continue; }
          }
          e.fireT -= dt;
          if (e.fireT <= 0 && e.y > 20) {
            if (e.boss) {
              e.fireT = 0.85 / df.ai;
              for (let k = -2; k <= 2; k++) {
                shots.push({ x: e.x + k * 24, y: e.y + 28, vx: k * 65, vy: 320 * df.speed, enemy: true });
              }
            } else {
              e.fireT = 1.6 / df.ai;
              shots.push({ x: e.x, y: e.y + 20, vx: 0, vy: 340 * df.speed, enemy: true });
            }
          }
        }

        for (let i = shots.length - 1; i >= 0; i--) {
          const s = shots[i];
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          if (s.y < -40 || s.y > VH + 40) { shots.splice(i, 1); continue; }
          if (s.enemy) {
            if (rollTimer <= 0 && Math.hypot(s.x - px, s.y - py) < 22) {
              hp -= 1;
              rollTimer = 0.9;
              fx.kickShake(10);
              fx.burst(px, py, '#E05A47', 12, 220, 0);
              soundEngine.explosion(0.6);
              shots.splice(i, 1);
              if (hp <= 0) {
                ended = true;
                soundEngine.gameOver();
                onFinishRef.current({ won: score >= 700, score: Math.round(score), subtitle: `الموجة ${wave} · اشتباك جوي` });
              }
            }
          } else {
            let hit = false;
            for (let j = enemies.length - 1; j >= 0; j--) {
              const e = enemies[j];
              const rad = e.boss ? 58 : 26;
              if (Math.hypot(s.x - e.x, s.y - e.y) < rad) {
                e.hp -= 1;
                fx.burst(s.x, s.y, '#FDE68A', 3, 120, 0);
                if (e.hp <= 0) {
                  const pts = e.boss ? 250 : 50;
                  score += pts;
                  fx.burst(e.x, e.y, '#F97316', e.boss ? 26 : 12, 260, 0);
                  fx.ring(e.x, e.y, e.boss ? 110 : 48, '#FDE68A');
                  fx.text(e.x, e.y - 16, e.boss ? `قاذفة مدمّرة +${pts}` : `+${pts}`, '#E5C17B', e.boss ? 20 : 15);
                  soundEngine.explosion(e.boss ? 1 : 0.55);
                  if (e.boss) { bossAlive = false; wave += 1; tripleT = 8; hp = Math.min(4, hp + 1); }
                  enemies.splice(j, 1);
                }
                hit = true;
                break;
              }
            }
            if (hit) shots.splice(i, 1);
          }
        }

        fx.step(dt);
        onScoreRef.current(Math.round(score));
      }

      // Sunset sky backdrop
      const shk = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shk.x, shk.y);
      const sky = ctx.createLinearGradient(0, 0, 0, VH);
      sky.addColorStop(0, '#102542');
      sky.addColorStop(0.55, '#1D4E78');
      sky.addColorStop(0.88, '#D97736');
      sky.addColorStop(1, '#7C2D12');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, VW, VH);

      // Soft clouds
      ctx.fillStyle = 'rgba(255,245,230,0.16)';
      for (const c of clouds) {
        ctx.beginPath(); ctx.ellipse(c.x, c.y, c.r, c.r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
      }

      // Enemies
      for (const e of enemies) {
        ctx.save();
        ctx.translate(e.x, e.y);
        if (e.boss) {
          ctx.fillStyle = '#1E293B';
          ctx.beginPath();
          ctx.moveTo(0, 44); ctx.lineTo(74, -8); ctx.lineTo(54, -26); ctx.lineTo(14, -22); ctx.lineTo(-14, -22); ctx.lineTo(-54, -26); ctx.lineTo(-74, -8);
          ctx.closePath(); ctx.fill();
          ctx.strokeStyle = '#E05A47'; ctx.lineWidth = 2.5; ctx.stroke();
          ctx.fillStyle = '#0F172A'; ctx.fillRect(-68, -42, 136, 8);
          ctx.fillStyle = '#E05A47'; ctx.fillRect(-68, -42, 136 * (e.hp / e.maxHp), 8);
        } else {
          ctx.fillStyle = '#7F1D1D';
          ctx.beginPath();
          ctx.moveTo(0, 26); ctx.lineTo(24, -14); ctx.lineTo(8, -10); ctx.lineTo(0, -24); ctx.lineTo(-8, -10); ctx.lineTo(-24, -14);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#F59E0B'; ctx.fillRect(-4, -26, 8, 6);
        }
        ctx.restore();
      }

      // Shots
      for (const s of shots) {
        ctx.fillStyle = s.enemy ? '#EF4444' : '#38BDF8';
        ctx.fillRect(s.x - 2.5, s.y - 10, 5, 18);
      }

      // Player delta-wing jet
      ctx.save();
      ctx.translate(px, py);
      const sx = rollTimer > 0 ? Math.max(0.25, Math.abs(Math.cos(rollTimer * 12))) : 1;
      ctx.scale(sx, 1);
      // Afterburners
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath(); ctx.moveTo(-9, 24); ctx.lineTo(-5, 44 + Math.random() * 14); ctx.lineTo(-1, 24); ctx.fill();
      ctx.beginPath(); ctx.moveTo(1, 24); ctx.lineTo(5, 44 + Math.random() * 14); ctx.lineTo(9, 24); ctx.fill();
      // Delta wings
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.moveTo(0, -34); ctx.lineTo(30, 16); ctx.lineTo(12, 22); ctx.lineTo(8, 26); ctx.lineTo(-8, 26); ctx.lineTo(-12, 22); ctx.lineTo(-30, 16);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#E5C17B'; ctx.lineWidth = 2; ctx.stroke();
      // Gold canopy
      ctx.fillStyle = '#0F172A'; ctx.beginPath(); ctx.ellipse(0, -8, 6, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      fx.render(ctx);

      // HP pips
      ctx.fillStyle = 'rgba(8,17,24,0.72)'; ctx.beginPath(); ctx.roundRect(18, 18, 128, 34, 10); ctx.fill();
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i < hp ? '#10B981' : 'rgba(255,255,255,0.16)';
        ctx.beginPath(); ctx.arc(38 + i * 28, 35, 8, 0, Math.PI * 2); ctx.fill();
      }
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
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [resetSignal, difficulty]);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#07111A]">
      <div className="relative min-h-0 flex-1">
        <canvas ref={canvasRef} className="block h-full w-full touch-none" />
      </div>
      <div className="flex shrink-0 items-center justify-center border-t border-[#E5C17B]/20 bg-[#081219] px-3 py-2">
        <button
          type="button"
          onClick={() => { soundEngine.unlock(); rollReqRef.current = true; }}
          className="inline-flex h-11 w-full max-w-[260px] items-center justify-center gap-2 rounded-xl border border-[#38BDF8]/55 bg-[#0C2E42] text-xs font-extrabold text-[#BAE6FD] active:scale-95"
        >
          <Shield className="h-4 w-4 text-[#38BDF8]" />
          <span>مناورة التفاف (حماية لحظية)</span>
        </button>
      </div>
    </div>
  );
};

// ================= 27. ZOMBIE SIEGE (MOONLIT SURVIVAL ARENA) =================
interface Zombie { x: number; y: number; hp: number; maxHp: number; sp: number; brute: boolean; }
interface ZBullet { x: number; y: number; vx: number; vy: number; life: number; }
interface ZBarrel { x: number; y: number; exploded: boolean; }

const ZombieSiegeGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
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

    const VW = 540;
    const VH = 780;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const df = diffFactor(difficulty);
    const fx = new JuiceFX();

    let px = VW / 2;
    let py = VH / 2;
    let aimAng = -Math.PI / 2;
    let hp = 100;
    let score = 0;
    let fireT = 0;
    let spawnT = 0.6;
    let barrelT = 5;
    let ended = false;

    const zombies: Zombie[] = [];
    const bullets: ZBullet[] = [];
    const barrels: ZBarrel[] = [
      { x: 140, y: 220, exploded: false },
      { x: VW - 140, y: 540, exploded: false },
    ];

    const toArena = (cx: number, cy: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: (cx - r.left - vp.ox) / vp.scale, y: (cy - r.top - vp.oy) / vp.scale };
    };
    const keys = new Set<string>();
    const onPointer = (e: PointerEvent) => {
      soundEngine.unlock();
      const p = toArena(e.clientX, e.clientY);
      aimAng = Math.atan2(p.y - py, p.x - px);
    };
    const onKeyDown = (e: KeyboardEvent) => { keys.add(e.key); };
    const onKeyUp = (e: KeyboardEvent) => { keys.delete(e.key); };

    canvas.addEventListener('pointerdown', onPointer);
    canvas.addEventListener('pointermove', onPointer);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let lastTime = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (!ended) {
        const kx = (keys.has('ArrowRight') || keys.has('d') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('a') ? 1 : 0);
        const ky = (keys.has('ArrowDown') || keys.has('s') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('w') ? 1 : 0);
        px = Math.max(42, Math.min(VW - 42, px + kx * 210 * dt));
        py = Math.max(70, Math.min(VH - 48, py + ky * 210 * dt));

        // Auto aim nearest zombie if close and not manually sweeping
        if (zombies.length > 0 && Math.random() < 0.0) { /* manual aim preserved */ }

        fireT -= dt;
        if (fireT <= 0 && zombies.length > 0) {
          fireT = 0.22;
          bullets.push({ x: px + Math.cos(aimAng) * 20, y: py + Math.sin(aimAng) * 20, vx: Math.cos(aimAng) * 760, vy: Math.sin(aimAng) * 760, life: 1.4 });
          soundEngine.tick(true);
        }

        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = Math.max(0.45, (1.15 - Math.min(0.55, score * 0.0005)) / df.speed);
          const side = Math.floor(Math.random() * 4);
          let zx = VW / 2, zy = -25;
          if (side === 0) { zx = Math.random() * VW; zy = -25; }
          else if (side === 1) { zx = VW + 25; zy = Math.random() * VH; }
          else if (side === 2) { zx = Math.random() * VW; zy = VH + 25; }
          else { zx = -25; zy = Math.random() * VH; }
          const brute = Math.random() < 0.22;
          zombies.push({ x: zx, y: zy, hp: brute ? 5 : 2, maxHp: brute ? 5 : 2, sp: (brute ? 56 : 86 + Math.min(55, score * 0.05)) * df.speed, brute });
        }

        barrelT -= dt;
        if (barrelT <= 0 && barrels.length < 3) {
          barrelT = 8;
          barrels.push({ x: 85 + Math.random() * (VW - 170), y: 140 + Math.random() * (VH - 260), exploded: false });
        }

        for (let i = bullets.length - 1; i >= 0; i--) {
          const b = bullets[i];
          b.life -= dt;
          b.x += b.vx * dt; b.y += b.vy * dt;
          if (b.life <= 0 || b.x < 0 || b.x > VW || b.y < 0 || b.y > VH) { bullets.splice(i, 1); continue; }

          // Hit explosive fuel barrel!
          let spent = false;
          for (let k = barrels.length - 1; k >= 0; k--) {
            const br = barrels[k];
            if (Math.hypot(b.x - br.x, b.y - br.y) < 22) {
              fx.burst(br.x, br.y, '#F97316', 28, 320, 0);
              fx.ring(br.x, br.y, 130, '#FDE68A');
              fx.kickShake(14);
              soundEngine.explosion(1);
              for (let j = zombies.length - 1; j >= 0; j--) {
                if (Math.hypot(zombies[j].x - br.x, zombies[j].y - br.y) < 135) {
                  score += zombies[j].brute ? 90 : 40;
                  zombies.splice(j, 1);
                }
              }
              fx.text(br.x, br.y - 20, 'انفجار!', '#FDE68A', 22);
              barrels.splice(k, 1);
              spent = true;
              break;
            }
          }
          if (spent) { bullets.splice(i, 1); continue; }

          for (let j = zombies.length - 1; j >= 0; j--) {
            const z = zombies[j];
            if (Math.hypot(b.x - z.x, b.y - z.y) < (z.brute ? 24 : 18)) {
              z.hp -= 1;
              fx.burst(b.x, b.y, '#22C55E', 5, 130, 0);
              if (z.hp <= 0) {
                const pts = z.brute ? 80 : 30;
                score += pts;
                fx.text(z.x, z.y - 12, `+${pts}`, '#86EFAC', 14);
                zombies.splice(j, 1);
              }
              bullets.splice(i, 1);
              break;
            }
          }
        }

        for (let j = zombies.length - 1; j >= 0; j--) {
          const z = zombies[j];
          const a = Math.atan2(py - z.y, px - z.x);
          z.x += Math.cos(a) * z.sp * dt;
          z.y += Math.sin(a) * z.sp * dt;
          if (Math.hypot(z.x - px, z.y - py) < 28) {
            hp -= z.brute ? 28 : 16;
            fx.kickShake(10);
            fx.burst(px, py, '#E05A47', 12, 200, 0);
            soundEngine.explosion(0.45);
            zombies.splice(j, 1);
            if (hp <= 0) {
              ended = true;
              soundEngine.gameOver();
              onFinishRef.current({ won: score >= 600, score: Math.round(score), subtitle: 'انتهت مقاومة الليل' });
            }
          }
        }

        fx.step(dt);
        onScoreRef.current(Math.round(score));
      }

      // Moonlit city plaza
      const shk = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shk.x, shk.y);
      ctx.fillStyle = '#141D26';
      ctx.fillRect(0, 0, VW, VH);
      ctx.strokeStyle = 'rgba(255,255,255,0.04)';
      ctx.lineWidth = 1;
      for (let x = 0; x < VW; x += 60) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, VH); ctx.stroke(); }
      for (let y = 0; y < VH; y += 60) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VW, y); ctx.stroke(); }

      // Flashlight cone
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(aimAng);
      ctx.fillStyle = 'rgba(254,243,199,0.14)';
      ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(310, -95); ctx.lineTo(310, 95); ctx.closePath(); ctx.fill();
      ctx.restore();

      // Fuel barrels
      for (const br of barrels) {
        ctx.fillStyle = '#DC2626';
        ctx.beginPath(); ctx.arc(br.x, br.y, 17, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#FDE68A'; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.fillStyle = '#FDE68A';
        ctx.font = '800 12px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('!', br.x, br.y);
      }

      // Zombies
      for (const z of zombies) {
        ctx.fillStyle = z.brute ? '#14532D' : '#22C55E';
        ctx.beginPath(); ctx.arc(z.x, z.y, z.brute ? 21 : 15, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#052E16'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#EF4444';
        ctx.beginPath(); ctx.arc(z.x - 5, z.y - 4, 2.6, 0, Math.PI * 2); ctx.arc(z.x + 5, z.y - 4, 2.6, 0, Math.PI * 2); ctx.fill();
      }

      // Bullets
      ctx.fillStyle = '#FDE68A';
      for (const b of bullets) { ctx.beginPath(); ctx.arc(b.x, b.y, 3.5, 0, Math.PI * 2); ctx.fill(); }

      // Survivor
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(aimAng);
      ctx.fillStyle = '#1E3A5F'; ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#E5C17B'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = '#94A3B8'; ctx.fillRect(10, -4, 20, 8);
      ctx.restore();

      fx.render(ctx);

      ctx.fillStyle = 'rgba(8,17,24,0.78)'; ctx.beginPath(); ctx.roundRect(18, 18, 146, 20, 8); ctx.fill();
      ctx.fillStyle = hp > 40 ? '#10B981' : '#E05A47';
      ctx.beginPath(); ctx.roundRect(21, 21, 140 * Math.max(0, hp / 100), 14, 6); ctx.fill();

      ctx.restore();
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('pointerdown', onPointer);
      canvas.removeEventListener('pointermove', onPointer);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [resetSignal, difficulty]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#07111A]" />;
};

// ================= 28. SPEED BOAT (OCEAN HYDROPLANE RACE) =================
interface BoatProp { x: number; y: number; kind: 'buoy' | 'ramp' | 'rock' | 'ring'; taken: boolean; }

const SpeedBoatGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const boostRef = useRef(false);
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

    const VW = 540;
    const VH = 780;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const df = diffFactor(difficulty);
    const fx = new JuiceFX();

    let bx = VW / 2;
    const by = VH - 175;
    let bvx = 0;
    let airT = 0;
    let boostT = 0;
    let hp = 3;
    let invuln = 0;
    let scroll = 0;
    let speed = 320 * df.speed;
    let score = 0;
    let spawnT = 0.7;
    let ended = false;
    let targetX: number | null = null;

    const props: BoatProp[] = [];
    const toArena = (cx: number) => {
      const r = canvas.getBoundingClientRect();
      return (cx - r.left - vp.ox) / vp.scale;
    };
    let drag = false;
    const onDown = (e: PointerEvent) => { soundEngine.unlock(); drag = true; targetX = Math.max(60, Math.min(VW - 60, toArena(e.clientX))); };
    const onMove = (e: PointerEvent) => { if (!drag) return; targetX = Math.max(60, Math.min(VW - 60, toArena(e.clientX))); };
    const onUp = () => { drag = false; targetX = null; };
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    let lastTime = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (!ended) {
        if (targetX !== null) { bvx = Math.max(-420, Math.min(420, (targetX - bx) * 7)); }
        else if (steerRef.current !== 0) { bvx = steerRef.current * 320; }
        else { bvx *= Math.pow(0.05, dt); }

        bx = Math.max(58, Math.min(VW - 58, bx + bvx * dt));
        airT = Math.max(0, airT - dt);
        invuln = Math.max(0, invuln - dt);
        if (boostRef.current) { boostRef.current = false; boostT = 1.6; soundEngine.bowRelease(); }
        boostT = Math.max(0, boostT - dt);

        speed = ((boostT > 0 ? 590 : 330 + Math.min(200, score * 0.14))) * df.speed;
        scroll += speed * dt;
        score += (speed * dt) * (boostT > 0 ? 0.08 : 0.045);

        if (airT <= 0 && Math.random() < 0.7) {
          fx.burst(bx - 16, by + 34, 'rgba(255,255,255,0.75)', 1, 70, 0);
          fx.burst(bx + 16, by + 34, 'rgba(255,255,255,0.75)', 1, 70, 0);
        }

        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = Math.max(0.45, 0.92 / df.speed);
          const r = Math.random();
          const kind = r < 0.25 ? 'ring' : r < 0.42 ? 'ramp' : r < 0.7 ? 'buoy' : 'rock';
          props.push({ x: 75 + Math.random() * (VW - 150), y: -50, kind, taken: false });
        }

        for (let i = props.length - 1; i >= 0; i--) {
          const p = props[i];
          p.y += speed * dt;
          if (p.y > VH + 80) { props.splice(i, 1); continue; }
          if (p.taken) continue;
          const d = Math.hypot(p.x - bx, p.y - by);
          if (p.kind === 'ring' && d < 42) {
            p.taken = true; score += 45; boostT = Math.max(boostT, 1.2);
            fx.text(p.x, p.y - 20, 'سرعة +45', '#FDE68A', 18);
            soundEngine.catchBall(3, 5);
          } else if (p.kind === 'ramp' && airT <= 0 && d < 36) {
            p.taken = true; airT = 0.85; score += 35;
            fx.text(p.x, p.y - 20, 'قفزة +35!', '#FFFFFF', 20);
            soundEngine.levelUp();
          } else if ((p.kind === 'rock' || p.kind === 'buoy') && airT <= 0 && invuln <= 0 && d < 32) {
            p.taken = true; hp -= 1; invuln = 1.2;
            fx.kickShake(12);
            fx.burst(p.x, p.y, '#FFFFFF', 16, 220, 0);
            soundEngine.explosion(0.55);
            if (hp <= 0) {
              ended = true;
              soundEngine.gameOver();
              onFinishRef.current({ won: score >= 700, score: Math.round(score), subtitle: 'انتهى سباق الزوارق' });
            }
          }
        }

        fx.step(dt);
        onScoreRef.current(Math.round(score));
      }

      // Render ocean water
      const shk = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shk.x, shk.y);
      ctx.fillStyle = '#0B6B88';
      ctx.fillRect(0, 0, VW, VH);

      // Animated wave streaks
      ctx.strokeStyle = 'rgba(200,245,255,0.2)';
      ctx.lineWidth = 3;
      const wOff = scroll % 96;
      for (let y = -96; y < VH + 96; y += 96) {
        for (let x = 20; x < VW; x += 110) {
          ctx.beginPath();
          ctx.arc(x + ((y / 96) % 2) * 40, y + wOff, 26, 0.2, Math.PI - 0.2);
          ctx.stroke();
        }
      }

      // Props
      for (const p of props) {
        if (p.taken) continue;
        if (p.kind === 'ring') {
          ctx.strokeStyle = '#FDE68A'; ctx.lineWidth = 6;
          ctx.beginPath(); ctx.arc(p.x, p.y, 24, 0, Math.PI * 2); ctx.stroke();
        } else if (p.kind === 'ramp') {
          ctx.fillStyle = '#D97706'; ctx.beginPath(); ctx.roundRect(p.x - 24, p.y - 34, 48, 68, 8); ctx.fill();
          ctx.fillStyle = '#FEF3C7'; ctx.fillRect(p.x - 18, p.y - 26, 36, 10);
        } else if (p.kind === 'buoy') {
          ctx.fillStyle = '#EF4444'; ctx.beginPath(); ctx.arc(p.x, p.y, 16, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(p.x, p.y, 8, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.fillStyle = '#334155'; ctx.beginPath(); ctx.ellipse(p.x, p.y, 26, 20, 0.3, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2; ctx.stroke();
        }
      }

      // Boat wake & shadow
      const scale = airT > 0 ? 1 + Math.sin(airT * Math.PI / 0.85) * 0.35 : 1;
      const tilt = Math.max(-0.32, Math.min(0.32, bvx / 900));
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(tilt);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.ellipse(airT > 0 ? 18 : 6, airT > 0 ? 24 : 8, 22, 42, 0, 0, Math.PI * 2); ctx.fill();
      ctx.scale(scale, scale);
      ctx.fillStyle = '#F4EFE6';
      ctx.beginPath();
      ctx.moveTo(0, -46); ctx.quadraticCurveTo(24, -10, 20, 38); ctx.lineTo(-20, 38); ctx.quadraticCurveTo(-24, -10, 0, -46);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#E05A47'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath(); ctx.ellipse(0, -4, 11, 18, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      fx.render(ctx);

      // HP hearts
      ctx.fillStyle = 'rgba(8,17,24,0.68)'; ctx.beginPath(); ctx.roundRect(18, 18, 104, 34, 10); ctx.fill();
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i < hp ? '#F472B6' : 'rgba(255,255,255,0.16)';
        ctx.beginPath(); ctx.arc(40 + i * 28, 35, 8, 0, Math.PI * 2); ctx.fill();
      }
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
  }, [resetSignal, difficulty]);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#07111A]">
      <div className="relative min-h-0 flex-1">
        <canvas ref={canvasRef} className="block h-full w-full touch-none" />
      </div>
      <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[#E5C17B]/20 bg-[#081219] px-3 py-2">
        <div className="flex gap-2">
          <button type="button" onPointerDown={() => { steerRef.current = 1; }} onPointerUp={() => { steerRef.current = 0; }} onPointerLeave={() => { steerRef.current = 0; }} className="flex h-11 w-16 items-center justify-center rounded-xl border border-[#E5C17B]/35 bg-[#122430] text-lg font-extrabold text-[#F4EFE6]">▶</button>
          <button type="button" onPointerDown={() => { steerRef.current = -1; }} onPointerUp={() => { steerRef.current = 0; }} onPointerLeave={() => { steerRef.current = 0; }} className="flex h-11 w-16 items-center justify-center rounded-xl border border-[#E5C17B]/35 bg-[#122430] text-lg font-extrabold text-[#F4EFE6]">◀</button>
        </div>
        <button type="button" onClick={() => { soundEngine.unlock(); boostRef.current = true; }} className="inline-flex h-11 flex-1 max-w-[190px] items-center justify-center gap-2 rounded-xl border border-[#E5C17B]/55 bg-[#2A220C] text-xs font-extrabold text-[#FDE68A] active:scale-95">
          <Flame className="h-4 w-4 text-[#E5C17B]" />
          <span>دفع توربيني</span>
        </button>
      </div>
    </div>
  );
};

// ================= 38. BOXING CHAMPION (FRONT-VIEW KNOCKOUT) =================
type BoxAction = 'jabL' | 'jabR' | 'guard' | 'weaveL' | 'weaveR' | 'upper';

const BoxingChampionGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const actionRef = useRef<BoxAction | null>(null);
  const guardHeldRef = useRef(false);
  const onScoreRef = useRef(onScoreChange);
  const onFinishRef = useRef(onFinish);
  onScoreRef.current = onScoreChange;
  onFinishRef.current = onFinish;
  const [superPct, setSuperPct] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const VW = 540;
    const VH = 660;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const df = diffFactor(difficulty);
    const fx = new JuiceFX();

    let playerHp = 100;
    let rivalHp = 100;
    let superCharge = 0;
    let punchT = 0;
    let punchSide: 'L' | 'R' | 'U' = 'L';
    let weaveDir = 0; // -1, 0, 1
    let weaveT = 0;
    let rivalState: 'idle' | 'windL' | 'windR' | 'windU' | 'hit' = 'idle';
    let rivalT = 0.9;
    let hitFlash = 0;
    let score = 0;
    let round = 1;
    let ended = false;
    let hudT = 0;

    let lastTime = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (!ended) {
        punchT = Math.max(0, punchT - dt);
        weaveT = Math.max(0, weaveT - dt);
        if (weaveT <= 0) weaveDir = 0;
        hitFlash = Math.max(0, hitFlash - dt);

        if (actionRef.current) {
          const act = actionRef.current;
          actionRef.current = null;
          if (act === 'weaveL') { weaveDir = -1; weaveT = 0.48; soundEngine.tick(false); }
          else if (act === 'weaveR') { weaveDir = 1; weaveT = 0.48; soundEngine.tick(false); }
          else if (punchT <= 0 && (act === 'jabL' || act === 'jabR' || (act === 'upper' && superCharge >= 100))) {
            punchT = 0.24;
            punchSide = act === 'upper' ? 'U' : act === 'jabL' ? 'L' : 'R';
            const isSuper = act === 'upper';
            if (isSuper) superCharge = 0;
            const dmg = isSuper ? 26 : (rivalState === 'windL' || rivalState === 'windR' || rivalState === 'windU' ? 14 : 9);
            rivalHp = Math.max(0, rivalHp - dmg);
            score += dmg * 10;
            superCharge = Math.min(100, superCharge + (isSuper ? 0 : 18));
            rivalState = 'hit';
            rivalT = isSuper ? 0.6 : 0.28;
            fx.burst(VW / 2 + (punchSide === 'L' ? -25 : punchSide === 'R' ? 25 : 0), 250, isSuper ? '#FDE68A' : '#FFFFFF', isSuper ? 22 : 10, 240, 200);
            fx.kickShake(isSuper ? 14 : 5);
            fx.text(VW / 2, 190, isSuper ? 'ضربة قاضية!' : `+${dmg * 10}`, isSuper ? '#FDE68A' : '#34D399', isSuper ? 26 : 18);
            soundEngine.kickThud(isSuper ? 1 : 0.72);
            if (rivalHp <= 0) {
              score += 250 * round;
              if (round < 3) {
                round += 1;
                rivalHp = 100;
                playerHp = Math.min(100, playerHp + 28);
                fx.text(VW / 2, 310, `الجولة ${round}!`, '#E5C17B', 30);
                soundEngine.levelUp();
              } else {
                ended = true;
                soundEngine.levelUp();
                onFinishRef.current({ won: true, score: Math.round(score), subtitle: 'بطل الحلبة بالضربة القاضية!' });
              }
            }
          }
        }

        rivalT -= dt;
        if (rivalT <= 0) {
          if (rivalState === 'idle' || rivalState === 'hit') {
            const r = Math.random();
            rivalState = r < 0.42 ? 'windL' : r < 0.84 ? 'windR' : 'windU';
            rivalT = Math.max(0.45, 0.78 / df.ai);
          } else {
            // Execute rival strike
            const dodged = (rivalState === 'windL' && weaveDir === 1) || (rivalState === 'windR' && weaveDir === -1) || (rivalState === 'windU' && weaveDir !== 0);
            if (dodged) {
              score += 35;
              superCharge = Math.min(100, superCharge + 22);
              fx.text(VW / 2, 410, 'مراوغة رائعة!', '#38BDF8', 22);
              soundEngine.bowRelease();
            } else {
              const blocked = guardHeldRef.current;
              const dmg = blocked ? 5 : rivalState === 'windU' ? 22 : 14;
              playerHp = Math.max(0, playerHp - dmg);
              hitFlash = blocked ? 0.1 : 0.28;
              fx.kickShake(blocked ? 4 : 11);
              fx.text(VW / 2, 420, blocked ? 'صد!' : `-${dmg}`, blocked ? '#E5C17B' : '#E05A47', 22);
              soundEngine.kickThud(blocked ? 0.35 : 0.85);
              if (playerHp <= 0) {
                ended = true;
                soundEngine.gameOver();
                onFinishRef.current({ won: false, score: Math.round(score), subtitle: `توقفت في الجولة ${round}` });
              }
            }
            rivalState = 'idle';
            rivalT = Math.max(0.55, (1.15 - round * 0.14) / df.ai);
          }
        }

        fx.step(dt);
        onScoreRef.current(Math.round(score));
        hudT += dt;
        if (hudT > 0.12) { hudT = 0; setSuperPct(Math.round(superCharge)); }
      }

      // Render boxing arena
      const shk = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shk.x, shk.y);

      // Dark stadium backdrop + warm spotlight
      ctx.fillStyle = '#0D131D';
      ctx.fillRect(0, 0, VW, VH);
      ctx.fillStyle = 'rgba(229,193,123,0.12)';
      ctx.beginPath(); ctx.ellipse(VW / 2, 210, 230, 170, 0, 0, Math.PI * 2); ctx.fill();

      // Ring ropes
      for (let i = 0; i < 3; i++) {
        const ry = 225 + i * 54;
        ctx.strokeStyle = i === 1 ? '#F4EFE6' : '#DC2626';
        ctx.lineWidth = 7;
        ctx.beginPath(); ctx.moveTo(0, ry); ctx.lineTo(VW, ry); ctx.stroke();
      }
      // Canvas mat
      ctx.fillStyle = '#1E3A52';
      ctx.fillRect(0, 395, VW, VH - 395);
      ctx.fillStyle = 'rgba(229,193,123,0.22)';
      ctx.fillRect(0, 395, VW, 5);

      // Rival boxer
      ctx.save();
      const rxOff = rivalState === 'windL' ? -28 : rivalState === 'windR' ? 28 : rivalState === 'hit' ? (punchSide === 'L' ? 18 : -18) : 0;
      const ryOff = rivalState === 'hit' ? -12 : rivalState === 'windU' ? 16 : Math.sin(now * 0.005) * 5;
      ctx.translate(VW / 2 + rxOff, 290 + ryOff);
      // Shoulders & torso
      ctx.fillStyle = '#D99B72';
      ctx.beginPath(); ctx.roundRect(-78, 18, 156, 130, 42); ctx.fill();
      ctx.fillStyle = '#B91C1C';
      ctx.fillRect(-72, 118, 144, 48);
      // Head
      ctx.fillStyle = rivalState === 'hit' ? '#FCA5A5' : '#D99B72';
      ctx.beginPath(); ctx.ellipse(0, -32, 42, 52, 0, 0, Math.PI * 2); ctx.fill();
      // Telegraph glow ring when winding up!
      if (rivalState === 'windL' || rivalState === 'windR' || rivalState === 'windU') {
        ctx.strokeStyle = rivalState === 'windU' ? '#38BDF8' : '#FDE047';
        ctx.lineWidth = 6;
        ctx.beginPath(); ctx.arc(rivalState === 'windL' ? -80 : rivalState === 'windR' ? 80 : 0, rivalState === 'windU' ? 50 : -5, 42, 0, Math.PI * 2); ctx.stroke();
      }
      // Rival gloves
      ctx.fillStyle = '#991B1B';
      ctx.beginPath(); ctx.arc(rivalState === 'windL' ? -92 : -62, rivalState === 'windL' ? -10 : 28, 32, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(rivalState === 'windR' ? 92 : 62, rivalState === 'windR' ? -10 : 28, 32, 0, Math.PI * 2); ctx.fill();
      // Eyes
      ctx.fillStyle = '#111827';
      ctx.beginPath(); ctx.arc(-14, -36, 5, 0, Math.PI * 2); ctx.arc(14, -36, 5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // Player foreground gloves
      const wx = weaveDir * 58;
      const gRaise = guardHeldRef.current ? -65 : 0;
      const lPunch = punchT > 0 && punchSide === 'L' ? -180 : 0;
      const rPunch = punchT > 0 && (punchSide === 'R' || punchSide === 'U') ? -200 : 0;
      ctx.fillStyle = '#E5C17B';
      ctx.beginPath(); ctx.arc(VW / 2 - 86 + wx + (lPunch ? 50 : 0), VH - 110 + gRaise + lPunch, 46, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(VW / 2 + 86 + wx + (rPunch ? -50 : 0), VH - 110 + gRaise + rPunch, 46, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#111827'; ctx.lineWidth = 4;
      ctx.stroke();

      if (hitFlash > 0) {
        ctx.fillStyle = `rgba(224,90,71,${(hitFlash * 1.4).toFixed(2)})`;
        ctx.fillRect(0, 0, VW, VH);
      }

      fx.render(ctx);

      // Rival & Player health bars
      ctx.fillStyle = 'rgba(8,17,24,0.82)'; ctx.beginPath(); ctx.roundRect(18, 18, 210, 26, 8); ctx.fill();
      ctx.fillStyle = '#E05A47'; ctx.beginPath(); ctx.roundRect(22, 22, 202 * (rivalHp / 100), 18, 6); ctx.fill();

      ctx.fillStyle = 'rgba(8,17,24,0.82)'; ctx.beginPath(); ctx.roundRect(VW - 228, 18, 210, 26, 8); ctx.fill();
      ctx.fillStyle = '#10B981'; ctx.beginPath(); ctx.roundRect(VW - 224, 22, 202 * (playerHp / 100), 18, 6); ctx.fill();

      ctx.fillStyle = '#F4EFE6'; ctx.font = '800 16px "Cairo", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`الجولة ${round}/3`, VW / 2, 34);

      ctx.restore();
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
    };
  }, [resetSignal, difficulty]);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#07111A]">
      <div className="relative min-h-0 flex-1">
        <canvas ref={canvasRef} className="block h-full w-full touch-none" />
      </div>
      <div className="grid shrink-0 grid-cols-3 gap-2 border-t border-[#E5C17B]/20 bg-[#081219] p-2">
        <button type="button" onClick={() => { soundEngine.unlock(); actionRef.current = 'jabR'; }} className="h-11 rounded-xl bg-[#E5C17B] text-xs font-extrabold text-[#0B161E] active:scale-95">لكمة يمين</button>
        <button
          type="button"
          onPointerDown={() => { soundEngine.unlock(); guardHeldRef.current = true; }}
          onPointerUp={() => { guardHeldRef.current = false; }}
          onPointerLeave={() => { guardHeldRef.current = false; }}
          className="h-11 rounded-xl border border-[#38BDF8]/50 bg-[#0E293A] text-xs font-extrabold text-[#BAE6FD] active:scale-95"
        >
          صد
        </button>
        <button type="button" onClick={() => { soundEngine.unlock(); actionRef.current = 'jabL'; }} className="h-11 rounded-xl bg-[#E5C17B] text-xs font-extrabold text-[#0B161E] active:scale-95">لكمة يسار</button>
        <button type="button" onClick={() => { soundEngine.unlock(); actionRef.current = 'weaveR'; }} className="h-11 rounded-xl border border-[#E5C17B]/35 bg-[#122430] text-xs font-extrabold text-[#F4EFE6] active:scale-95">مراوغة ▶</button>
        <button
          type="button"
          disabled={superPct < 100}
          onClick={() => { soundEngine.unlock(); actionRef.current = 'upper'; }}
          className={`h-11 rounded-xl text-xs font-extrabold active:scale-95 ${superPct >= 100 ? 'bg-[#E05A47] text-white' : 'bg-[#1D2833] text-[#F4EFE6]/45'}`}
        >
          قاضية {superPct}%
        </button>
        <button type="button" onClick={() => { soundEngine.unlock(); actionRef.current = 'weaveL'; }} className="h-11 rounded-xl border border-[#E5C17B]/35 bg-[#122430] text-xs font-extrabold text-[#F4EFE6] active:scale-95">◀ مراوغة</button>
      </div>
    </div>
  );
};

export const ExtremeActionGames: React.FC<GameRuntimeProps> = (props) => {
  switch (props.game.engine) {
    case 'driftRacer': return <DriftRacerGame {...props} />;
    case 'helicopterStrike': return <HelicopterStrikeGame {...props} />;
    case 'jetFighter': return <JetFighterGame {...props} />;
    case 'zombieSiege': return <ZombieSiegeGame {...props} />;
    case 'speedBoat': return <SpeedBoatGame {...props} />;
    case 'boxingChampion':
    default:
      return <BoxingChampionGame {...props} />;
  }
};
