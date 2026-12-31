import * as THREE from 'three';
import { StageBlueprint, StageEntityShape, StageObstacleModel } from '../game/stageBlueprints';
import { ProceduralTextureSet } from './proceduralTextures';

// Dispose only per-stage geometries & materials (shared ProceduralTextureSet is disposed once on unmount)
export function disposeGroup(group: THREE.Object3D): void {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
      obj.geometry?.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material?.dispose();
      }
    }
  });
}

function createStarShape(outerR: number, innerR: number, points: number): THREE.Shape {
  const shape = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / points - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

function createGearShape(outerR: number, innerR: number, teeth: number): THREE.Shape {
  const shape = new THREE.Shape();
  for (let i = 0; i < teeth * 2; i++) {
    const a0 = (i * Math.PI) / teeth;
    const a1 = ((i + 0.62) * Math.PI) / teeth;
    const r = i % 2 === 0 ? outerR : innerR;
    const x0 = Math.cos(a0) * r;
    const y0 = Math.sin(a0) * r;
    const x1 = Math.cos(a1) * r;
    const y1 = Math.sin(a1) * r;
    if (i === 0) shape.moveTo(x0, y0);
    else shape.lineTo(x0, y0);
    shape.lineTo(x1, y1);
  }
  shape.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, innerR * 0.44, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  return shape;
}

function createShieldShape(w: number, h: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, h * 0.56);
  s.lineTo(w * 0.5, h * 0.35);
  s.lineTo(w * 0.43, -h * 0.14);
  s.quadraticCurveTo(w * 0.2, -h * 0.44, 0, -h * 0.58);
  s.quadraticCurveTo(-w * 0.2, -h * 0.44, -w * 0.43, -h * 0.14);
  s.lineTo(-w * 0.5, h * 0.35);
  s.closePath();
  return s;
}

function createPolygonShape(radius: number, sides: number): THREE.Shape {
  const s = new THREE.Shape();
  for (let i = 0; i < sides; i++) {
    const a = (i * Math.PI * 2) / sides - Math.PI / 2;
    const x = Math.cos(a) * radius;
    const y = Math.sin(a) * radius;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  return s;
}

function buildCoreGeometry(shape: StageEntityShape): THREE.BufferGeometry {
  let geo: THREE.BufferGeometry;
  switch (shape) {
    case 'hex': {
      geo = new THREE.ExtrudeGeometry(createPolygonShape(0.86, 6), {
        depth: 0.36,
        bevelEnabled: true,
        bevelThickness: 0.13,
        bevelSize: 0.09,
        bevelSegments: 4,
      });
      geo.center();
      break;
    }
    case 'octa':
      geo = new THREE.OctahedronGeometry(0.95, 0);
      break;
    case 'diamond': {
      const pts = [
        new THREE.Vector2(0.01, -1.0),
        new THREE.Vector2(0.48, -0.38),
        new THREE.Vector2(0.86, 0.16),
        new THREE.Vector2(0.6, 0.56),
        new THREE.Vector2(0.01, 0.64),
      ];
      geo = new THREE.LatheGeometry(pts, 10);
      break;
    }
    case 'star': {
      geo = new THREE.ExtrudeGeometry(createStarShape(0.96, 0.44, 5), {
        depth: 0.28,
        bevelEnabled: true,
        bevelThickness: 0.12,
        bevelSize: 0.08,
        bevelSegments: 3,
      });
      geo.center();
      break;
    }
    case 'shield': {
      geo = new THREE.ExtrudeGeometry(createShieldShape(1.56, 1.72), {
        depth: 0.26,
        bevelEnabled: true,
        bevelThickness: 0.13,
        bevelSize: 0.08,
        bevelSegments: 4,
      });
      geo.center();
      break;
    }
    case 'crystal': {
      const pts = [
        new THREE.Vector2(0.01, -1.06),
        new THREE.Vector2(0.56, -0.32),
        new THREE.Vector2(0.62, 0.18),
        new THREE.Vector2(0.46, 0.54),
        new THREE.Vector2(0.01, 1.06),
      ];
      geo = new THREE.LatheGeometry(pts, 7);
      break;
    }
    case 'gear': {
      geo = new THREE.ExtrudeGeometry(createGearShape(0.94, 0.68, 10), {
        depth: 0.30,
        bevelEnabled: true,
        bevelThickness: 0.08,
        bevelSize: 0.05,
        bevelSegments: 3,
      });
      geo.center();
      break;
    }
    case 'triangle': {
      geo = new THREE.ConeGeometry(0.94, 1.66, 4);
      geo.rotateY(Math.PI / 4);
      break;
    }
    case 'prism':
      geo = new THREE.DodecahedronGeometry(0.86, 0);
      break;
    case 'circle':
    default: {
      const pts = [
        new THREE.Vector2(0.01, -0.78),
        new THREE.Vector2(0.48, -0.64),
        new THREE.Vector2(0.76, -0.26),
        new THREE.Vector2(0.8, 0.12),
        new THREE.Vector2(0.52, 0.6),
        new THREE.Vector2(0.01, 0.78),
      ];
      geo = new THREE.LatheGeometry(pts, 36);
      break;
    }
  }
  geo.computeVertexNormals();
  return geo;
}

function buildObstacleProp(
  model: StageObstacleModel,
  accentMat: THREE.Material,
  marbleMat: THREE.Material,
  glowMat: THREE.Material,
  isSoftwareGl: boolean
): THREE.Group {
  const g = new THREE.Group();
  const markShadow = (mesh: THREE.Mesh) => {
    mesh.castShadow = !isSoftwareGl;
    mesh.receiveShadow = !isSoftwareGl;
    return mesh;
  };

  switch (model) {
    case 'pillars': {
      const base = markShadow(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.36), accentMat));
      base.position.y = 0.05;
      const shaft = markShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.145, 0.84, 12), marbleMat));
      shaft.position.y = 0.46;
      const ring = markShadow(new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.02, 8, 18), glowMat));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.76;
      const cap = markShadow(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.34), accentMat));
      cap.position.y = 0.9;
      g.add(base, shaft, ring, cap);
      break;
    }
    case 'spikes': {
      const collar = markShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.14, 8), marbleMat));
      collar.position.y = 0.07;
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.022, 8, 16), glowMat);
      band.rotation.x = Math.PI / 2;
      band.position.y = 0.14;
      const cone = markShadow(new THREE.Mesh(new THREE.ConeGeometry(0.155, 0.9, 6), accentMat));
      cone.position.y = 0.56;
      g.add(collar, band, cone);
      break;
    }
    case 'arches': {
      const legL = markShadow(new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.38, 0.13), marbleMat));
      legL.position.set(-0.32, 0.19, 0);
      const legR = markShadow(legL.clone());
      legR.position.x = 0.32;
      const arc = markShadow(new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.072, 12, 24, Math.PI), accentMat));
      arc.position.y = 0.38;
      const keystone = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), glowMat);
      keystone.position.y = 0.72;
      g.add(legL, legR, arc, keystone);
      break;
    }
    case 'gears': {
      const axle = markShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 0.44, 10), marbleMat));
      axle.position.y = 0.22;
      const wheel = markShadow(
        new THREE.Mesh(
          new THREE.ExtrudeGeometry(createGearShape(0.29, 0.21, 8), {
            depth: 0.09,
            bevelEnabled: true,
            bevelThickness: 0.015,
            bevelSize: 0.012,
            bevelSegments: 2,
          }),
          accentMat
        )
      );
      wheel.geometry.center();
      wheel.position.y = 0.46;
      const hub = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), glowMat);
      hub.position.y = 0.46;
      g.add(axle, wheel, hub);
      break;
    }
    case 'crystals': {
      const ped = markShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.24, 0.16, 6), marbleMat));
      ped.position.y = 0.08;
      const shard = markShadow(new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), accentMat));
      shard.scale.set(0.75, 2.0, 0.75);
      shard.position.y = 0.48;
      const sideShard = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), glowMat);
      sideShard.scale.set(0.65, 1.5, 0.65);
      sideShard.position.set(0.16, 0.28, 0.06);
      sideShard.rotation.z = -0.35;
      g.add(ped, shard, sideShard);
      break;
    }
    case 'turrets': {
      const base = markShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.24, 0.12, 10), accentMat));
      base.position.y = 0.06;
      const body = markShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.44, 12), marbleMat));
      body.position.y = 0.34;
      const dome = markShadow(new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), accentMat));
      dome.position.y = 0.56;
      const barrel = markShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.048, 0.4, 10), accentMat));
      barrel.rotation.z = Math.PI / 2;
      barrel.position.set(0.22, 0.58, 0);
      const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 8), glowMat);
      muzzle.position.set(0.42, 0.58, 0);
      g.add(base, body, dome, barrel, muzzle);
      break;
    }
    case 'barriers': {
      const plate = markShadow(new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.56, 0.15), marbleMat));
      plate.position.y = 0.28;
      const cap = markShadow(new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.08, 0.2), accentMat));
      cap.position.y = 0.58;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.075, 0.18), glowMat);
      stripe.position.y = 0.4;
      g.add(plate, stripe, cap);
      break;
    }
    case 'runes': {
      const plinth = markShadow(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.22), accentMat));
      plinth.position.y = 0.04;
      const slab = markShadow(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.72, 0.12), marbleMat));
      slab.position.y = 0.42;
      const glyph = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), glowMat);
      glyph.position.set(0, 0.52, 0.09);
      g.add(plinth, slab, glyph);
      break;
    }
    case 'totems': {
      const b1 = markShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.23, 0.34, 8), marbleMat));
      b1.position.y = 0.17;
      const b2 = markShadow(new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.24, 0.29), accentMat));
      b2.position.y = 0.45;
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), glowMat);
      eye.position.set(0, 0.45, 0.15);
      const b3 = markShadow(new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.28, 8), marbleMat));
      b3.position.y = 0.71;
      g.add(b1, b2, eye, b3);
      break;
    }
    case 'pyramids':
    default: {
      const plinth = markShadow(new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.1, 0.48), marbleMat));
      plinth.position.y = 0.05;
      const pyr = markShadow(new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.68, 4), accentMat));
      pyr.rotation.y = Math.PI / 4;
      pyr.position.y = 0.44;
      const apex = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), glowMat);
      apex.position.y = 0.84;
      g.add(plinth, pyr, apex);
      break;
    }
  }
  return g;
}

export interface StageRigRefs {
  root: THREE.Group;
  heroPivot: THREE.Group;
  ringA: THREE.Group;
  ringB: THREE.Group;
  orbiters: THREE.Group;
  energyCone: THREE.Mesh;
  runeDisc: THREE.Mesh;
  coreHeart: THREE.Mesh;
  beaconLight: THREE.PointLight;
}

// Assemble a high-realism, multi-part PBR+ 3D monument unique to every (gameId, stage 1..100)
export function buildStageMonument(
  bp: StageBlueprint,
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean
): StageRigRefs {
  const root = new THREE.Group();

  const accentColor = new THREE.Color(bp.palette.accent);
  const secondaryColor = new THREE.Color(bp.palette.secondary);
  const surfaceColor = new THREE.Color(bp.palette.surface);
  const hazardColor = new THREE.Color(bp.palette.hazard);
  const isGem = bp.entityShape === 'crystal' || bp.entityShape === 'diamond' || bp.entityShape === 'prism';
  const glowTint = bp.isBoss ? hazardColor : secondaryColor;

  // 1. Primary Hero Material — Optical Iridescent Crystal OR Anisotropic Engraved Relic Metal
  const primaryMat = isGem
    ? new THREE.MeshPhysicalMaterial({
        color: accentColor,
        metalness: 0.08,
        roughness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        ior: 1.92,
        iridescence: 0.72,
        iridescenceIOR: 1.45,
        transmission: isSoftwareGl ? 0 : 0.76,
        transparent: true,
        opacity: isSoftwareGl ? 0.78 : 1.0,
        thickness: 1.15,
        attenuationColor: accentColor,
        attenuationDistance: 1.4,
        envMapIntensity: 1.45,
      })
    : new THREE.MeshPhysicalMaterial({
        color: accentColor,
        metalness: 0.92,
        roughness: 0.34,
        roughnessMap: textures.relicRoughness,
        normalMap: textures.relicNormal,
        normalScale: new THREE.Vector2(0.55, 0.55),
        clearcoat: 0.88,
        clearcoatRoughness: 0.09,
        anisotropy: isSoftwareGl ? 0 : 0.7,
        emissive: accentColor,
        emissiveIntensity: bp.isBoss ? 0.24 : 0.1,
        envMapIntensity: 1.35,
      });

  // 2. Brushed Secondary Alloy Material
  const secondaryMat = new THREE.MeshPhysicalMaterial({
    color: secondaryColor,
    metalness: 0.88,
    roughness: 0.36,
    roughnessMap: textures.metalRoughness,
    normalMap: textures.metalNormal,
    normalScale: new THREE.Vector2(0.35, 0.35),
    clearcoat: 0.45,
    clearcoatRoughness: 0.2,
    envMapIntensity: 1.25,
  });

  // 3. Carved Veined Marble Architectural Stone (matte contrast against brushed metals)
  const marbleMat = new THREE.MeshStandardMaterial({
    color: surfaceColor.clone().multiplyScalar(1.18),
    map: textures.marbleColor,
    normalMap: textures.marbleNormal,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughnessMap: textures.marbleRoughness,
    roughness: 0.85,
    metalness: 0.14,
  });

  // 4. Mirror-Polished Bezel Trim
  const rimMetalMat = new THREE.MeshPhysicalMaterial({
    color: bp.isBoss ? hazardColor : accentColor,
    metalness: 0.96,
    roughness: 0.18,
    roughnessMap: textures.metalRoughness,
    normalMap: textures.metalNormal,
    normalScale: new THREE.Vector2(0.22, 0.22),
    clearcoat: 0.95,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.5,
  });

  // 5. High-Luminance Emissive Core (pushes past bloom threshold for cinematic glow on GPUs!)
  const coreGlowMat = new THREE.MeshStandardMaterial({
    color: glowTint,
    metalness: 0.1,
    roughness: 0.12,
    emissive: glowTint,
    emissiveIntensity: isSoftwareGl ? 1.0 : bp.isBoss ? 1.95 : 1.55,
    toneMapped: false,
  });

  // --- 6 Distinct Grounded Architectural Pedestal Styles (bottom flush at y=0) ---
  const pedVariant = (bp.level * 5 + bp.gameId * 7) % 6;
  const segs =
    pedVariant === 0 ? 36 :
    pedVariant === 1 ? 6 :
    pedVariant === 2 ? 8 :
    pedVariant === 3 ? 4 :
    pedVariant === 4 ? 5 : 12;

  const baseTopR = pedVariant === 4 ? 1.88 : 2.08;
  const baseH = pedVariant === 4 ? 0.34 : 0.2;
  const lowerPlinth = new THREE.Mesh(new THREE.CylinderGeometry(baseTopR, 2.32, baseH, segs), marbleMat);
  lowerPlinth.position.y = baseH * 0.5;
  lowerPlinth.receiveShadow = !isSoftwareGl;

  const bezelRing = new THREE.Mesh(new THREE.TorusGeometry(baseTopR - 0.01, 0.036, 10, segs === 4 ? 4 : segs === 6 ? 6 : 48), rimMetalMat);
  bezelRing.rotation.x = Math.PI / 2;
  bezelRing.position.y = baseH + 0.005;
  if (segs === 4) bezelRing.rotation.z = Math.PI / 4;

  const midTier = new THREE.Mesh(
    new THREE.CylinderGeometry(1.48 + (pedVariant % 2) * 0.16, baseTopR - 0.24, pedVariant === 4 ? 0.22 : 0.18, segs),
    pedVariant % 2 === 0 ? rimMetalMat : secondaryMat
  );
  midTier.position.y = baseH + 0.09;
  midTier.castShadow = !isSoftwareGl;
  midTier.receiveShadow = !isSoftwareGl;

  const innerDeck = new THREE.Mesh(new THREE.CylinderGeometry(1.36, 1.44, 0.06, segs), marbleMat);
  innerDeck.position.y = baseH + 0.2;
  innerDeck.receiveShadow = !isSoftwareGl;

  // Extra architectural stepped base tier on ziggurat/royal variants
  if (pedVariant === 4 || pedVariant === 5) {
    const extraStep = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.24, 0.12, segs), rimMetalMat);
    extraStep.position.y = baseH + 0.28;
    root.add(extraStep);
  }

  const glowRingBase = new THREE.Mesh(new THREE.TorusGeometry(1.66, 0.038, 12, segs === 4 ? 4 : 64), coreGlowMat);
  glowRingBase.rotation.x = Math.PI / 2;
  glowRingBase.position.y = baseH + 0.04;
  if (segs === 4) glowRingBase.rotation.z = Math.PI / 4;

  // Engraved Glowing Arcane Rune Inlay floating just above the inner marble deck (polygonOffset avoids Z-fighting)
  const runeDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(2.65, 2.65),
    new THREE.MeshBasicMaterial({
      map: textures.runeHalo,
      color: glowTint,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  runeDisc.rotation.x = -Math.PI / 2;
  runeDisc.position.y = baseH + (pedVariant >= 4 ? 0.36 : 0.24);

  // Subtle upward volumetric light beam from the pedestal deck toward the floating monument
  const energyCone = new THREE.Mesh(
    new THREE.CylinderGeometry(0.88 + (bp.level % 3) * 0.12, 1.26, 1.85, 28, 1, true),
    new THREE.MeshBasicMaterial({
      color: glowTint,
      transparent: true,
      opacity: isSoftwareGl ? 0.07 : 0.1,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  energyCone.position.y = 1.32;

  root.add(lowerPlinth, bezelRing, midTier, innerDeck, glowRingBase, runeDisc, energyCone);

  // Subtle local bounce PointLight tinted to stage glow (makes marble & bevels glow naturally!)
  const beaconLight = new THREE.PointLight(glowTint, bp.isBoss ? 3.2 : 2.1, 6.5, 1.6);
  beaconLight.position.set(0, 1.1, 0);
  root.add(beaconLight);

  // --- Floating Hero Composite Relic (distinct scale & tilt per stage!) ---
  const heroPivot = new THREE.Group();
  heroPivot.position.y = 1.68;

  const heroCore = new THREE.Mesh(buildCoreGeometry(bp.entityShape), primaryMat);
  const scaleMod = 0.88 + ((bp.level * 17) % 5) * 0.065;
  heroCore.scale.set(
    scaleMod,
    scaleMod * (bp.level % 3 === 0 ? 1.14 : bp.level % 3 === 1 ? 0.94 : 1.04),
    scaleMod
  );
  heroCore.rotation.z = ((bp.level % 7) - 3) * 0.08;
  heroCore.castShadow = !isSoftwareGl;
  heroCore.receiveShadow = !isSoftwareGl;
  heroPivot.add(heroCore);

  // Radiant faceted inner soul crystal (visible directly inside translucent gems & front bevel on metals)
  const coreHeart = new THREE.Mesh(
    bp.level % 2 === 0 ? new THREE.OctahedronGeometry(isGem ? 0.34 : 0.28, 0) : new THREE.IcosahedronGeometry(isGem ? 0.31 : 0.26, 0),
    coreGlowMat
  );
  if (!isGem && bp.entityShape !== 'gear') {
    coreHeart.position.set(0, 0, 0.38);
    coreHeart.scale.set(0.7, 0.7, 0.45);
  }
  heroPivot.add(coreHeart);

  // --- 6 Distinct Armillary Ring / Halo Formations ---
  const ringStyle = (bp.level * 7 + bp.gameId * 3) % 6;
  const ringA = new THREE.Group();
  const ringB = new THREE.Group();

  if (ringStyle === 0 || ringStyle === 2) {
    // Classic or triple crossed armillary gyroscope
    const torusA = new THREE.Mesh(new THREE.TorusGeometry(1.26, 0.038, 12, 64), rimMetalMat);
    ringA.add(torusA);
    const studCount = ringStyle === 2 ? 6 : 4;
    for (let i = 0; i < studCount; i++) {
      const a = (i * Math.PI * 2) / studCount;
      const stud = new THREE.Mesh(new THREE.OctahedronGeometry(0.072, 0), coreGlowMat);
      stud.position.set(Math.cos(a) * 1.26, Math.sin(a) * 1.26, 0);
      ringA.add(stud);
    }
    ringA.rotation.x = Math.PI * 0.38;
    const torusB = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.026, 10, 64), secondaryMat);
    ringB.add(torusB);
    if (ringStyle === 2) {
      const torusC = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.022, 8, 48), coreGlowMat);
      torusC.rotation.y = Math.PI / 2;
      ringB.add(torusC);
    }
  } else if (ringStyle === 1) {
    // Bold vertical twin portal arches
    const arch1 = new THREE.Mesh(new THREE.TorusGeometry(1.36, 0.055, 10, 48), rimMetalMat);
    ringA.add(arch1);
    const arch2 = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.025, 8, 6), secondaryMat);
    ringB.add(arch2);
  } else if (ringStyle === 3) {
    // Split twin floating energy arcs
    const arcL = new THREE.Mesh(new THREE.TorusGeometry(1.32, 0.045, 10, 32, Math.PI * 0.72), rimMetalMat);
    const arcR = arcL.clone();
    arcR.rotation.z = Math.PI;
    ringA.add(arcL, arcR);
    const innerHex = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.024, 8, 6), coreGlowMat);
    ringB.add(innerHex);
  } else if (ringStyle === 4) {
    // Tilted planetary ring with twin moons
    const disk = new THREE.Mesh(new THREE.TorusGeometry(1.32, 0.068, 6, 48), secondaryMat);
    disk.scale.set(1, 1, 0.35);
    ringA.add(disk);
    ringA.rotation.x = Math.PI * 0.44;
    const outer = new THREE.Mesh(new THREE.TorusGeometry(1.56, 0.022, 8, 48), coreGlowMat);
    ringB.add(outer);
  } else {
    // Spiked imperial star halo
    const baseR = new THREE.Mesh(new THREE.TorusGeometry(1.28, 0.036, 10, 8), rimMetalMat);
    ringA.add(baseR);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI * 2) / 8;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.24, 5), i % 2 === 0 ? coreGlowMat : secondaryMat);
      spike.position.set(Math.cos(a) * 1.4, Math.sin(a) * 1.4, 0);
      spike.rotation.z = a - Math.PI / 2;
      ringA.add(spike);
    }
    const inner = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.024, 8, 48), secondaryMat);
    ringB.add(inner);
  }
  ringB.rotation.y = Math.PI * 0.24;
  ringB.rotation.x = Math.PI * 0.14;
  heroPivot.add(ringA, ringB);

  // Dramatic crowned halo arch on Boss stages (10, 20, ..., 100)
  if (bp.isBoss) {
    const crownArch = new THREE.Mesh(new THREE.TorusGeometry(1.82, 0.048, 10, 48, Math.PI), rimMetalMat);
    crownArch.position.y = 0.2;
    const apexStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), coreGlowMat);
    apexStar.position.y = 2.08;
    heroPivot.add(crownArch, apexStar);
  }

  // Orbiting satellite relics scaling with complexityLevel (1..5)
  const orbiters = new THREE.Group();
  const satCount = Math.min(8, 2 + bp.complexityLevel + (bp.level % 2));
  for (let i = 0; i < satCount; i++) {
    const a = (i * Math.PI * 2) / satCount;
    const satGroup = new THREE.Group();
    const isHot = bp.isBoss ? i % 2 === 0 : i === 0;
    const sat = new THREE.Mesh(
      i % 2 === 0 ? new THREE.OctahedronGeometry(0.105, 0) : new THREE.TetrahedronGeometry(0.12, 0),
      isHot ? coreGlowMat : secondaryMat
    );
    const satHalo = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.012, 6, 20), rimMetalMat);
    satHalo.rotation.x = Math.PI / 2;
    satGroup.add(sat, satHalo);
    satGroup.position.set(Math.cos(a) * 1.56, Math.sin(a * 2 + bp.level * 0.4) * 0.28, Math.sin(a) * 1.56);
    orbiters.add(satGroup);
  }
  heroPivot.add(orbiters);
  root.add(heroPivot);

  // --- 4 Distinct Obstacle Prop Arrangements around the Pedestal ---
  const propLayout = bp.level % 4;
  const propCount = Math.min(6, Math.max(3, 2 + Math.ceil(bp.obstacleCount / 3)));
  for (let i = 0; i < propCount; i++) {
    const baseAngle = (i * Math.PI * 2) / propCount + Math.PI / propCount;
    const a = propLayout === 2 ? (i % 2 === 0 ? baseAngle - 0.16 : baseAngle + 0.16) : baseAngle;
    const prop = buildObstacleProp(bp.obstacleModel, secondaryMat, marbleMat, coreGlowMat, isSoftwareGl);
    const radius = propLayout === 3 ? 1.66 + (i % 2) * 0.28 : 1.82;
    const sc = propLayout === 1 ? (i % 2 === 0 ? 1.18 : 0.78) : 0.92 + ((i + bp.level) % 3) * 0.11;
    prop.scale.set(sc, sc, sc);
    prop.position.set(Math.cos(a) * radius, baseH, Math.sin(a) * radius);
    prop.lookAt(0, baseH, 0);
    root.add(prop);
  }

  return { root, heroPivot, ringA, ringB, orbiters, energyCone, runeDisc, coreHeart, beaconLight };
}
