import React, { useEffect, useRef, useState } from 'react';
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
  getStageMode,
  getSurfacePattern,
  shadeHex,
} from '../../game/realEngine';
import { getStageBlueprint, traceStageShapePath } from '../../game/stageBlueprints';
import { soundEngine } from '../../game/sound';
import { GameRuntimeProps } from '../../hub/types';

const VW = 540;
const VH = 820;

const SHIELD_THEMES = [
  { inner: '#A16236', mid: '#5C3415', outer: '#2D1708', rim: '#E5C17B', emblem: '#10B981', name: 'البلوط الملكي' },
  { inner: '#1E3A8A', mid: '#0F172A', outer: '#020617', rim: '#38BDF8', emblem: '#FACC15', name: 'اللازورد الكمي' },
  { inner: '#0F766E', mid: '#064E3B', outer: '#022C22', rim: '#34D399', emblem: '#FDE047', name: 'الزمرد الإمبراطوري' },
  { inner: '#991B1B', mid: '#450A0A', outer: '#1F0404', rim: '#FB923C', emblem: '#FEF08A', name: 'بركان الفولاذ' },
  { inner: '#6D28D9', mid: '#2E1065', outer: '#14052E', rim: '#C084FC', emblem: '#38BDF8', name: 'كريستال الجمشت' },
  { inner: '#B45309', mid: '#451A03', outer: '#1C0A00', rim: '#FDE047', emblem: '#F97316', name: 'الذهب الصحراوي' },
  { inner: '#0284C7', mid: '#0C4A6E', outer: '#041C2C', rim: '#BAE6FD', emblem: '#FFFFFF', name: 'الجليد القطبي' },
  { inner: '#334155', mid: '#0F172A', outer: '#020617', rim: '#94A3B8', emblem: '#F43F5E', name: 'التيتانيوم المدرّع' },
] as const;

// ================= #15 KNIFE THROW MASTER (100 UNIQUE MECHANICAL STAGES!) =================
const KnifeThrowMasterGame: React.FC<GameRuntimeProps> = ({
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
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const realStage = clampStage(rawLevel);
    const lv = effStage(realStage);
    const df = diffFactor(difficulty, realStage);
    const bp = getStageBlueprint(15, realStage);
    const stMode = getStageMode(realStage, 15);
    const theme = SHIELD_THEMES[(realStage - 1) % SHIELD_THEMES.length];

    let vp = fitViewport(canvas, VW, VH);
    const fx = new JuiceFX();
    const onResize = () => {
      vp = fitViewport(canvas, VW, VH);
    };
    window.addEventListener('resize', onResize);

    const baseCx = VW * 0.5;
    const baseCy = 278;
    let cx = baseCx;
    let cy = baseCy;
    const shieldR = stMode.isBoss ? 120 : 108 + ((realStage % 3) * 4);

    // Real riveted steel armor plates on armored & boss stages (hitting them deflects knives!)
    const armorArcs: Array<{ center: number; halfSpan: number }> = [];
    if (stMode.mode === 'armored') {
      const plates = 1 + (realStage % 2);
      for (let i = 0; i < plates; i++) {
        armorArcs.push({
          center: ((i + 0.5) / plates) * Math.PI * 2 + 0.65,
          halfSpan: 0.31,
        });
      }
    } else if (stMode.isBoss) {
      armorArcs.push({ center: 0.7, halfSpan: 0.28 });
      armorArcs.push({ center: 0.7 + Math.PI, halfSpan: 0.28 });
    }

    const normAngleInit = (a: number) => {
      let x = a % (Math.PI * 2);
      if (x < 0) x += Math.PI * 2;
      return x;
    };
    const angleDiffInit = (a: number, b: number) => {
      const d = Math.abs(normAngleInit(a) - normAngleInit(b));
      return Math.min(d, Math.PI * 2 - d);
    };

    const armorRad = armorArcs.reduce((sum, a) => sum + a.halfSpan * 2, 0);
    const freeRad = Math.max(2.5, Math.PI * 2 - armorRad);
    // Guarantee generous >= 0.30 rad slot per knife so every stage 1..100 (incl. Bosses) is 100% winnable!
    const maxTotalKnives = Math.floor(freeRad / 0.30);

    const desiredStuck = stMode.isBoss
      ? Math.min(4, 2 + Math.floor(realStage / 35))
      : Math.min(4, 1 + Math.floor((realStage - 1) / 3));
    const initRubies = 2 + (realStage % 3);

    const stuck: number[] = [];
    for (let attempt = 0; attempt < 160 && stuck.length < desiredStuck; attempt++) {
      const cand = normAngleInit(realStage * 0.43 + (attempt / 160) * Math.PI * 2 + (stuck.length * 1.17));
      const hitsArmor = armorArcs.some((arc) => angleDiffInit(cand, arc.center) < arc.halfSpan + 0.26);
      const hitsStuck = stuck.some((sa) => angleDiffInit(cand, sa) < 0.46);
      if (!hitsArmor && !hitsStuck) stuck.push(cand);
    }

    // Real escalating knife count capped by guaranteed safe open rim capacity
    const rawNeedKnives = Math.min(14, 8 + Math.floor((realStage - 1) * 0.4) + (stMode.isBoss ? 1 : 0));
    const needKnives = Math.max(6, Math.min(rawNeedKnives, maxTotalKnives - stuck.length));

    let rot = 0;
    let shatterTimer = 0;
    const baseSpeed = (1.65 + lv * 0.16) * df.speed * (realStage % 2 === 0 ? -1 : 1);
    let rotSpeed = baseSpeed;
    let reverseTimer = Math.max(1.5, 2.8 - lv * 0.08);
    let warnFlash = 0;
    let thrown: { x: number; y: number; vy: number; vx: number; bounced?: boolean; spin?: number } | null = null;

    const rubies: Array<{ a: number; hit: boolean }> = [];
    for (let attempt = 0; attempt < 120 && rubies.length < initRubies; attempt++) {
      const cand = normAngleInit(0.25 + realStage * 0.37 + attempt * 0.71);
      const hitsArmor = armorArcs.some((arc) => angleDiffInit(cand, arc.center) < arc.halfSpan + 0.22);
      const hitsStuck = stuck.some((sa) => angleDiffInit(cand, sa) < 0.34);
      const hitsRuby = rubies.some((rb) => angleDiffInit(cand, rb.a) < 0.65);
      if (!hitsArmor && !hitsStuck && !hitsRuby) rubies.push({ a: cand, hit: false });
    }
    const shards: Array<{ x: number; y: number; vx: number; vy: number; r: number; rot: number; c: string }> = [];

    let knivesLeft = needKnives;
    let score = 0;
    let ended = false;
    let shattered = false;
    let time = 0;
    let shieldScale = 1;

    const normAngle = (a: number) => {
      let x = a % (Math.PI * 2);
      if (x < 0) x += Math.PI * 2;
      return x;
    };
    const angleDiff = (a: number, b: number) => {
      const d = Math.abs(normAngle(a) - normAngle(b));
      return Math.min(d, Math.PI * 2 - d);
    };

    const throwKnife = () => {
      if (ended || thrown || knivesLeft <= 0 || shattered) return;
      soundEngine.unlock();
      thrown = { x: baseCx, y: VH - 140, vy: -1480, vx: 0 };
      soundEngine.bowRelease();
    };

    const onDown = (e: PointerEvent) => {
      e.preventDefault();
      throwKnife();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp') {
        e.preventDefault();
        throwKnife();
      }
    };
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);

    const drawKnife = (x: number, y: number, angle = 0) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      const blade = ctx.createLinearGradient(-7, 0, 7, 0);
      blade.addColorStop(0, '#94A3B8');
      blade.addColorStop(0.5, '#F8FAFC');
      blade.addColorStop(1, '#475569');
      ctx.fillStyle = blade;
      ctx.beginPath();
      ctx.moveTo(0, -48);
      ctx.lineTo(8, 2);
      ctx.lineTo(-8, 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = theme.rim;
      ctx.beginPath();
      ctx.roundRect(-14, 0, 28, 7, 3);
      ctx.fill();
      ctx.fillStyle = '#7C2D12';
      ctx.beginPath();
      ctx.roundRect(-5, 7, 10, 30, 4);
      ctx.fill();
      ctx.fillStyle = theme.rim;
      ctx.beginPath();
      ctx.arc(0, 39, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const surfaceKind =
      realStage % 5 === 0
        ? 'carbon'
        : realStage % 4 === 0
        ? 'lava'
        : realStage % 3 === 0
        ? 'slate'
        : 'marble';

    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.033, Math.max(0.001, (now - last) / 1000));
      last = now;
      time += dt;
      warnFlash = Math.max(0, warnFlash - dt * 2.2);

      if (!ended && !shattered) {
        // Real per-stage movement & spin mechanics!
        if (stMode.mode === 'bobbing' || stMode.isBoss) {
          const amp = stMode.isBoss ? 52 : 76;
          cx = baseCx + Math.sin(time * (1.25 + (realStage % 3) * 0.25)) * amp;
          cy = baseCy + Math.cos(time * 2.1) * 14;
        } else {
          cx = baseCx;
          cy = baseCy;
        }

        if (stMode.mode === 'pendulum') {
          const swingSpeed = 1.65 + lv * 0.1;
          rot = Math.sin(time * swingSpeed) * (Math.PI * 0.85);
          rotSpeed = Math.cos(time * swingSpeed) * swingSpeed;
        } else if (stMode.mode === 'surge') {
          const pulse = 0.35 + Math.abs(Math.sin(time * 1.4)) * 1.65;
          rot += baseSpeed * pulse * dt;
        } else if (stMode.mode === 'reverse' || stMode.isBoss) {
          reverseTimer -= dt;
          if (reverseTimer <= 0.45 && warnFlash <= 0.05) warnFlash = 1;
          if (reverseTimer <= 0) {
            reverseTimer = Math.max(1.3, 2.7 - lv * 0.08) + Math.random() * 0.7;
            rotSpeed = -rotSpeed * (0.9 + Math.random() * 0.25);
            const cap = (3.7 + lv * 0.18) * df.speed;
            rotSpeed = Math.max(-cap, Math.min(cap, rotSpeed));
          }
          rot += rotSpeed * dt;
        } else {
          rot += rotSpeed * dt;
        }

        if (thrown) {
          if (thrown.bounced) {
            thrown.x += thrown.vx * dt;
            thrown.y += thrown.vy * dt;
            thrown.vy += 900 * dt;
            thrown.spin = (thrown.spin ?? 0) + dt * 16;
            if (thrown.y > VH + 80) thrown = null;
          } else {
            thrown.y += thrown.vy * dt;
            const dx = thrown.x - cx;
            if (thrown.y <= cy + shieldR + 18) {
              if (Math.abs(dx) > shieldR + 8) {
                // Missed bobbing target completely!
                thrown = null;
                fx.text(baseCx, cy + shieldR + 30, 'أخطأت الهدف!', '#FCA5A5', 22);
                soundEngine.woodTap(0.6);
              } else {
                const hitOffset = Math.asin(Math.max(-0.92, Math.min(0.92, dx / Math.max(1, shieldR))));
                const impactA = normAngle(Math.PI * 0.5 - hitOffset - rot);

                // Check armored steel plate bounce!
                const hitArmor = armorArcs.some((arc) => angleDiff(arc.center, impactA) < arc.halfSpan);
                if (hitArmor) {
                  thrown.bounced = true;
                  thrown.vx = (dx >= 0 ? 1 : -1) * (240 + Math.random() * 140);
                  thrown.vy = 260;
                  thrown.spin = 0;
                  fx.kickShake(9);
                  fx.burst(thrown.x, cy + shieldR, '#38BDF8', 16, 260, 140);
                  fx.ring(thrown.x, cy + shieldR, 44, '#BAE6FD');
                  fx.text(thrown.x, cy + shieldR - 28, 'صدّ مدرّع!', '#BAE6FD', 22);
                  soundEngine.clink(1.3);
                } else {
                  // Check ruby hits
                  for (const rb of rubies) {
                    if (!rb.hit && angleDiff(rb.a, impactA) < 0.3) {
                      rb.hit = true;
                      const bonus = Math.round(90 * df.mult);
                      score += bonus;
                      fx.burst(thrown.x, cy + shieldR, '#EF4444', 16, 250, 120);
                      fx.text(thrown.x, cy + shieldR - 25, `ياقوتة! +${bonus}`, '#FCA5A5', 24);
                      soundEngine.pocketDrop();
                    }
                  }
                  // Check collision with stuck knives
                  const collided = stuck.some((sa) => angleDiff(sa, impactA) < 0.2);
                  if (collided) {
                    thrown = null;
                    ended = true;
                    fx.kickShake(14);
                    fx.burst(cx, cy + shieldR + 12, '#FDE047', 20, 280, 180);
                    soundEngine.gameOver();
                    onScoreRef.current(score);
                    onFinishRef.current({ won: false, score, subtitle: `اصطدمت السكين بأخرى · المرحلة ${realStage}` });
                  } else {
                    stuck.push(impactA);
                    thrown = null;
                    knivesLeft--;
                    shieldScale = 1.07;
                    const pts = Math.round(35 * df.mult);
                    score += pts;
                    onScoreRef.current(score);
                    fx.kickShake(4.5);
                    fx.burst(cx + dx, cy + shieldR, theme.rim, 10, 190, 110);
                    fx.ring(cx + dx, cy + shieldR, 42, theme.rim);
                    soundEngine.woodTap(1.08 + (needKnives - knivesLeft) * 0.03);

                    if (knivesLeft <= 0) {
                      shattered = true;
                      const clearBonus = Math.round((stMode.isBoss ? 360 : 200) * df.mult);
                      score += clearBonus;
                      onScoreRef.current(score);
                      fx.kickShake(16);
                      soundEngine.levelUp();
                      for (let i = 0; i < 16; i++) {
                        const a = (i / 16) * Math.PI * 2;
                        shards.push({
                          x: cx + Math.cos(a) * 45,
                          y: cy + Math.sin(a) * 45,
                          vx: Math.cos(a) * (190 + Math.random() * 220),
                          vy: Math.sin(a) * (190 + Math.random() * 220) - 100,
                          r: 20 + Math.random() * 20,
                          rot: a,
                          c: i % 2 === 0 ? theme.inner : theme.rim,
                        });
                      }
                      shatterTimer = window.setTimeout(() => {
                        if (!ended) {
                          ended = true;
                          onFinishRef.current({ won: true, score, subtitle: `حطّمت ${theme.name} (م${realStage})!` });
                        }
                      }, 480);
                    }
                  }
                }
              }
            }
          }
        }
      }

      shieldScale += (1 - shieldScale) * Math.min(1, dt * 14);
      for (const sh of shards) {
        sh.vy += 650 * dt;
        sh.x += sh.vx * dt;
        sh.y += sh.vy * dt;
        sh.rot += dt * 6;
      }

      fx.step(dt);
      const shk = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shk.x, shk.y);

      ctx.fillStyle = getSurfacePattern(ctx, surfaceKind) ?? bp.palette.bgMid;
      ctx.fillRect(0, 0, VW, VH);
      const bg = ctx.createRadialGradient(cx, cy, 40, cx, cy, 480);
      bg.addColorStop(0, `${theme.rim}26`);
      bg.addColorStop(1, 'rgba(4,9,16,0.84)');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, VW, VH);

      // HUD with active gameplay rule pill
      ctx.fillStyle = 'rgba(8,17,26,0.86)';
      ctx.beginPath();
      ctx.roundRect(24, 20, VW - 48, 52, 14);
      ctx.fill();
      ctx.strokeStyle = `${theme.rim}66`;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = theme.rim;
      ctx.font = '800 15.5px "Cairo", sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(`م${realStage} · ${stMode.icon} ${stMode.label}`, VW - 40, 46);
      ctx.fillStyle = '#F4EFE6';
      ctx.textAlign = 'left';
      ctx.fillText(`السكاكين: ${knivesLeft}/${needKnives}`, 40, 46);

      // Telegraph flash ring right before direction reversal!
      if (warnFlash > 0.05 && !shattered) {
        ctx.save();
        ctx.strokeStyle = `rgba(250,204,21,${warnFlash * 0.78})`;
        ctx.lineWidth = 6 * warnFlash;
        ctx.beginPath();
        ctx.arc(cx, cy, shieldR + 24 + (1 - warnFlash) * 26, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (!shattered) {
        // Stuck knives rotating with shield
        for (const sa of stuck) {
          const wa = sa + rot;
          drawKnife(cx + Math.cos(wa) * (shieldR + 28), cy + Math.sin(wa) * (shieldR + 28), wa - Math.PI * 0.5);
        }
        // Rubies embedded on rim
        for (const rb of rubies) {
          if (rb.hit) continue;
          const wa = rb.a + rot;
          const rx = cx + Math.cos(wa) * (shieldR + 12);
          const ry = cy + Math.sin(wa) * (shieldR + 12);
          drawBloomOrb(ctx, rx, ry, 24, '#EF4444', 0.45);
          drawGlossySphere(ctx, rx, ry, 13, '#EF4444', { rimColor: '#FDE047' });
        }

        // Sculpted stage-unique shield wheel (changes shape, material, emblem & armor per stage!)
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(shieldScale, shieldScale);
        ctx.rotate(rot);
        drawBloomOrb(ctx, 0, 0, shieldR * 1.4, theme.rim, 0.2);

        const bodyGrad = ctx.createRadialGradient(-20, -25, 10, 0, 0, shieldR);
        bodyGrad.addColorStop(0, theme.inner);
        bodyGrad.addColorStop(0.72, theme.mid);
        bodyGrad.addColorStop(1, theme.outer);
        ctx.fillStyle = bodyGrad;
        traceStageShapePath(ctx, 0, 0, shieldR, bp.entityShape, 0);
        ctx.fill();
        ctx.strokeStyle = theme.rim;
        ctx.lineWidth = stMode.isBoss ? 12 : 9;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.4)';
        ctx.lineWidth = 2;
        traceStageShapePath(ctx, 0, 0, shieldR * 0.72, bp.entityShape, 0);
        ctx.stroke();

        // Unique spoke count emblem per stage (3..8 spokes)
        const spokes = 3 + (realStage % 6);
        ctx.fillStyle = theme.emblem;
        for (let i = 0; i < spokes; i++) {
          ctx.save();
          ctx.rotate((i * Math.PI * 2) / spokes);
          ctx.beginPath();
          ctx.moveTo(0, -16);
          ctx.lineTo(11, -shieldR * 0.46);
          ctx.lineTo(0, -shieldR * 0.64);
          ctx.lineTo(-11, -shieldR * 0.46);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        ctx.fillStyle = shadeHex(theme.rim, -10);
        ctx.beginPath();
        ctx.arc(0, 0, stMode.isBoss ? 25 : 21, 0, Math.PI * 2);
        ctx.fill();
        if (stMode.isBoss) {
          ctx.fillStyle = '#0A1428';
          ctx.font = '800 18px "Cairo", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('👑', 0, 1);
        }

        // Riveted armored steel deflecting arcs (real hazard plates!)
        for (const arc of armorArcs) {
          ctx.save();
          ctx.strokeStyle = '#E2E8F0';
          ctx.lineWidth = 14;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(0, 0, shieldR + 7, arc.center - arc.halfSpan, arc.center + arc.halfSpan);
          ctx.stroke();
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(0, 0, shieldR + 7, arc.center - arc.halfSpan + 0.04, arc.center + arc.halfSpan - 0.04);
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      } else {
        for (const sh of shards) {
          ctx.save();
          ctx.translate(sh.x, sh.y);
          ctx.rotate(sh.rot);
          ctx.fillStyle = sh.c;
          ctx.beginPath();
          ctx.roundRect(-sh.r * 0.6, -sh.r * 0.4, sh.r * 1.2, sh.r * 0.8, 5);
          ctx.fill();
          ctx.restore();
        }
      }

      // Active thrown knife
      if (thrown) {
        drawBloomOrb(ctx, thrown.x, thrown.y, 26, theme.rim, 0.3);
        drawKnife(thrown.x, thrown.y, thrown.bounced ? (thrown.spin ?? 0) : 0);
      } else if (knivesLeft > 0 && !ended && !shattered) {
        drawKnife(baseCx, VH - 135 + Math.sin(time * 5) * 4, 0);
      }

      // Left knife magazine dots
      for (let i = 0; i < needKnives; i++) {
        ctx.fillStyle = i < knivesLeft ? theme.rim : 'rgba(255,255,255,0.16)';
        ctx.beginPath();
        ctx.roundRect(42, VH - 76 - i * Math.min(18, 250 / needKnives), 22, 7, 3.5);
        ctx.fill();
      }

      ctx.fillStyle = 'rgba(244,239,230,0.78)';
      ctx.font = '700 13.5px "Cairo", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        stMode.mode === 'armored' || stMode.isBoss
          ? 'تجنّب السكاكين المغروسة وصفائح الحديد اللامعة!'
          : stMode.mode === 'bobbing'
          ? 'راقب حركة الدرع وأطلق في التوقيت الصحيح!'
          : 'انقر الشاشة أو المسافة لرمي السكين في المكان الفارغ',
        baseCx,
        VH - 32
      );

      drawSpotlightVignette(ctx, VW, VH, 0.22);
      fx.render(ctx);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      if (shatterTimer) clearTimeout(shatterTimer);
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#07111A]" />;
};

// ================= #49 CROWN GRAB PARTY (2–4P SAME-SCREEN BATTLE) =================
const P_COLORS = ['#38BDF8', '#EF4444', '#10B981', '#F59E0B'];
const P_NAMES = ['الأزرق', 'الأحمر', 'الأخضر', 'الذهبي'];

const CrownGrabPartyGame: React.FC<GameRuntimeProps> = ({
  resetSignal,
  difficulty,
  level: rawLevel = 1,
  onScoreChange,
  onFinish,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [humanCount, setHumanCount] = useState<1 | 2 | 3 | 4>(1);
  const dashRef = useRef<(idx: number) => void>(() => {});
  const onScoreRef = useRef(onScoreChange);
  const onFinishRef = useRef(onFinish);
  onScoreRef.current = onScoreChange;
  onFinishRef.current = onFinish;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const realStage = clampStage(rawLevel);
    const lv = effStage(realStage);
    const df = diffFactor(difficulty, realStage);

    let vp = fitViewport(canvas, VW, VH);
    const fx = new JuiceFX();
    const onResize = () => {
      vp = fitViewport(canvas, VW, VH);
    };
    window.addEventListener('resize', onResize);

    const bounds = { left: 32, right: VW - 32, top: 88, bottom: VH - 88 };
    const cx = VW * 0.5;
    const cy = (bounds.top + bounds.bottom) * 0.5;
    const targetHold = Math.min(20, 12 + Math.floor(lv * 0.7));

    const players = Array.from({ length: 4 }, (_, i) => ({
      id: i,
      x: cx + (i % 2 === 0 ? -130 : 130),
      y: cy + (i < 2 ? -170 : 170),
      vx: 0,
      vy: 0,
      r: 24,
      hold: 0,
      stun: 0,
      dashCd: 0,
      ang: 0,
      isBot: i >= humanCount,
    }));
    const pillars = [
      { x: cx - 120, y: cy, r: 28 },
      { x: cx + 120, y: cy, r: 28 },
    ];
    let crown = { x: cx, y: cy, vx: 0, vy: 0, holder: -1, dropCd: 0 };
    let ended = false;
    let time = 0;
    let dragTarget: { x: number; y: number } | null = null;

    const dash = (idx: number) => {
      if (ended) return;
      const p = players[idx];
      if (!p || p.dashCd > 0 || p.stun > 0) return;
      p.dashCd = 0.75;
      let tx = crown.x;
      let ty = crown.y;
      if (crown.holder === idx) {
        // Run away from nearest foe
        let nearest = players[0];
        let bestD = Infinity;
        for (const o of players) {
          if (o.id === idx) continue;
          const d = Math.hypot(o.x - p.x, o.y - p.y);
          if (d < bestD) { bestD = d; nearest = o; }
        }
        tx = p.x + (p.x - nearest.x);
        ty = p.y + (p.y - nearest.y);
      }
      const dx = tx - p.x;
      const dy = ty - p.y;
      const d = Math.hypot(dx, dy) || 1;
      p.vx = (dx / d) * 560;
      p.vy = (dy / d) * 560;
      fx.ring(p.x, p.y, 44, P_COLORS[idx]);
      soundEngine.kickThud(0.5);
    };
    dashRef.current = dash;

    const toArena = (x: number, y: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: (x - r.left - vp.ox) / vp.scale, y: (y - r.top - vp.oy) / vp.scale };
    };
    const onDown = (e: PointerEvent) => {
      soundEngine.unlock();
      dragTarget = toArena(e.clientX, e.clientY);
    };
    const onMove = (e: PointerEvent) => {
      if (dragTarget) dragTarget = toArena(e.clientX, e.clientY);
    };
    const onUp = () => { dragTarget = null; };
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.033, Math.max(0.001, (now - last) / 1000));
      last = now;
      time += dt;

      if (!ended) {
        if (crown.dropCd > 0) crown.dropCd -= dt;
        if (crown.holder >= 0) {
          const h = players[crown.holder];
          h.hold += dt;
          crown.x = h.x;
          crown.y = h.y - 26;
          onScoreRef.current(Math.round(players[0].hold * 100));
          if (h.hold >= targetHold) {
            ended = true;
            const p1Won = h.id === 0;
            soundEngine.levelUp();
            onFinishRef.current({
              won: p1Won,
              score: Math.round(players[0].hold * 100 + (p1Won ? 500 : 0)),
              subtitle: `فاز اللاعب ${P_NAMES[h.id]} بالتاج الملكي · المرحلة ${realStage}`,
            });
          }
        } else {
          crown.x += crown.vx * dt;
          crown.y += crown.vy * dt;
          crown.vx *= Math.pow(0.18, dt);
          crown.vy *= Math.pow(0.18, dt);
          crown.x = Math.max(bounds.left + 20, Math.min(bounds.right - 20, crown.x));
          crown.y = Math.max(bounds.top + 20, Math.min(bounds.bottom - 20, crown.y));
        }

        for (const p of players) {
          p.dashCd = Math.max(0, p.dashCd - dt);
          p.stun = Math.max(0, p.stun - dt);

          if (p.stun <= 0) {
            if (p.id === 0 && dragTarget) {
              const dx = dragTarget.x - p.x;
              const dy = dragTarget.y - p.y;
              const d = Math.hypot(dx, dy);
              if (d > 8) {
                p.vx += (dx / d) * 980 * dt;
                p.vy += (dy / d) * 980 * dt;
              }
            } else if (p.isBot) {
              let gx = crown.x;
              let gy = crown.y;
              if (crown.holder === p.id) {
                gx = cx + Math.cos(time * 1.4 + p.id) * 185;
                gy = cy + Math.sin(time * 1.1 + p.id) * 230;
              }
              const dx = gx - p.x;
              const dy = gy - p.y;
              const d = Math.hypot(dx, dy) || 1;
              const botAccel = (680 + lv * 22) * df.ai;
              p.vx += (dx / d) * botAccel * dt;
              p.vy += (dy / d) * botAccel * dt;
              if (d < 130 && crown.holder !== p.id && p.dashCd <= 0 && Math.random() < 0.04) dash(p.id);
            }
          }

          p.vx *= Math.pow(0.08, dt);
          p.vy *= Math.pow(0.08, dt);
          p.x += p.vx * dt;
          p.y += p.vy * dt;

          // Anti-stick wall bounce
          if (p.x < bounds.left + p.r) { p.x = bounds.left + p.r; p.vx = Math.abs(p.vx) * 0.7 + 30; }
          if (p.x > bounds.right - p.r) { p.x = bounds.right - p.r; p.vx = -Math.abs(p.vx) * 0.7 - 30; }
          if (p.y < bounds.top + p.r) { p.y = bounds.top + p.r; p.vy = Math.abs(p.vy) * 0.7 + 30; }
          if (p.y > bounds.bottom - p.r) { p.y = bounds.bottom - p.r; p.vy = -Math.abs(p.vy) * 0.7 - 30; }

          // Pillar collisions
          for (const pl of pillars) {
            const dx = p.x - pl.x;
            const dy = p.y - pl.y;
            const d = Math.hypot(dx, dy) || 1;
            const minD = p.r + pl.r;
            if (d < minD) {
              const nx = dx / d, ny = dy / d;
              p.x = pl.x + nx * minD;
              p.y = pl.y + ny * minD;
              p.vx += nx * 160;
              p.vy += ny * 160;
            }
          }

          // Crown pickup
          if (crown.holder === -1 && crown.dropCd <= 0 && Math.hypot(p.x - crown.x, p.y - crown.y) < p.r + 22) {
            crown.holder = p.id;
            fx.burst(p.x, p.y, '#FDE047', 12, 200, 80);
            soundEngine.pocketDrop();
          }
        }

        // Player-player bump & crown steal
        for (let i = 0; i < 4; i++) {
          for (let j = i + 1; j < 4; j++) {
            const a = players[i];
            const b = players[j];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const d = Math.hypot(dx, dy) || 1;
            const minD = a.r + b.r;
            if (d < minD) {
              const nx = dx / d, ny = dy / d;
              const overlap = (minD - d) * 0.5;
              a.x -= nx * overlap; a.y -= ny * overlap;
              b.x += nx * overlap; b.y += ny * overlap;
              a.vx -= nx * 240; a.vy -= ny * 240;
              b.vx += nx * 240; b.vy += ny * 240;
              if (crown.holder === a.id && b.stun <= 0) {
                crown.holder = b.id; a.stun = 0.55; crown.dropCd = 0.35;
                fx.ring(b.x, b.y, 48, '#FDE047'); fx.kickShake(6); soundEngine.clink(0.7);
              } else if (crown.holder === b.id && a.stun <= 0) {
                crown.holder = a.id; b.stun = 0.55; crown.dropCd = 0.35;
                fx.ring(a.x, a.y, 48, '#FDE047'); fx.kickShake(6); soundEngine.clink(0.7);
              }
            }
          }
        }
      }

      fx.step(dt);
      const shk = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shk.x, shk.y);

      ctx.fillStyle = getSurfacePattern(ctx, 'marble') ?? '#152230';
      ctx.fillRect(0, 0, VW, VH);

      // Court boundary
      ctx.strokeStyle = '#E5C17B';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.roundRect(bounds.left, bounds.top, bounds.right - bounds.left, bounds.bottom - bounds.top, 26);
      ctx.stroke();

      // Scoreboard top bar
      for (let i = 0; i < 4; i++) {
        const bx = 30 + i * 122;
        ctx.fillStyle = 'rgba(8,17,26,0.85)';
        ctx.beginPath();
        ctx.roundRect(bx, 18, 114, 52, 12);
        ctx.fill();
        ctx.strokeStyle = crown.holder === i ? '#FDE047' : P_COLORS[i];
        ctx.lineWidth = crown.holder === i ? 3 : 1.5;
        ctx.stroke();
        ctx.fillStyle = P_COLORS[i];
        ctx.font = '800 12px "Cairo", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(P_NAMES[i], bx + 57, 36);
        ctx.fillStyle = '#F4EFE6';
        ctx.font = '800 15px "Cairo", sans-serif';
        ctx.fillText(`${players[i].hold.toFixed(1)}/${targetHold}ث`, bx + 57, 56);
      }

      // Bumper pillars
      for (const pl of pillars) {
        drawGlossySphere(ctx, pl.x, pl.y, pl.r, '#475569', { rimColor: '#E5C17B' });
      }

      // Players
      for (const p of players) {
        if (crown.holder === p.id) {
          drawBloomOrb(ctx, p.x, p.y, 48 + Math.sin(time * 8) * 5, '#FDE047', 0.45);
        }
        drawGlossySphere(ctx, p.x, p.y, p.r, P_COLORS[p.id], {
          rimColor: p.stun > 0 ? '#FFFFFF' : crown.holder === p.id ? '#FDE047' : 'rgba(255,255,255,0.45)',
          number: String(p.id + 1),
        });
      }

      // Golden Crown
      ctx.save();
      ctx.translate(crown.x, crown.y);
      drawBloomOrb(ctx, 0, 0, 26, '#FDE047', 0.55);
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-16, 8);
      ctx.lineTo(-14, -10);
      ctx.lineTo(-5, -1);
      ctx.lineTo(0, -14);
      ctx.lineTo(5, -1);
      ctx.lineTo(14, -10);
      ctx.lineTo(16, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = 'rgba(244,239,230,0.72)';
      ctx.font = '700 13px "Cairo", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`المرحلة ${realStage} · اسحب لتحريك اللاعب 1 · اضغط أزرار الاندفاع لخطف التاج`, cx, VH - 28);

      drawSpotlightVignette(ctx, VW, VH, 0.24);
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
  }, [resetSignal, difficulty, rawLevel, humanCount]);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#07111A]">
      <div className="flex shrink-0 items-center justify-center gap-1.5 border-b border-[#E5C17B]/15 bg-[#081219] px-2 py-1.5">
        {([1, 2, 3, 4] as const).map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setHumanCount(n)}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold ${
              humanCount === n ? 'bg-[#E5C17B] text-[#0B161E]' : 'bg-[#12222D] text-[#F4EFE6]/75'
            }`}
          >
            {n === 1 ? '1 ضد 3 بوت' : `${n} لاعبين`}
          </button>
        ))}
      </div>
      <div className="relative min-h-0 flex-1">
        <canvas ref={canvasRef} className="block h-full w-full touch-none" />
      </div>
      <div className="grid shrink-0 grid-cols-4 gap-1.5 border-t border-[#E5C17B]/15 bg-[#081219] p-1.5">
        {P_NAMES.map((nm, i) => (
          <button
            key={i}
            type="button"
            onPointerDown={() => dashRef.current(i)}
            className="min-h-[38px] rounded-xl text-[11px] font-extrabold text-[#081117] active:scale-95"
            style={{ backgroundColor: P_COLORS[i] }}
          >
            اندفاع {nm}
          </button>
        ))}
      </div>
    </div>
  );
};

// ================= #51 DIAMOND DRILL (SUBTERRANEAN DIGGER) =================
const DiamondDrillGame: React.FC<GameRuntimeProps> = ({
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
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const realStage = clampStage(rawLevel);
    const lv = effStage(realStage);
    const df = diffFactor(difficulty, realStage);

    let vp = fitViewport(canvas, VW, VH);
    const fx = new JuiceFX();
    const onResize = () => {
      vp = fitViewport(canvas, VW, VH);
    };
    window.addEventListener('resize', onResize);

    let px = VW * 0.5;
    let tx = px;
    const py = 240;
    let depth = 0;
    const goalDepth = Math.min(2400, 900 + Math.round(lv * 145));
    let fuel = 100;
    let hp = 5;
    let score = 0;
    let ended = false;
    let time = 0;
    let spawnT = 0.25;

    const trail: Array<{ x: number; y: number }> = [];
    const items: Array<{ x: number; y: number; r: number; kind: 'diamond' | 'gold' | 'fuel' | 'rock' | 'lava' }> = [];

    const toArena = (x: number, y: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: (x - r.left - vp.ox) / vp.scale, y: (y - r.top - vp.oy) / vp.scale };
    };
    const steer = (e: PointerEvent) => {
      tx = Math.max(54, Math.min(VW - 54, toArena(e.clientX, e.clientY).x));
    };
    const onDown = (e: PointerEvent) => {
      soundEngine.unlock();
      steer(e);
    };
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', steer);

    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.033, Math.max(0.001, (now - last) / 1000));
      last = now;
      time += dt;

      const digSpeed = (225 + lv * 18) * df.speed;

      if (!ended) {
        px += (tx - px) * Math.min(1, dt * 11);
        depth += digSpeed * dt * 0.42;
        fuel -= dt * (4.2 + lv * 0.22);
        trail.push({ x: px, y: py - 12 });
        if (trail.length > 42) trail.shift();
        for (const t of trail) t.y -= digSpeed * dt;

        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = Math.max(0.28, 0.56 - lv * 0.025);
          const r = Math.random();
          const kind =
            r < 0.24 ? 'diamond' :
            r < 0.46 ? 'gold' :
            r < 0.62 ? 'fuel' :
            r < 0.84 ? 'rock' : 'lava';
          items.push({
            x: 56 + Math.random() * (VW - 112),
            y: VH + 40,
            r: kind === 'rock' || kind === 'lava' ? 28 : 20,
            kind,
          });
        }

        for (let i = items.length - 1; i >= 0; i--) {
          const it = items[i];
          it.y -= digSpeed * dt;
          if (Math.hypot(it.x - px, it.y - py) < it.r + 24) {
            if (it.kind === 'diamond') {
              const g = Math.round(90 * df.mult);
              score += g;
              fx.burst(it.x, it.y, '#38BDF8', 12, 220, 80);
              fx.text(it.x, it.y, `+${g}`, '#7DD3FC', 22);
              soundEngine.pocketDrop();
            } else if (it.kind === 'gold') {
              const g = Math.round(45 * df.mult);
              score += g;
              fx.burst(it.x, it.y, '#FACC15', 8, 170, 80);
              soundEngine.clink(0.5);
            } else if (it.kind === 'fuel') {
              fuel = Math.min(100, fuel + 28);
              fx.burst(it.x, it.y, '#10B981', 10, 180, 60);
              fx.text(it.x, it.y, 'وقود +', '#6EE7B7', 20);
              soundEngine.tile(3);
            } else {
              hp--;
              fx.kickShake(12);
              fx.burst(it.x, it.y, '#EF4444', 14, 260, 120);
              soundEngine.explosion(0.75);
              if (hp <= 0) {
                ended = true;
                soundEngine.gameOver();
                onScoreRef.current(score);
                onFinishRef.current({ won: false, score, subtitle: `تحطم الحفار عند عمق ${Math.round(depth)}م` });
              }
            }
            items.splice(i, 1);
            onScoreRef.current(score);
            continue;
          }
          if (it.y < -60) items.splice(i, 1);
        }

        if (fuel <= 0 && !ended) {
          ended = true;
          soundEngine.gameOver();
          onFinishRef.current({ won: false, score, subtitle: `نفد الوقود عند عمق ${Math.round(depth)}م` });
        } else if (depth >= goalDepth && !ended) {
          ended = true;
          score += Math.round(260 * df.mult);
          onScoreRef.current(score);
          soundEngine.levelUp();
          onFinishRef.current({ won: true, score, subtitle: `بلغت عمق ${goalDepth}م · المرحلة ${realStage}!` });
        }
      }

      fx.step(dt);
      const shk = fx.shakeOffset();
      drawArenaFrame(ctx, vp, VW, VH, shk.x, shk.y);

      // Layered underground strata gradient based on progress
      const prog = Math.min(1, depth / goalDepth);
      const bg = ctx.createLinearGradient(0, 0, 0, VH);
      if (prog < 0.4) {
        bg.addColorStop(0, '#3D2516');
        bg.addColorStop(1, '#1F130D');
      } else if (prog < 0.78) {
        bg.addColorStop(0, '#231636');
        bg.addColorStop(1, '#100B1C');
      } else {
        bg.addColorStop(0, '#3B110B');
        bg.addColorStop(1, '#1B0604');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, VW, VH);

      // Subtle strata scroll lines
      ctx.strokeStyle = 'rgba(255,230,190,0.06)';
      ctx.lineWidth = 3;
      const off = (depth * 4) % 90;
      for (let y = -off; y < VH + 90; y += 90) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(VW * 0.3, y + 18, VW * 0.7, y - 18, VW, y);
        ctx.stroke();
      }

      // Carved tunnel trail
      ctx.fillStyle = 'rgba(4,6,10,0.68)';
      for (const t of trail) {
        ctx.beginPath();
        ctx.arc(t.x, t.y, 30, 0, Math.PI * 2);
        ctx.fill();
      }

      // Underground items
      for (const it of items) {
        if (it.kind === 'diamond') {
          drawBloomOrb(ctx, it.x, it.y, 32, '#38BDF8', 0.45);
          ctx.fillStyle = '#38BDF8';
          ctx.beginPath();
          ctx.moveTo(it.x, it.y - 18);
          ctx.lineTo(it.x + 16, it.y);
          ctx.lineTo(it.x, it.y + 18);
          ctx.lineTo(it.x - 16, it.y);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#E0F2FE';
          ctx.lineWidth = 2;
          ctx.stroke();
        } else if (it.kind === 'gold') {
          drawGlossySphere(ctx, it.x, it.y, 16, '#FACC15', { rimColor: '#FEF9C3' });
        } else if (it.kind === 'fuel') {
          ctx.fillStyle = '#10B981';
          ctx.beginPath();
          ctx.roundRect(it.x - 14, it.y - 18, 28, 36, 7);
          ctx.fill();
          ctx.fillStyle = '#ECFDF5';
          ctx.font = '800 16px "Cairo", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('⚡', it.x, it.y);
        } else if (it.kind === 'rock') {
          drawGlossySphere(ctx, it.x, it.y, it.r, '#475569', { rimColor: '#94A3B8' });
        } else {
          drawBloomOrb(ctx, it.x, it.y, 40, '#F97316', 0.55);
          drawGlossySphere(ctx, it.x, it.y, it.r, '#DC2626', { rimColor: '#FDE047' });
        }
      }

      // Golden plasma drill rig
      ctx.save();
      ctx.translate(px, py);
      drawBloomOrb(ctx, 0, 18, 36, '#F59E0B', 0.35);
      // Chassis
      ctx.fillStyle = '#E5C17B';
      ctx.beginPath();
      ctx.roundRect(-22, -26, 44, 34, 10);
      ctx.fill();
      ctx.fillStyle = '#0EA5E9';
      ctx.beginPath();
      ctx.roundRect(-14, -18, 28, 16, 6);
      ctx.fill();
      // Spinning auger cone
      ctx.fillStyle = '#CBD5E1';
      ctx.beginPath();
      ctx.moveTo(-20, 8);
      ctx.lineTo(20, 8);
      ctx.lineTo(0, 44);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3;
      const stripe = (time * 30) % 10;
      for (let sy = 10 + stripe; sy < 38; sy += 10) {
        const hw = ((44 - sy) / 36) * 20;
        ctx.beginPath();
        ctx.moveTo(-hw, sy);
        ctx.lineTo(hw, sy + 4);
        ctx.stroke();
      }
      ctx.restore();

      // HUD
      ctx.fillStyle = 'rgba(8,17,26,0.85)';
      ctx.beginPath();
      ctx.roundRect(22, 18, VW - 44, 58, 14);
      ctx.fill();
      ctx.strokeStyle = 'rgba(229,193,123,0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#E5C17B';
      ctx.font = '800 15px "Cairo", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`العمق: ${Math.round(depth)} / ${goalDepth}م`, VW - 36, 38);
      ctx.fillStyle = '#FCA5A5';
      ctx.textAlign = 'left';
      ctx.fillText(`الدرع: ${'♥'.repeat(Math.max(0, hp))}`, 36, 38);

      // Fuel bar
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.beginPath();
      ctx.roundRect(36, 54, VW - 72, 10, 5);
      ctx.fill();
      ctx.fillStyle = fuel > 35 ? '#10B981' : '#EF4444';
      ctx.beginPath();
      ctx.roundRect(36, 54, ((VW - 72) * Math.max(0, fuel)) / 100, 10, 5);
      ctx.fill();

      ctx.fillStyle = 'rgba(244,239,230,0.72)';
      ctx.font = '700 13px "Cairo", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`المرحلة ${realStage} · اسحب لتوجيه الحفار الماسي نحو الكنوز`, VW * 0.5, VH - 24);

      drawSpotlightVignette(ctx, VW, VH, 0.25);
      fx.render(ctx);
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', steer);
    };
  }, [resetSignal, difficulty, rawLevel]);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none bg-[#1B100A]" />;
};

export const ReplacedThreePack: React.FC<GameRuntimeProps> = (props) => {
  switch (props.game.engine) {
    case 'knifeThrowMaster':
      return <KnifeThrowMasterGame {...props} />;
    case 'diamondDrill':
    default:
      return <DiamondDrillGame {...props} />;
  }
};
