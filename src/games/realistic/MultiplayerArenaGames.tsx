import React, { useEffect, useRef, useState } from 'react';
import { Crosshair, Flame, RotateCw, Shield, Zap } from 'lucide-react';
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

// ================= 48. TANK DUEL (REALISTIC ARENA · 1P vs AI / 2P LOCAL) =================
interface Crate {
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
}
interface PowerUp {
  x: number;
  y: number;
  kind: 'shield' | 'rapid';
  ttl: number;
}
interface TrackMark {
  x: number;
  y: number;
  a: number;
  life: number;
}
interface TankEntity {
  x: number;
  y: number;
  a: number;
  color: string;
  trim: string;
  cd: number;
  recoil: number;
  shield: boolean;
  rapidT: number;
  trackCd: number;
}

const TankDuelGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [twoPlayer, setTwoPlayer] = useState(false);
  const p1Btn = useRef({ left: false, right: false, fwd: false, fire: false });
  const p2Btn = useRef({ left: false, right: false, fwd: false, fire: false });
  const onScoreRef = useRef(onScoreChange);
  const onFinishRef = useRef(onFinish);
  onScoreRef.current = onScoreChange;
  onFinishRef.current = onFinish;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const VW = 520;
    const VH = 700;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const fx = new JuiceFX();
    const df = diffFactor(difficulty);
    const walls = [
      { x: 132, y: 204, w: 256, h: 24 },
      { x: 132, y: 472, w: 256, h: 24 },
      { x: 84, y: 310, w: 24, h: 80 },
      { x: VW - 108, y: 310, w: 24, h: 80 },
    ];
    let crates: Crate[] = [];
    const spawnCrates = () => {
      crates = [
        { x: 236, y: 326, w: 48, h: 48, hp: 2 },
        { x: 46, y: 206, w: 34, h: 34, hp: 1 },
        { x: VW - 80, y: 460, w: 34, h: 34, hp: 1 },
      ];
    };
    spawnCrates();

    let t1: TankEntity = { x: VW / 2, y: 604, a: -Math.PI / 2, color: '#0EA5E9', trim: '#BAE6FD', cd: 0, recoil: 0, shield: false, rapidT: 0, trackCd: 0 };
    let t2: TankEntity = { x: VW / 2, y: 112, a: Math.PI / 2, color: '#E05A47', trim: '#FECACA', cd: 0, recoil: 0, shield: false, rapidT: 0, trackCd: 0 };
    const shells: Array<{ x: number; y: number; vx: number; vy: number; b: number; owner: 1 | 2; trail: Array<{ x: number; y: number }> }> = [];
    const tracks: TrackMark[] = [];
    const powerUps: PowerUp[] = [];
    let powerTimer = 5.5;
    let s1 = 0;
    let s2 = 0;
    let round = 1;
    let roundBanner = 1.4;
    let ended = false;
    const keys: Record<string, boolean> = {};

    const resetRound = () => {
      round++;
      roundBanner = 1.3;
      spawnCrates();
      t1 = { x: VW / 2, y: 604, a: -Math.PI / 2, color: '#0EA5E9', trim: '#BAE6FD', cd: 0.45, recoil: 0, shield: false, rapidT: 0, trackCd: 0 };
      t2 = { x: VW / 2, y: 112, a: Math.PI / 2, color: '#E05A47', trim: '#FECACA', cd: 0.45, recoil: 0, shield: false, rapidT: 0, trackCd: 0 };
      shells.length = 0;
      powerUps.length = 0;
      powerTimer = 5;
    };

    const fire = (owner: 1 | 2) => {
      const t = owner === 1 ? t1 : t2;
      if (t.cd > 0 || ended) return;
      t.cd = t.rapidT > 0 ? 0.24 : 0.5;
      t.recoil = 8;
      const mx = t.x + Math.cos(t.a) * 30;
      const my = t.y + Math.sin(t.a) * 30;
      shells.push({
        x: mx,
        y: my,
        vx: Math.cos(t.a) * (t.rapidT > 0 ? 410 : 350),
        vy: Math.sin(t.a) * (t.rapidT > 0 ? 410 : 350),
        b: 3,
        owner,
        trail: [],
      });
      soundEngine.kickThud(0.55);
      fx.burst(mx, my, '#FEF08A', 7, 150, 0);
      fx.kickShake(2.2);
    };

    const onKD = (e: KeyboardEvent) => {
      soundEngine.unlock();
      keys[e.key.toLowerCase()] = true;
      if (e.key === ' ') { e.preventDefault(); fire(1); }
      if (e.key === 'Enter' && twoPlayer) fire(2);
    };
    const onKU = (e: KeyboardEvent) => { keys[e.key.toLowerCase()] = false; };
    window.addEventListener('keydown', onKD);
    window.addEventListener('keyup', onKU);

    const activePtrs = new Map<number, { x: number; y: number }>();
    const toWorld = (cxp: number, cyp: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: (cxp - r.left - vp.ox) / vp.scale, y: (cyp - r.top - vp.oy) / vp.scale };
    };
    const onPD = (e: PointerEvent) => {
      soundEngine.unlock();
      const pt = toWorld(e.clientX, e.clientY);
      activePtrs.set(e.pointerId, pt);
      if (pt.y > VH / 2) fire(1);
      else if (twoPlayer) fire(2);
    };
    const onPM = (e: PointerEvent) => {
      if (activePtrs.has(e.pointerId)) activePtrs.set(e.pointerId, toWorld(e.clientX, e.clientY));
    };
    const onPU = (e: PointerEvent) => { activePtrs.delete(e.pointerId); };
    canvas.addEventListener('pointerdown', onPD);
    window.addEventListener('pointermove', onPM);
    window.addEventListener('pointerup', onPU);
    onScoreRef.current(0);

    const collideRect = (t: TankEntity, rx: number, ry: number, rw: number, rh: number) => {
      const cx = Math.max(rx, Math.min(rx + rw, t.x));
      const cy = Math.max(ry, Math.min(ry + rh, t.y));
      const dx = t.x - cx;
      const dy = t.y - cy;
      const d = Math.hypot(dx, dy);
      if (d < 22 && d > 0.001) {
        t.x += (dx / d) * (22 - d);
        t.y += (dy / d) * (22 - d);
      }
    };
    const collideAll = (t: TankEntity) => {
      t.x = Math.max(36, Math.min(VW - 36, t.x));
      t.y = Math.max(76, Math.min(VH - 40, t.y));
      for (const w of walls) collideRect(t, w.x, w.y, w.w, w.h);
      for (const c of crates) collideRect(t, c.x, c.y, c.w, c.h);
    };

    const addTrack = (t: TankEntity, dt: number, moving: boolean) => {
      t.trackCd -= dt;
      if (moving && t.trackCd <= 0) {
        t.trackCd = 0.09;
        tracks.push({ x: t.x, y: t.y, a: t.a, life: 1 });
        if (tracks.length > 75) tracks.shift();
      }
    };

    const hitTank = (t: TankEntity, owner: 1 | 2) => {
      if (t.shield) {
        t.shield = false;
        soundEngine.pinCrash(2);
        fx.kickShake(6);
        fx.ring(t.x, t.y, 58, '#38BDF8');
        fx.text(t.x, t.y - 26, 'صدّ الدرع!', '#7DD3FC', 18);
        return false;
      }
      soundEngine.explosion(0.95);
      fx.kickShake(12);
      fx.ring(t.x, t.y, 92, '#FB923C');
      fx.burst(t.x, t.y, owner === 1 ? '#38BDF8' : '#E05A47', 28, 280, 60);
      fx.burst(t.x, t.y, '#FEF08A', 14, 190, 30);
      return true;
    };

    let rafId = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - last) / 1000));
      last = now;
      roundBanner = Math.max(0, roundBanner - dt);

      if (!ended) {
        t1.cd = Math.max(0, t1.cd - dt);
        t2.cd = Math.max(0, t2.cd - dt);
        t1.recoil = Math.max(0, t1.recoil - dt * 36);
        t2.recoil = Math.max(0, t2.recoil - dt * 36);
        t1.rapidT = Math.max(0, t1.rapidT - dt);
        t2.rapidT = Math.max(0, t2.rapidT - dt);

        // Power-up drops
        powerTimer -= dt;
        if (powerTimer <= 0 && powerUps.length < 2) {
          powerTimer = 7.5 + Math.random() * 3;
          const spots = [[155, 350], [365, 350], [260, 160], [260, 540]];
          const pick = spots[Math.floor(Math.random() * spots.length)];
          powerUps.push({
            x: pick[0],
            y: pick[1],
            kind: Math.random() < 0.5 ? 'shield' : 'rapid',
            ttl: 12,
          });
        }
        for (let i = powerUps.length - 1; i >= 0; i--) {
          const p = powerUps[i];
          p.ttl -= dt;
          if (p.ttl <= 0) { powerUps.splice(i, 1); continue; }
          for (const tk of [t1, t2]) {
            if (Math.hypot(p.x - tk.x, p.y - tk.y) < 34) {
              soundEngine.levelUp();
              if (p.kind === 'shield') {
                tk.shield = true;
                fx.text(tk.x, tk.y - 28, 'درع حماية! 🛡', '#38BDF8', 18);
              } else {
                tk.rapidT = 7;
                fx.text(tk.x, tk.y - 28, 'إطلاق سريع! ⚡', '#FEF08A', 18);
              }
              fx.ring(p.x, p.y, 44, p.kind === 'shield' ? '#38BDF8' : '#FEF08A');
              powerUps.splice(i, 1);
              break;
            }
          }
        }

        // Fade tracks
        for (let i = tracks.length - 1; i >= 0; i--) {
          tracks[i].life -= dt * 0.25;
          if (tracks[i].life <= 0) tracks.splice(i, 1);
        }

        // P1 input
        let move1 = 0;
        if (keys['arrowleft'] || p1Btn.current.left) t1.a -= 3.25 * dt;
        if (keys['arrowright'] || p1Btn.current.right) t1.a += 3.25 * dt;
        if (keys['arrowup'] || p1Btn.current.fwd) move1 = 1;
        if (keys['arrowdown']) move1 = -0.7;
        if (p1Btn.current.fire) { fire(1); p1Btn.current.fire = false; }
        for (const pt of activePtrs.values()) {
          if (pt.y > VH / 2) {
            t1.a = Math.atan2(pt.y - t1.y, pt.x - t1.x);
            if (Math.hypot(pt.x - t1.x, pt.y - t1.y) > 40) move1 = 1;
          }
        }
        t1.x += Math.cos(t1.a) * move1 * 182 * dt;
        t1.y += Math.sin(t1.a) * move1 * 182 * dt;
        addTrack(t1, dt, Math.abs(move1) > 0.1);
        collideAll(t1);

        // P2 or smart AI
        let move2 = 0;
        if (twoPlayer) {
          if (keys['a'] || p2Btn.current.left) t2.a -= 3.25 * dt;
          if (keys['d'] || p2Btn.current.right) t2.a += 3.25 * dt;
          if (keys['w'] || p2Btn.current.fwd) move2 = 1;
          if (keys['s']) move2 = -0.7;
          if (p2Btn.current.fire) { fire(2); p2Btn.current.fire = false; }
          for (const pt of activePtrs.values()) {
            if (pt.y <= VH / 2) {
              t2.a = Math.atan2(pt.y - t2.y, pt.x - t2.x);
              if (Math.hypot(pt.x - t2.x, pt.y - t2.y) > 40) move2 = 1;
            }
          }
          t2.x += Math.cos(t2.a) * move2 * 182 * dt;
          t2.y += Math.sin(t2.a) * move2 * 182 * dt;
        } else {
          const desired = Math.atan2(t1.y - t2.y, t1.x - t2.x);
          const diff = Math.atan2(Math.sin(desired - t2.a), Math.cos(desired - t2.a));
          t2.a += Math.max(-2.7 * df.ai * dt, Math.min(2.7 * df.ai * dt, diff));
          const strafe = Math.sin(now * 0.0014 * df.ai);
          t2.x += strafe * 118 * df.ai * dt;
          move2 = Math.abs(strafe);
          if (Math.abs(diff) < 0.24 && t2.cd <= 0) fire(2);
        }
        addTrack(t2, dt, Math.abs(move2) > 0.12);
        collideAll(t2);

        // Shells with ricochet, sparks, crates & trails
        for (let i = shells.length - 1; i >= 0; i--) {
          const s = shells[i];
          s.trail.push({ x: s.x, y: s.y });
          if (s.trail.length > 7) s.trail.shift();
          s.x += s.vx * dt;
          s.y += s.vy * dt;

          // Crate collision
          let hitCrate = false;
          for (let ci = crates.length - 1; ci >= 0; ci--) {
            const cr = crates[ci];
            if (s.x > cr.x - 5 && s.x < cr.x + cr.w + 5 && s.y > cr.y - 5 && s.y < cr.y + cr.h + 5) {
              cr.hp--;
              soundEngine.woodTap(0.75);
              fx.burst(s.x, s.y, '#D97706', 10, 180, 60);
              if (cr.hp <= 0) {
                fx.text(cr.x + cr.w / 2, cr.y, 'تحطم!', '#FDBA74', 15);
                crates.splice(ci, 1);
              }
              shells.splice(i, 1);
              hitCrate = true;
              break;
            }
          }
          if (hitCrate) continue;

          let bounced = false;
          if (s.x < 18) { s.x = 18; s.vx = Math.abs(s.vx); bounced = true; }
          if (s.x > VW - 18) { s.x = VW - 18; s.vx = -Math.abs(s.vx); bounced = true; }
          if (s.y < 58) { s.y = 58; s.vy = Math.abs(s.vy); bounced = true; }
          if (s.y > VH - 18) { s.y = VH - 18; s.vy = -Math.abs(s.vy); bounced = true; }
          for (const w of walls) {
            if (s.x > w.x - 5 && s.x < w.x + w.w + 5 && s.y > w.y - 5 && s.y < w.y + w.h + 5) {
              const ox = Math.min(s.x - (w.x - 5), w.x + w.w + 5 - s.x);
              const oy = Math.min(s.y - (w.y - 5), w.y + w.h + 5 - s.y);
              if (ox < oy) s.vx = -s.vx;
              else s.vy = -s.vy;
              bounced = true;
              break;
            }
          }
          if (bounced) {
            s.b--;
            soundEngine.clink(0.5);
            fx.burst(s.x, s.y, '#FEF08A', 5, 110, 0);
            if (s.b < 0) { shells.splice(i, 1); continue; }
          }

          if (s.owner !== 1 && Math.hypot(s.x - t1.x, s.y - t1.y) < 22) {
            shells.splice(i, 1);
            if (hitTank(t1, 2)) {
              s2++;
              if (s2 >= 5) {
                ended = true;
                onFinishRef.current({ won: false, score: s1, subtitle: twoPlayer ? `فاز الأحمر ${s2}-${s1}! 🏆` : `فاز الجهاز ${s2}-${s1}` });
              } else resetRound();
            }
            break;
          }
          if (s.owner !== 2 && Math.hypot(s.x - t2.x, s.y - t2.y) < 22) {
            shells.splice(i, 1);
            if (hitTank(t2, 1)) {
              s1++;
              onScoreRef.current(s1);
              if (s1 >= 5) {
                ended = true;
                onFinishRef.current({ won: true, score: s1, subtitle: twoPlayer ? `فاز الأزرق ${s1}-${s2}! 🏆` : `سحقت الخصم ${s1}-${s2}! 🏆` });
              } else resetRound();
            }
            break;
          }
        }
      }

      fx.step(dt);
      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);

      // Tactical slate concrete arena floor
      ctx.fillStyle = getSurfacePattern(ctx, 'slate') ?? '#15242E';
      ctx.fillRect(0, 0, VW, VH);

      // Faint tactical grid markings
      ctx.strokeStyle = 'rgba(229,193,123,0.06)';
      ctx.lineWidth = 1;
      for (let gx = 40; gx < VW; gx += 44) {
        ctx.beginPath(); ctx.moveTo(gx, 56); ctx.lineTo(gx, VH); ctx.stroke();
      }
      for (let gy = 80; gy < VH; gy += 44) {
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(VW, gy); ctx.stroke();
      }

      // Center battle divider line
      ctx.save();
      ctx.setLineDash([10, 10]);
      ctx.strokeStyle = 'rgba(244,239,230,0.16)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(20, VH / 2); ctx.lineTo(VW - 20, VH / 2); ctx.stroke();
      ctx.restore();

      // Fading tread marks
      for (const tr of tracks) {
        ctx.save();
        ctx.translate(tr.x, tr.y);
        ctx.rotate(tr.a);
        ctx.fillStyle = `rgba(0,0,0,${tr.life * 0.28})`;
        ctx.fillRect(-10, -15, 7, 5);
        ctx.fillRect(-10, 10, 7, 5);
        ctx.restore();
      }

      // Destructible wooden crates
      for (const c of crates) {
        ctx.fillStyle = 'rgba(0,0,0,0.38)';
        ctx.fillRect(c.x + 4, c.y + 6, c.w, c.h);
        ctx.fillStyle = c.hp === 2 ? '#92400E' : '#B45309';
        ctx.fillRect(c.x, c.y, c.w, c.h);
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 2;
        ctx.strokeRect(c.x + 2, c.y + 2, c.w - 4, c.h - 4);
        ctx.beginPath();
        ctx.moveTo(c.x + 4, c.y + 4); ctx.lineTo(c.x + c.w - 4, c.y + c.h - 4);
        ctx.moveTo(c.x + c.w - 4, c.y + 4); ctx.lineTo(c.x + 4, c.y + c.h - 4);
        ctx.stroke();
      }

      // Reinforced concrete walls with bevel
      for (const w of walls) {
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(w.x + 5, w.y + 7, w.w, w.h);
        const wg = ctx.createLinearGradient(w.x, w.y, w.x, w.y + w.h);
        wg.addColorStop(0, '#475569');
        wg.addColorStop(1, '#1E293B');
        ctx.fillStyle = wg;
        ctx.fillRect(w.x, w.y, w.w, w.h);
        ctx.strokeStyle = '#E5C17B';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(w.x, w.y, w.w, w.h);
      }

      // Glowing power-ups
      for (const p of powerUps) {
        const pulse = 1 + Math.sin(now * 0.008) * 0.12;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.scale(pulse, pulse);
        drawGlossySphere(ctx, 0, 0, 16, p.kind === 'shield' ? '#38BDF8' : '#F59E0B', { rimColor: '#FFF4D6' });
        ctx.font = '800 14px "Cairo", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.kind === 'shield' ? '🛡' : '⚡', 0, 1);
        ctx.restore();
      }

      // Draw realistic tanks with subtle laser cue, treads, turret, recoil & shield
      for (const t of [t1, t2]) {
        // Subtle laser aim sight
        ctx.save();
        ctx.setLineDash([4, 7]);
        ctx.strokeStyle = t.color === '#0EA5E9' ? 'rgba(56,189,248,0.28)' : 'rgba(224,90,71,0.25)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(t.x + Math.cos(t.a) * 28, t.y + Math.sin(t.a) * 28);
        ctx.lineTo(t.x + Math.cos(t.a) * 115, t.y + Math.sin(t.a) * 115);
        ctx.stroke();
        ctx.restore();

        ctx.save();
        ctx.translate(t.x, t.y);
        ctx.rotate(t.a);
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath(); ctx.roundRect(-20, -17, 42, 38, 7); ctx.fill();
        // Tracks
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(-21, -19, 42, 8);
        ctx.fillRect(-21, 11, 42, 8);
        ctx.fillStyle = '#334155';
        for (let tx = -18; tx <= 14; tx += 8) {
          ctx.fillRect(tx, -18, 3, 6);
          ctx.fillRect(tx, 12, 3, 6);
        }
        // Hull
        const hg = ctx.createLinearGradient(-16, -13, 16, 13);
        hg.addColorStop(0, t.trim);
        hg.addColorStop(0.28, t.color);
        hg.addColorStop(1, '#0F172A');
        ctx.fillStyle = hg;
        ctx.beginPath(); ctx.roundRect(-16, -13, 32, 26, 6); ctx.fill();
        // Barrel with recoil kick
        ctx.fillStyle = '#E5C17B';
        ctx.beginPath(); ctx.roundRect(-2 - t.recoil, -3.5, 32, 7, 3); ctx.fill();
        ctx.fillStyle = '#92400E';
        ctx.fillRect(24 - t.recoil, -4.5, 5, 9);
        // Turret dome
        ctx.fillStyle = '#0B161E';
        ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = t.rapidT > 0 ? '#FEF08A' : t.trim;
        ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();

        if (t.shield) {
          ctx.strokeStyle = 'rgba(56,189,248,0.88)';
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(t.x, t.y, 31, 0, Math.PI * 2); ctx.stroke();
        }
      }

      // Shells with smoke/tracer trail
      for (const s of shells) {
        for (let i = 0; i < s.trail.length; i++) {
          const pt = s.trail[i];
          const a = ((i + 1) / (s.trail.length + 1)) * 0.42;
          ctx.fillStyle = s.owner === 1 ? `rgba(56,189,248,${a})` : `rgba(251,146,60,${a})`;
          ctx.beginPath(); ctx.arc(pt.x, pt.y, 2 + i * 0.55, 0, Math.PI * 2); ctx.fill();
        }
        drawGlossySphere(ctx, s.x, s.y, 6, '#FEF08A', { shadowOffset: 1 });
      }

      // Top HUD scoreboard bar
      ctx.fillStyle = 'rgba(8,17,24,0.85)';
      ctx.beginPath(); ctx.roundRect(18, 12, VW - 36, 38, 12); ctx.fill();
      ctx.font = '800 15px "Cairo", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#38BDF8';
      ctx.fillText(`الأزرق ${s1}`, VW * 0.25, 31);
      ctx.fillStyle = '#E5C17B';
      ctx.fillText(`جولة ${round}`, VW * 0.5, 31);
      ctx.fillStyle = '#E05A47';
      ctx.fillText(`الأحمر ${s2}`, VW * 0.75, 31);

      if (roundBanner > 0) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, roundBanner);
        ctx.fillStyle = 'rgba(8,17,24,0.72)';
        ctx.beginPath(); ctx.roundRect(VW / 2 - 110, VH / 2 - 28, 220, 56, 16); ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.font = '900 26px "Cairo", sans-serif';
        ctx.fillText(`الجولة ${round}!`, VW / 2, VH / 2 + 1);
        ctx.restore();
      }

      fx.render(ctx);
      ctx.restore();
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKD);
      window.removeEventListener('keyup', onKU);
      canvas.removeEventListener('pointerdown', onPD);
      window.removeEventListener('pointermove', onPM);
      window.removeEventListener('pointerup', onPU);
      window.removeEventListener('resize', onResize);
    };
  }, [resetSignal, twoPlayer, difficulty]);

  return (
    <div className="flex h-full w-full flex-col touch-none select-none">
      <div className="flex shrink-0 items-center justify-center border-b border-[#E5C17B]/12 bg-[#081219]/90 py-1.5">
        <div className="flex items-center gap-1 rounded-xl border border-[#E5C17B]/25 bg-[#0B161E] p-1">
          <button type="button" onClick={() => setTwoPlayer(false)} className={`rounded-lg px-3 py-1 text-[11px] font-bold ${!twoPlayer ? 'bg-[#E5C17B] text-[#0B161E]' : 'text-[#F4EFE6]/70'}`}>ضد الجهاز</button>
          <button type="button" onClick={() => setTwoPlayer(true)} className={`rounded-lg px-3 py-1 text-[11px] font-bold ${twoPlayer ? 'bg-[#E5C17B] text-[#0B161E]' : 'text-[#F4EFE6]/70'}`}>لاعبان (2P)</button>
        </div>
      </div>

      {twoPlayer && (
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#E05A47]/25 bg-[#1B1012]/95 px-2.5 py-1.5" dir="ltr">
          <div className="flex items-center gap-1">
            <button type="button" onPointerDown={() => { p2Btn.current.left = true; }} onPointerUp={() => { p2Btn.current.left = false; }} onPointerLeave={() => { p2Btn.current.left = false; }} className="flex h-9 w-10 items-center justify-center rounded-lg border border-[#E05A47]/40 bg-[#2C1414] text-sm font-bold text-[#FCA5A5]">↺</button>
            <button type="button" onPointerDown={() => { p2Btn.current.fwd = true; }} onPointerUp={() => { p2Btn.current.fwd = false; }} onPointerLeave={() => { p2Btn.current.fwd = false; }} className="flex h-9 w-10 items-center justify-center rounded-lg border border-[#E05A47]/40 bg-[#2C1414] text-sm font-bold text-[#FCA5A5]">▲</button>
            <button type="button" onPointerDown={() => { p2Btn.current.right = true; }} onPointerUp={() => { p2Btn.current.right = false; }} onPointerLeave={() => { p2Btn.current.right = false; }} className="flex h-9 w-10 items-center justify-center rounded-lg border border-[#E05A47]/40 bg-[#2C1414] text-sm font-bold text-[#FCA5A5]">↻</button>
          </div>
          <span className="text-[10px] font-extrabold text-[#FCA5A5]">الأحمر (P2)</span>
          <button type="button" onPointerDown={() => { p2Btn.current.fire = true; }} className="inline-flex h-9 items-center gap-1 rounded-lg bg-[#E05A47] px-3.5 text-xs font-extrabold text-[#FFF] active:scale-95">
            <Crosshair className="h-3.5 w-3.5" /> إطلاق
          </button>
        </div>
      )}

      <div className="relative min-h-0 w-full flex-1 overflow-hidden">
        <canvas ref={canvasRef} className="block h-full w-full touch-none" />
      </div>

      {/* P1 Touch Controls Bar */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[#38BDF8]/25 bg-[#081219]/95 px-2.5 py-1.5" dir="ltr">
        <div className="flex items-center gap-1">
          <button type="button" onPointerDown={() => { p1Btn.current.left = true; }} onPointerUp={() => { p1Btn.current.left = false; }} onPointerLeave={() => { p1Btn.current.left = false; }} className="flex h-9 w-10 items-center justify-center rounded-lg border border-[#38BDF8]/40 bg-[#0F2433] text-sm font-bold text-[#7DD3FC]">↺</button>
          <button type="button" onPointerDown={() => { p1Btn.current.fwd = true; }} onPointerUp={() => { p1Btn.current.fwd = false; }} onPointerLeave={() => { p1Btn.current.fwd = false; }} className="flex h-9 w-10 items-center justify-center rounded-lg border border-[#38BDF8]/40 bg-[#0F2433] text-sm font-bold text-[#7DD3FC]">▲</button>
          <button type="button" onPointerDown={() => { p1Btn.current.right = true; }} onPointerUp={() => { p1Btn.current.right = false; }} onPointerLeave={() => { p1Btn.current.right = false; }} className="flex h-9 w-10 items-center justify-center rounded-lg border border-[#38BDF8]/40 bg-[#0F2433] text-sm font-bold text-[#7DD3FC]">↻</button>
        </div>
        <span className="text-[10px] font-extrabold text-[#7DD3FC]">الأزرق (P1)</span>
        <button type="button" onPointerDown={() => { p1Btn.current.fire = true; }} className="inline-flex h-9 items-center gap-1 rounded-lg bg-[#0EA5E9] px-3.5 text-xs font-extrabold text-[#081117] active:scale-95">
          <Crosshair className="h-3.5 w-3.5" /> إطلاق
        </button>
      </div>
    </div>
  );
};

// ================= 49. SUMO BUMPER ARENA (1P vs 3 BOTS / 2–4 PLAYERS) =================
const SumoArenaGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [mode, setMode] = useState<'bots' | 2 | 3 | 4>('bots');
  const playerCount = mode === 'bots' ? 4 : mode;
  const onScoreRef = useRef(onScoreChange);
  const onFinishRef = useRef(onFinish);
  onScoreRef.current = onScoreChange;
  onFinishRef.current = onFinish;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const VW = 520;
    const VH = 700;
    let vp = fitViewport(canvas, VW, VH);
    const onResize = () => { vp = fitViewport(canvas, VW, VH); };
    window.addEventListener('resize', onResize);

    const cx = VW / 2;
    const cy = VH / 2;
    const fx = new JuiceFX();
    const df = diffFactor(difficulty);
    const colors = ['#0EA5E9', '#E05A47', '#10B981', '#E5C17B'];
    const names = ['الأزرق', 'الأحمر', 'الأخضر', 'الذهبي'];
    const keysHint = ['Q', 'P', 'Z', 'M'];
    const wins = [0, 0, 0, 0];
    const targetWins = 3;

    const embers = Array.from({ length: 26 }, (_, i) => ({
      x: Math.random() * VW,
      y: Math.random() * VH,
      s: 1.5 + (i % 3),
      spd: 24 + Math.random() * 34,
      ph: Math.random() * 6,
    }));

    let arenaR = 228;
    let roundPause = 0;
    let hitstop = 0;
    let ended = false;
    let fighters: Array<{
      id: number; x: number; y: number; vx: number; vy: number; r: number;
      color: string; name: string; key: string; alive: boolean; cd: number; bot: boolean; botCd: number;
      aimA: number;
    }> = [];

    const setupRound = () => {
      arenaR = 228;
      fighters = Array.from({ length: playerCount }, (_, i) => {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / playerCount;
        return {
          id: i,
          x: cx + Math.cos(a) * 116,
          y: cy + Math.sin(a) * 116,
          vx: 0,
          vy: 0,
          r: 27,
          color: colors[i],
          name: names[i],
          key: keysHint[i].toLowerCase(),
          alive: true,
          cd: 0.25,
          bot: mode === 'bots' && i !== 0,
          botCd: 0.6 + Math.random() * 0.6,
          aimA: a + Math.PI,
        };
      });
    };
    setupRound();

    const findTarget = (f: typeof fighters[number]) => {
      let best: typeof f | null = null;
      let bestD = Infinity;
      for (const o of fighters) {
        if (o.id === f.id || !o.alive) continue;
        const d = Math.hypot(o.x - f.x, o.y - f.y);
        if (d < bestD) { bestD = d; best = o; }
      }
      return best;
    };

    const dashFighter = (i: number) => {
      const f = fighters[i];
      if (!f || !f.alive || f.cd > 0 || ended || roundPause > 0) return;
      const best = findTarget(f);
      if (!best) return;
      const a = Math.atan2(best.y - f.y, best.x - f.x);
      f.aimA = a;
      f.vx += Math.cos(a) * 475;
      f.vy += Math.sin(a) * 475;
      f.cd = 0.34;
      soundEngine.kickThud(0.55);
      fx.ring(f.x, f.y, 48, f.color);
      fx.burst(f.x - Math.cos(a) * 18, f.y - Math.sin(a) * 18, f.color, 6, 130, 0);
    };

    const onKD = (e: KeyboardEvent) => {
      soundEngine.unlock();
      const k = e.key.toLowerCase();
      fighters.forEach((f, idx) => {
        if (!f.bot && k === f.key) dashFighter(idx);
      });
    };
    const onPD = (e: PointerEvent) => {
      soundEngine.unlock();
      if (mode === 'bots') {
        dashFighter(0);
        return;
      }
      const r = canvas.getBoundingClientRect();
      const wx = (e.clientX - r.left - vp.ox) / vp.scale;
      const wy = (e.clientY - r.top - vp.oy) / vp.scale;
      let idx = 0;
      if (playerCount === 2) idx = wy > cy ? 0 : 1;
      else {
        if (wx < cx && wy < cy) idx = 0;
        else if (wx >= cx && wy < cy) idx = 1;
        else if (wx < cx && wy >= cy) idx = 2;
        else idx = 3;
      }
      if (idx < playerCount) dashFighter(idx);
    };

    window.addEventListener('keydown', onKD);
    canvas.addEventListener('pointerdown', onPD);
    onScoreRef.current(0);

    let rafId = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dtRaw = Math.min(0.032, Math.max(0.001, (now - last) / 1000));
      last = now;
      if (hitstop > 0) { hitstop -= dtRaw; rafId = requestAnimationFrame(loop); return; }
      const dt = dtRaw;

      // Floating magma embers
      for (const em of embers) {
        em.y -= em.spd * dt;
        em.x += Math.sin(now * 0.002 + em.ph) * 14 * dt;
        if (em.y < -10) { em.y = VH + 10; em.x = Math.random() * VW; }
      }

      if (roundPause > 0) {
        roundPause -= dt;
        if (roundPause <= 0 && !ended) setupRound();
      } else if (!ended) {
        arenaR = Math.max(92, arenaR - 7.5 * df.speed * dt);
        for (const f of fighters) {
          if (!f.alive) continue;
          const target = findTarget(f);
          if (target) f.aimA = Math.atan2(target.y - f.y, target.x - f.x);

          // Smart Bot AI
          if (f.bot) {
            f.botCd -= dt;
            if (f.botCd <= 0) {
              const distC = Math.hypot(f.x - cx, f.y - cy);
              if (distC > arenaR * 0.72) {
                const inward = Math.atan2(cy - f.y, cx - f.x);
                f.vx += Math.cos(inward) * 320;
                f.vy += Math.sin(inward) * 320;
                f.botCd = 0.52 / df.ai;
              } else {
                dashFighter(f.id);
                f.botCd = (0.55 + Math.random() * 0.55) / df.ai;
              }
            }
          }

          f.cd = Math.max(0, f.cd - dt);
          f.x += f.vx * dt;
          f.y += f.vy * dt;
          f.vx *= Math.pow(0.16, dt);
          f.vy *= Math.pow(0.16, dt);

          // Ring out check
          if (Math.hypot(f.x - cx, f.y - cy) > arenaR + f.r * 0.35) {
            f.alive = false;
            soundEngine.explosion(0.85);
            fx.kickShake(10);
            fx.ring(f.x, f.y, 70, '#FB923C');
            fx.burst(f.x, f.y, f.color, 26, 260, 80);
            fx.text(f.x, f.y, `خرج ${f.name}!`, f.color, 22);
          }
        }

        // Heavy elastic bumper physics
        for (let i = 0; i < fighters.length; i++) {
          const a = fighters[i]; if (!a.alive) continue;
          for (let j = i + 1; j < fighters.length; j++) {
            const b = fighters[j]; if (!b.alive) continue;
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const d = Math.hypot(dx, dy);
            if (d < a.r + b.r && d > 0.001) {
              const nx = dx / d;
              const ny = dy / d;
              const ov = (a.r + b.r - d) * 0.5;
              a.x -= nx * ov; a.y -= ny * ov;
              b.x += nx * ov; b.y += ny * ov;
              const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
              if (vn < 0) {
                const imp = -vn * 1.54;
                a.vx -= imp * nx; a.vy -= imp * ny;
                b.vx += imp * nx; b.vy += imp * ny;
                const intensity = Math.min(1, Math.abs(vn) / 360);
                soundEngine.billiardHit(intensity);
                if (intensity > 0.55) hitstop = 0.04;
                fx.kickShake(3.5 + intensity * 6.5);
                fx.ring((a.x + b.x) / 2, (a.y + b.y) / 2, 36 + intensity * 30, '#FEF08A');
                fx.burst((a.x + b.x) / 2, (a.y + b.y) / 2, '#FFF4D6', 10, 190, 0);
              }
            }
          }
        }

        const alive = fighters.filter((f) => f.alive);
        if (alive.length <= 1) {
          const win = alive[0];
          if (win) {
            wins[win.id]++;
            soundEngine.levelUp();
            fx.text(cx, cy, `فاز ${win.name} بالجولة!`, win.color, 26);
            onScoreRef.current(wins[0]);
            if (wins[win.id] >= targetWins) {
              ended = true;
              onFinishRef.current({
                won: mode !== 'bots' || win.id === 0,
                score: wins[0],
                subtitle: `البطل: ${win.name} (${wins[win.id]} انتصارات) 👑`,
              });
            } else {
              roundPause = 1.35;
            }
          } else {
            roundPause = 1.1;
          }
        }
      }

      fx.step(dt);
      const sh = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, sh.x, sh.y);

      // Deep glowing magma lava pit
      const pit = ctx.createRadialGradient(cx, cy, arenaR * 0.5, cx, cy, 430);
      pit.addColorStop(0, '#140C10');
      pit.addColorStop(0.55, '#4A110C');
      pit.addColorStop(1, '#991B1B');
      ctx.fillStyle = pit;
      ctx.fillRect(0, 0, VW, VH);

      for (const em of embers) {
        ctx.fillStyle = `rgba(251,146,60,${0.35 + 0.4 * Math.sin(now * 0.008 + em.ph)})`;
        ctx.beginPath(); ctx.arc(em.x, em.y, em.s, 0, Math.PI * 2); ctx.fill();
      }

      // Elevated wooden/stone sumo ring shadow
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.beginPath(); ctx.arc(cx + 6, cy + 12, arenaR + 8, 0, Math.PI * 2); ctx.fill();

      // Sumo ring surface
      ctx.fillStyle = getSurfacePattern(ctx, 'sand') ?? '#C9A86A';
      ctx.beginPath(); ctx.arc(cx, cy, arenaR, 0, Math.PI * 2); ctx.fill();

      // Pulsing danger outer rim when shrinking
      const danger = Math.sin(now * 0.012) * 0.5 + 0.5;
      ctx.strokeStyle = arenaR < 155 ? `rgba(239,68,68,${0.65 + danger * 0.35})` : '#E5C17B';
      ctx.lineWidth = arenaR < 155 ? 10 : 8;
      ctx.stroke();

      ctx.strokeStyle = 'rgba(120,53,15,0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy, arenaR * 0.54, 0, Math.PI * 2); ctx.stroke();

      // Corner scoreboard pips (First to 3 wins)
      const renderBadge = (id: number, x: number, y: number, align: CanvasTextAlign, label: string) => {
        ctx.textAlign = align;
        ctx.font = '800 13px "Cairo", sans-serif';
        ctx.fillStyle = colors[id];
        const dots = '●'.repeat(wins[id]) + '○'.repeat(Math.max(0, targetWins - wins[id]));
        ctx.fillText(`${label}  ${dots}`, x, y);
      };
      if (playerCount === 2) {
        renderBadge(1, cx, 36, 'center', 'الأحمر (P)');
        renderBadge(0, cx, VH - 26, 'center', 'الأزرق (Q)');
      } else {
        renderBadge(0, 22, 36, 'left', mode === 'bots' ? 'أنت (اضغط)' : 'أزرق (Q)');
        renderBadge(1, VW - 22, 36, 'right', mode === 'bots' ? 'بوت 1' : 'أحمر (P)');
        renderBadge(2, 22, VH - 26, 'left', mode === 'bots' ? 'بوت 2' : 'أخضر (Z)');
        if (playerCount === 4) renderBadge(3, VW - 22, VH - 26, 'right', mode === 'bots' ? 'بوت 3' : 'ذهبي (M)');
      }

      // Armored Sumo bumper tokens with aiming chevron & cooldown glow
      for (const f of fighters) {
        if (!f.alive) continue;
        // Aim chevron arrow
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(f.aimA);
        ctx.fillStyle = f.cd <= 0 ? '#FEF08A' : 'rgba(255,255,255,0.28)';
        ctx.beginPath();
        ctx.moveTo(f.r + 13, 0);
        ctx.lineTo(f.r + 4, -6);
        ctx.lineTo(f.r + 4, 6);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // Outer metallic bumper ring
        ctx.fillStyle = 'rgba(0,0,0,0.42)';
        ctx.beginPath(); ctx.ellipse(f.x + 3, f.y + 6, f.r + 3, f.r + 1, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = f.cd <= 0 ? '#FEF08A' : '#334155';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r + 2, 0, Math.PI * 2); ctx.stroke();

        drawGlossySphere(ctx, f.x, f.y, f.r - 1, f.color, { rimColor: '#FFF4D6', shadowOffset: 0 });
        ctx.fillStyle = '#081117';
        ctx.font = '900 13px "Cairo", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(f.bot ? '🤖' : keysHint[f.id], f.x, f.y + 1);
      }

      fx.render(ctx);
      ctx.restore();
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKD);
      canvas.removeEventListener('pointerdown', onPD);
      window.removeEventListener('resize', onResize);
    };
  }, [resetSignal, mode, difficulty]);

  return (
    <div className="flex h-full w-full flex-col touch-none select-none">
      <div className="flex shrink-0 items-center justify-center border-b border-[#E5C17B]/12 bg-[#081219]/90 py-1.5">
        <div className="flex items-center gap-1 rounded-xl border border-[#E5C17B]/25 bg-[#0B161E] p-1">
          <button type="button" onClick={() => setMode('bots')} className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${mode === 'bots' ? 'bg-[#E5C17B] text-[#0B161E]' : 'text-[#F4EFE6]/70'}`}>ضد 3 بوت</button>
          {([2, 3, 4] as const).map((n) => (
            <button key={n} type="button" onClick={() => setMode(n)} className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${mode === n ? 'bg-[#E5C17B] text-[#0B161E]' : 'text-[#F4EFE6]/70'}`}>{n} لاعب</button>
          ))}
        </div>
      </div>
      <div className="relative min-h-0 w-full flex-1 overflow-hidden">
        <canvas ref={canvasRef} className="block h-full w-full touch-none" />
      </div>
    </div>
  );
};

// ================= 50. PARTY REFLEX SHOWDOWN (TABLETOP 3-MODE · 2–4 PLAYERS) =================
type ReflexChallenge = 'signal' | 'color' | 'math';
interface Stimulus {
  mode: ReflexChallenge;
  isValid: boolean;
  headline: string;
  sub: string;
  color: string;
  bg: string;
}

const COLOR_WORDS: Array<{ name: string; hex: string }> = [
  { name: 'أحمر', hex: '#EF4444' },
  { name: 'أزرق', hex: '#38BDF8' },
  { name: 'أخضر', hex: '#22C55E' },
  { name: 'أصفر', hex: '#FACC15' },
];

const PartyReflexGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const [playerCount, setPlayerCount] = useState<2 | 3 | 4>(4);
  const [tableFlip, setTableFlip] = useState(true);
  const [scores, setScores] = useState<number[]>([0, 0, 0, 0]);
  const [phase, setPhase] = useState<'wait' | 'live' | 'point'>('wait');
  const [stim, setStim] = useState<Stimulus>({
    mode: 'signal',
    isValid: false,
    headline: 'استعد...',
    sub: 'انتظر الإشارة الصحيحة',
    color: '#F4EFE6',
    bg: 'border-[#E5C17B]/30 bg-[#10202A]',
  });
  const [lastMs, setLastMs] = useState<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const liveAtRef = useRef<number>(0);
  const colors = ['#0EA5E9', '#E05A47', '#10B981', '#E5C17B'];
  const names = ['الأزرق', 'الأحمر', 'الأخضر', 'الذهبي'];

  const clearT = () => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const buildStimulus = (): Stimulus => {
    const roll = Math.random();
    const trapChance = difficulty === 'pro' ? 0.36 : 0.25;
    const isTrap = Math.random() < trapChance;
    if (roll < 0.42) {
      if (isTrap) {
        return {
          mode: 'signal',
          isValid: false,
          headline: 'فخ! لا تضغط!',
          sub: 'الإشارة الحمراء خصم نقطة',
          color: '#FCA5A5',
          bg: 'border-[#E05A47] bg-[#450A0A]',
        };
      }
      return {
        mode: 'signal',
        isValid: true,
        headline: 'اضغط الآن! ⚡',
        sub: 'أسرع ضغطة تحصد النقطة',
        color: '#ECFDF5',
        bg: 'border-[#34D399] bg-[#064E3B]',
      };
    }
    if (roll < 0.72) {
      const w = COLOR_WORDS[Math.floor(Math.random() * COLOR_WORDS.length)];
      const ink = isTrap ? COLOR_WORDS.filter((c) => c.name !== w.name)[Math.floor(Math.random() * 3)] : w;
      return {
        mode: 'color',
        isValid: !isTrap,
        headline: w.name,
        sub: isTrap ? 'هل يطابق اللون الكلمة؟' : 'تطابق تام! اضغط الآن!',
        color: ink.hex,
        bg: isTrap ? 'border-[#F59E0B]/60 bg-[#1B1A26]' : 'border-[#34D399] bg-[#0B2B26]',
      };
    }
    const a = 2 + Math.floor(Math.random() * 8);
    const b = 2 + Math.floor(Math.random() * 8);
    const ans = isTrap ? a + b + (Math.random() < 0.5 ? 1 : -1) : a + b;
    return {
      mode: 'math',
      isValid: !isTrap,
      headline: `${a} + ${b} = ${ans}`,
      sub: 'اضغط فقط إذا كانت المعادلة صحيحة!',
      color: '#FEF08A',
      bg: isTrap ? 'border-[#E05A47]/65 bg-[#1E1624]' : 'border-[#38BDF8] bg-[#0C2B3D]',
    };
  };

  const startRound = () => {
    clearT();
    setPhase('wait');
    setLastMs(null);
    setStim({
      mode: 'signal',
      isValid: false,
      headline: 'استعد...',
      sub: 'إشارة خضراء · تطابق لون · معادلة صحيحة',
      color: '#F4EFE6',
      bg: 'border-[#E5C17B]/30 bg-[#10202A]',
    });
    const wait = (1200 + Math.random() * 1900) / diffFactor(difficulty).speed;
    timerRef.current = window.setTimeout(() => {
      const next = buildStimulus();
      setStim(next);
      setPhase('live');
      liveAtRef.current = performance.now();
      if (next.isValid) {
        soundEngine.levelUp();
      } else {
        soundEngine.tick(false);
        timerRef.current = window.setTimeout(startRound, 1450);
      }
    }, wait);
  };

  useEffect(() => {
    setScores([0, 0, 0, 0]);
    onScoreChange(0);
    startRound();
    return clearT;
  }, [resetSignal, playerCount, difficulty]);

  const tapPlayer = (idx: number) => {
    if (phase === 'point') return;
    soundEngine.unlock();
    const next = [...scores];
    if (phase === 'live' && stim.isValid) {
      clearT();
      const ms = Math.max(40, Math.round(performance.now() - liveAtRef.current));
      setLastMs(ms);
      next[idx] += 1;
      setScores(next);
      setPhase('point');
      setStim({
        mode: stim.mode,
        isValid: false,
        headline: `نقطة لـ ${names[idx]}!`,
        sub: `سرعة رد الفعل: ${ms} مللي ثانية ⚡`,
        color: colors[idx],
        bg: 'border-[#E5C17B] bg-[#132634]',
      });
      soundEngine.catchBall(4, idx);
      onScoreChange(Math.max(...next));
      if (next[idx] >= 5) {
        onFinish({ won: true, score: next[idx], subtitle: `بطل السرعة: ${names[idx]} (${ms}ms) 🏆` });
      } else {
        timerRef.current = window.setTimeout(startRound, 1300);
      }
    } else {
      next[idx] = Math.max(0, next[idx] - 1);
      setScores(next);
      soundEngine.gameOver();
      setStim({
        mode: stim.mode,
        isValid: phase === 'live' ? stim.isValid : false,
        headline: `تسرّع ${names[idx]}! (-1)`,
        sub: 'انتظر الإشارة الصحيحة فقط',
        color: '#FCA5A5',
        bg: 'border-[#E05A47] bg-[#3B0D12]',
      });
    }
  };

  const topIds = playerCount === 2 ? [1] : [0, 1];
  const botIds = playerCount === 2 ? [0] : playerCount === 3 ? [2] : [2, 3];

  const renderPad = (idx: number, flipped: boolean) => (
    <button
      key={idx}
      type="button"
      onPointerDown={() => tapPlayer(idx)}
      className={`flex min-h-[96px] flex-1 flex-col items-center justify-center rounded-2xl border-2 bg-[#0D1E28] px-2 font-extrabold text-[#F4EFE6] shadow-lg transition-transform active:scale-95 ${
        flipped ? 'rotate-180' : ''
      }`}
      style={{ borderColor: colors[idx], boxShadow: `0 0 22px -10px ${colors[idx]}` }}
    >
      <span className="text-xs opacity-85">{names[idx]}</span>
      <span className="mt-0.5 text-3xl leading-none tabular-nums" style={{ color: colors[idx] }}>{scores[idx]}</span>
      <div className="mt-1.5 flex gap-1">
        {Array.from({ length: 5 }, (_, k) => (
          <span
            key={k}
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: k < scores[idx] ? colors[idx] : 'rgba(255,255,255,0.16)' }}
          />
        ))}
      </div>
    </button>
  );

  return (
    <div className="flex h-full w-full flex-col gap-2.5 overflow-hidden px-3 py-2.5 touch-none select-none">
      {/* Compact mode bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-center gap-2">
        <div className="flex items-center gap-1 rounded-xl border border-[#E5C17B]/25 bg-[#0B161E]/90 p-1">
          {([2, 3, 4] as const).map((n) => (
            <button key={n} type="button" onClick={() => setPlayerCount(n)} className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${playerCount === n ? 'bg-[#E5C17B] text-[#0B161E]' : 'text-[#F4EFE6]/70'}`}>{n} لاعبين</button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setTableFlip((v) => !v)}
          className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold ${
            tableFlip ? 'border-[#38BDF8]/50 bg-[#0C2B3D] text-[#7DD3FC]' : 'border-white/15 bg-[#0B161E] text-[#F4EFE6]/65'
          }`}
        >
          <RotateCw className="h-3.5 w-3.5" /> تدوير للطاولة
        </button>
      </div>

      {/* Top players pads (optionally rotated 180° for face-to-face play!) */}
      <div className="flex shrink-0 gap-2.5">{topIds.map((id) => renderPad(id, tableFlip))}</div>

      {/* Center Signal Arena */}
      <div className={`flex min-h-0 flex-1 flex-col items-center justify-center rounded-3xl border-2 px-4 text-center shadow-2xl transition-colors duration-150 ${stim.bg}`}>
        <div className="mb-2 inline-flex items-center gap-1.5 text-[11px] font-bold text-[#E5C17B]/90">
          {stim.mode === 'signal' ? <Zap className="h-3.5 w-3.5" /> : stim.mode === 'color' ? <Flame className="h-3.5 w-3.5" /> : <Shield className="h-3.5 w-3.5" />}
          <span>{stim.mode === 'signal' ? 'إشارة ضوئية' : stim.mode === 'color' ? 'تطابق اللون' : 'معادلة سريعة'}</span>
        </div>
        <div className="text-3xl font-extrabold sm:text-5xl" style={{ color: stim.color }}>
          {stim.headline}
        </div>
        <div className="mt-2 text-xs font-medium text-[#F4EFE6]/80">
          {stim.sub}
        </div>
        {lastMs !== null && (
          <div className="mt-2 text-xs font-extrabold text-[#FEF08A] tabular-nums">
            أسرع رد فعل: {lastMs} ms
          </div>
        )}
      </div>

      {/* Bottom players pads */}
      <div className="flex shrink-0 gap-2.5">{botIds.map((id) => renderPad(id, false))}</div>
    </div>
  );
};

export const MultiplayerArenaGames: React.FC<GameRuntimeProps> = (props) => {
  switch (props.game.engine) {
    case 'tankDuel': return <TankDuelGame {...props} />;
    case 'sumoArena': return <SumoArenaGame {...props} />;
    default: return <PartyReflexGame {...props} />;
  }
};
