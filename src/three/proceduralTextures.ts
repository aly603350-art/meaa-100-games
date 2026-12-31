import * as THREE from 'three';

export interface ProceduralTextureSet {
  metalNormal: THREE.DataTexture;
  metalRoughness: THREE.CanvasTexture;
  marbleColor: THREE.CanvasTexture;
  marbleNormal: THREE.DataTexture;
  marbleRoughness: THREE.CanvasTexture;
  relicNormal: THREE.DataTexture;
  relicRoughness: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  runeHalo: THREE.CanvasTexture;
  sparkSprite: THREE.CanvasTexture;
  dispose: () => void;
}

// Fast deterministic PRNG so textures look crisp & identical across sessions
function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Smooth tileable 2D value noise for organic marble veining & micro-surface wear
function makeTileableNoise(grid: number, seed: number): (u: number, v: number) => number {
  const rng = createRng(seed);
  const table = new Float32Array(grid * grid);
  for (let i = 0; i < table.length; i++) table[i] = rng();
  const sample = (ix: number, iy: number) => {
    const x = ((ix % grid) + grid) % grid;
    const y = ((iy % grid) + grid) % grid;
    return table[y * grid + x];
  };
  return (u: number, v: number) => {
    const fx = u * grid;
    const fy = v * grid;
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const tx = fx - x0;
    const ty = fy - y0;
    const sx = tx * tx * (3 - 2 * tx);
    const sy = ty * ty * (3 - 2 * ty);
    const a = sample(x0, y0);
    const b = sample(x0 + 1, y0);
    const c = sample(x0, y0 + 1);
    const d = sample(x0 + 1, y0 + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
}

function fbm(
  u: number,
  v: number,
  octaves: Array<(u: number, v: number) => number>
): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  for (let i = 0; i < octaves.length; i++) {
    sum += octaves[i](u, v) * amp;
    norm += amp;
    amp *= 0.5;
  }
  return sum / norm;
}

// Convert a normalized height buffer (0..1) into a tangent-space normal map DataTexture
function heightToNormalTexture(height: Float32Array, size: number, strength: number): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  const at = (x: number, y: number) => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return height[wy * size + wx];
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1.0;
      const invLen = 1.0 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      const idx = (y * size + x) * 4;
      data[idx] = Math.round(((nx * invLen) * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round(((ny * invLen) * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round(((nz * invLen) * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function configureTexture(
  tex: THREE.Texture,
  anisotropy: number,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1
): void {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const aniso = Math.max(1, Math.min(8, maxAnisotropy || 1));

  // 1. Brushed metal heightfield -> normal + roughness maps
  const mSize = 256;
  const mHeight = new Float32Array(mSize * mSize);
  const mRoughCanvas = document.createElement('canvas');
  mRoughCanvas.width = mSize;
  mRoughCanvas.height = mSize;
  const mCtx = mRoughCanvas.getContext('2d')!;
  const mImg = mCtx.createImageData(mSize, mSize);
  const mRng = createRng(104729);
  for (let y = 0; y < mSize; y++) {
    const streak = mRng() * 0.65 + Math.sin((y / mSize) * Math.PI * 18) * 0.12;
    for (let x = 0; x < mSize; x++) {
      const fine = (mRng() - 0.5) * 0.14;
      const wave = Math.sin((x / mSize) * Math.PI * 4 + y * 0.11) * 0.08;
      const h = Math.max(0, Math.min(1, 0.5 + (streak - 0.32) * 0.65 + fine + wave));
      mHeight[y * mSize + x] = h;
      const roughVal = Math.round(42 + (1 - h) * 84); // 0.16..0.49 range when multiplied cleanly
      const idx = (y * mSize + x) * 4;
      mImg.data[idx] = roughVal;
      mImg.data[idx + 1] = roughVal;
      mImg.data[idx + 2] = roughVal;
      mImg.data[idx + 3] = 255;
    }
  }
  mCtx.putImageData(mImg, 0, 0);
  const metalNormal = heightToNormalTexture(mHeight, mSize, 1.85);
  metalNormal.anisotropy = aniso;
  metalNormal.repeat.set(2, 2);
  const metalRoughness = new THREE.CanvasTexture(mRoughCanvas);
  configureTexture(metalRoughness, aniso, false, 2, 2);

  // 2. Veined architectural marble (neutral bright base multiplied by stage surface color)
  const stSize = 256;
  const stHeight = new Float32Array(stSize * stSize);
  const n1 = makeTileableNoise(6, 401);
  const n2 = makeTileableNoise(12, 811);
  const n3 = makeTileableNoise(24, 1523);
  const stColorCanvas = document.createElement('canvas');
  stColorCanvas.width = stSize;
  stColorCanvas.height = stSize;
  const stCtx = stColorCanvas.getContext('2d')!;
  const stColorImg = stCtx.createImageData(stSize, stSize);

  const stRoughCanvas = document.createElement('canvas');
  stRoughCanvas.width = stSize;
  stRoughCanvas.height = stSize;
  const stRCtx = stRoughCanvas.getContext('2d')!;
  const stRoughImg = stRCtx.createImageData(stSize, stSize);

  for (let y = 0; y < stSize; y++) {
    const v = y / stSize;
    for (let x = 0; x < stSize; x++) {
      const u = x / stSize;
      const warp = fbm(u, v, [n1, n2, n3]);
      const veinRaw = Math.abs(Math.sin((u * 2.0 + v * 1.0 + warp * 1.45) * Math.PI * 2));
      const vein = Math.pow(1.0 - veinRaw, 6.0);
      const grain = fbm((u * 3) % 1, (v * 3) % 1, [n2, n3]);
      const h = Math.max(0, Math.min(1, 0.58 + grain * 0.24 - vein * 0.34));
      stHeight[y * stSize + x] = h;

      // Subtle mineral light/dark variation + bright mineral veins
      const shade = Math.max(150, Math.min(255, Math.round(188 + grain * 36 + vein * 34)));
      const idx = (y * stSize + x) * 4;
      stColorImg.data[idx] = shade;
      stColorImg.data[idx + 1] = Math.min(255, Math.round(shade * 1.01));
      stColorImg.data[idx + 2] = Math.min(255, Math.round(shade * 1.04));
      stColorImg.data[idx + 3] = 255;

      // Polished marble flats, slightly rougher veins
      const rough = Math.round(78 + vein * 95 + (1 - grain) * 35);
      stRoughImg.data[idx] = rough;
      stRoughImg.data[idx + 1] = rough;
      stRoughImg.data[idx + 2] = rough;
      stRoughImg.data[idx + 3] = 255;
    }
  }
  stCtx.putImageData(stColorImg, 0, 0);
  stRCtx.putImageData(stRoughImg, 0, 0);

  const marbleColor = new THREE.CanvasTexture(stColorCanvas);
  configureTexture(marbleColor, aniso, true, 2, 1);
  const marbleRoughness = new THREE.CanvasTexture(stRoughCanvas);
  configureTexture(marbleRoughness, aniso, false, 2, 1);
  const marbleNormal = heightToNormalTexture(stHeight, stSize, 2.2);
  marbleNormal.anisotropy = aniso;
  marbleNormal.repeat.set(2, 1);

  // 3. Engraved micro-panel relic texture for hero cores & metallic trim
  const rSize = 256;
  const rHeight = new Float32Array(rSize * rSize);
  const rRoughCanvas = document.createElement('canvas');
  rRoughCanvas.width = rSize;
  rRoughCanvas.height = rSize;
  const rCtx = rRoughCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(rSize, rSize);
  for (let y = 0; y < rSize; y++) {
    for (let x = 0; x < rSize; x++) {
      const gx = x % 64;
      const gy = y % 64;
      const seam = gx < 3 || gx > 60 || gy < 3 || gy > 60 ? 1 : 0;
      const diag = Math.abs((gx - 32) + (gy - 32)) < 2 || Math.abs((gx - 32) - (gy - 32)) < 2 ? 0.5 : 0;
      const brushed = Math.sin((y / rSize) * Math.PI * 52) * 0.04;
      const h = Math.max(0, Math.min(1, 0.72 - seam * 0.42 - diag * 0.14 + brushed));
      rHeight[y * rSize + x] = h;
      const roughVal = seam ? 155 : diag > 0 ? 102 : 46;
      const idx = (y * rSize + x) * 4;
      rImg.data[idx] = roughVal;
      rImg.data[idx + 1] = roughVal;
      rImg.data[idx + 2] = roughVal;
      rImg.data[idx + 3] = 255;
    }
  }
  rCtx.putImageData(rImg, 0, 0);
  const relicNormal = heightToNormalTexture(rHeight, rSize, 2.6);
  relicNormal.anisotropy = aniso;
  relicNormal.repeat.set(2, 2);
  const relicRoughness = new THREE.CanvasTexture(rRoughCanvas);
  configureTexture(relicRoughness, aniso, false, 2, 2);

  // 4. Realistic gaussian soft contact shadow texture
  const csCanvas = document.createElement('canvas');
  csCanvas.width = 256;
  csCanvas.height = 256;
  const csCtx = csCanvas.getContext('2d')!;
  const csGrad = csCtx.createRadialGradient(128, 128, 16, 128, 128, 124);
  csGrad.addColorStop(0, 'rgba(0, 0, 0, 0.85)');
  csGrad.addColorStop(0.55, 'rgba(0, 0, 0, 0.45)');
  csGrad.addColorStop(0.82, 'rgba(0, 0, 0, 0.12)');
  csGrad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
  csCtx.fillStyle = csGrad;
  csCtx.fillRect(0, 0, 256, 256);
  const contactShadow = new THREE.CanvasTexture(csCanvas);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.anisotropy = aniso;

  // 5. Radial arcane rune dial texture for pedestal surface inlay
  const rhCanvas = document.createElement('canvas');
  rhCanvas.width = 512;
  rhCanvas.height = 512;
  const rhCtx = rhCanvas.getContext('2d')!;
  rhCtx.clearRect(0, 0, 512, 512);
  rhCtx.translate(256, 256);
  // Soft inner glow pool
  const glow = rhCtx.createRadialGradient(0, 0, 12, 0, 0, 228);
  glow.addColorStop(0, 'rgba(255,255,255,0.65)');
  glow.addColorStop(0.32, 'rgba(255,255,255,0.2)');
  glow.addColorStop(0.75, 'rgba(255,255,255,0.06)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  rhCtx.fillStyle = glow;
  rhCtx.beginPath();
  rhCtx.arc(0, 0, 228, 0, Math.PI * 2);
  rhCtx.fill();

  rhCtx.strokeStyle = 'rgba(255,255,255,0.88)';
  rhCtx.lineWidth = 4;
  rhCtx.beginPath();
  rhCtx.arc(0, 0, 212, 0, Math.PI * 2);
  rhCtx.stroke();
  rhCtx.lineWidth = 2;
  rhCtx.beginPath();
  rhCtx.arc(0, 0, 178, 0, Math.PI * 2);
  rhCtx.stroke();

  // Precision tick marks around the dial
  for (let i = 0; i < 48; i++) {
    const a = (i * Math.PI * 2) / 48;
    const major = i % 4 === 0;
    const r0 = major ? 156 : 168;
    const r1 = 178;
    rhCtx.lineWidth = major ? 3.5 : 1.8;
    rhCtx.beginPath();
    rhCtx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    rhCtx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    rhCtx.stroke();
  }
  const runeHalo = new THREE.CanvasTexture(rhCanvas);
  runeHalo.colorSpace = THREE.SRGBColorSpace;
  runeHalo.anisotropy = aniso;

  // 6. Soft bokeh spark sprite for drifting 3D atmospheric motes
  const spCanvas = document.createElement('canvas');
  spCanvas.width = 64;
  spCanvas.height = 64;
  const spCtx = spCanvas.getContext('2d')!;
  const spGrad = spCtx.createRadialGradient(32, 32, 1, 32, 32, 30);
  spGrad.addColorStop(0, 'rgba(255,255,255,1)');
  spGrad.addColorStop(0.28, 'rgba(255,255,255,0.72)');
  spGrad.addColorStop(0.65, 'rgba(255,255,255,0.16)');
  spGrad.addColorStop(1, 'rgba(255,255,255,0)');
  spCtx.fillStyle = spGrad;
  spCtx.fillRect(0, 0, 64, 64);
  const sparkSprite = new THREE.CanvasTexture(spCanvas);
  sparkSprite.colorSpace = THREE.SRGBColorSpace;

  return {
    metalNormal,
    metalRoughness,
    marbleColor,
    marbleNormal,
    marbleRoughness,
    relicNormal,
    relicRoughness,
    contactShadow,
    runeHalo,
    sparkSprite,
    dispose: () => {
      metalNormal.dispose();
      metalRoughness.dispose();
      marbleColor.dispose();
      marbleNormal.dispose();
      marbleRoughness.dispose();
      relicNormal.dispose();
      relicRoughness.dispose();
      contactShadow.dispose();
      runeHalo.dispose();
      sparkSprite.dispose();
    },
  };
}
