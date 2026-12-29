import React, { useEffect, useRef, useState } from 'react';
import { Bomb, Flame, Hammer, Layers } from 'lucide-react';
import { diffFactor, drawArenaFrame, drawGlossySphere, fitViewport, getSurfacePattern, JuiceFX } from '../../game/realEngine';
import { soundEngine } from '../../game/sound';
import { GameRuntimeProps } from '../../hub/types';

// ================= 51. RAIL DASH (SUBWAY 3D PERSPECTIVE RUNNER) =================
interface RailObstacle {
  lane: number; // -1, 0, 1
  z: number; // 0 (camera) .. 1 (horizon)
  kind: 'train' | 'barrier' | 'beam';
  color: string;
  len: number;
  passed: boolean;
}
interface RailCoin {
  lane: number;
  z: number;
  y: number;
  taken: boolean;
}
interface RailPower {
  lane: number;
  z: number;
  kind: 'magnet' | 'shield';
  taken: boolean;
}

const RailDashGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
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

    // Horizon & perspective projection helper
    const horizonY = 235;
    const groundBotY = VH - 35;
    const project = (laneX: number, z: number, height = 0) => {
      // z in [0, 1]: 0 is near bottom, 1 is far horizon
      const depth = Math.max(0.03, 1 - z);
      const persp = Math.pow(depth, 1.55);
      const sy = horizonY + (groundBotY - horizonY) * persp - height * persp * 1.15;
      const trackW = 14 + 390 * persp;
      const sx = VW / 2 + laneX * (trackW / 3);
      return { sx, sy, scale: persp, trackW };
    };

    let lane = 0; // target lane -1,0,1
    let playerX = 0; // smoothed lane float
    let playerY = 0;
    let vy = 0;
    let rollTimer = 0;
    let shieldTimer = 0;
    let magnetTimer = 0;
    let speed = 0.44 * df.speed;
    let dist = 0;
    let coins = 0;
    let score = 0;
    let spawnTimer = 0.65;
    let coinTimer = 0.5;
    let railOffset = 0;
    let bob = 0;
    let ended = false;
    let lastTime = performance.now();
    let rafId = 0;

    const obstacles: RailObstacle[] = [];
    const coinList: RailCoin[] = [];
    const powers: RailPower[] = [];

    const skyline = Array.from({ length: 18 }, (_, i) => ({
      x: (i / 18) * (VW + 40) - 20,
      w: 24 + ((i * 37) % 30),
      h: 46 + ((i * 61) % 92),
      lit: ((i * 19) % 3) !== 0,
    }));

    const changeLane = (dir: -1 | 1) => {
      if (ended) return;
      const next = Math.max(-1, Math.min(1, lane + dir));
      if (next !== lane) {
        lane = next;
        soundEngine.tick(true);
      }
    };
    const jump = () => {
      if (ended) return;
      if (playerY <= 4) {
        vy = 560;
        rollTimer = 0;
        soundEngine.bowRelease();
        const pt = project(playerX, 0.08, 0);
        fx.burst(pt.sx, pt.sy, '#E5C17B', 7, 130, 80);
      }
    };
    const roll = () => {
      if (ended) return;
      rollTimer = 0.62;
      if (playerY > 10) vy = -640;
      soundEngine.gate(false);
    };

    const spawnWave = () => {
      const lanes = [-1, 0, 1];
      const trainColors = ['#E05A47', '#2563EB', '#10B981', '#D97706'];
      const r = Math.random();
      if (r < 0.42) {
        // 1 or 2 trains leaving at least 1 lane open
        const open = lanes[Math.floor(Math.random() * 3)];
        const count = Math.random() < (difficulty === 'pro' ? 0.58 : 0.36) ? 2 : 1;
        const picked = lanes.filter((l) => l !== open).sort(() => Math.random() - 0.5).slice(0, count);
        for (const l of picked) {
          obstacles.push({
            lane: l, z: 1.02, kind: 'train',
            color: trainColors[Math.floor(Math.random() * trainColors.length)],
            len: 0.24, passed: false,
          });
        }
        // Line of coins in open lane
        for (let k = 0; k < 4; k++) {
          coinList.push({ lane: open, z: 0.92 + k * 0.055, y: 24, taken: false });
        }
      } else if (r < 0.74) {
        const l = lanes[Math.floor(Math.random() * 3)];
        obstacles.push({ lane: l, z: 1.02, kind: 'barrier', color: '#E05A47', len: 0.04, passed: false });
        for (let k = -1; k <= 1; k++) {
          coinList.push({ lane: l, z: 1.02 + k * 0.05, y: k === 0 ? 115 : 55, taken: false });
        }
      } else {
        const l = lanes[Math.floor(Math.random() * 3)];
        obstacles.push({ lane: l, z: 1.02, kind: 'beam', color: '#F59E0B', len: 0.045, passed: false });
        for (let k = 0; k < 3; k++) {
          coinList.push({ lane: l, z: 0.98 + k * 0.05, y: 18, taken: false });
        }
      }
      if (Math.random() < 0.14) {
        powers.push({
          lane: lanes[Math.floor(Math.random() * 3)],
          z: 1.05,
          kind: Math.random() < 0.5 ? 'magnet' : 'shield',
          taken: false,
        });
      }
    };

    const onKey = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) e.preventDefault();
      soundEngine.unlock();
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') changeLane(-1);
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') changeLane(1);
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ') jump();
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') roll();
    };
    let swStart: { x: number; y: number } | null = null;
    const onPD = (e: PointerEvent) => {
      soundEngine.unlock();
      swStart = { x: e.clientX, y: e.clientY };
    };
    const onPU = (e: PointerEvent) => {
      if (!swStart) return;
      const dx = e.clientX - swStart.x;
      const dy = e.clientY - swStart.y;
      swStart = null;
      if (Math.hypot(dx, dy) < 18) {
        jump();
        return;
      }
      if (Math.abs(dx) > Math.abs(dy)) changeLane(dx > 0 ? 1 : -1);
      else if (dy < 0) jump();
      else roll();
    };
    window.addEventListener('keydown', onKey);
    canvas.addEventListener('pointerdown', onPD);
    window.addEventListener('pointerup', onPU);

    const finishGame = () => {
      ended = true;
      soundEngine.explosion(0.75);
      fx.kickShake(14);
      const pt = project(playerX, 0.08, playerY + 30);
      fx.burst(pt.sx, pt.sy, '#E05A47', 24, 290, 120);
      onFinishRef.current({ won: score >= 1500, score, subtitle: `المسافة ${Math.round(dist)}م · العملات ${coins}` });
    };

    const loop = (now: number) => {
      const dt = Math.min(0.033, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (!ended) {
        speed = Math.min(1.08 * df.speed, speed + dt * 0.014 * df.speed);
        railOffset = (railOffset + dt * speed * 14) % 1;
        dist += dt * speed * 42;
        bob += dt * (8 + speed * 9);
        score = Math.floor(dist + coins * 15);
        onScoreRef.current(score);

        playerX += (lane - playerX) * Math.min(1, dt * 13);
        if (playerY > 0 || vy > 0) {
          vy -= 1420 * dt;
          playerY = Math.max(0, playerY + vy * dt);
          if (playerY === 0) vy = 0;
        }
        rollTimer = Math.max(0, rollTimer - dt);
        shieldTimer = Math.max(0, shieldTimer - dt);
        magnetTimer = Math.max(0, magnetTimer - dt);

        spawnTimer -= dt * (speed / 0.48);
        if (spawnTimer <= 0) {
          spawnWave();
          spawnTimer = 0.85 + Math.random() * 0.45;
        }
        coinTimer -= dt;
        if (coinTimer <= 0) {
          coinTimer = 1.6;
          const l = [-1, 0, 1][Math.floor(Math.random() * 3)];
          for (let k = 0; k < 3; k++) coinList.push({ lane: l, z: 0.96 + k * 0.05, y: 24, taken: false });
        }

        // Update obstacles
        const pz = 0.08;
        for (let i = obstacles.length - 1; i >= 0; i--) {
          const ob = obstacles[i];
          const obSpeed = ob.kind === 'train' ? speed * 1.32 : speed;
          ob.z -= obSpeed * dt;
          if (ob.z < -0.25) { obstacles.splice(i, 1); continue; }
          const hitZ = ob.z < pz + 0.045 && ob.z + ob.len > pz - 0.02;
          const hitX = Math.abs(playerX - ob.lane) < 0.48;
          if (hitZ && hitX) {
            const safe =
              (ob.kind === 'barrier' && playerY > 52) ||
              (ob.kind === 'beam' && rollTimer > 0.06);
            if (!safe) {
              if (shieldTimer > 0) {
                shieldTimer = 0;
                obstacles.splice(i, 1);
                soundEngine.pinCrash(3);
                fx.kickShake(9);
                const pt = project(playerX, pz, 40);
                fx.ring(pt.sx, pt.sy, 80, '#38BDF8');
                fx.text(pt.sx, pt.sy - 30, 'انكسر الدرع!', '#38BDF8', 22);
              } else {
                finishGame();
              }
            }
          }
        }

        // Update coins
        for (let i = coinList.length - 1; i >= 0; i--) {
          const c = coinList[i];
          c.z -= speed * dt;
          if (magnetTimer > 0 && c.z < 0.45 && c.z > 0) {
            c.lane += (playerX - c.lane) * Math.min(1, dt * 11);
          }
          if (!c.taken && Math.abs(c.z - pz) < 0.065 && Math.abs(playerX - c.lane) < 0.55 && Math.abs(playerY - c.y + 24) < 72) {
            c.taken = true;
            coins++;
            soundEngine.catchBall(2, coins);
            const pt = project(c.lane, c.z, c.y);
            fx.burst(pt.sx, pt.sy, '#E5C17B', 5, 110, 40);
          }
          if (c.taken || c.z < -0.05) coinList.splice(i, 1);
        }

        // Update powerups
        for (let i = powers.length - 1; i >= 0; i--) {
          const p = powers[i];
          p.z -= speed * dt;
          if (!p.taken && Math.abs(p.z - pz) < 0.065 && Math.abs(playerX - p.lane) < 0.56) {
            p.taken = true;
            soundEngine.levelUp();
            const pt = project(p.lane, p.z, 35);
            if (p.kind === 'magnet') {
              magnetTimer = 7.5;
              fx.text(pt.sx, pt.sy - 20, 'مغناطيس! 7ث', '#F472B6', 22);
            } else {
              shieldTimer = 10;
              fx.text(pt.sx, pt.sy - 20, 'درع حماية!', '#38BDF8', 22);
            }
          }
          if (p.taken || p.z < -0.05) powers.splice(i, 1);
        }
      }

      fx.step(dt);
      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);

      // Dramatic sunset sky gradient
      const sky = ctx.createLinearGradient(0, 0, 0, horizonY + 12);
      sky.addColorStop(0, '#0C142B');
      sky.addColorStop(0.45, '#3B1D4A');
      sky.addColorStop(0.78, '#D95D39');
      sky.addColorStop(1, '#F6C065');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, VW, horizonY + 16);

      // Setting sun
      const sunG = ctx.createRadialGradient(VW / 2, horizonY - 12, 8, VW / 2, horizonY - 12, 90);
      sunG.addColorStop(0, '#FFF8DC');
      sunG.addColorStop(0.38, 'rgba(255,190,85,0.85)');
      sunG.addColorStop(1, 'rgba(255,120,60,0)');
      ctx.fillStyle = sunG;
      ctx.beginPath(); ctx.arc(VW / 2, horizonY - 12, 90, 0, Math.PI * 2); ctx.fill();

      // City skyline silhouettes
      for (const b of skyline) {
        ctx.fillStyle = '#12192E';
        ctx.fillRect(b.x, horizonY - b.h, b.w, b.h + 6);
        if (b.lit) {
          ctx.fillStyle = 'rgba(255,214,120,0.35)';
          for (let wy = horizonY - b.h + 8; wy < horizonY - 6; wy += 11) {
            ctx.fillRect(b.x + 5, wy, 4, 5);
            if (b.w > 28) ctx.fillRect(b.x + b.w - 10, wy, 4, 5);
          }
        }
      }

      // Ground ballast bed
      const gr = ctx.createLinearGradient(0, horizonY, 0, VH);
      gr.addColorStop(0, '#2B2531');
      gr.addColorStop(0.45, '#252B36');
      gr.addColorStop(1, '#12161E');
      ctx.fillStyle = gr;
      ctx.fillRect(0, horizonY, VW, VH - horizonY);

      // Side neon guard embankments
      ctx.fillStyle = '#101D29';
      ctx.beginPath();
      ctx.moveTo(0, horizonY); ctx.lineTo(VW / 2 - 22, horizonY);
      ctx.lineTo(0, groundBotY + 35); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(VW, horizonY); ctx.lineTo(VW / 2 + 22, horizonY);
      ctx.lineTo(VW, groundBotY + 35); ctx.closePath(); ctx.fill();

      // Wooden sleepers rushing toward camera
      const tieCount = 22;
      for (let i = 0; i < tieCount; i++) {
        const z = ((i + (1 - railOffset)) / tieCount);
        const pL = project(-1.55, z);
        const pR = project(1.55, z);
        ctx.strokeStyle = `rgba(92,62,38,${Math.min(0.85, 0.25 + pL.scale * 0.7)})`;
        ctx.lineWidth = Math.max(1.5, 9 * pL.scale);
        ctx.beginPath();
        ctx.moveTo(pL.sx, pL.sy);
        ctx.lineTo(pR.sx, pR.sy);
        ctx.stroke();
      }

      // 3 shining steel rail pairs
      for (const l of [-1, 0, 1]) {
        for (const off of [-0.28, 0.28]) {
          const far = project(l + off, 0.99);
          const near = project(l + off, 0.0);
          ctx.strokeStyle = '#94A3B8';
          ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(far.sx, far.sy); ctx.lineTo(near.sx, near.sy); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,0.5)';
          ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(far.sx, far.sy); ctx.lineTo(near.sx, near.sy); ctx.stroke();
        }
      }

      // Neon edge strips
      for (const side of [-1.52, 1.52]) {
        const far = project(side, 0.99);
        const near = project(side, 0);
        ctx.strokeStyle = side < 0 ? 'rgba(56,189,248,0.65)' : 'rgba(244,114,182,0.65)';
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(far.sx, far.sy); ctx.lineTo(near.sx, near.sy); ctx.stroke();
      }

      // Sort & render entities back-to-front by z
      type DrawItem = { z: number; draw: () => void };
      const drawables: DrawItem[] = [];

      for (const c of coinList) {
        drawables.push({
          z: c.z,
          draw: () => {
            const p = project(c.lane, c.z, c.y + Math.sin(bob * 0.7 + c.z * 9) * 8);
            const r = Math.max(3, 18 * p.scale);
            const spinW = Math.max(0.28, Math.abs(Math.cos(bob * 0.45 + c.z * 12)));
            ctx.save();
            ctx.fillStyle = 'rgba(0,0,0,0.32)';
            const gPt = project(c.lane, c.z, 0);
            ctx.beginPath(); ctx.ellipse(gPt.sx, gPt.sy, r * 0.9, r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#F59E0B';
            ctx.beginPath(); ctx.ellipse(p.sx, p.sy, r * spinW, r, 0, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#FFF4C4';
            ctx.lineWidth = Math.max(1, 2.5 * p.scale);
            ctx.stroke();
            ctx.restore();
          },
        });
      }

      for (const pw of powers) {
        drawables.push({
          z: pw.z,
          draw: () => {
            const p = project(pw.lane, pw.z, 34 + Math.sin(bob + pw.z * 5) * 10);
            const r = Math.max(5, 22 * p.scale);
            drawGlossySphere(ctx, p.sx, p.sy, r, pw.kind === 'magnet' ? '#F472B6' : '#38BDF8', { rimColor: '#FFF4DC' });
            ctx.fillStyle = '#081117';
            ctx.font = `800 ${Math.max(8, Math.round(r * 0.9))}px "Cairo", sans-serif`;
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(pw.kind === 'magnet' ? '🧲' : '🛡', p.sx, p.sy + 1);
          },
        });
      }

      for (const ob of obstacles) {
        drawables.push({
          z: ob.z,
          draw: () => {
            const p = project(ob.lane, ob.z, 0);
            const s = p.scale;
            const w = Math.max(10, 122 * s);
            if (ob.kind === 'train') {
              const pBack = project(ob.lane, Math.min(0.99, ob.z + ob.len), 0);
              const h = Math.max(14, 152 * s);
              // Side roof perspective
              ctx.fillStyle = '#1E293B';
              ctx.beginPath();
              ctx.moveTo(p.sx - w / 2, p.sy - h);
              ctx.lineTo(p.sx + w / 2, p.sy - h);
              ctx.lineTo(pBack.sx + 122 * pBack.scale / 2, pBack.sy - 152 * pBack.scale);
              ctx.lineTo(pBack.sx - 122 * pBack.scale / 2, pBack.sy - 152 * pBack.scale);
              ctx.closePath(); ctx.fill();
              // Train front face
              const grad = ctx.createLinearGradient(p.sx - w / 2, p.sy - h, p.sx + w / 2, p.sy);
              grad.addColorStop(0, ob.color);
              grad.addColorStop(1, '#0F172A');
              ctx.fillStyle = grad;
              ctx.beginPath(); ctx.roundRect(p.sx - w / 2, p.sy - h, w, h, Math.max(2, 12 * s)); ctx.fill();
              ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = Math.max(1, 2.5 * s); ctx.stroke();
              // Windshield
              ctx.fillStyle = '#0F172A';
              ctx.beginPath(); ctx.roundRect(p.sx - w * 0.38, p.sy - h * 0.86, w * 0.76, h * 0.32, Math.max(1, 6 * s)); ctx.fill();
              // Twin glowing headlights
              for (const side of [-0.28, 0.28]) {
                const lx = p.sx + w * side;
                const ly = p.sy - h * 0.22;
                const lg = ctx.createRadialGradient(lx, ly, 1, lx, ly, Math.max(4, 24 * s));
                lg.addColorStop(0, '#FFFDF0');
                lg.addColorStop(0.35, 'rgba(255,244,180,0.75)');
                lg.addColorStop(1, 'rgba(255,244,180,0)');
                ctx.fillStyle = lg;
                ctx.beginPath(); ctx.arc(lx, ly, Math.max(4, 24 * s), 0, Math.PI * 2); ctx.fill();
              }
            } else if (ob.kind === 'barrier') {
              const h = Math.max(8, 60 * s);
              ctx.fillStyle = '#E05A47';
              ctx.beginPath(); ctx.roundRect(p.sx - w * 0.44, p.sy - h, w * 0.88, h * 0.42, Math.max(1, 5 * s)); ctx.fill();
              ctx.fillStyle = '#F8FAFC';
              ctx.fillRect(p.sx - w * 0.32, p.sy - h, w * 0.16, h * 0.42);
              ctx.fillRect(p.sx + w * 0.16, p.sy - h, w * 0.16, h * 0.42);
              ctx.fillStyle = '#94A3B8';
              ctx.fillRect(p.sx - w * 0.36, p.sy - h * 0.58, w * 0.08, h * 0.58);
              ctx.fillRect(p.sx + w * 0.28, p.sy - h * 0.58, w * 0.08, h * 0.58);
            } else {
              // High overhead beam (roll under)
              const topY = p.sy - 122 * s;
              ctx.fillStyle = '#334155';
              ctx.fillRect(p.sx - w * 0.46, topY, w * 0.08, 122 * s);
              ctx.fillRect(p.sx + w * 0.38, topY, w * 0.08, 122 * s);
              ctx.fillStyle = '#F59E0B';
              ctx.beginPath(); ctx.roundRect(p.sx - w * 0.48, topY, w * 0.96, 46 * s, Math.max(2, 6 * s)); ctx.fill();
              ctx.fillStyle = '#0B161E';
              ctx.font = `800 ${Math.max(8, Math.round(16 * s))}px "Cairo", sans-serif`;
              ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
              ctx.fillText('انخفض ↓', p.sx, topY + 23 * s);
            }
          },
        });
      }

      drawables.sort((a, b) => b.z - a.z);
      for (const d of drawables) d.draw();

      // Player runner (rendered in foreground with shadow & squash/stretch)
      const pGround = project(playerX, 0.08, 0);
      const pPos = project(playerX, 0.08, playerY);
      const isRoll = rollTimer > 0;
      const bodyS = pPos.scale;
      // Contact shadow
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.ellipse(pGround.sx, pGround.sy + 2, 28 * bodyS * Math.max(0.5, 1 - playerY / 260), 10 * bodyS, 0, 0, Math.PI * 2);
      ctx.fill();

      // Runner silhouette & jacket
      ctx.save();
      ctx.translate(pPos.sx, pPos.sy);
      const stride = Math.sin(bob) * 14 * bodyS;
      if (isRoll) {
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath(); ctx.ellipse(0, -20 * bodyS, 30 * bodyS, 20 * bodyS, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#E5C17B';
        ctx.beginPath(); ctx.arc(0, -26 * bodyS, 13 * bodyS, 0, Math.PI * 2); ctx.fill();
      } else {
        // Legs
        ctx.strokeStyle = '#0F172A'; ctx.lineWidth = 10 * bodyS; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-10 * bodyS, -34 * bodyS); ctx.lineTo(-10 * bodyS, -4 + stride * 0.6); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(10 * bodyS, -34 * bodyS); ctx.lineTo(10 * bodyS, -4 - stride * 0.6); ctx.stroke();
        // Sneakers
        ctx.fillStyle = '#E05A47';
        ctx.beginPath(); ctx.ellipse(-10 * bodyS, -2 + stride * 0.6, 10 * bodyS, 5 * bodyS, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(10 * bodyS, -2 - stride * 0.6, 10 * bodyS, 5 * bodyS, 0, 0, Math.PI * 2); ctx.fill();
        // Jacket torso
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath(); ctx.roundRect(-22 * bodyS, -78 * bodyS, 44 * bodyS, 48 * bodyS, 12 * bodyS); ctx.fill();
        // Backpack
        ctx.fillStyle = '#E5C17B';
        ctx.beginPath(); ctx.roundRect(-14 * bodyS, -72 * bodyS, 28 * bodyS, 32 * bodyS, 8 * bodyS); ctx.fill();
        // Head + cap
        ctx.fillStyle = '#FCD34D';
        ctx.beginPath(); ctx.arc(0, -94 * bodyS, 16 * bodyS, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#E05A47';
        ctx.beginPath(); ctx.arc(0, -98 * bodyS, 16 * bodyS, Math.PI, Math.PI * 2); ctx.fill();
      }
      if (shieldTimer > 0) {
        ctx.strokeStyle = 'rgba(56,189,248,0.85)'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(0, -52 * bodyS, 56 * bodyS, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();

      // High-speed motion lines for adrenaline feel
      if (!ended && speed > 0.6) {
        const intensity = Math.min(1, (speed - 0.6) / 0.45);
        ctx.save();
        ctx.strokeStyle = `rgba(255,244,214,${0.18 + intensity * 0.28})`;
        ctx.lineWidth = 2;
        for (let i = 0; i < 10; i++) {
          const sx = i < 5 ? 14 + (i * 19) % 58 : VW - 14 - ((i * 23) % 58);
          const sy = ((now * 0.9 + i * 117) % (VH + 120)) - 60;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx, sy + 42 + intensity * 38);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Sleek minimal HUD inside top of canvas
      ctx.fillStyle = 'rgba(8,17,24,0.72)';
      ctx.beginPath(); ctx.roundRect(20, 18, 130, 40, 12); ctx.fill();
      ctx.fillStyle = '#E5C17B'; ctx.font = '800 18px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(`● ${coins}`, 85, 39);
      ctx.fillStyle = 'rgba(8,17,24,0.72)';
      ctx.beginPath(); ctx.roundRect(VW - 150, 18, 130, 40, 12); ctx.fill();
      ctx.fillStyle = '#F4EFE6';
      ctx.fillText(`${Math.round(dist)} م`, VW - 85, 39);
      if (magnetTimer > 0) {
        ctx.fillStyle = '#F472B6'; ctx.font = '800 13px "Cairo", sans-serif';
        ctx.fillText(`🧲 ${magnetTimer.toFixed(1)}ث`, VW / 2, 39);
      }

      fx.render(ctx);
      ctx.restore();
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKey);
      canvas.removeEventListener('pointerdown', onPD);
      window.removeEventListener('pointerup', onPU);
      window.removeEventListener('resize', onResize);
    };
  }, [resetSignal, difficulty]);

  return (
    <div className="h-full w-full touch-none select-none">
      <canvas ref={canvasRef} className="block h-full w-full touch-none" />
    </div>
  );
};

// ================= 52. BLOCK WORLD (VOXEL MINING & BUILDING) =================
const BLOCK_META: Record<number, { name: string; color: string; top: string; side: string; score: number }> = {
  0: { name: 'هواء', color: 'transparent', top: 'transparent', side: 'transparent', score: 0 },
  1: { name: 'عشب', color: '#2E7D32', top: '#4CAF50', side: '#6D4C41', score: 5 },
  2: { name: 'تراب', color: '#6D4C41', top: '#8D6E63', side: '#4E342E', score: 5 },
  3: { name: 'حجر', color: '#64748B', top: '#94A3B8', side: '#475569', score: 10 },
  4: { name: 'خشب', color: '#784826', top: '#A16207', side: '#451A03', score: 12 },
  5: { name: 'ورق', color: '#15803D', top: '#22C55E', side: '#14532D', score: 4 },
  6: { name: 'طوب', color: '#B45309', top: '#D97706', side: '#7C2D12', score: 15 },
  7: { name: 'ألماس', color: '#38BDF8', top: '#7DD3FC', side: '#0284C7', score: 80 },
  8: { name: 'ذهب', color: '#EAB308', top: '#FEF08A', side: '#A16207', score: 40 },
  9: { name: 'شعلة', color: '#FB923C', top: '#FEF08A', side: '#EA580C', score: 10 },
  10: { name: 'TNT', color: '#DC2626', top: '#FCA5A5', side: '#991B1B', score: 25 },
};

const BlockWorldGame: React.FC<GameRuntimeProps> = ({ resetSignal, onScoreChange }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [tool, setTool] = useState<'mine' | 'build'>('mine');
  const [selected, setSelected] = useState<number>(6);
  const [diamonds, setDiamonds] = useState(0);
  const toolRef = useRef(tool);
  const selRef = useRef(selected);
  toolRef.current = tool;
  selRef.current = selected;
  const moveRef = useRef<{ left: boolean; right: boolean; jump: boolean }>({ left: false, right: false, jump: false });
  const onScoreRef = useRef(onScoreChange);
  onScoreRef.current = onScoreChange;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const COLS = 28;
    const ROWS = 17;
    const TS = 36;
    const VW = 640;
    const VH = ROWS * TS;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const fx = new JuiceFX();
    const grid: number[][] = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
    // Generate rolling hills + trees + ore veins
    const surf = Array.from({ length: COLS }, (_, c) => 7 + Math.round(Math.sin(c * 0.42) * 1.4 + Math.cos(c * 0.19) * 0.8));
    for (let c = 0; c < COLS; c++) {
      const sy = surf[c];
      grid[sy][c] = 1;
      for (let r = sy + 1; r < ROWS; r++) {
        if (r < sy + 3) grid[r][c] = 2;
        else {
          const rnd = Math.random();
          if (r >= 12 && rnd < 0.085) grid[r][c] = 7; // diamond
          else if (r >= 10 && rnd < 0.13) grid[r][c] = 8; // gold
          else grid[r][c] = 3; // stone
        }
      }
      // Trees
      if (c > 2 && c < COLS - 3 && c % 6 === 2) {
        for (let t = 1; t <= 3; t++) if (sy - t >= 0) grid[sy - t][c] = 4;
        for (let dr = -1; dr <= 0; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const rr = sy - 3 + dr; const cc = c + dc;
            if (rr >= 0 && cc >= 0 && cc < COLS && grid[rr][cc] === 0) grid[rr][cc] = 5;
          }
        }
      }
    }
    // Starter cabin
    for (let dc = 0; dc < 4; dc++) {
      const sy = surf[12 + dc];
      grid[sy - 1][12 + dc] = dc === 0 || dc === 3 ? 6 : 0;
      grid[sy - 2][12 + dc] = dc === 0 || dc === 3 ? 6 : 0;
      grid[sy - 3][12 + dc] = 4;
    }
    grid[surf[13] - 1][13] = 9; // torch inside

    let px = 13.5 * TS;
    let py = (surf[13] - 1.5) * TS;
    let vx = 0; let vy = 0;
    let camX = px - VW / 2;
    let facing = 1;
    let dayT = 0.25;
    let score = 0;
    let diaCount = 0;
    setDiamonds(0);
    onScoreRef.current(0);

    const solid = (c: number, r: number) => {
      if (c < 0 || c >= COLS || r >= ROWS) return true;
      if (r < 0) return false;
      const b = grid[r][c];
      return b !== 0 && b !== 9;
    };

    const detonateTNT = (c0: number, r0: number) => {
      soundEngine.explosion(0.95);
      fx.kickShake(14);
      fx.ring((c0 + 0.5) * TS - camX, (r0 + 0.5) * TS, 110, '#FB923C');
      fx.burst((c0 + 0.5) * TS - camX, (r0 + 0.5) * TS, '#F59E0B', 28, 290, 120);
      for (let r = r0 - 2; r <= r0 + 2; r++) {
        for (let c = c0 - 2; c <= c0 + 2; c++) {
          if (r >= 0 && r < ROWS && c >= 0 && c < COLS && Math.hypot(r - r0, c - c0) <= 2.2) {
            const b = grid[r][c];
            if (b > 0) {
              score += BLOCK_META[b].score;
              if (b === 7) { diaCount++; setDiamonds(diaCount); }
              grid[r][c] = 0;
            }
          }
        }
      }
      onScoreRef.current(score);
    };

    const interactAt = (clientX: number, clientY: number) => {
      soundEngine.unlock();
      const rect = canvas.getBoundingClientRect();
      const wx = ((clientX - rect.left) - vp.ox) / vp.scale + camX;
      const wy = ((clientY - rect.top) - vp.oy) / vp.scale;
      const c = Math.floor(wx / TS);
      const r = Math.floor(wy / TS);
      if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return;
      facing = wx >= px ? 1 : -1;
      if (toolRef.current === 'mine') {
        const b = grid[r][c];
        if (b === 0) return;
        if (b === 10) {
          detonateTNT(c, r);
          return;
        }
        grid[r][c] = 0;
        score += BLOCK_META[b].score;
        if (b === 7) {
          diaCount++; setDiamonds(diaCount);
          soundEngine.levelUp();
          fx.text((c + 0.5) * TS - camX, r * TS, '+ألماس! 💎', '#7DD3FC', 20);
        } else {
          soundEngine.woodTap(0.9 + Math.random() * 0.35);
        }
        onScoreRef.current(score);
        fx.burst((c + 0.5) * TS - camX, (r + 0.5) * TS, BLOCK_META[b].top, 10, 170, 280);
      } else {
        if (grid[r][c] === 0) {
          const placed = selRef.current;
          grid[r][c] = placed;
          score += 3;
          onScoreRef.current(score);
          soundEngine.tile(placed);
          fx.burst((c + 0.5) * TS - camX, (r + 0.5) * TS, BLOCK_META[placed].top, 6, 90, 60);
        }
      }
    };

    const onPD = (e: PointerEvent) => interactAt(e.clientX, e.clientY);
    const onKD = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') moveRef.current.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') moveRef.current.right = true;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ') { e.preventDefault(); moveRef.current.jump = true; }
    };
    const onKU = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') moveRef.current.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') moveRef.current.right = false;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ') moveRef.current.jump = false;
    };
    canvas.addEventListener('pointerdown', onPD);
    window.addEventListener('keydown', onKD);
    window.addEventListener('keyup', onKU);

    let lastTime = performance.now();
    let rafId = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      dayT = (dayT + dt * 0.018) % 1;

      const mv = moveRef.current;
      vx = (mv.right ? 1 : mv.left ? -1 : 0) * 185;
      if (vx !== 0) facing = vx > 0 ? 1 : -1;
      vy += 880 * dt;

      // Move X
      const nextX = px + vx * dt;
      const cc = Math.floor((nextX + facing * 10) / TS);
      const rFeet = Math.floor((py + 22) / TS);
      const rHead = Math.floor((py - 18) / TS);
      if (!solid(cc, rFeet) && !solid(cc, rHead)) px = Math.max(18, Math.min(COLS * TS - 18, nextX));

      // Move Y
      const nextY = py + vy * dt;
      const rBot = Math.floor((nextY + 26) / TS);
      const cL = Math.floor((px - 10) / TS);
      const cR = Math.floor((px + 10) / TS);
      const onGround = solid(cL, rBot) || solid(cR, rBot);
      if (vy > 0 && onGround) {
        py = rBot * TS - 26;
        vy = 0;
        if (mv.jump) { vy = -390; soundEngine.tick(true); }
      } else {
        py = Math.min(ROWS * TS - 26, nextY);
      }

      const targetCam = Math.max(0, Math.min(COLS * TS - VW, px - VW / 2));
      camX += (targetCam - camX) * Math.min(1, dt * 8);

      fx.step(dt);
      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);

      // Day/Night dynamic sky
      const dayFactor = 0.5 + 0.5 * Math.sin(dayT * Math.PI * 2);
      const skyTop = dayFactor > 0.45 ? '#1D4ED8' : '#0B1120';
      const skyBot = dayFactor > 0.45 ? '#93C5FD' : '#1E293B';
      const sky = ctx.createLinearGradient(0, 0, 0, VH * 0.6);
      sky.addColorStop(0, skyTop);
      sky.addColorStop(1, skyBot);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, VW, VH);

      // Sun/Moon arc
      const sunX = (VW * dayT);
      const sunY = 140 - Math.sin(dayT * Math.PI) * 95;
      ctx.fillStyle = dayFactor > 0.45 ? '#FEF08A' : '#E2E8F0';
      ctx.beginPath(); ctx.arc(sunX, sunY, 24, 0, Math.PI * 2); ctx.fill();

      // Clouds
      ctx.fillStyle = `rgba(255,255,255,${0.2 + dayFactor * 0.45})`;
      for (let i = 0; i < 4; i++) {
        const cx = ((i * 190 + now * 0.012) % (VW + 120)) - 60;
        ctx.beginPath(); ctx.roundRect(cx, 44 + (i % 2) * 34, 86, 22, 10); ctx.fill();
      }

      // Draw voxel blocks with 3D bevel shading
      const cStart = Math.max(0, Math.floor(camX / TS));
      const cEnd = Math.min(COLS - 1, Math.ceil((camX + VW) / TS));
      for (let r = 0; r < ROWS; r++) {
        for (let c = cStart; c <= cEnd; c++) {
          const b = grid[r][c];
          if (b === 0) continue;
          const x = c * TS - camX;
          const y = r * TS;
          const m = BLOCK_META[b];
          if (b === 9) {
            // Glowing torch
            const tg = ctx.createRadialGradient(x + TS / 2, y + 12, 4, x + TS / 2, y + 12, 72);
            tg.addColorStop(0, 'rgba(254,240,138,0.55)');
            tg.addColorStop(1, 'rgba(251,146,60,0)');
            ctx.fillStyle = tg; ctx.beginPath(); ctx.arc(x + TS / 2, y + 12, 72, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#78350F'; ctx.fillRect(x + 15, y + 14, 6, 22);
            ctx.fillStyle = '#FEF08A'; ctx.beginPath(); ctx.arc(x + 18, y + 12, 7, 0, Math.PI * 2); ctx.fill();
            continue;
          }
          ctx.fillStyle = m.side;
          ctx.fillRect(x, y, TS, TS);
          ctx.fillStyle = m.color;
          ctx.fillRect(x + 1, y + 1, TS - 2, TS - 4);
          ctx.fillStyle = m.top;
          ctx.fillRect(x, y, TS, b === 1 ? 10 : 6);
          // Ore sparkles with animated shimmer
          if (b === 7 || b === 8) {
            const pulse = 0.55 + 0.45 * Math.sin(now * 0.006 + c * 1.3 + r * 2.1);
            ctx.fillStyle = b === 7 ? `rgba(224,242,254,${pulse})` : `rgba(254,249,195,${pulse})`;
            ctx.fillRect(x + 7, y + 10, 6, 6);
            ctx.fillRect(x + 21, y + 20, 7, 6);
            ctx.fillRect(x + 12, y + 24, 5, 5);
            if (b === 7 && pulse > 0.88) {
              ctx.fillStyle = '#FFFFFF';
              ctx.fillRect(x + 23, y + 8, 4, 4);
            }
          }
          if (b === 10) {
            ctx.fillStyle = '#FEF2F2';
            ctx.fillRect(x, y + 12, TS, 12);
            ctx.fillStyle = '#991B1B';
            ctx.font = '800 10px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText('TNT', x + TS / 2, y + 18);
          }
          ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1; ctx.strokeRect(x, y, TS, TS);
        }
      }

      // Draw voxel explorer character
      const chX = px - camX;
      ctx.save();
      ctx.translate(chX, py);
      ctx.scale(facing, 1);
      ctx.fillStyle = '#1E3A8A'; ctx.fillRect(-8, 6, 16, 20);
      ctx.fillStyle = '#0EA5E9'; ctx.fillRect(-9, -10, 18, 18);
      ctx.fillStyle = '#FDBA74'; ctx.fillRect(-8, -24, 16, 15);
      ctx.fillStyle = '#451A03'; ctx.fillRect(-8, -25, 16, 5);
      ctx.fillStyle = '#0F172A'; ctx.fillRect(2, -17, 3, 3);
      // Tool in hand
      ctx.fillStyle = '#D97706'; ctx.fillRect(8, -6, 10, 4);
      ctx.fillStyle = toolRef.current === 'mine' ? '#7DD3FC' : BLOCK_META[selRef.current].color;
      ctx.fillRect(15, -12, 6, 14);
      ctx.restore();

      fx.render(ctx);
      ctx.restore();
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onPD);
      window.removeEventListener('keydown', onKD);
      window.removeEventListener('keyup', onKU);
      window.removeEventListener('resize', onResize);
    };
  }, [resetSignal]);

  const hotbar = [1, 3, 4, 6, 8, 9, 10];
  return (
    <div className="flex h-full w-full flex-col select-none touch-none">
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#E5C17B]/15 bg-[#081219]/90 px-3 py-1.5">
        <div className="flex items-center gap-1 rounded-xl border border-[#E5C17B]/25 bg-[#0B161E] p-1">
          <button type="button" onClick={() => setTool('mine')} className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold ${tool === 'mine' ? 'bg-[#E5C17B] text-[#0B161E]' : 'text-[#F4EFE6]/70'}`}>
            <Hammer className="h-3.5 w-3.5" /> تكسير
          </button>
          <button type="button" onClick={() => setTool('build')} className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold ${tool === 'build' ? 'bg-[#10B981] text-[#0B161E]' : 'text-[#F4EFE6]/70'}`}>
            <Layers className="h-3.5 w-3.5" /> بناء
          </button>
        </div>
        <div className="text-[11px] font-extrabold text-[#7DD3FC] tabular-nums">💎 ألماس: {diamonds}</div>
      </div>

      <div className="relative min-h-0 w-full flex-1 overflow-hidden">
        <canvas ref={canvasRef} className="block h-full w-full touch-none" />
      </div>

      {/* Non-overlapping controls + block hotbar */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[#E5C17B]/15 bg-[#081219]/95 px-2.5 py-1.5">
        <div className="flex shrink-0 items-center gap-1" dir="ltr">
          <button type="button" onPointerDown={() => { moveRef.current.left = true; }} onPointerUp={() => { moveRef.current.left = false; }} onPointerLeave={() => { moveRef.current.left = false; }} className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5C17B]/25 bg-[#122430] text-sm font-bold text-[#F4EFE6]">◀</button>
          <button type="button" onPointerDown={() => { moveRef.current.jump = true; }} onPointerUp={() => { moveRef.current.jump = false; }} onPointerLeave={() => { moveRef.current.jump = false; }} className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#10B981]/40 bg-[#10B981]/20 text-sm font-bold text-[#6EE7B7]">▲</button>
          <button type="button" onPointerDown={() => { moveRef.current.right = true; }} onPointerUp={() => { moveRef.current.right = false; }} onPointerLeave={() => { moveRef.current.right = false; }} className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5C17B]/25 bg-[#122430] text-sm font-bold text-[#F4EFE6]">▶</button>
        </div>
        <div className="flex items-center gap-1 overflow-x-auto">
          {hotbar.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => { setSelected(id); setTool('build'); }}
              className={`flex h-9 min-w-[40px] flex-col items-center justify-center rounded-lg border px-1.5 text-[9px] font-bold ${
                tool === 'build' && selected === id ? 'border-[#E5C17B] bg-[#1E3545] text-[#FFF4DC]' : 'border-white/10 bg-[#0F1E28] text-[#F4EFE6]/70'
              }`}
            >
              <span className="h-3.5 w-3.5 rounded-sm border border-black/40" style={{ backgroundColor: BLOCK_META[id].color }} />
              <span>{BLOCK_META[id].name}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

// ================= 55. FRONTLINE WAR (TACTICAL BATTLEFIELD) =================
interface EnemyUnit {
  x: number; y: number; hp: number; maxHp: number;
  kind: 'soldier' | 'jeep' | 'heavy';
  speed: number; r: number; fireCd: number;
}
interface Bullet {
  x: number; y: number; vx: number; vy: number; fromPlayer: boolean; dmg: number;
}

const FrontlineWarGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strikeRef = useRef<() => void>(() => {});
  const [strikeReady, setStrikeReady] = useState(100);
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
    const enemies: EnemyUnit[] = [];
    const bullets: Bullet[] = [];
    const craters: Array<{ x: number; y: number; r: number }> = [
      { x: 130, y: 220, r: 22 }, { x: 400, y: 380, r: 28 }, { x: 250, y: 170, r: 18 },
    ];
    let aimX = VW / 2; let aimY = 180;
    let firing = false;
    let fireCd = 0;
    let spawnCd = 0.8;
    let baseHp = 100;
    let score = 0;
    let wave = 1;
    let strikeCharge = 100;
    let lastStrikePct = 100;
    let ended = false;
    let lastTime = performance.now();
    let rafId = 0;

    const triggerAirstrike = () => {
      if (ended || strikeCharge < 100) return;
      strikeCharge = 0; lastStrikePct = 0; setStrikeReady(0);
      soundEngine.explosion(1); fx.kickShake(16);
      for (let k = 0; k < 5; k++) {
        const bx = 70 + k * 100 + (Math.random() - 0.5) * 40;
        const by = 180 + Math.random() * 340;
        craters.push({ x: bx, y: by, r: 26 });
        if (craters.length > 16) craters.shift();
        fx.ring(bx, by, 100, '#FB923C');
        fx.burst(bx, by, '#F59E0B', 20, 260, 80);
      }
      for (let i = enemies.length - 1; i >= 0; i--) {
        enemies[i].hp -= 999;
        score += enemies[i].kind === 'heavy' ? 60 : enemies[i].kind === 'jeep' ? 35 : 15;
        enemies.splice(i, 1);
      }
      fx.text(VW / 2, 260, 'قصفة جوية شاملة! 💥', '#FEF08A', 26);
      onScoreRef.current(score);
    };
    strikeRef.current = triggerAirstrike;

    const updateAim = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      aimX = Math.max(20, Math.min(VW - 20, (e.clientX - rect.left - vp.ox) / vp.scale));
      aimY = Math.max(20, Math.min(VH - 120, (e.clientY - rect.top - vp.oy) / vp.scale));
    };
    const onPD = (e: PointerEvent) => { soundEngine.unlock(); firing = true; updateAim(e); };
    const onPM = (e: PointerEvent) => { if (firing || e.pointerType === 'mouse') updateAim(e); };
    const onPU = () => { firing = false; };
    canvas.addEventListener('pointerdown', onPD);
    canvas.addEventListener('pointermove', onPM);
    window.addEventListener('pointerup', onPU);

    const loop = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (!ended) {
        wave = 1 + Math.floor(score / 220);
        strikeCharge = Math.min(100, strikeCharge + dt * 7.5);
        const nextStrikePct = Math.floor(strikeCharge);
        if (nextStrikePct !== lastStrikePct) {
          lastStrikePct = nextStrikePct;
          setStrikeReady(nextStrikePct);
        }

        spawnCd -= dt;
        if (spawnCd <= 0) {
          const rnd = Math.random();
          const kind = rnd < 0.16 && wave >= 2 ? 'heavy' : rnd < 0.4 ? 'jeep' : 'soldier';
          const x = 48 + Math.random() * (VW - 96);
          const maxHp = kind === 'heavy' ? 110 : kind === 'jeep' ? 52 : 20;
          enemies.push({
            x, y: -24, hp: maxHp, maxHp, kind,
            speed: (kind === 'jeep' ? 88 : kind === 'heavy' ? 42 : 66) * df.speed * (1 + wave * 0.05),
            r: kind === 'heavy' ? 28 : kind === 'jeep' ? 21 : 13,
            fireCd: 1.5 + Math.random() * 1.4,
          });
          spawnCd = Math.max(0.38, (1.15 - wave * 0.06) / df.speed);
        }

        // Player cannon firing
        fireCd -= dt;
        if (firing && fireCd <= 0) {
          const turretX = VW / 2; const turretY = VH - 84;
          const ang = Math.atan2(aimY - turretY, aimX - turretX);
          bullets.push({ x: turretX + Math.cos(ang) * 32, y: turretY + Math.sin(ang) * 32, vx: Math.cos(ang) * 760, vy: Math.sin(ang) * 760, fromPlayer: true, dmg: 22 });
          soundEngine.kickThud(0.42);
          fx.burst(turretX + Math.cos(ang) * 36, turretY + Math.sin(ang) * 36, '#FEF08A', 4, 140, 0);
          fireCd = 0.12;
        }

        // Update bullets
        for (let i = bullets.length - 1; i >= 0; i--) {
          const b = bullets[i];
          b.x += b.vx * dt; b.y += b.vy * dt;
          if (b.x < 0 || b.x > VW || b.y < 0 || b.y > VH) { bullets.splice(i, 1); continue; }
          if (b.fromPlayer) {
            for (let j = enemies.length - 1; j >= 0; j--) {
              const e = enemies[j];
              if (Math.hypot(b.x - e.x, b.y - e.y) < e.r + 6) {
                e.hp -= b.dmg;
                fx.burst(b.x, b.y, '#F59E0B', 5, 130, 0);
                bullets.splice(i, 1);
                if (e.hp <= 0) {
                  const pts = e.kind === 'heavy' ? 60 : e.kind === 'jeep' ? 35 : 15;
                  score += pts; onScoreRef.current(score);
                  soundEngine.explosion(e.kind === 'soldier' ? 0.35 : 0.72);
                  fx.kickShake(e.kind === 'soldier' ? 2 : 7);
                  fx.ring(e.x, e.y, e.r * 2.2, '#FB923C');
                  fx.burst(e.x, e.y, '#EF4444', e.kind === 'soldier' ? 10 : 18, 220, 60);
                  if (e.kind !== 'soldier') craters.push({ x: e.x, y: e.y, r: e.r });
                  if (craters.length > 16) craters.shift();
                  enemies.splice(j, 1);
                }
                break;
              }
            }
          } else if (b.y >= VH - 102) {
            baseHp -= b.dmg;
            fx.kickShake(4);
            fx.burst(b.x, VH - 102, '#E05A47', 6, 120, 0);
            bullets.splice(i, 1);
          }
        }

        // Update enemies
        for (let i = enemies.length - 1; i >= 0; i--) {
          const e = enemies[i];
          if (e.y < VH - 165) e.y += e.speed * dt;
          e.fireCd -= dt;
          if (e.fireCd <= 0 && e.y > 60) {
            bullets.push({ x: e.x, y: e.y + e.r, vx: (VW / 2 - e.x) * 0.25, vy: 280 * df.speed, fromPlayer: false, dmg: e.kind === 'heavy' ? 12 : e.kind === 'jeep' ? 7 : 4 });
            e.fireCd = (e.kind === 'heavy' ? 1.7 : 2.1) / df.speed;
          }
          if (e.y >= VH - 122) {
            baseHp -= e.kind === 'heavy' ? 22 : e.kind === 'jeep' ? 14 : 8;
            soundEngine.explosion(0.6); fx.kickShake(8);
            enemies.splice(i, 1);
          }
        }

        if (baseHp <= 0) {
          baseHp = 0; ended = true;
          soundEngine.gameOver();
          onFinishRef.current({ won: score >= 350, score, subtitle: `صمدت حتى الموجة ${wave}` });
        }
      }

      fx.step(dt);
      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);

      // Desert & earth battlefield texture
      ctx.fillStyle = getSurfacePattern(ctx, 'sand') ?? '#9C7C4E';
      ctx.fillRect(0, 0, VW, VH);
      ctx.fillStyle = 'rgba(26,38,24,0.34)';
      ctx.fillRect(0, 0, VW, VH);

      // Craters
      for (const cr of craters) {
        const cg = ctx.createRadialGradient(cr.x, cr.y, 2, cr.x, cr.y, cr.r);
        cg.addColorStop(0, 'rgba(18,14,10,0.72)');
        cg.addColorStop(0.7, 'rgba(42,32,20,0.4)');
        cg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(cr.x, cr.y, cr.r, 0, Math.PI * 2); ctx.fill();
      }

      // Defensive trench & sandbags
      ctx.fillStyle = '#2B2218';
      ctx.fillRect(10, VH - 118, VW - 20, 42);
      for (let x = 22; x < VW - 24; x += 34) {
        ctx.fillStyle = '#B89B6A';
        ctx.beginPath(); ctx.roundRect(x, VH - 124, 30, 14, 6); ctx.fill();
        ctx.strokeStyle = '#5B4628'; ctx.lineWidth = 1.5; ctx.stroke();
      }

      // Enemy units
      for (const e of enemies) {
        ctx.save(); ctx.translate(e.x, e.y);
        // Contact shadow
        ctx.fillStyle = 'rgba(0,0,0,0.38)';
        ctx.beginPath(); ctx.ellipse(4, 6, e.r, e.r * 0.85, 0, 0, Math.PI * 2); ctx.fill();
        if (e.kind === 'soldier') {
          ctx.fillStyle = '#7F1D1D'; ctx.beginPath(); ctx.arc(0, 0, e.r, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#334155'; ctx.fillRect(-3, 2, 6, 15);
          ctx.strokeStyle = '#FCA5A5'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, e.r - 3, 0, Math.PI * 2); ctx.stroke();
        } else if (e.kind === 'jeep') {
          ctx.fillStyle = '#57534E'; ctx.beginPath(); ctx.roundRect(-18, -22, 36, 44, 6); ctx.fill();
          ctx.fillStyle = '#991B1B'; ctx.fillRect(-12, -12, 24, 22);
          ctx.fillStyle = '#1C1917'; ctx.fillRect(-20, -16, 5, 12); ctx.fillRect(15, -16, 5, 12); ctx.fillRect(-20, 4, 5, 12); ctx.fillRect(15, 4, 5, 12);
        } else {
          ctx.fillStyle = '#3F3F46'; ctx.beginPath(); ctx.roundRect(-26, -28, 52, 56, 8); ctx.fill();
          ctx.fillStyle = '#7F1D1D'; ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#18181B'; ctx.fillRect(-4, 0, 8, 32);
        }
        if (e.hp < e.maxHp) {
          ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(-18, -e.r - 10, 36, 4);
          ctx.fillStyle = '#EF4444'; ctx.fillRect(-18, -e.r - 10, 36 * Math.max(0, e.hp / e.maxHp), 4);
        }
        ctx.restore();
      }

      // Player armored turret
      const tx = VW / 2; const ty = VH - 84;
      const tang = Math.atan2(aimY - ty, aimX - tx);
      ctx.save(); ctx.translate(tx, ty);
      ctx.fillStyle = '#1E3A5F'; ctx.beginPath(); ctx.arc(0, 0, 28, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#E5C17B'; ctx.lineWidth = 3; ctx.stroke();
      ctx.rotate(tang);
      ctx.fillStyle = '#94A3B8'; ctx.fillRect(0, -6, 42, 12);
      ctx.fillStyle = '#38BDF8'; ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // Aim reticle
      ctx.strokeStyle = 'rgba(229,193,123,0.75)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(aimX, aimY, 16, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(aimX - 22, aimY); ctx.lineTo(aimX + 22, aimY); ctx.moveTo(aimX, aimY - 22); ctx.lineTo(aimX, aimY + 22); ctx.stroke();

      // Bullets & tracers
      for (const b of bullets) {
        ctx.strokeStyle = b.fromPlayer ? '#FEF08A' : '#FB7185';
        ctx.lineWidth = b.fromPlayer ? 3.5 : 4.5;
        ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx * 0.025, b.y - b.vy * 0.025); ctx.stroke();
      }

      // Top HUD bars (base HP + wave)
      ctx.fillStyle = 'rgba(8,17,24,0.76)';
      ctx.beginPath(); ctx.roundRect(18, 16, 175, 28, 8); ctx.fill();
      ctx.fillStyle = baseHp > 40 ? '#10B981' : '#E05A47';
      ctx.beginPath(); ctx.roundRect(22, 20, 167 * (baseHp / 100), 20, 6); ctx.fill();
      ctx.fillStyle = '#FFF'; ctx.font = '800 12px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(`صحة القاعدة: ${Math.round(baseHp)}%`, 105, 30);

      ctx.fillStyle = 'rgba(8,17,24,0.76)';
      ctx.beginPath(); ctx.roundRect(VW - 125, 16, 107, 28, 8); ctx.fill();
      ctx.fillStyle = '#E5C17B';
      ctx.fillText(`الموجة ${wave}`, VW - 72, 30);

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
      window.removeEventListener('resize', onResize);
    };
  }, [resetSignal, difficulty]);

  return (
    <div className="flex h-full w-full flex-col touch-none select-none">
      <div className="flex shrink-0 items-center justify-center gap-3 border-b border-[#E5C17B]/15 bg-[#081219]/90 py-1.5">
        <button
          type="button"
          onClick={() => strikeRef.current()}
          disabled={strikeReady < 100}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-extrabold transition-all ${
            strikeReady >= 100
              ? 'border-[#F59E0B] bg-[#F59E0B]/25 text-[#FEF08A] animate-pulse'
              : 'border-white/15 bg-[#0F1E28] text-[#F4EFE6]/50'
          }`}
        >
          {strikeReady >= 100 ? <Flame className="h-3.5 w-3.5" /> : <Bomb className="h-3.5 w-3.5" />}
          <span>{strikeReady >= 100 ? 'إطلاق القصفة الجوية!' : `شحن القصفة ${strikeReady}%`}</span>
        </button>
      </div>
      <div className="relative min-h-0 w-full flex-1 overflow-hidden">
        <canvas ref={canvasRef} className="block h-full w-full touch-none" />
      </div>
    </div>
  );
};

export const ActionFeaturedGames: React.FC<GameRuntimeProps> = (props) => {
  switch (props.game.engine) {
    case 'railDash': return <RailDashGame {...props} />;
    case 'blockWorld': return <BlockWorldGame {...props} />;
    default: return <FrontlineWarGame {...props} />;
  }
};
