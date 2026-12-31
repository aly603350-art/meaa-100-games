import React, { useEffect, useRef } from 'react';
import { soundEngine } from '../../game/sound';
import {
  diffFactor,
  drawBloomOrb,
  drawGlossySphere,
  effStage,
  fitViewport,
  JuiceFX,
} from '../../game/realEngine';
import { GameRuntimeProps } from '../../hub/types';

// ================= #6 MOB CONTROL (تحكم بالحشد) =================
const MobControlGame: React.FC<GameRuntimeProps> = ({
  resetSignal,
  difficulty,
  level: rawLevel = 1,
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
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const VW = 540;
    const VH = 720;
    let vp = fitViewport(canvas, VW, VH);
    const fx = new JuiceFX();
    const df = diffFactor(difficulty, rawLevel);
    const st = effStage(rawLevel);

    interface MobUnit {
      x: number;
      y: number;
      vx: number;
      vy: number;
      team: 'blue' | 'red';
      hp: number;
      giant?: boolean;
      passed: Set<number>;
      wob: number;
    }
    interface Gate {
      id: number;
      x: number;
      y: number;
      w: number;
      op: 'mul' | 'add' | 'sub';
      val: number;
      vx: number;
      minX: number;
      maxX: number;
    }

    const baseTop = 92;
    const cannonY = 635;
    let cannonX = VW * 0.5;
    let targetX = VW * 0.5;
    let holding = false;
    let fireCd = 0;
    let enemyCd = 0.7;
    let megaCharge = 0;
    let units: MobUnit[] = [];
    let gateIdSeq = 1;
    let gates: Gate[] = [];
    const maxEnemyHp = Math.round(42 + st * 14 * df.ai);
    let enemyHp = maxEnemyHp;
    let score = 0;
    let elapsed = 0;
    let ended = false;
    const MAX_UNITS = 115;

    const buildGates = () => {
      const seed = Math.round(rawLevel) % 3;
      const mulVal = st > 5 ? 3 : 2;
      const addVal = 2 + Math.min(4, Math.floor(st * 0.5));
      gates = [
        {
          id: gateIdSeq++,
          x: 155,
          y: 455,
          w: 122,
          op: seed === 1 ? 'add' : 'mul',
          val: seed === 1 ? addVal : mulVal,
          vx: 58 * (0.7 + df.speed * 0.2),
          minX: 85,
          maxX: VW - 85,
        },
        {
          id: gateIdSeq++,
          x: 385,
          y: 345,
          w: 118,
          op: 'add',
          val: addVal,
          vx: -72 * (0.72 + df.speed * 0.2),
          minX: 85,
          maxX: VW - 85,
        },
        {
          id: gateIdSeq++,
          x: 270,
          y: 235,
          w: 108,
          op: seed === 2 ? 'sub' : 'mul',
          val: seed === 2 ? 2 : 2,
          vx: 85 * (0.7 + df.speed * 0.22),
          minX: 90,
          maxX: VW - 90,
        },
      ];
    };
    buildGates();

    const finish = (won: boolean, subtitle: string) => {
      if (ended) return;
      ended = true;
      if (won) soundEngine.levelUp();
      else soundEngine.gameOver();
      onScoreRef.current(Math.round(score));
      onFinishRef.current({ won, score: Math.round(score), subtitle });
    };

    const spawnBlue = (x: number, y: number, giant = false) => {
      if (units.length >= MAX_UNITS) return;
      units.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 34,
        vy: giant ? -165 : -210,
        team: 'blue',
        hp: giant ? 5 : 1,
        giant,
        passed: new Set(),
        wob: Math.random() * 6.28,
      });
    };

    const spawnRed = (count: number) => {
      for (let i = 0; i < count; i++) {
        if (units.length >= MAX_UNITS + 20) break;
        units.push({
          x: 110 + Math.random() * (VW - 220),
          y: baseTop + 42 + Math.random() * 14,
          vx: (Math.random() - 0.5) * 28,
          vy: (62 + st * 4.5) * df.ai * 0.85,
          team: 'red',
          hp: st > 6 && i === 0 ? 2 : 1,
          passed: new Set(),
          wob: Math.random() * 6.28,
        });
      }
    };

    const toGameX = (clientX: number) => {
      const r = canvas.getBoundingClientRect();
      return Math.max(58, Math.min(VW - 58, (clientX - r.left - vp.ox) / vp.scale));
    };

    const onDown = (e: PointerEvent) => {
      holding = true;
      targetX = toGameX(e.clientX);
      try { canvas.setPointerCapture(e.pointerId); } catch {}
    };
    const onMove = (e: PointerEvent) => {
      targetX = toGameX(e.clientX);
    };
    const onUp = () => { holding = false; };
    const keys = { l: false, r: false };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.l = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.r = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.l = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.r = false;
    };
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', onResize);

    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      if (!ended) {
        elapsed += dt;
        if (keys.l) targetX = Math.max(58, targetX - 340 * dt);
        if (keys.r) targetX = Math.min(VW - 58, targetX + 340 * dt);
        cannonX += (targetX - cannonX) * Math.min(1, dt * 15);

        // Auto-fire smoothly (holding speeds it up slightly)
        fireCd -= dt;
        if (fireCd <= 0) {
          fireCd = holding ? 0.16 : 0.24;
          megaCharge += 1;
          if (megaCharge >= 16) {
            megaCharge = 0;
            spawnBlue(cannonX, cannonY - 34, true);
            soundEngine.kickThud(0.75);
          } else {
            spawnBlue(cannonX + (Math.random() - 0.5) * 14, cannonY - 34, false);
          }
        }

        // Enemy fortress wave spawning
        enemyCd -= dt;
        if (enemyCd <= 0) {
          enemyCd = Math.max(1.25, 2.35 - st * 0.08 / Math.max(0.7, df.tight));
          const wave = Math.min(5, 1 + Math.floor(elapsed / 18) + (st > 5 ? 1 : 0));
          spawnRed(wave);
        }

        // Move gates
        for (const g of gates) {
          g.x += g.vx * dt;
          if (g.x < g.minX) { g.x = g.minX; g.vx = Math.abs(g.vx); }
          if (g.x > g.maxX) { g.x = g.maxX; g.vx = -Math.abs(g.vx); }
        }

        // Update units
        const added: MobUnit[] = [];
        for (let i = units.length - 1; i >= 0; i--) {
          const u = units[i];
          u.wob += dt * 11;
          u.x += u.vx * dt;
          u.y += u.vy * dt;
          u.vx *= 0.94;
          if (u.x < 44) { u.x = 44; u.vx = Math.abs(u.vx) * 0.5; }
          if (u.x > VW - 44) { u.x = VW - 44; u.vx = -Math.abs(u.vx) * 0.5; }

          if (u.team === 'blue') {
            for (const g of gates) {
              if (!u.passed.has(g.id) && Math.abs(u.y - g.y) < 16 && Math.abs(u.x - g.x) < g.w * 0.5) {
                u.passed.add(g.id);
                if (g.op === 'sub') {
                  u.hp -= 1;
                } else {
                  const clones = g.op === 'mul' ? g.val - 1 : Math.min(4, Math.floor(g.val * 0.6));
                  for (let c = 0; c < clones && units.length + added.length < MAX_UNITS; c++) {
                    const nu: MobUnit = {
                      x: u.x + (Math.random() - 0.5) * 28,
                      y: u.y - 6,
                      vx: (Math.random() - 0.5) * 90,
                      vy: u.vy,
                      team: 'blue',
                      hp: u.giant ? 3 : 1,
                      giant: false,
                      passed: new Set(u.passed),
                      wob: Math.random() * 6.28,
                    };
                    added.push(nu);
                  }
                  if (Math.random() < 0.25) fx.burst(u.x, g.y, '#38BDF8', 4, 90);
                }
              }
            }
            if (u.y <= baseTop + 34) {
              const dmg = u.giant ? 4 : 1;
              enemyHp = Math.max(0, enemyHp - dmg);
              score += Math.round(dmg * 14 * df.mult);
              onScoreRef.current(Math.round(score));
              fx.burst(u.x, baseTop + 34, '#FACC15', u.giant ? 10 : 4, 120);
              soundEngine.catchBall(1, 2);
              units.splice(i, 1);
              if (enemyHp <= 0) {
                finish(true, `دمرت القلعة الحمراء · ${Math.round(elapsed)}ث`);
                break;
              }
            }
          } else {
            if (u.y >= cannonY - 12) {
              fx.kickShake(10);
              finish(false, 'وصلت قوات العدو إلى مدفعك!');
              break;
            }
          }
          if (u.hp <= 0) units.splice(i, 1);
        }
        for (const nu of added) units.push(nu);

        // Pairwise clashes between blue and red units
        for (let i = units.length - 1; i >= 0; i--) {
          const a = units[i];
          if (!a || a.team !== 'blue') continue;
          for (let j = units.length - 1; j >= 0; j--) {
            const b = units[j];
            if (!b || b.team !== 'red') continue;
            const dx = a.x - b.x;
            const dy = a.y - b.y;
            const rad = a.giant ? 24 : 17;
            if (dx * dx + dy * dy < rad * rad) {
              a.hp -= 1;
              b.hp -= a.giant ? 2 : 1;
              if (b.hp <= 0) {
                score += Math.round(8 * df.mult);
                onScoreRef.current(Math.round(score));
                fx.burst(b.x, b.y, '#EF4444', 4, 85);
                units.splice(j, 1);
                if (j < i) i--;
              }
              if (a.hp <= 0) {
                units.splice(i, 1);
                break;
              }
            }
          }
        }
      }
      fx.step(dt);

      // Render bright tactile arena
      ctx.save();
      ctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, vp.w, vp.h);
      const __sh = fx.shakeOffset(); ctx.translate(vp.ox + __sh.x, vp.oy + __sh.y);
      ctx.scale(vp.scale, vp.scale);

      const bg = ctx.createLinearGradient(0, 0, 0, VH);
      bg.addColorStop(0, '#E2E8F0');
      bg.addColorStop(1, '#CBD5E1');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, VW, VH);

      // Side grass borders
      ctx.fillStyle = '#22C55E';
      ctx.fillRect(0, 0, 34, VH);
      ctx.fillRect(VW - 34, 0, 34, VH);
      ctx.fillStyle = '#15803D';
      ctx.fillRect(30, 0, 6, VH);
      ctx.fillRect(VW - 36, 0, 6, VH);

      // Lane stripes
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      for (let y = 130; y < 600; y += 52) {
        ctx.fillRect(VW * 0.5 - 4, y, 8, 28);
      }

      // Enemy fortress
      ctx.fillStyle = '#991B1B';
      ctx.fillRect(72, baseTop - 38, VW - 144, 62);
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(82, baseTop - 30, VW - 164, 46);
      // Battlements
      ctx.fillStyle = '#7F1D1D';
      for (let x = 76; x < VW - 86; x += 48) {
        ctx.fillRect(x, baseTop - 50, 28, 16);
      }
      // Enemy HP bar
      const pct = Math.max(0, enemyHp / maxEnemyHp);
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(140, baseTop - 16, VW - 280, 20);
      ctx.fillStyle = pct > 0.35 ? '#FACC15' : '#22C55E';
      ctx.fillRect(142, baseTop - 14, (VW - 284) * pct, 16);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 13px "Cairo", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`القلعة: ${enemyHp}/${maxEnemyHp}`, VW * 0.5, baseTop - 6);

      // Gates
      for (const g of gates) {
        const isBad = g.op === 'sub';
        ctx.fillStyle = isBad ? 'rgba(239,68,68,0.88)' : 'rgba(14,165,233,0.88)';
        ctx.beginPath();
        ctx.roundRect(g.x - g.w * 0.5, g.y - 16, g.w, 32, 10);
        ctx.fill();
        ctx.strokeStyle = isBad ? '#FCA5A5' : '#BAE6FD';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '900 18px "Cairo", sans-serif';
        const lbl = g.op === 'mul' ? `×${g.val}` : g.op === 'add' ? `+${g.val}` : `-${g.val}`;
        ctx.fillText(lbl, g.x, g.y + 1);
      }

      // Units (fast stickman silhouettes)
      for (const u of units) {
        const r = u.giant ? 13 : 7.5;
        const bob = Math.sin(u.wob) * 2;
        ctx.fillStyle = u.team === 'blue' ? (u.giant ? '#1D4ED8' : '#2563EB') : '#DC2626';
        ctx.beginPath();
        ctx.arc(u.x, u.y + bob, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = u.team === 'blue' ? '#93C5FD' : '#FCA5A5';
        ctx.beginPath();
        ctx.arc(u.x - r * 0.25, u.y + bob - r * 0.25, r * 0.35, 0, Math.PI * 2);
        ctx.fill();
        if (u.giant) {
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(u.x, u.y + bob, r + 2, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Danger line
      ctx.strokeStyle = 'rgba(220,38,38,0.5)';
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(40, cannonY - 12);
      ctx.lineTo(VW - 40, cannonY - 12);
      ctx.stroke();
      ctx.setLineDash([]);

      // Player Cannon
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.roundRect(cannonX - 30, cannonY - 10, 60, 42, 12);
      ctx.fill();
      ctx.fillStyle = '#0284C7';
      ctx.beginPath();
      ctx.roundRect(cannonX - 16, cannonY - 40, 32, 42, 8);
      ctx.fill();
      // Mega charge ring
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cannonX, cannonY + 11, 15, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * megaCharge) / 16);
      ctx.stroke();

      // Top HUD
      ctx.fillStyle = 'rgba(15,23,42,0.82)';
      ctx.beginPath();
      ctx.roundRect(22, 14, VW - 44, 34, 10);
      ctx.fill();
      ctx.fillStyle = '#F8FAFC';
      ctx.font = '700 13px "Cairo", sans-serif';
      ctx.fillText(`المرحلة ${Math.round(rawLevel)} · حرك المدفع لمضاعفة الجيش · النقاط: ${Math.round(score)}`, VW * 0.5, 31);

      fx.render(ctx);
      ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 4; ctx.strokeRect(2, 2, VW - 4, VH - 4);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
    };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#0F172A]" />;
};

// ================= #7 TRUCKERS OF EUROPE 3 (شاحنات أوروبا 3) =================
const TruckersEurope3Game: React.FC<GameRuntimeProps> = ({
  resetSignal,
  difficulty,
  level: rawLevel = 1,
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
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const VW = 540;
    const VH = 720;
    let vp = fitViewport(canvas, VW, VH);
    const fx = new JuiceFX();
    const df = diffFactor(difficulty, rawLevel);
    const st = effStage(rawLevel);

    interface RoadEntity {
      lane: number;
      y: number;
      kind: 'car' | 'van' | 'fuel' | 'repair' | 'cone';
      color: string;
      spd: number;
    }

    const lanes = [125, 222, 318, 415];
    let truckX = lanes[1];
    let targetX = lanes[1];
    let boost = false;
    let fuel = 100;
    let hull = 100;
    const targetDist = Math.round(1350 + st * 140);
    let dist = 0;
    let scrollY = 0;
    let spawnCd = 0.8;
    let score = 0;
    let ended = false;
    const ents: RoadEntity[] = [];
    const carColors = ['#E11D48', '#2563EB', '#F59E0B', '#F8FAFC', '#10B981'];

    const finish = (won: boolean, subtitle: string) => {
      if (ended) return;
      ended = true;
      if (won) soundEngine.levelUp();
      else soundEngine.gameOver();
      onScoreRef.current(Math.round(score));
      onFinishRef.current({ won, score: Math.round(score), subtitle });
    };

    const toGameX = (clientX: number) => {
      const r = canvas.getBoundingClientRect();
      return Math.max(95, Math.min(VW - 95, (clientX - r.left - vp.ox) / vp.scale));
    };
    const onDown = (e: PointerEvent) => {
      targetX = toGameX(e.clientX);
      boost = true;
    };
    const onMove = (e: PointerEvent) => {
      if (boost) targetX = toGameX(e.clientX);
    };
    const onUp = () => { boost = false; };
    const keys = { l: false, r: false, u: false };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.l = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.r = true;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ') keys.u = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.l = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.r = false;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ') keys.u = false;
    };
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', onResize);

    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      if (!ended) {
        if (keys.l) targetX = Math.max(95, targetX - 310 * dt);
        if (keys.r) targetX = Math.min(VW - 95, targetX + 310 * dt);
        const turbo = boost || keys.u;
        truckX += (targetX - truckX) * Math.min(1, dt * 8.5);
        const roadSpd = (turbo ? 410 : 300) * (0.9 + df.speed * 0.14);
        scrollY = (scrollY + roadSpd * dt) % 90;
        dist += (roadSpd * dt) * 0.12;
        score += (roadSpd * dt) * 0.08 * df.mult;
        fuel = Math.max(0, fuel - (turbo ? 2.8 : 1.75) * dt);

        if (fuel <= 0) finish(false, 'نفد الوقود على الطريق الأوروبي!');
        if (hull <= 0) finish(false, 'تضررت الحمولة بالكامل!');
        if (dist >= targetDist) {
          score += Math.round(hull * 3 + fuel * 2);
          finish(true, `وصلت الشحنة بسلام (${targetDist} م)`);
        }

        spawnCd -= dt;
        if (spawnCd <= 0) {
          spawnCd = Math.max(0.58, 1.25 - st * 0.05);
          const lane = Math.floor(Math.random() * 4);
          const roll = Math.random();
          if (roll < 0.16) {
            ents.push({ lane, y: -60, kind: 'fuel', color: '#FACC15', spd: roadSpd * 0.78 });
          } else if (roll < 0.25) {
            ents.push({ lane, y: -60, kind: 'repair', color: '#10B981', spd: roadSpd * 0.78 });
          } else if (roll < 0.4) {
            ents.push({ lane, y: -60, kind: 'cone', color: '#F97316', spd: roadSpd * 0.85 });
          } else {
            ents.push({
              lane,
              y: -80,
              kind: roll > 0.78 ? 'van' : 'car',
              color: carColors[Math.floor(Math.random() * carColors.length)],
              spd: roadSpd * (0.48 + Math.random() * 0.22),
            });
          }
        }

        for (let i = ents.length - 1; i >= 0; i--) {
          const e = ents[i];
          e.y += e.spd * dt;
          const ex = lanes[e.lane];
          const hitW = e.kind === 'cone' ? 24 : 34;
          const hitH = e.kind === 'van' ? 56 : e.kind === 'car' ? 46 : 30;
          if (Math.abs(ex - truckX) < hitW + 20 && Math.abs(e.y - 515) < hitH + 34) {
            if (e.kind === 'fuel') {
              fuel = Math.min(100, fuel + 26);
              score += Math.round(45 * df.mult);
              soundEngine.catchBall(1, 2);
              fx.burst(ex, e.y, '#FACC15', 8, 95);
            } else if (e.kind === 'repair') {
              hull = Math.min(100, hull + 24);
              score += Math.round(40 * df.mult);
              soundEngine.catchBall(1, 2);
              fx.burst(ex, e.y, '#10B981', 8, 95);
            } else {
              hull = Math.max(0, hull - (e.kind === 'cone' ? 14 : 26));
              fx.kickShake(12);
              fx.burst(ex, e.y, '#EF4444', 12, 130);
              soundEngine.kickThud(0.75);
            }
            ents.splice(i, 1);
            continue;
          }
          if (e.y > VH + 100) ents.splice(i, 1);
        }
        onScoreRef.current(Math.round(score));
      }
      fx.step(dt);

      ctx.save();
      ctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, vp.w, vp.h);
      const __sh = fx.shakeOffset(); ctx.translate(vp.ox + __sh.x, vp.oy + __sh.y);
      ctx.scale(vp.scale, vp.scale);

      // European green countryside
      ctx.fillStyle = '#15803D';
      ctx.fillRect(0, 0, VW, VH);
      for (let y = (scrollY % 90) - 90; y < VH + 90; y += 90) {
        ctx.fillStyle = '#166534';
        ctx.beginPath(); ctx.arc(36, y + 30, 22, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(VW - 36, y + 60, 22, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#22C55E';
        ctx.beginPath(); ctx.arc(32, y + 26, 14, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(VW - 40, y + 56, 14, 0, Math.PI * 2); ctx.fill();
      }

      // Highway asphalt
      ctx.fillStyle = '#334155';
      ctx.fillRect(72, 0, VW - 144, VH);
      // Shoulders
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(76, 0, 6, VH);
      ctx.fillRect(VW - 82, 0, 6, VH);
      // Lane dashes
      ctx.fillStyle = '#F8FAFC';
      for (let l = 1; l <= 3; l++) {
        const lx = 76 + ((VW - 152) * l) / 4;
        for (let y = scrollY - 90; y < VH + 90; y += 90) {
          ctx.fillRect(lx - 2.5, y, 5, 42);
        }
      }

      // Entities
      for (const e of ents) {
        const ex = lanes[e.lane];
        if (e.kind === 'fuel') {
          ctx.fillStyle = '#FACC15';
          ctx.beginPath(); ctx.roundRect(ex - 14, e.y - 16, 28, 32, 6); ctx.fill();
          ctx.fillStyle = '#0F172A'; ctx.font = '800 14px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('⛽', ex, e.y + 1);
        } else if (e.kind === 'repair') {
          ctx.fillStyle = '#10B981';
          ctx.beginPath(); ctx.roundRect(ex - 15, e.y - 15, 30, 30, 7); ctx.fill();
          ctx.fillStyle = '#FFFFFF'; ctx.fillRect(ex - 3, e.y - 9, 6, 18); ctx.fillRect(ex - 9, e.y - 3, 18, 6);
        } else if (e.kind === 'cone') {
          ctx.fillStyle = '#F97316';
          ctx.beginPath(); ctx.moveTo(ex, e.y - 15); ctx.lineTo(ex + 13, e.y + 14); ctx.lineTo(ex - 13, e.y + 14); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#FFFFFF'; ctx.fillRect(ex - 6, e.y + 1, 12, 4);
        } else {
          const h = e.kind === 'van' ? 84 : 66;
          ctx.fillStyle = 'rgba(0,0,0,0.28)';
          ctx.beginPath(); ctx.roundRect(ex - 22, e.y - h * 0.5 + 6, 48, h, 9); ctx.fill();
          ctx.fillStyle = e.color;
          ctx.beginPath(); ctx.roundRect(ex - 22, e.y - h * 0.5, 44, h, 9); ctx.fill();
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(ex - 16, e.y - h * 0.25, 32, 16);
          ctx.fillStyle = '#EF4444';
          ctx.fillRect(ex - 18, e.y + h * 0.5 - 6, 10, 4);
          ctx.fillRect(ex + 8, e.y + h * 0.5 - 6, 10, 4);
        }
      }

      // Semi-Truck + Cargo Trailer
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath(); ctx.roundRect(truckX - 24, 482, 54, 152, 10); ctx.fill();
      // Trailer
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath(); ctx.roundRect(truckX - 24, 526, 48, 106, 6); ctx.fill();
      ctx.fillStyle = '#1D4ED8';
      ctx.fillRect(truckX - 24, 560, 48, 22);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(truckX - 24, 582, 48, 5);
      // Cab
      ctx.fillStyle = '#0284C7';
      ctx.beginPath(); ctx.roundRect(truckX - 22, 472, 44, 50, 9); ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath(); ctx.roundRect(truckX - 17, 482, 34, 16, 4); ctx.fill();
      // Headlights
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(truckX - 19, 472, 9, 4);
      ctx.fillRect(truckX + 10, 472, 9, 4);

      // Top HUD bars
      ctx.fillStyle = 'rgba(15,23,42,0.88)';
      ctx.beginPath(); ctx.roundRect(18, 14, VW - 36, 56, 12); ctx.fill();
      const prog = Math.min(1, dist / targetDist);
      ctx.fillStyle = '#334155'; ctx.fillRect(34, 26, VW - 68, 10);
      ctx.fillStyle = '#38BDF8'; ctx.fillRect(34, 26, (VW - 68) * prog, 10);
      ctx.fillStyle = '#F8FAFC'; ctx.font = '700 12px "Cairo", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`المسافة: ${Math.round(dist)}/${targetDist} م  ·  الوقود: ${Math.round(fuel)}%  ·  الشحنة: ${Math.round(hull)}%`, VW * 0.5, 54);

      fx.render(ctx);
      ctx.strokeStyle = '#F59E0B'; ctx.lineWidth = 4; ctx.strokeRect(2, 2, VW - 4, VH - 4);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
    };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#0F172A]" />;
};

// ================= #22 WESTERN SNIPER (قناص الغرب المتوحش) =================
const WesternSniperGame: React.FC<GameRuntimeProps> = ({
  resetSignal,
  difficulty,
  level: rawLevel = 1,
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
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const VW = 540;
    const VH = 720;
    let vp = fitViewport(canvas, VW, VH);
    const fx = new JuiceFX();
    const df = diffFactor(difficulty, rawLevel);
    const st = effStage(rawLevel);

    interface Spot { x: number; y: number; kind: 'window' | 'barrel' | 'roof'; }
    const spots: Spot[] = [
      { x: 112, y: 295, kind: 'window' },
      { x: 205, y: 295, kind: 'window' },
      { x: 355, y: 265, kind: 'roof' },
      { x: 438, y: 310, kind: 'window' },
      { x: 130, y: 495, kind: 'barrel' },
      { x: 270, y: 455, kind: 'barrel' },
      { x: 412, y: 505, kind: 'barrel' },
    ];
    interface Bandit {
      spot: number;
      timer: number;
      maxTimer: number;
      gold: boolean;
      pop: number;
    }

    let aimX = VW * 0.5;
    let aimY = VH * 0.5;
    let ammo = 6;
    let reloading = 0;
    let hp = 4;
    const targetKills = Math.min(20, 7 + Math.floor(st * 1.3));
    let kills = 0;
    let score = 0;
    let spawnCd = 0.7;
    let bandits: Bandit[] = [];
    let ended = false;
    let t = 0;

    const finish = (won: boolean, subtitle: string) => {
      if (ended) return;
      ended = true;
      if (won) soundEngine.levelUp();
      else soundEngine.gameOver();
      onScoreRef.current(Math.round(score));
      onFinishRef.current({ won, score: Math.round(score), subtitle });
    };

    const toPt = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return {
        x: (e.clientX - r.left - vp.ox) / vp.scale,
        y: (e.clientY - r.top - vp.oy) / vp.scale,
      };
    };

    const shoot = (sx: number, sy: number) => {
      if (ended || reloading > 0) return;
      if (sx > VW - 118 && sy > VH - 76) {
        reloading = 0.75;
        soundEngine.tick(true);
        return;
      }
      if (ammo <= 0) {
        reloading = 0.85;
        soundEngine.tick(true);
        return;
      }
      ammo--;
      fx.kickShake(8);
      soundEngine.kickThud(0.75);
      fx.burst(sx, sy, '#FDE047', 8, 120);
      let hitAny = false;
      for (let i = bandits.length - 1; i >= 0; i--) {
        const b = bandits[i];
        const sp = spots[b.spot];
        const dx = sx - sp.x;
        const dy = sy - (sp.y - 16 * b.pop);
        if (dx * dx + dy * dy < 38 * 38) {
          const headshot = dy < -10;
          const pts = (b.gold ? 180 : 100) + (headshot ? 80 : 0);
          score += Math.round(pts * df.mult);
          kills++;
          hitAny = true;
          fx.burst(sp.x, sp.y - 18, b.gold ? '#FACC15' : '#EF4444', 12, 140);
          soundEngine.catchBall(1, 2);
          bandits.splice(i, 1);
          onScoreRef.current(Math.round(score));
          if (kills >= targetKills) finish(true, `أصبت جميع قطاع الطرق (${kills}/${targetKills})`);
          break;
        }
      }
      if (!hitAny && ammo === 0) reloading = 0.85;
    };

    const onMove = (e: PointerEvent) => {
      const p = toPt(e);
      aimX = Math.max(20, Math.min(VW - 20, p.x));
      aimY = Math.max(60, Math.min(VH - 20, p.y));
    };
    const onDown = (e: PointerEvent) => {
      const p = toPt(e);
      aimX = p.x;
      aimY = p.y;
      shoot(p.x, p.y);
    };
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };

    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('resize', onResize);

    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      t += dt;
      if (!ended) {
        if (reloading > 0) {
          reloading -= dt;
          if (reloading <= 0) { reloading = 0; ammo = 6; }
        }
        spawnCd -= dt;
        if (spawnCd <= 0 && bandits.length < Math.min(4, 2 + Math.floor(st / 4))) {
          const used = new Set(bandits.map((b) => b.spot));
          const free = spots.map((_, idx) => idx).filter((idx) => !used.has(idx));
          if (free.length > 0) {
            const sp = free[Math.floor(Math.random() * free.length)];
            const maxT = Math.max(2.1, 4.1 - st * 0.16 * df.ai * 0.6);
            bandits.push({ spot: sp, timer: maxT, maxTimer: maxT, gold: Math.random() < 0.2, pop: 0 });
          }
          spawnCd = Math.max(0.85, 1.85 - st * 0.08);
        }
        for (let i = bandits.length - 1; i >= 0; i--) {
          const b = bandits[i];
          b.pop = Math.min(1, b.pop + dt * 5);
          b.timer -= dt;
          if (b.timer <= 0) {
            hp--;
            fx.kickShake(12);
            soundEngine.kickThud(0.75);
            bandits.splice(i, 1);
            if (hp <= 0) finish(false, 'أطلق عليك قطاع الطرق النار!');
          }
        }
      }
      fx.step(dt);

      ctx.save();
      ctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, vp.w, vp.h);
      const __sh = fx.shakeOffset(); ctx.translate(vp.ox + __sh.x, vp.oy + __sh.y);
      ctx.scale(vp.scale, vp.scale);

      // Golden desert sky
      const sky = ctx.createLinearGradient(0, 0, 0, 460);
      sky.addColorStop(0, '#EA580C');
      sky.addColorStop(0.55, '#FB923C');
      sky.addColorStop(1, '#FDE68A');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, VW, 460);
      drawBloomOrb(ctx, 270, 180, 90, '#FEF08A', 0.55);

      // Distant canyon mesas
      ctx.fillStyle = '#B45309';
      ctx.beginPath(); ctx.moveTo(0, 420); ctx.lineTo(80, 310); ctx.lineTo(190, 310); ctx.lineTo(250, 420); ctx.fill();
      ctx.beginPath(); ctx.moveTo(290, 420); ctx.lineTo(350, 290); ctx.lineTo(480, 290); ctx.lineTo(VW, 420); ctx.fill();

      // Ground sand
      ctx.fillStyle = '#D97706';
      ctx.fillRect(0, 410, VW, VH - 410);

      // Saloon facade left
      ctx.fillStyle = '#78350F';
      ctx.fillRect(42, 230, 225, 210);
      ctx.fillStyle = '#92400E';
      ctx.fillRect(34, 215, 240, 24);
      ctx.fillStyle = '#FDE68A'; ctx.font = '800 18px "Cairo", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('صالون الغرب', 155, 255);
      // Saloon right building
      ctx.fillStyle = '#7C2D12';
      ctx.fillRect(310, 260, 195, 180);
      ctx.fillStyle = '#451A03';
      ctx.fillRect(300, 245, 215, 20);

      // Bandits (behind cover)
      for (const b of bandits) {
        const sp = spots[b.spot];
        const by = sp.y + 18 - 34 * b.pop;
        // Hat + head + poncho
        ctx.fillStyle = b.gold ? '#FACC15' : '#991B1B';
        ctx.beginPath(); ctx.roundRect(sp.x - 16, by + 6, 32, 34, 8); ctx.fill();
        ctx.fillStyle = '#FDBA74';
        ctx.beginPath(); ctx.arc(sp.x, by - 4, 14, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(sp.x - 22, by - 16, 44, 6);
        ctx.beginPath(); ctx.roundRect(sp.x - 13, by - 30, 26, 16, 5); ctx.fill();
        // Danger ring timer
        const pct = Math.max(0, b.timer / b.maxTimer);
        ctx.strokeStyle = pct > 0.35 ? '#FACC15' : '#EF4444';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(sp.x, by - 4, 26, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
        ctx.stroke();
      }

      // Windows frames & barrels cover in foreground
      for (const sp of spots) {
        if (sp.kind === 'window') {
          ctx.strokeStyle = '#451A03';
          ctx.lineWidth = 7;
          ctx.strokeRect(sp.x - 28, sp.y - 34, 56, 60);
        } else if (sp.kind === 'barrel') {
          ctx.fillStyle = '#92400E';
          ctx.beginPath(); ctx.roundRect(sp.x - 32, sp.y + 4, 64, 72, 14); ctx.fill();
          ctx.fillStyle = '#451A03';
          ctx.fillRect(sp.x - 32, sp.y + 20, 64, 7);
          ctx.fillRect(sp.x - 32, sp.y + 52, 64, 7);
        }
      }

      // Crosshair with gentle sway
      const cx = aimX + Math.sin(t * 2.3) * 4;
      const cy = aimY + Math.cos(t * 1.9) * 3;
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy, 26, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 34, cy); ctx.lineTo(cx - 10, cy);
      ctx.moveTo(cx + 10, cy); ctx.lineTo(cx + 34, cy);
      ctx.moveTo(cx, cy - 34); ctx.lineTo(cx, cy - 10);
      ctx.moveTo(cx, cy + 10); ctx.lineTo(cx, cy + 34);
      ctx.stroke();
      ctx.fillStyle = '#EF4444'; ctx.beginPath(); ctx.arc(cx, cy, 3, 0, Math.PI * 2); ctx.fill();

      // Reload button
      ctx.fillStyle = reloading > 0 ? '#475569' : '#B45309';
      ctx.beginPath(); ctx.roundRect(VW - 116, VH - 66, 98, 46, 12); ctx.fill();
      ctx.fillStyle = '#FFFFFF'; ctx.font = '800 14px "Cairo", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(reloading > 0 ? 'تعبئة...' : 'إعادة تعبئة', VW - 67, VH - 43);

      // Ammo bullets
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i < ammo ? '#FACC15' : 'rgba(15,23,42,0.5)';
        ctx.beginPath(); ctx.roundRect(24 + i * 20, VH - 56, 12, 30, 5); ctx.fill();
      }

      // HUD
      ctx.fillStyle = 'rgba(15,23,42,0.85)';
      ctx.beginPath(); ctx.roundRect(18, 14, VW - 36, 40, 10); ctx.fill();
      ctx.fillStyle = '#F8FAFC'; ctx.font = '700 13px "Cairo", sans-serif';
      ctx.fillText(`الأهداف: ${kills}/${targetKills}  ·  القلوب: ${'♥'.repeat(Math.max(0, hp))}  ·  النقاط: ${Math.round(score)}`, VW * 0.5, 34);

      fx.render(ctx);
      ctx.strokeStyle = '#F59E0B'; ctx.lineWidth = 4; ctx.strokeRect(2, 2, VW - 4, VH - 4);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('resize', onResize);
    };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#0F172A]" />;
};

// ================= #59 FUN RACE 3D (سباق الباركور المرح) =================
const FunRace3dGame: React.FC<GameRuntimeProps> = ({
  resetSignal,
  difficulty,
  level: rawLevel = 1,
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
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const VW = 540;
    const VH = 720;
    let vp = fitViewport(canvas, VW, VH);
    const fx = new JuiceFX();
    const df = diffFactor(difficulty, rawLevel);
    const st = effStage(rawLevel);

    interface Obstacle {
      z: number;
      kind: 'bar' | 'block' | 'pendulum';
      phase: number;
      spd: number;
    }

    const trackLen = 1950 + st * 140;
    const obstacles: Obstacle[] = [];
    for (let z = 240; z < trackLen - 160; z += 210) {
      const k = Math.floor((z / 210 + rawLevel) % 3);
      obstacles.push({
        z,
        kind: k === 0 ? 'bar' : k === 1 ? 'block' : 'pendulum',
        phase: Math.random() * 6.28,
        spd: (1.45 + Math.random() * 0.65) * (0.85 + df.speed * 0.2),
      });
    }

    let playerZ = 0;
    let hitStun = 0;
    let holding = false;
    let rivals = [
      { xOff: -72, z: 0, color: '#EF4444', spd: 118 + df.ai * 18 },
      { xOff: 72, z: 0, color: '#FACC15', spd: 112 + df.ai * 20 },
    ];
    let t = 0;
    let score = 0;
    let ended = false;

    const finish = (won: boolean, subtitle: string) => {
      if (ended) return;
      ended = true;
      if (won) soundEngine.levelUp();
      else soundEngine.gameOver();
      onScoreRef.current(Math.round(score));
      onFinishRef.current({ won, score: Math.round(score), subtitle });
    };

    const onDown = () => { holding = true; };
    const onUp = () => { holding = false; };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') holding = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') holding = false;
    };
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };

    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', onResize);

    const obsHit = (o: Obstacle, xCenter: number, curT: number) => {
      if (o.kind === 'bar') {
        return Math.sin(curT * o.spd + o.phase) > 0.35;
      }
      if (o.kind === 'block') {
        const bx = Math.sin(curT * o.spd + o.phase) * 95;
        return Math.abs(bx - xCenter) < 42;
      }
      const px = Math.sin(curT * o.spd + o.phase) * 110;
      return Math.abs(px - xCenter) < 36;
    };

    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      t += dt;
      if (!ended) {
        if (hitStun > 0) {
          hitStun -= dt;
        } else if (holding) {
          playerZ += 165 * dt;
          score += 36 * dt * df.mult;
          onScoreRef.current(Math.round(score));
        }
        // Check player collision with obstacles
        if (hitStun <= 0) {
          for (const o of obstacles) {
            if (Math.abs(o.z - playerZ) < 26 && obsHit(o, 0, t)) {
              playerZ = Math.max(0, playerZ - 140);
              hitStun = 0.55;
              fx.kickShake(10);
              fx.burst(VW * 0.5, 535, '#38BDF8', 12, 130);
              soundEngine.kickThud(0.75);
              break;
            }
          }
        }
        // Rival runners smart pause logic
        for (const r of rivals) {
          let danger = false;
          for (const o of obstacles) {
            if (o.z > r.z && o.z - r.z < 52 && obsHit(o, r.xOff * 0.4, t + 0.15)) {
              danger = true;
              break;
            }
          }
          if (!danger) r.z += r.spd * dt;
          if (r.z >= trackLen) finish(false, 'سبقك أحد المنافسين لخط النهاية!');
        }
        if (playerZ >= trackLen) {
          score += 350;
          finish(true, 'فزت بالمركز الأول في سباق الباركور!');
        }
      }
      fx.step(dt);

      ctx.save();
      ctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, vp.w, vp.h);
      const __sh = fx.shakeOffset(); ctx.translate(vp.ox + __sh.x, vp.oy + __sh.y);
      ctx.scale(vp.scale, vp.scale);

      // Bright coastal sky & turquoise sea
      const sky = ctx.createLinearGradient(0, 0, 0, VH);
      sky.addColorStop(0, '#0EA5E9');
      sky.addColorStop(0.55, '#38BDF8');
      sky.addColorStop(1, '#0284C7');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, VW, VH);

      // Vertical runway
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(115, 0, VW - 230, VH);
      ctx.fillStyle = '#E0F2FE';
      ctx.fillRect(128, 0, VW - 256, VH);
      // Scroll grid lines
      const py = 540;
      for (let gz = Math.floor(playerZ / 80) * 80; gz < playerZ + 620; gz += 80) {
        const sy = py - (gz - playerZ);
        if (sy > -20 && sy < VH + 20) {
          ctx.fillStyle = 'rgba(14,165,233,0.16)';
          ctx.fillRect(128, sy, VW - 256, 3);
        }
      }

      // Finish line
      const finY = py - (trackLen - playerZ);
      if (finY > -40 && finY < VH + 40) {
        for (let i = 0; i < 8; i++) {
          ctx.fillStyle = i % 2 === 0 ? '#0F172A' : '#FFFFFF';
          ctx.fillRect(128 + i * 35.5, finY - 12, 35.5, 24);
        }
      }

      // Obstacles
      for (const o of obstacles) {
        const sy = py - (o.z - playerZ);
        if (sy < -50 || sy > VH + 50) continue;
        if (o.kind === 'bar') {
          const on = Math.sin(t * o.spd + o.phase) > 0.35;
          ctx.fillStyle = on ? '#EF4444' : 'rgba(239,68,68,0.22)';
          ctx.beginPath(); ctx.roundRect(128, sy - 11, VW - 256, 22, 8); ctx.fill();
          ctx.fillStyle = '#991B1B';
          ctx.beginPath(); ctx.arc(128, sy, 12, 0, Math.PI * 2); ctx.arc(VW - 128, sy, 12, 0, Math.PI * 2); ctx.fill();
        } else if (o.kind === 'block') {
          const bx = VW * 0.5 + Math.sin(t * o.spd + o.phase) * 95;
          ctx.fillStyle = '#F97316';
          ctx.beginPath(); ctx.roundRect(bx - 38, sy - 18, 76, 36, 9); ctx.fill();
          ctx.strokeStyle = '#FFF7ED'; ctx.lineWidth = 3; ctx.stroke();
        } else {
          const px = VW * 0.5 + Math.sin(t * o.spd + o.phase) * 110;
          ctx.strokeStyle = '#334155'; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(VW * 0.5, sy - 38); ctx.lineTo(px, sy); ctx.stroke();
          drawGlossySphere(ctx, px, sy, 22, '#EC4899');
        }
      }

      // Rivals
      for (const r of rivals) {
        const ry = py - (r.z - playerZ);
        if (ry > -30 && ry < VH + 40) {
          drawGlossySphere(ctx, VW * 0.5 + r.xOff, ry, 18, r.color);
        }
      }

      // Player runner
      const pBob = holding && hitStun <= 0 ? Math.sin(t * 18) * 3 : 0;
      drawGlossySphere(ctx, VW * 0.5, py + pBob, 20, hitStun > 0 ? '#94A3B8' : '#2563EB');

      // Top HUD
      ctx.fillStyle = 'rgba(15,23,42,0.86)';
      ctx.beginPath(); ctx.roundRect(18, 14, VW - 36, 54, 12); ctx.fill();
      ctx.fillStyle = '#334155'; ctx.fillRect(34, 26, VW - 68, 9);
      ctx.fillStyle = '#22C55E'; ctx.fillRect(34, 26, (VW - 68) * Math.min(1, playerZ / trackLen), 9);
      ctx.fillStyle = '#F8FAFC'; ctx.font = '700 12px "Cairo", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`اضغط مطولاً للجري · ارفع يدك للتوقف · التقدم: ${Math.min(100, Math.round((playerZ / trackLen) * 100))}%`, VW * 0.5, 53);

      fx.render(ctx);
      ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 4; ctx.strokeRect(2, 2, VW - 4, VH - 4);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
    };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#0F172A]" />;
};

// ================= #62 STICKMAN WARRIORS (محاربو الستيك مان) =================
const StickmanWarriorsGame: React.FC<GameRuntimeProps> = ({
  resetSignal,
  difficulty,
  level: rawLevel = 1,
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
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const VW = 540;
    const VH = 720;
    let vp = fitViewport(canvas, VW, VH);
    const fx = new JuiceFX();
    const df = diffFactor(difficulty, rawLevel);
    const st = effStage(rawLevel);

    const floorY = 500;
    interface Beam { x: number; vx: number; owner: 'p' | 'e'; color: string; }
    let p = { x: 145, vx: 0, hp: 100, energy: 60, face: 1, atk: 0, kind: 'punch' as 'punch' | 'kick' | 'beam', block: false, hurt: 0 };
    let e = { x: 395, vx: 0, hp: Math.round(95 + st * 14 * df.ai), maxHp: Math.round(95 + st * 14 * df.ai), face: -1, atk: 0, aiCd: 0.7, hurt: 0 };
    let beams: Beam[] = [];
    let score = 0;
    let combo = 0;
    let t = 0;
    let ended = false;
    const moveDir = { l: false, r: false };

    const finish = (won: boolean, subtitle: string) => {
      if (ended) return;
      ended = true;
      if (won) soundEngine.levelUp();
      else soundEngine.gameOver();
      onScoreRef.current(Math.round(score));
      onFinishRef.current({ won, score: Math.round(score), subtitle });
    };

    const doAttack = (kind: 'punch' | 'kick' | 'beam') => {
      if (ended || p.atk > 0.05) return;
      p.kind = kind;
      p.atk = kind === 'beam' ? 0.38 : 0.24;
      if (kind === 'beam') {
        if (p.energy < 35) return;
        p.energy -= 35;
        beams.push({ x: p.x + p.face * 34, vx: p.face * 490, owner: 'p', color: '#38BDF8' });
        soundEngine.catchBall(1, 2);
        return;
      }
      const dist = Math.abs(p.x - e.x);
      const reach = kind === 'kick' ? 92 : 76;
      if (dist < reach && Math.sign(e.x - p.x) === p.face) {
        const dmg = kind === 'kick' ? 16 : 11;
        e.hp = Math.max(0, e.hp - dmg);
        e.hurt = 0.22;
        e.vx = p.face * 180;
        p.energy = Math.min(100, p.energy + 12);
        combo++;
        score += Math.round((dmg * 8 + combo * 5) * df.mult);
        onScoreRef.current(Math.round(score));
        fx.burst((p.x + e.x) * 0.5, floorY - 58, '#FACC15', 10, 140);
        fx.kickShake(7);
        soundEngine.kickThud(0.75);
        if (e.hp <= 0) finish(true, `هزمت المحارب بالضربة القاضية!`);
      }
    };

    const onDown = (ev: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      const x = (ev.clientX - r.left - vp.ox) / vp.scale;
      const y = (ev.clientY - r.top - vp.oy) / vp.scale;
      if (y > 560) {
        if (x < 105) moveDir.l = true;
        else if (x < 205) moveDir.r = true;
        else if (x < 305) p.block = true;
        else if (x < 385) doAttack('punch');
        else if (x < 462) doAttack('kick');
        else doAttack('beam');
      } else {
        doAttack(Math.random() > 0.45 ? 'punch' : 'kick');
      }
    };
    const onUp = () => { moveDir.l = false; moveDir.r = false; p.block = false; };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'a' || ev.key === 'A' || ev.key === 'ArrowLeft') moveDir.l = true;
      if (ev.key === 'd' || ev.key === 'D' || ev.key === 'ArrowRight') moveDir.r = true;
      if (ev.key === 's' || ev.key === 'S') p.block = true;
      if (ev.key === 'j' || ev.key === 'J') doAttack('punch');
      if (ev.key === 'k' || ev.key === 'K') doAttack('kick');
      if (ev.key === 'l' || ev.key === 'L' || ev.key === ' ') doAttack('beam');
    };
    const onKeyUp = (ev: KeyboardEvent) => {
      if (ev.key === 'a' || ev.key === 'A' || ev.key === 'ArrowLeft') moveDir.l = false;
      if (ev.key === 'd' || ev.key === 'D' || ev.key === 'ArrowRight') moveDir.r = false;
      if (ev.key === 's' || ev.key === 'S') p.block = false;
    };
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };

    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', onResize);

    const drawStick = (x: number, y: number, face: number, color: string, atk: number, kind: string, hurt: number, block: boolean) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(face, 1);
      ctx.strokeStyle = hurt > 0 ? '#FFFFFF' : color;
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      // Legs
      const str = Math.sin(t * 9) * 10;
      ctx.beginPath(); ctx.moveTo(0, -40); ctx.lineTo(-14 - str * 0.4, 0); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -40); ctx.lineTo(atk > 0 && kind === 'kick' ? 42 : 14 + str * 0.4, atk > 0 && kind === 'kick' ? -52 : 0); ctx.stroke();
      // Torso
      ctx.beginPath(); ctx.moveTo(0, -40); ctx.lineTo(0, -82); ctx.stroke();
      // Head
      ctx.fillStyle = hurt > 0 ? '#FFFFFF' : color;
      ctx.beginPath(); ctx.arc(0, -98, 16, 0, Math.PI * 2); ctx.fill();
      // Glowing eye band
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(2, -103, 13, 5);
      // Arms
      if (block) {
        ctx.beginPath(); ctx.moveTo(0, -76); ctx.lineTo(22, -62); ctx.lineTo(18, -94); ctx.stroke();
      } else {
        const reach = atk > 0 && kind === 'punch' ? 48 : 24;
        ctx.beginPath(); ctx.moveTo(0, -76); ctx.lineTo(reach, atk > 0 ? -74 : -58); ctx.stroke();
      }
      ctx.restore();
    };

    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      t += dt;
      if (!ended) {
        p.energy = Math.min(100, p.energy + 7 * dt);
        if (moveDir.l) p.x -= 240 * dt;
        if (moveDir.r) p.x += 240 * dt;
        p.x = Math.max(58, Math.min(VW - 58, p.x));
        e.x += e.vx * dt; e.vx *= 0.85;
        e.x = Math.max(58, Math.min(VW - 58, e.x));
        p.face = e.x >= p.x ? 1 : -1;
        e.face = -p.face;
        p.atk = Math.max(0, p.atk - dt); p.hurt = Math.max(0, p.hurt - dt);
        e.atk = Math.max(0, e.atk - dt); e.hurt = Math.max(0, e.hurt - dt);

        // AI logic
        e.aiCd -= dt;
        const d = Math.abs(p.x - e.x);
        if (d > 76) e.x += e.face * (115 + st * 6) * df.ai * 0.72 * dt;
        if (e.aiCd <= 0) {
          e.aiCd = Math.max(0.75, 1.45 - st * 0.05);
          if (d < 84) {
            e.atk = 0.28;
            const dmg = p.block ? 3 : Math.round(9 + st * 0.7);
            p.hp = Math.max(0, p.hp - dmg);
            p.hurt = p.block ? 0 : 0.2;
            combo = p.block ? combo : 0;
            fx.burst(p.x, floorY - 62, p.block ? '#38BDF8' : '#EF4444', 7, 100);
            soundEngine.kickThud(0.75);
            if (p.hp <= 0) finish(false, 'سقطت في حلبة الستيك مان!');
          } else if (Math.random() < 0.35) {
            beams.push({ x: e.x + e.face * 32, vx: e.face * 380, owner: 'e', color: '#EF4444' });
          }
        }

        // Beams
        for (let i = beams.length - 1; i >= 0; i--) {
          const b = beams[i];
          b.x += b.vx * dt;
          if (b.owner === 'p' && Math.abs(b.x - e.x) < 28) {
            e.hp = Math.max(0, e.hp - 22);
            e.hurt = 0.25;
            score += Math.round(110 * df.mult);
            onScoreRef.current(Math.round(score));
            fx.burst(e.x, floorY - 68, '#38BDF8', 14, 150);
            soundEngine.kickThud(0.75);
            beams.splice(i, 1);
            if (e.hp <= 0) finish(true, 'ضربة طاقة قاضية!');
            continue;
          }
          if (b.owner === 'e' && Math.abs(b.x - p.x) < 28) {
            p.hp = Math.max(0, p.hp - (p.block ? 4 : 13));
            p.hurt = 0.2;
            fx.burst(p.x, floorY - 68, '#EF4444', 10, 120);
            soundEngine.kickThud(0.75);
            beams.splice(i, 1);
            if (p.hp <= 0) finish(false, 'أصابتك كرة الطاقة المعادية!');
            continue;
          }
          if (b.x < -30 || b.x > VW + 30) beams.splice(i, 1);
        }
      }
      fx.step(dt);

      ctx.save();
      ctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0);
      ctx.fillStyle = '#090D16';
      ctx.fillRect(0, 0, vp.w, vp.h);
      const __sh = fx.shakeOffset(); ctx.translate(vp.ox + __sh.x, vp.oy + __sh.y);
      ctx.scale(vp.scale, vp.scale);

      // Dramatic dojo sunset arena
      const bg = ctx.createLinearGradient(0, 0, 0, floorY);
      bg.addColorStop(0, '#0F172A');
      bg.addColorStop(0.65, '#312E81');
      bg.addColorStop(1, '#7C2D12');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, VW, floorY);
      drawBloomOrb(ctx, VW * 0.5, 290, 110, '#F59E0B', 0.35);

      // Floor
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(0, floorY, VW, VH - floorY);
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(0, floorY, VW, 5);

      // Fighters
      drawStick(p.x, floorY, p.face, '#38BDF8', p.atk, p.kind, p.hurt, p.block);
      drawStick(e.x, floorY, e.face, '#EF4444', e.atk, 'punch', e.hurt, false);

      // Energy beams
      for (const b of beams) {
        drawBloomOrb(ctx, b.x, floorY - 68, 22, b.color, 0.85);
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath(); ctx.arc(b.x, floorY - 68, 10, 0, Math.PI * 2); ctx.fill();
      }

      // HP bars
      ctx.fillStyle = '#0F172A'; ctx.fillRect(24, 24, 210, 18); ctx.fillRect(VW - 234, 24, 210, 18);
      ctx.fillStyle = '#38BDF8'; ctx.fillRect(26, 26, 206 * (p.hp / 100), 14);
      ctx.fillStyle = '#EF4444'; ctx.fillRect(VW - 232, 26, 206 * (e.hp / e.maxHp), 14);
      ctx.fillStyle = '#334155'; ctx.fillRect(24, 46, 210, 8);
      ctx.fillStyle = '#FACC15'; ctx.fillRect(26, 48, 206 * (p.energy / 100), 4);
      ctx.fillStyle = '#FFFFFF'; ctx.font = '700 12px "Cairo", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`أنت ${p.hp}`, 129, 70);
      ctx.fillText(`الخصم ${e.hp}`, VW - 129, 70);

      // Touch controls panel
      const btns = [
        { x: 14, w: 86, lbl: 'يسار', c: '#334155' },
        { x: 108, w: 86, lbl: 'يمين', c: '#334155' },
        { x: 202, w: 92, lbl: 'صد', c: '#0284C7' },
        { x: 302, w: 72, lbl: 'لكمة', c: '#D97706' },
        { x: 382, w: 72, lbl: 'ركلة', c: '#DC2626' },
        { x: 462, w: 64, lbl: 'طاقة', c: p.energy >= 35 ? '#06B6D4' : '#475569' },
      ];
      for (const b of btns) {
        ctx.fillStyle = b.c;
        ctx.beginPath(); ctx.roundRect(b.x, 588, b.w, 86, 14); ctx.fill();
        ctx.fillStyle = '#FFFFFF'; ctx.font = '800 14px "Cairo", sans-serif'; ctx.textBaseline = 'middle';
        ctx.fillText(b.lbl, b.x + b.w * 0.5, 631);
      }

      fx.render(ctx);
      ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 4; ctx.strokeRect(2, 2, VW - 4, VH - 4);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
    };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#090D16]" />;
};

export const ActionPack16A: React.FC<GameRuntimeProps> = (props) => {
  switch (props.game.engine) {
    case 'mobControl': return <MobControlGame {...props} />;
    case 'truckersEurope3': return <TruckersEurope3Game {...props} />;
    case 'westernSniper': return <WesternSniperGame {...props} />;
    case 'funRace3d': return <FunRace3dGame {...props} />;
    case 'stickmanWarriors':
    default: return <StickmanWarriorsGame {...props} />;
  }
};
