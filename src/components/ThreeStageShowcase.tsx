import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { StageBlueprint } from '../game/stageBlueprints';
import { createProceduralTextures, ProceduralTextureSet } from '../three/proceduralTextures';
import { buildStageMonument, disposeGroup, StageRigRefs } from '../three/stageModelBuilder';

interface ThreeStageShowcaseProps {
  blueprint: StageBlueprint;
  className?: string;
}

// Pre-allocated helpers to prevent GC allocations inside the render loop
const _targetPos = new THREE.Vector3(0, 1.32, 0);

// Detect software WebGL once per entire session so opening games never spawns throwaway contexts
let cachedSoftwareGl: boolean | null = null;
function detectSoftwareGl(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  if (typeof document === 'undefined') {
    cachedSoftwareGl = true;
    return true;
  }
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) {
      cachedSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return cachedSoftwareGl;
  } catch {
    cachedSoftwareGl = true;
    return true;
  }
}

function isMobilePerfProfile(): boolean {
  if (typeof window === 'undefined') return true;
  return (
    window.innerWidth < 768 ||
    Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches)
  );
}

function createBackdropDome(topHex: string, midHex: string, accentHex: string): {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
} {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color(topHex) },
      uMid: { value: new THREE.Color(midHex) },
      uAccent: { value: new THREE.Color(accentHex) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = normalize(wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uAccent;
      varying vec3 vWorldPos;
      void main() {
        float h = clamp(vWorldPos.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 base = mix(uTop * 0.72, uMid * 1.15, smoothstep(0.05, 0.55, h));
        base = mix(base, uTop * 0.85, smoothstep(0.55, 1.0, h));
        float horizonGlow = exp(-pow((vWorldPos.y + 0.08) * 3.8, 2.0));
        vec3 col = base + uAccent * horizonGlow * 0.16;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(22, 24, 16), material);
  return { mesh, material };
}

function createAmbientMotes(sprite: THREE.Texture, colorHex: string): {
  points: THREE.Points;
  material: THREE.PointsMaterial;
} {
  const count = 64;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const r = 1.6 + Math.random() * 2.8;
    const a = Math.random() * Math.PI * 2;
    positions[i * 3] = Math.cos(a) * r;
    positions[i * 3 + 1] = 0.25 + Math.random() * 3.4;
    positions[i * 3 + 2] = Math.sin(a) * r;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    map: sprite,
    color: new THREE.Color(colorHex),
    size: 0.14,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.65,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const points = new THREE.Points(geo, material);
  return { points, material };
}

// Upgraded Three.js PBR+ Cinema WebGL Viewport:
// - Procedural PBR normal/roughness/marble/engraved textures
// - RectAreaLight studio softboxes + RoomEnvironment PMREM reflections
// - EffectComposer + HalfFloat UnrealBloomPass + OutputPass (GPU)
// - 3D studio horizon sky dome, soft contact shadow, drifting bokeh motes
// - Drag gently in any direction (yaw + clamped pitch) to inspect each stage monument
export const ThreeStageShowcase: React.FC<ThreeStageShowcaseProps> = ({ blueprint, className }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [fallback, setFallback] = useState(false);
  const [ready, setReady] = useState(false);
  const blueprintRef = useRef(blueprint);
  blueprintRef.current = blueprint;
  const builtKeyRef = useRef('');

  const rigRef = useRef<StageRigRefs | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const texturesRef = useRef<ProceduralTextureSet | null>(null);
  const domeMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const motesMatRef = useRef<THREE.PointsMaterial | null>(null);
  const rimLightRef = useRef<THREE.DirectionalLight | null>(null);
  const keyLightRef = useRef<THREE.DirectionalLight | null>(null);
  const softGlRef = useRef<boolean>(false);
  const dragRef = useRef({
    active: false,
    lastX: 0,
    lastY: 0,
    yawTarget: 0.45,
    yaw: 0.45,
    pitchTarget: 0.34,
    pitch: 0.34,
  });

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let cancelled = false;
    let bootRaf = 0;
    let bootTimer = 0;
    let teardown: (() => void) | null = null;

    const initScene = () => {
      if (cancelled || !mountRef.current) return;
      const bp = blueprintRef.current;
      const isSoftwareGl = detectSoftwareGl();
      const isLowPower = isSoftwareGl || isMobilePerfProfile();
      softGlRef.current = isLowPower;

      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: !isLowPower,
          alpha: false,
          powerPreference: isLowPower ? 'default' : 'high-performance',
        });
      } catch {
        setFallback(true);
        return;
      }

      const dpr = isSoftwareGl ? 1 : isLowPower ? Math.min(window.devicePixelRatio || 1, 1.4) : Math.min(window.devicePixelRatio || 1, 2);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.setPixelRatio(dpr);
      renderer.shadowMap.enabled = !isLowPower;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      container.appendChild(renderer.domElement);

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    renderer.setSize(width, height, false);

    // Build shared procedural PBR texture set once
    const textures = createProceduralTextures(isLowPower ? 1 : renderer.capabilities.getMaxAnisotropy());
    texturesRef.current = textures;

    const scene = new THREE.Scene();
    sceneRef.current = scene;
    const bgMid = new THREE.Color(bp.palette.bgMid);
    scene.background = bgMid.clone();
    scene.fog = new THREE.FogExp2(bgMid.getHex(), 0.068);

    // Studio Gradient Sky Dome for seamless horizon & artifact-free bloom
    const dome = createBackdropDome(
      bp.palette.bgTop,
      bp.palette.bgMid,
      bp.palette.accent
    );
    domeMatRef.current = dome.material;
    scene.add(dome.mesh);

    // Studio HDR-like PMREM reflections (desktop GPU; skipped on mobile for instant boot!)
    let envTex: THREE.Texture | null = null;
    if (!isLowPower) {
      const pmrem = new THREE.PMREMGenerator(renderer);
      envTex = pmrem.fromScene(new RoomEnvironment(), 0.035).texture;
      scene.environment = envTex;
      pmrem.dispose();
    }

    const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 45);
    camera.position.set(0, 2.35, 6.2);
    camera.lookAt(_targetPos);

    // --- Cinema 3-Point + RectAreaLight Softbox Studio Rig ---
    const hemi = new THREE.HemisphereLight('#C2E2FF', '#111E36', isLowPower ? 1.15 : 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(bp.isBoss ? '#FFD2C9' : '#FFF3DC', isLowPower ? 2.6 : 2.45);
    keyLight.position.set(4.8, 6.8, 5.4);
    if (!isLowPower) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 16;
      const d = 3.4;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0004;
      keyLight.shadow.normalBias = 0.025;
      keyLight.shadow.radius = 2.5;
    }
    keyLightRef.current = keyLight;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(bp.palette.secondary, 1.75);
    rimLight.position.set(-4.8, 3.2, -4.6);
    rimLightRef.current = rimLight;
    scene.add(rimLight);

    // Luxury RectAreaLight studio softboxes on desktop GPUs (skipped on mobile/software WebGL)
    let softboxWarm: THREE.RectAreaLight | null = null;
    let softboxCool: THREE.RectAreaLight | null = null;
    if (!isLowPower) {
      RectAreaLightUniformsLib.init();
      softboxWarm = new THREE.RectAreaLight('#FFF2D2', 4.5, 4.2, 2.4);
      softboxWarm.position.set(4.5, 3.6, 2.6);
      softboxWarm.lookAt(0, 1.5, 0);
      scene.add(softboxWarm);

      softboxCool = new THREE.RectAreaLight('#7CD9FF', 3.4, 3.8, 2.2);
      softboxCool.position.set(-4.4, 2.8, 2.4);
      softboxCool.lookAt(0, 1.5, 0);
      scene.add(softboxCool);
    }

    // Soft gaussian contact shadow disc beneath the pedestal
    const shadowDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 5.6),
      new THREE.MeshBasicMaterial({
        map: textures.contactShadow,
        transparent: true,
        opacity: 0.68,
        depthWrite: false,
      })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.006;
    scene.add(shadowDisc);

    // Subtle reflective dark studio ground plane catching soft shadows
    const floorMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(bp.palette.bgTop).multiplyScalar(0.85),
      roughness: 0.58,
      metalness: 0.25,
    });
    const studioFloor = new THREE.Mesh(new THREE.CircleGeometry(14, isLowPower ? 32 : 48), floorMat);
    studioFloor.rotation.x = -Math.PI / 2;
    studioFloor.position.y = 0;
    studioFloor.receiveShadow = !isLowPower;
    scene.add(studioFloor);

    // Drifting ambient 3D bokeh motes
    const motes = createAmbientMotes(textures.sparkSprite, bp.palette.accent);
    motesMatRef.current = motes.material;
    scene.add(motes.points);

    // Initial procedural 3D stage monument
    const rig = buildStageMonument(bp, textures, isLowPower);
    rigRef.current = rig;
    builtKeyRef.current = `${bp.gameId}-${bp.level}`;
    scene.add(rig.root);

    // Post-processing HDR Bloom Composer (desktop GPU only; fast direct render on mobile/software WebGL)
    let composer: EffectComposer | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    let renderTarget: THREE.WebGLRenderTarget | null = null;
    if (!isLowPower) {
      renderTarget = new THREE.WebGLRenderTarget(
        Math.max(1, Math.floor(width * dpr)),
        Math.max(1, Math.floor(height * dpr)),
        { type: THREE.HalfFloatType }
      );
      composer = new EffectComposer(renderer, renderTarget);
      composer.setPixelRatio(dpr);
      composer.setSize(width, height);
      composer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, width * 0.5), Math.max(1, height * 0.5)),
        0.34,
        0.48,
        0.86
      );
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
      renderer.compile(scene, camera);
    }

    const resize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      if (composer) composer.setSize(w, h);
      if (bloomPass) bloomPass.resolution.set(Math.max(1, w * 0.5), Math.max(1, h * 0.5));
    };
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    // Smooth interactive drag-to-orbit (yaw + clamped pitch)
    const onDown = (e: PointerEvent) => {
      dragRef.current.active = true;
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragRef.current.active) return;
      const dx = e.clientX - dragRef.current.lastX;
      const dy = e.clientY - dragRef.current.lastY;
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
      dragRef.current.yawTarget += dx * 0.014;
      dragRef.current.pitchTarget = Math.max(0.14, Math.min(0.68, dragRef.current.pitchTarget + dy * 0.008));
    };
    const onUp = () => {
      dragRef.current.active = false;
    };
    renderer.domElement.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 90);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 6);
    }

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(0.05, clock.getDelta());
      const t = clock.elapsedTime;
      const current = rigRef.current;

      if (!dragRef.current.active) {
        dragRef.current.yawTarget += dt * 0.52;
        dragRef.current.pitchTarget = THREE.MathUtils.damp(dragRef.current.pitchTarget, 0.34, 1.5, dt);
      }
      dragRef.current.yaw = THREE.MathUtils.damp(dragRef.current.yaw, dragRef.current.yawTarget, 7, dt);
      dragRef.current.pitch = THREE.MathUtils.damp(dragRef.current.pitch, dragRef.current.pitchTarget, 7, dt);

      // Orbit camera subtly on pitch while rotating the monument smoothly
      const camDist = 6.25;
      camera.position.set(
        0,
        1.15 + Math.sin(dragRef.current.pitch) * camDist * 0.62,
        Math.cos(dragRef.current.pitch) * camDist
      );
      camera.lookAt(_targetPos);

      if (current) {
        current.root.rotation.y = dragRef.current.yaw * 0.42;
        current.heroPivot.position.y = 1.66 + Math.sin(t * 2.0) * 0.1;
        current.heroPivot.rotation.y = dragRef.current.yaw;
        current.ringA.rotation.z = t * 0.72;
        current.ringB.rotation.z = -t * 0.48;
        current.ringB.rotation.x = Math.PI * 0.14 + Math.sin(t * 1.1) * 0.2;
        current.orbiters.rotation.y = t * 1.1;
        current.runeDisc.rotation.z = -t * 0.25;
        current.coreHeart.rotation.y = -t * 1.6;
        current.beaconLight.intensity = (current.beaconLight.userData.baseIntensity ?? 2.2) + Math.sin(t * 2.6) * 0.35;
      }

      motes.points.rotation.y = t * 0.08;
      motes.points.position.y = Math.sin(t * 0.7) * 0.09;

      if (composer) composer.render();
      else renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    if (rigRef.current) {
      rigRef.current.beaconLight.userData.baseIntensity = rigRef.current.beaconLight.intensity;
    }
    setReady(true);
    tick();

    teardown = () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (rigRef.current) {
        disposeGroup(rigRef.current.root);
        scene.remove(rigRef.current.root);
        rigRef.current = null;
      }
      dome.mesh.geometry.dispose();
      dome.material.dispose();
      shadowDisc.geometry.dispose();
      (shadowDisc.material as THREE.Material).dispose();
      studioFloor.geometry.dispose();
      floorMat.dispose();
      motes.points.geometry.dispose();
      motes.material.dispose();
      if (softboxWarm) scene.remove(softboxWarm);
      if (softboxCool) scene.remove(softboxCool);
      textures.dispose();
      texturesRef.current = null;
      envTex?.dispose();
      composer?.dispose();
      renderTarget?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
    };

    // Paint GameHost modal & SagaStageMap immediately on frame 1; boot WebGL right after!
    bootRaf = window.requestAnimationFrame(() => {
      bootTimer = window.setTimeout(initScene, 40);
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(bootRaf);
      window.clearTimeout(bootTimer);
      teardown?.();
    };
    // Mount WebGL renderer once; stage changes swap only the procedural monument & colors below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Swap only the 3D monument & studio palette tints when switching stages 1..100
  useEffect(() => {
    const scene = sceneRef.current;
    const textures = texturesRef.current;
    const nextKey = `${blueprint.gameId}-${blueprint.level}`;
    if (!scene || !textures || builtKeyRef.current === nextKey) return;
    if (rigRef.current) {
      disposeGroup(rigRef.current.root);
      scene.remove(rigRef.current.root);
    }
    const nextRig = buildStageMonument(blueprint, textures, softGlRef.current);
    nextRig.beaconLight.userData.baseIntensity = nextRig.beaconLight.intensity;
    rigRef.current = nextRig;
    builtKeyRef.current = nextKey;
    scene.add(nextRig.root);

    const nextMid = new THREE.Color(blueprint.palette.bgMid);
    if (scene.background instanceof THREE.Color) scene.background.copy(nextMid);
    if (scene.fog instanceof THREE.FogExp2) scene.fog.color.copy(nextMid);
    if (domeMatRef.current) {
      domeMatRef.current.uniforms.uTop.value.set(blueprint.palette.bgTop);
      domeMatRef.current.uniforms.uMid.value.set(blueprint.palette.bgMid);
      domeMatRef.current.uniforms.uAccent.value.set(blueprint.palette.accent);
    }
    if (motesMatRef.current) {
      motesMatRef.current.color.set(blueprint.isBoss ? blueprint.palette.hazard : blueprint.palette.accent);
    }
    if (keyLightRef.current) {
      keyLightRef.current.color.set(blueprint.isBoss ? '#FFD2C9' : '#FFF3DC');
    }
    if (rimLightRef.current) {
      rimLightRef.current.color.set(blueprint.palette.secondary);
    }
  }, [
    blueprint.gameId,
    blueprint.level,
    blueprint.entityShape,
    blueprint.obstacleModel,
    blueprint.palette.bgTop,
    blueprint.palette.bgMid,
    blueprint.palette.accent,
    blueprint.palette.secondary,
    blueprint.palette.hazard,
    blueprint.isBoss,
  ]);

  if (fallback) {
    return (
      <div
        className={`flex items-center justify-center rounded-xl border border-[#F4C44E]/35 text-xs font-bold text-[#F4C44E] ${className ?? ''}`}
        style={{ background: `linear-gradient(135deg, ${blueprint.palette.bgMid}, ${blueprint.palette.bgTop})` }}
      >
        {blueprint.modelName}
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      aria-label={`مجسم ثلاثي الأبعاد فائق الواقعية للمرحلة ${blueprint.level}`}
      className={`relative cursor-grab overflow-hidden rounded-xl active:cursor-grabbing ${className ?? ''}`}
      style={{
        background: `radial-gradient(circle at 50% 42%, ${blueprint.palette.accent}24, ${blueprint.palette.bgTop} 72%)`,
      }}
    >
      {!ready && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[11px] font-bold text-white/60">
          <span>{blueprint.modelName}</span>
        </div>
      )}
    </div>
  );
};
