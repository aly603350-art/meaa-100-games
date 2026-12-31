import React, { useEffect, useRef } from 'react';
import { StageBlueprint, StageObstacleModel, traceStageShapePath } from '../game/stageBlueprints';

interface StageAtmosphereLayerProps {
  blueprint: StageBlueprint;
}

// Draw a distinct 3D-shaded peripheral architectural prop matching the stage's unique model kit
function drawEdgeModel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  model: StageObstacleModel,
  accent: string,
  secondary: string,
  t: number,
  flip: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flip, 1);

  if (model === 'pillars') {
    ctx.fillStyle = `${accent}26`;
    ctx.strokeStyle = `${accent}99`;
    ctx.lineWidth = 1.4;
    ctx.fillRect(-size * 0.28, -size * 0.9, size * 0.56, size * 1.8);
    ctx.strokeRect(-size * 0.28, -size * 0.9, size * 0.56, size * 1.8);
    ctx.fillStyle = `${secondary}77`;
    ctx.fillRect(-size * 0.42, -size * 0.95, size * 0.84, size * 0.22);
    ctx.fillRect(-size * 0.42, size * 0.73, size * 0.84, size * 0.22);
  } else if (model === 'spikes') {
    ctx.fillStyle = `${accent}30`;
    ctx.strokeStyle = `${accent}AA`;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-size * 0.48, -size * 0.65);
    ctx.lineTo(size * 0.52, 0);
    ctx.lineTo(-size * 0.48, size * 0.65);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-size * 0.48, 0);
    ctx.lineTo(size * 0.52, 0);
    ctx.stroke();
  } else if (model === 'arches') {
    ctx.strokeStyle = `${accent}99`;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(-size * 0.35, 0, size * 0.68, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();
    ctx.strokeStyle = `${secondary}66`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(-size * 0.35, 0, size * 0.42, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();
  } else if (model === 'gears') {
    ctx.rotate(t * 0.85 * flip);
    ctx.fillStyle = `${accent}24`;
    ctx.strokeStyle = `${accent}9E`;
    ctx.lineWidth = 1.3;
    traceStageShapePath(ctx, 0, 0, size * 0.62, 'gear', 0);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = `${secondary}88`;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (model === 'crystals') {
    ctx.fillStyle = `${secondary}32`;
    ctx.strokeStyle = `${accent}BB`;
    ctx.lineWidth = 1.3;
    traceStageShapePath(ctx, 0, 0, size * 0.68, 'crystal', Math.sin(t + flip) * 0.08);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.68);
    ctx.lineTo(0, size * 0.68);
    ctx.stroke();
  } else if (model === 'barriers') {
    ctx.fillStyle = `${accent}2B`;
    ctx.strokeStyle = `${accent}99`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-size * 0.42, -size * 0.72, size * 0.84, size * 1.44, 4);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = `${secondary}88`;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(-size * 0.35, i * size * 0.34 - 4);
      ctx.lineTo(size * 0.35, i * size * 0.34 + 4);
      ctx.stroke();
    }
  } else if (model === 'turrets') {
    ctx.fillStyle = `${accent}26`;
    ctx.strokeStyle = `${accent}AA`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(-size * 0.1, 0, size * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.rotate(Math.sin(t * 1.1) * 0.35);
    ctx.fillStyle = `${secondary}88`;
    ctx.fillRect(0, -size * 0.12, size * 0.62, size * 0.24);
  } else if (model === 'runes') {
    ctx.strokeStyle = `${accent}AA`;
    ctx.lineWidth = 1.5;
    traceStageShapePath(ctx, 0, 0, size * 0.58, 'hex', 0);
    ctx.stroke();
    ctx.strokeStyle = `${secondary}99`;
    traceStageShapePath(ctx, 0, 0, size * 0.36, 'diamond', Math.sin(t) * 0.3);
    ctx.stroke();
  } else if (model === 'totems') {
    ctx.fillStyle = `${accent}28`;
    ctx.strokeStyle = `${accent}99`;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.roundRect(-size * 0.36, -size * 0.82, size * 0.72, size * 1.64, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = `${secondary}AA`;
    ctx.beginPath();
    ctx.arc(0, -size * 0.36, size * 0.14, 0, Math.PI * 2);
    ctx.arc(0, size * 0.12, size * 0.16, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // pyramids
    ctx.fillStyle = `${accent}2C`;
    ctx.strokeStyle = `${accent}AA`;
    ctx.lineWidth = 1.4;
    traceStageShapePath(ctx, 0, 0, size * 0.66, 'triangle', 0);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = `${secondary}77`;
    traceStageShapePath(ctx, 0, size * 0.08, size * 0.36, 'triangle', 0);
    ctx.stroke();
  }

  ctx.restore();
}

// Lightweight 60 FPS pointer-events-none weather, lighting, unique stage models, interactive tap ripples/sparks & hazard overlay
// Gives every stage 1..100 across ALL 57 games unmistakable models, interactivity & escalating danger!
export const StageAtmosphereLayer: React.FC<StageAtmosphereLayerProps> = ({ blueprint }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const atm = blueprint.atmosphere;

    let w = 1;
    let h = 1;
    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      w = Math.max(1, rect.width);
      h = Math.max(1, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    const ptr = { x: w * 0.5, y: h * 0.48, active: false };
    const ripples: Array<{ x: number; y: number; r: number; life: number }> = [];
    const tapSparks: Array<{ x: number; y: number; vx: number; vy: number; life: number; color: string }> = [];
    const onPtrMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      ptr.x = e.clientX - rect.left;
      ptr.y = e.clientY - rect.top;
      ptr.active = true;
    };
    const onPtrDown = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const rx = e.clientX - rect.left;
      const ry = e.clientY - rect.top;
      ptr.x = rx;
      ptr.y = ry;
      ptr.active = true;
      ripples.push({ x: rx, y: ry, r: 8, life: 0.46 });
      if (ripples.length > 12) ripples.shift();
      for (let k = 0; k < 6; k++) {
        const a = (Math.PI * 2 * k) / 6 + Math.random() * 0.5;
        const sp = 55 + Math.random() * 95;
        tapSparks.push({
          x: rx,
          y: ry,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: 0.36 + Math.random() * 0.16,
          color: k % 2 === 0 ? blueprint.palette.accent : '#FEF08A',
        });
      }
      if (tapSparks.length > 48) tapSparks.splice(0, tapSparks.length - 48);
    };
    window.addEventListener('pointermove', onPtrMove);
    window.addEventListener('pointerdown', onPtrDown);

    const count =
      atm === 'rain' ? 32 :
      atm === 'snow' ? 28 :
      atm === 'embers' ? 24 :
      atm === 'sandstorm' ? 26 :
      atm === 'sakura' ? 20 :
      atm === 'golden' ? 24 :
      atm === 'boss' ? 18 :
      atm === 'electric' ? 14 : 0;

    const parts = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 40,
      vy: 40 + Math.random() * 140,
      r: 1.5 + Math.random() * 3.5,
      phase: i * 0.9,
    }));

    let raf = 0;
    let last = performance.now();
    let t = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      ctx.clearRect(0, 0, w, h);

      // Unique per-stage ambient rim tint & subtle diagonal light beam
      const topRim = ctx.createLinearGradient(0, 0, 0, Math.min(82, h * 0.16));
      topRim.addColorStop(0, `${blueprint.palette.accent}38`);
      topRim.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = topRim;
      ctx.fillRect(0, 0, w, Math.min(82, h * 0.16));

      const botRim = ctx.createLinearGradient(0, h, 0, h - Math.min(72, h * 0.14));
      botRim.addColorStop(0, `${blueprint.palette.secondary}2C`);
      botRim.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = botRim;
      ctx.fillRect(0, h - Math.min(72, h * 0.14), w, Math.min(72, h * 0.14));

      // Subtle drifting stage-colored diagonal light beams (unique angle per stage!)
      const beamCount = 2 + (blueprint.chapter % 2);
      ctx.save();
      for (let i = 0; i < beamCount; i++) {
        const bx = w * (0.15 + ((i * 0.37 + blueprint.level * 0.07) % 0.72));
        const sway = Math.sin(t * 0.45 + i * 2.1) * 28;
        const bw = 34 + (blueprint.patternId % 3) * 14;
        const bg = ctx.createLinearGradient(bx + sway, 0, bx - 60 + sway, h * 0.65);
        bg.addColorStop(0, `${i % 2 === 0 ? blueprint.palette.accent : blueprint.palette.secondary}14`);
        bg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.moveTo(bx + sway - bw * 0.5, 0);
        ctx.lineTo(bx + sway + bw * 0.5, 0);
        ctx.lineTo(bx + sway + bw * 1.3 - 55, h * 0.65);
        ctx.lineTo(bx + sway - bw * 0.8 - 55, h * 0.65);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Unique outer architectural frame band (non-intrusive glowing border unique per stage!)
      ctx.save();
      ctx.strokeStyle = `${blueprint.palette.accent}66`;
      ctx.lineWidth = blueprint.isBoss ? 4 : 2.5;
      if (blueprint.frameStyle === 'cyber' || blueprint.frameStyle === 'notched') {
        ctx.setLineDash([28, 12, 8, 12]);
      } else if (blueprint.frameStyle === 'tribal' || blueprint.frameStyle === 'fortress') {
        ctx.setLineDash([16, 8]);
      }
      ctx.strokeRect(3, 3, w - 6, h - 6);
      ctx.restore();

      // Unique architectural edge models (never block center playfield!)
      const propPairs = Math.min(5, 2 + Math.ceil(blueprint.complexityLevel * 0.7));
      const propSize = Math.min(34, Math.max(18, w * 0.044));
      for (let i = 0; i < propPairs; i++) {
        const py = h * ((i + 1) / (propPairs + 1));
        ctx.globalAlpha = 0.82;
        drawEdgeModel(ctx, propSize * 0.58, py, propSize, blueprint.obstacleModel, blueprint.palette.accent, blueprint.palette.secondary, t + i * 0.6, 1);
        drawEdgeModel(ctx, w - propSize * 0.58, py, propSize, blueprint.obstacleModel, blueprint.palette.accent, blueprint.palette.secondary, t + i * 0.6, -1);
      }

      // Sculpted center-top & center-bottom stage emblem crests (unmistakably changes shape per stage!)
      const crestR = Math.min(18, Math.max(12, w * 0.025));
      for (const [cx, cy, dir] of [[w * 0.5, crestR * 0.9 + 2, 1], [w * 0.5, h - crestR * 0.9 - 2, -1]]) {
        ctx.save();
        ctx.globalAlpha = 0.76;
        ctx.fillStyle = `${blueprint.palette.bgTop}CC`;
        ctx.strokeStyle = blueprint.isBoss ? blueprint.palette.hazard : blueprint.palette.accent;
        ctx.lineWidth = 2;
        traceStageShapePath(ctx, cx, cy, crestR * 1.15, blueprint.entityShape, dir * Math.sin(t * 0.8) * 0.25);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = blueprint.palette.secondary;
        traceStageShapePath(ctx, cx, cy, crestR * 0.45, blueprint.entityShape, t * 0.65 * dir);
        ctx.fill();
        ctx.restore();
      }

      // Subtle floating translucent shape glyphs along side margins matching blueprint.entityShape
      ctx.globalAlpha = 0.24;
      const sideGlyphs = 4;
      for (let i = 0; i < sideGlyphs; i++) {
        const side = i % 2 === 0 ? w * 0.095 : w * 0.905;
        const gy = ((h * (i + 0.5)) / sideGlyphs + t * 14 * (i % 2 === 0 ? 1 : -1) + h * 2) % h;
        ctx.save();
        ctx.strokeStyle = i % 2 === 0 ? blueprint.palette.accent : blueprint.palette.secondary;
        ctx.lineWidth = 1.6;
        traceStageShapePath(ctx, side, gy, 10 + (i % 3) * 4, blueprint.entityShape, t * 0.55 + i);
        ctx.stroke();
        ctx.restore();
      }

      // Corner floating stage entity relics matching blueprint.entityShape
      ctx.globalAlpha = 0.78;
      const relicR = Math.min(16, Math.max(10, w * 0.022));
      for (const [cx, cy, dir] of [
        [relicR + 10, relicR + 10, 1],
        [w - relicR - 10, relicR + 10, -1],
        [relicR + 10, h - relicR - 10, -1],
        [w - relicR - 10, h - relicR - 10, 1],
      ]) {
        ctx.save();
        ctx.fillStyle = `${blueprint.palette.accent}36`;
        ctx.strokeStyle = blueprint.palette.accent;
        ctx.lineWidth = 1.8;
        traceStageShapePath(ctx, cx, cy, relicR, blueprint.entityShape, t * 0.7 * dir);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = blueprint.palette.secondary;
        ctx.beginPath();
        ctx.arc(cx, cy, relicR * 0.28, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Progressive hazard edge pulse (subtle warning nodes scaling with hazardCount 0..7)
      if (blueprint.hazardCount > 0) {
        const pulse = 0.3 + 0.4 * (0.5 + 0.5 * Math.sin(t * (2.2 + blueprint.complexityLevel * 0.5)));
        const hCount = Math.min(7, blueprint.hazardCount);
        ctx.globalAlpha = pulse;
        ctx.fillStyle = blueprint.palette.hazard;
        for (let i = 0; i < hCount; i++) {
          const hx = w * ((i + 0.5) / hCount);
          if (Math.abs(hx - w * 0.5) < crestR * 2.2) continue;
          traceStageShapePath(ctx, hx, 8, 4.4, blueprint.entityShape, t * 1.4 + i);
          ctx.fill();
          traceStageShapePath(ctx, hx, h - 8, 4.4, blueprint.entityShape, -t * 1.4 + i);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;

      if (atm === 'spotlight') {
        const sx = ptr.active ? ptr.x : w * 0.5 + Math.sin(t * 0.9) * (w * 0.22);
        const sy = ptr.active ? ptr.y : h * 0.45 + Math.cos(t * 0.7) * (h * 0.16);
        const rInner = Math.min(w, h) * 0.22;
        const rOuter = Math.min(w, h) * 0.52;
        const g = ctx.createRadialGradient(sx, sy, rInner, sx, sy, rOuter);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(0.65, 'rgba(2,8,18,0.34)');
        g.addColorStop(1, 'rgba(2,6,14,0.68)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      } else if (atm === 'rain') {
        ctx.strokeStyle = 'rgba(125,211,252,0.42)';
        ctx.lineWidth = 1.5;
        for (const p of parts) {
          p.y += (320 + p.vy) * dt;
          p.x += (blueprint.wind * 90 - 45) * dt;
          if (p.y > h + 20) { p.y = -20; p.x = Math.random() * (w + 100); }
          if (p.x < -30) p.x = w + 10;
          if (p.x > w + 30) p.x = -10;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - 6, p.y + 18);
          ctx.stroke();
        }
      } else if (atm === 'snow') {
        ctx.fillStyle = 'rgba(240,249,255,0.7)';
        for (const p of parts) {
          p.y += (42 + p.vy * 0.35) * dt;
          p.x += (Math.sin(t + p.phase) * 28 + blueprint.wind * 30) * dt;
          if (p.y > h + 10) { p.y = -10; p.x = Math.random() * w; }
          if (p.x < -10) p.x = w + 10;
          if (p.x > w + 10) p.x = -10;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 0.85, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (atm === 'embers' || atm === 'boss') {
        const edgeAlpha = atm === 'boss' ? 0.16 + 0.08 * Math.sin(t * 4) : 0.11;
        const eg = ctx.createLinearGradient(0, h, 0, h * 0.58);
        eg.addColorStop(0, `rgba(239,68,68,${edgeAlpha})`);
        eg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = eg;
        ctx.fillRect(0, h * 0.58, w, h * 0.42);
        for (const p of parts) {
          p.y -= (55 + p.vy * 0.5) * dt;
          p.x += Math.sin(t * 2 + p.phase) * 26 * dt;
          if (p.y < -10) { p.y = h + 10; p.x = Math.random() * w; }
          ctx.fillStyle = atm === 'boss' ? 'rgba(252,165,165,0.72)' : 'rgba(251,146,60,0.75)';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 0.72, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (atm === 'sandstorm') {
        ctx.strokeStyle = 'rgba(251,191,36,0.28)';
        ctx.lineWidth = 2;
        for (const p of parts) {
          p.x += (190 + p.vy * 0.8) * dt;
          p.y += Math.sin(t * 1.5 + p.phase) * 22 * dt;
          if (p.x > w + 40) { p.x = -40; p.y = Math.random() * h; }
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + 26 + p.r * 4, p.y);
          ctx.stroke();
        }
      } else if (atm === 'sakura') {
        ctx.fillStyle = 'rgba(244,114,182,0.68)';
        for (const p of parts) {
          p.y += (38 + p.vy * 0.25) * dt;
          p.x += Math.sin(t * 1.4 + p.phase) * 40 * dt + 22 * dt;
          if (p.y > h + 12) { p.y = -12; p.x = Math.random() * w; }
          if (p.x > w + 12) p.x = -12;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(t + p.phase);
          ctx.beginPath();
          ctx.ellipse(0, 0, p.r * 1.4, p.r * 0.75, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      } else if (atm === 'golden') {
        for (const p of parts) {
          p.y -= (32 + p.vy * 0.22) * dt;
          if (p.y < -10) { p.y = h + 10; p.x = Math.random() * w; }
          const tw = 0.4 + 0.6 * Math.sin(t * 5 + p.phase);
          ctx.fillStyle = `rgba(253,224,71,${tw * 0.75})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 0.7, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (atm === 'electric') {
        const flash = Math.sin(t * 1.9) > 0.96 ? 0.16 : 0;
        if (flash > 0) {
          ctx.fillStyle = `rgba(56,189,248,${flash})`;
          ctx.fillRect(0, 0, w, h);
        }
        ctx.strokeStyle = 'rgba(34,211,238,0.45)';
        ctx.lineWidth = 2;
        for (const p of parts) {
          p.y += 220 * dt;
          if (p.y > h + 20) { p.y = -20; p.x = Math.random() * w; }
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + Math.sin(t * 20 + p.phase) * 8, p.y + 18);
          ctx.stroke();
        }
      }

      // Interactive tactile tap ripple rings + spark particles matching stage shape & palette
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.life -= dt;
        if (rp.life <= 0) {
          ripples.splice(i, 1);
          continue;
        }
        rp.r += 130 * dt;
        const alpha = (rp.life / 0.46) * 0.62;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = i % 2 === 0 ? blueprint.palette.accent : blueprint.palette.secondary;
        ctx.lineWidth = 2.4 * (rp.life / 0.46) + 0.8;
        traceStageShapePath(ctx, rp.x, rp.y, rp.r * 0.58, blueprint.entityShape, t * 1.6);
        ctx.stroke();
        ctx.restore();
      }
      for (let i = tapSparks.length - 1; i >= 0; i--) {
        const sp = tapSparks[i];
        sp.life -= dt;
        if (sp.life <= 0) {
          tapSparks.splice(i, 1);
          continue;
        }
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vy += 90 * dt;
        ctx.save();
        ctx.globalAlpha = Math.max(0, sp.life * 2.2);
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 2.2 + sp.life * 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('pointermove', onPtrMove);
      window.removeEventListener('pointerdown', onPtrDown);
    };
  }, [
    blueprint.seed,
    blueprint.atmosphere,
    blueprint.wind,
    blueprint.palette.accent,
    blueprint.palette.secondary,
    blueprint.palette.hazard,
    blueprint.obstacleModel,
    blueprint.entityShape,
    blueprint.complexityLevel,
    blueprint.hazardCount,
  ]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-10 h-full w-full touch-none"
    />
  );
};
