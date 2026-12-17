import React, {useEffect, useMemo, useRef, useState} from 'react';
import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  CloudDrizzle,
  CloudRain,
  Database,
  Eye,
  Maximize2,
  Minimize2,
  Sun,
} from 'lucide-react';
import heroPaddyPhoto from '../assets/images/hero_tapan_paddy_sky_1796887814478.jpg';
import {useApp} from '../context/AppContext';
import {useAgriculturalData} from '../hooks/useAgriculturalData';
import {formatRainfallValue} from '../i18n';
import {calculateHeavyRainfallWarnings} from '../utils/aggregations';
import type {CropCondition, GrowthStage, SoilCondition} from '../types/models';
import {
  createAnimatedPaddyScene,
  type LiveSceneMetrics,
  type WeatherMode,
} from './scene/paddySceneBuilder';

type CameraPreset = 'overview' | 'gauge' | 'horizon';

const CAMERA_PRESETS: Record<
  CameraPreset,
  {pos: [number, number, number]; target: [number, number, number]}
> = {
  // Natural DSLR eye-level view along the curved bund: ~38% golden sky + full swaying palm crowns + mirrored paddy + foreground gauge
  overview: {pos: [3.2, 1.72, 5.5], target: [-0.85, 1.48, -3.2]},
  // Crisp close-up inspection of the 0–100 mm borosilicate glass & brass rain gauge
  gauge: {pos: [2.25, 1.98, 3.05], target: [0.68, 1.84, 1.55]},
  // Elevated sweeping village & golden paddy panorama
  horizon: {pos: [-2.6, 2.55, 5.2], target: [-2.4, 1.55, -8.8]},
};

function isSoftwareRenderer(gl: WebGLRenderingContext | WebGL2RenderingContext | null): boolean {
  if (!gl) return true;
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function mapSoilToWater(soil: SoilCondition | undefined): {waterY: number; opacity: number} {
  switch (soil) {
    case 'dry':
      return {waterY: -0.095, opacity: 0.0};
    case 'slightly_moist':
      return {waterY: -0.032, opacity: 0.45};
    case 'moist':
      return {waterY: 0.012, opacity: 0.82};
    case 'wet':
      return {waterY: 0.042, opacity: 0.91};
    case 'waterlogged':
      return {waterY: 0.072, opacity: 0.95};
    default:
      return {waterY: 0.025, opacity: 0.88};
  }
}

function mapCropToVisuals(
  stage: GrowthStage | undefined,
  condition: CropCondition | undefined
): {heightScale: number; maturity: number; stress: number} {
  let heightScale = 0.94;
  let maturity = 0.24;
  switch (stage) {
    case 'sowing':
      heightScale = 0.34;
      maturity = 0.0;
      break;
    case 'germination':
      heightScale = 0.46;
      maturity = 0.0;
      break;
    case 'seedling':
      heightScale = 0.62;
      maturity = 0.0;
      break;
    case 'vegetative':
      heightScale = 0.92;
      maturity = 0.06;
      break;
    case 'flowering':
      heightScale = 1.06;
      maturity = 0.45;
      break;
    case 'grain_formation':
      heightScale = 1.12;
      maturity = 0.78;
      break;
    case 'harvesting':
      heightScale = 1.16;
      maturity = 1.0;
      break;
  }

  let stress = 0.0;
  if (condition === 'yellowing' || condition === 'wilting') {
    stress = 0.62;
  } else if (condition === 'slow_growth') {
    stress = 0.28;
  }

  return {heightScale, maturity, stress};
}

function mapRainfallMmToStrength(mm: number): number {
  if (mm <= 0.1) return 0.0;
  if (mm < 10) return 0.28 + (mm / 10) * 0.18;
  if (mm < 35) return 0.46 + ((mm - 10) / 25) * 0.28;
  if (mm < 65) return 0.74 + ((mm - 35) / 30) * 0.22;
  return 1.0;
}

export const HeroFieldScene: React.FC = () => {
  const {t, lang, theme, rainfallUnit} = useApp();
  const {rainfallRecords, cropRecords, fieldObservations, villagesMap} = useAgriculturalData();

  const mountRef = useRef<HTMLDivElement | null>(null);
  const [weather, setWeather] = useState<WeatherMode>('live');
  const [preset, setPreset] = useState<CameraPreset>('overview');
  const [expanded, setExpanded] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);

  // Compute live physical 3D scene metrics directly from real IndexedDB records
  const liveTelemetry = useMemo(() => {
    const latestRain = rainfallRecords[0] ?? null;
    const latestCrop = cropRecords[0] ?? null;
    const latestSoil = fieldObservations[0] ?? null;
    const warning = calculateHeavyRainfallWarnings(rainfallRecords, fieldObservations, villagesMap);

    const hasRecords =
      rainfallRecords.length > 0 || cropRecords.length > 0 || fieldObservations.length > 0;

    const rawMm = latestRain ? latestRain.amountMm : 0;
    const gaugeMm = hasRecords ? Math.min(100, Math.max(0, rawMm)) : 22.0;
    const rainStrength = hasRecords ? mapRainfallMmToStrength(rawMm) : 0.0;
    const soilWater = mapSoilToWater(latestSoil?.soilCondition);
    const cropVis = mapCropToVisuals(latestCrop?.growthStage, latestCrop?.condition);

    const metrics: LiveSceneMetrics = {
      rainStrength,
      gaugeMm,
      soilWaterY: soilWater.waterY,
      soilOpacity: soilWater.opacity,
      cropHeightScale: cropVis.heightScale,
      cropMaturity: cropVis.maturity,
      cropStress: cropVis.stress,
      windStrength: 0.65 + rainStrength * 1.15,
    };

    const villageName =
      (latestRain && villagesMap.get(latestRain.villageId)?.name) ||
      (latestCrop && villagesMap.get(latestCrop.villageId)?.name) ||
      (latestSoil && villagesMap.get(latestSoil.villageId)?.name) ||
      '';

    return {
      hasRecords,
      latestRain,
      latestCrop,
      latestSoil,
      villageName,
      warningSeverity: warning.severity,
      isSample: Boolean(latestRain?.isSample || latestCrop?.isSample || latestSoil?.isSample),
      metrics,
    };
  }, [rainfallRecords, cropRecords, fieldObservations, villagesMap]);

  const weatherRef = useRef<WeatherMode>(weather);
  const liveMetricsRef = useRef<LiveSceneMetrics>(liveTelemetry.metrics);
  const themeRef = useRef(theme);
  const targetCamPosRef = useRef(new THREE.Vector3(...CAMERA_PRESETS.overview.pos));
  const targetLookAtRef = useRef(new THREE.Vector3(...CAMERA_PRESETS.overview.target));
  const isTransitioningCamRef = useRef(false);
  const resizeTriggerRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    weatherRef.current = weather;
  }, [weather]);

  useEffect(() => {
    liveMetricsRef.current = liveTelemetry.metrics;
  }, [liveTelemetry.metrics]);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    const id = window.setTimeout(() => resizeTriggerRef.current?.(), 60);
    return () => window.clearTimeout(id);
  }, [expanded]);

  const handleSelectPreset = (next: CameraPreset) => {
    setPreset(next);
    targetCamPosRef.current.set(...CAMERA_PRESETS[next].pos);
    targetLookAtRef.current.set(...CAMERA_PRESETS[next].target);
    isTransitioningCamRef.current = true;
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: false,
          alpha: false,
        });
      } catch {
        setWebglFailed(true);
        return;
      }
    }

    const isSoftwareGl = isSoftwareRenderer(renderer.getContext());
    setWebglFailed(false);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = themeRef.current === 'dark' ? 0.92 : 1.06;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));

    // Cached static shadow map: render once for crisp shadows with zero per-frame shadow overhead
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;

    const initialW = Math.max(container.clientWidth, 320);
    const initialH = Math.max(container.clientHeight, 260);
    renderer.setSize(initialW, initialH, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.cursor = 'grab';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const camera = new THREE.PerspectiveCamera(43, initialW / initialH, 0.12, 160);
    camera.position.set(...CAMERA_PRESETS.overview.pos);

    // Build full interactive true-3D Rural Bengal Paddy Scene
    const paddy = createAnimatedPaddyScene(renderer, isSoftwareGl, themeRef.current === 'dark');

    // Studio/outdoor PBR IBL reflections via RoomEnvironment + PMREMGenerator (makes brass, steel, & glass gleam!)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new RoomEnvironment();
    const envRT = pmrem.fromScene(envScene, 0.04);
    paddy.scene.environment = envRT.texture;
    paddy.scene.environmentIntensity = themeRef.current === 'dark' ? 0.45 : 0.72;
    envScene.dispose();

    // Smooth damped OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS.overview.target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = true;
    controls.panSpeed = 0.55;
    controls.rotateSpeed = 0.65;
    controls.zoomSpeed = 0.75;
    controls.minDistance = 2.0;
    controls.maxDistance = 14.5;
    controls.minPolarAngle = 0.24;
    controls.maxPolarAngle = Math.PI * 0.488;
    controls.update();

    let isUserInteracting = false;
    const onControlStart = () => {
      isTransitioningCamRef.current = false;
      isUserInteracting = true;
      renderer.domElement.style.cursor = 'grabbing';
    };
    const onControlEnd = () => {
      isUserInteracting = false;
      renderer.domElement.style.cursor = 'grab';
    };
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('end', onControlEnd);

    // Bake static shadows once on initial mount
    if (!isSoftwareGl) {
      renderer.shadowMap.needsUpdate = true;
    }

    let lastW = initialW;
    let lastH = initialH;
    let resizeRafId = 0;
    let disposed = false;

    const applyResize = () => {
      if (disposed) return;
      const w = Math.max(Math.round(container.clientWidth), 1);
      const h = Math.max(Math.round(container.clientHeight), 1);
      if (w === lastW && h === lastH) return;
      lastW = w;
      lastH = h;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      renderer.render(paddy.scene, camera);
    };

    const scheduleResize = () => {
      if (resizeRafId) cancelAnimationFrame(resizeRafId);
      resizeRafId = requestAnimationFrame(() => {
        resizeRafId = 0;
        applyResize();
      });
    };
    resizeTriggerRef.current = scheduleResize;

    const resizeObserver = new ResizeObserver(scheduleResize);
    resizeObserver.observe(container);

    // Pre-allocated animation scratch objects (zero per-frame GC allocations)
    const dummy = new THREE.Object3D();
    let frameId = 0;
    let isInViewport = true;
    let isTabVisible = !document.hidden;
    let isRunning = false;
    let lastTime = performance.now();
    let elapsed = 0;

    let curRain = liveMetricsRef.current.rainStrength;
    let curGaugeMm = liveMetricsRef.current.gaugeMm;
    let curWaterY = liveMetricsRef.current.soilWaterY;
    let curWaterOpacity = liveMetricsRef.current.soilOpacity;
    let curCropScale = liveMetricsRef.current.cropHeightScale;
    let curMaturity = liveMetricsRef.current.cropMaturity;
    let curStress = liveMetricsRef.current.cropStress;
    let curWind = liveMetricsRef.current.windStrength;
    let lastDarkState = themeRef.current === 'dark';

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function step(dt: number) {
      const mode = weatherRef.current;
      const live = liveMetricsRef.current;
      const isDark = themeRef.current === 'dark';

      const targetRain =
        mode === 'live'
          ? live.rainStrength
          : mode === 'sun'
            ? 0.0
            : mode === 'shower'
              ? 0.56
              : 1.0;

      const targetGaugeMm =
        mode === 'live'
          ? live.gaugeMm
          : mode === 'sun'
            ? 14
            : mode === 'shower'
              ? 44
              : 80;

      const targetWaterY =
        mode === 'live'
          ? live.soilWaterY
          : mode === 'sun'
            ? 0.02
            : mode === 'shower'
              ? 0.045
              : 0.072;

      const targetWaterOpacity =
        mode === 'live'
          ? live.soilOpacity
          : mode === 'sun'
            ? 0.88
            : mode === 'shower'
              ? 0.92
              : 0.96;

      const targetWind =
        mode === 'live'
          ? live.windStrength
          : mode === 'sun'
            ? 0.6
            : mode === 'shower'
              ? 1.2
              : 1.85;

      const damp = 1 - Math.exp(-3.4 * dt);
      curRain += (targetRain - curRain) * damp;
      curGaugeMm += (targetGaugeMm - curGaugeMm) * damp;
      curWaterY += (targetWaterY - curWaterY) * damp;
      curWaterOpacity += (targetWaterOpacity - curWaterOpacity) * damp;
      curCropScale += (live.cropHeightScale - curCropScale) * damp;
      curMaturity += (live.cropMaturity - curMaturity) * damp;
      curStress += (live.cropStress - curStress) * damp;
      curWind += (targetWind - curWind) * damp;

      elapsed += dt;

      // Multi-harmonic natural Bengal field wind gusts
      const gustEnvelope =
        1.0 + Math.sin(elapsed * 0.48) * 0.24 + Math.sin(elapsed * 1.17 + 0.8) * 0.12;
      const effectiveWind = Math.max(0.28, curWind * gustEnvelope);

      // Sync sky, atmosphere, lighting, and exposure smoothly
      if (isDark !== lastDarkState) {
        lastDarkState = isDark;
        renderer.toneMappingExposure = isDark ? 0.92 : 1.06;
        paddy.scene.environmentIntensity = isDark ? 0.45 : 0.72;
      }
      paddy.updateAtmosphere(curRain, isDark);

      // Update custom GLSL shaders (sky clouds, mirror paddy water, swaying rice blades, golden panicles)
      paddy.skyUniforms.uTime.value = elapsed;
      paddy.waterUniforms.uTime.value = elapsed;
      paddy.waterUniforms.uRainIntensity.value = curRain;
      paddy.waterUniforms.uOpacity.value = curWaterOpacity;
      paddy.waterPlane.position.y = curWaterY;

      paddy.paddyUniforms.uTime.value = elapsed;
      paddy.paddyUniforms.uWind.value = effectiveWind;
      paddy.paddyUniforms.uCropScale.value = curCropScale;
      paddy.paddyUniforms.uMaturity.value = curMaturity;
      paddy.paddyUniforms.uStress.value = curStress;

      paddy.panicleUniforms.uTime.value = elapsed;
      paddy.panicleUniforms.uWind.value = effectiveWind;
      paddy.panicleUniforms.uCropScale.value = curCropScale;
      paddy.panicleMesh.visible = curMaturity > 0.28;

      // Calibrated 0–100 mm rain gauge water column + meniscus
      const fillFrac = Math.max(0.012, Math.min(1.0, curGaugeMm / 100));
      paddy.rainGaugeWater.scale.y = fillFrac;
      paddy.rainGaugeWater.visible = curGaugeMm > 0.4;
      paddy.rainGaugeMeniscus.position.y = 0.88 + fillFrac * 1.05;
      paddy.rainGaugeMeniscus.visible = curGaugeMm > 0.4;

      // Funnel rim micro-splash droplets during active rainfall
      const splashCount = paddy.funnelSplashMesh.count;
      const splashVisible = curRain > 0.05;
      paddy.funnelSplashMesh.visible = splashVisible;
      if (splashVisible) {
        const sData = paddy.funnelSplashData;
        for (let i = 0; i < splashCount; i++) {
          const ang = sData[i * 3 + 0];
          const phase = (sData[i * 3 + 1] + elapsed * sData[i * 3 + 2]) % 1;
          const r = 0.06 + phase * 0.16;
          const y = Math.sin(phase * Math.PI) * (0.09 + curRain * 0.09);
          const sc = (1 - phase) * (0.65 + curRain * 0.5);
          dummy.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.setScalar(sc);
          dummy.updateMatrix();
          paddy.funnelSplashMesh.setMatrixAt(i, dummy.matrix);
        }
        paddy.funnelSplashMesh.instanceMatrix.needsUpdate = true;
      }

      // Instanced falling diagonal monsoon rain streaks
      const rainCount = paddy.rainMesh.count;
      const activeRainCount = curRain < 0.03 ? 0 : Math.floor(rainCount * Math.min(1, curRain * 1.1));
      paddy.rainMesh.visible = activeRainCount > 0;
      if (activeRainCount > 0) {
        const rData = paddy.rainData;
        const windTilt = 0.11 + curWind * 0.06;
        for (let i = 0; i < rainCount; i++) {
          if (i >= activeRainCount) {
            dummy.scale.setScalar(0);
            dummy.updateMatrix();
            paddy.rainMesh.setMatrixAt(i, dummy.matrix);
            continue;
          }
          let rx = rData[i * 4 + 0];
          let ry = rData[i * 4 + 1];
          const rz = rData[i * 4 + 2];
          const speed = rData[i * 4 + 3] * (0.75 + curRain * 0.55);

          ry -= speed * dt;
          rx -= windTilt * speed * dt;
          if (ry < 0.02) {
            ry = 10.5 + (i % 7) * 0.35;
            rx = ((i * 1.73) % 20) - 10;
          }
          rData[i * 4 + 0] = rx;
          rData[i * 4 + 1] = ry;

          dummy.position.set(rx, ry, rz);
          dummy.rotation.set(0, 0, -windTilt);
          dummy.scale.set(1, 0.75 + curRain * 0.6, 1);
          dummy.updateMatrix();
          paddy.rainMesh.setMatrixAt(i, dummy.matrix);
        }
        paddy.rainMesh.instanceMatrix.needsUpdate = true;
      }

      // Expanding concentric raindrop ripples across standing paddy water
      const ripCount = paddy.rippleMesh.count;
      const showRipples = curRain > 0.04 && curWaterOpacity > 0.25;
      paddy.rippleMesh.visible = showRipples;
      if (showRipples) {
        const ripData = paddy.rippleData;
        for (let i = 0; i < ripCount; i++) {
          const rx = ripData[i * 4 + 0];
          const rz = ripData[i * 4 + 1];
          let life = ripData[i * 4 + 2] + ripData[i * 4 + 3] * dt * (0.8 + curRain * 0.8);
          if (life >= 1.0) life -= 1.0;
          ripData[i * 4 + 2] = life;

          const sc = 0.25 + life * (2.6 + curRain * 1.5);
          const fade = Math.sin(life * Math.PI);
          dummy.position.set(rx, curWaterY + 0.012, rz);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(sc, fade > 0.05 ? 1 : 0, sc);
          dummy.updateMatrix();
          paddy.rippleMesh.setMatrixAt(i, dummy.matrix);
        }
        paddy.rippleMesh.instanceMatrix.needsUpdate = true;
      }

      // Gently swaying coconut palm crowns in tropical breeze
      for (let i = 0; i < paddy.palmCrowns.length; i++) {
        const crown = paddy.palmCrowns[i];
        const phase = elapsed * (1.1 + curWind * 0.35) + i * 1.35;
        crown.rotation.z = Math.sin(phase) * 0.045 * curWind;
        crown.rotation.x = Math.cos(phase * 0.82) * 0.035 * curWind;
      }

      // Softly drifting sunlit cumulus clouds
      for (let i = 0; i < paddy.cloudSprites.length; i++) {
        const sp = paddy.cloudSprites[i];
        sp.position.x += (0.14 + curWind * 0.16) * dt;
        if (sp.position.x > 34) sp.position.x = -34;
      }

      // Graceful gliding white Bengal egrets (Bok Pakhi) circling high above the paddy fields
      for (let i = 0; i < paddy.egrets.length; i++) {
        const eg = paddy.egrets[i];
        const ang = elapsed * eg.speed + eg.phase;
        const nx = eg.centerX + Math.cos(ang) * eg.radius;
        const nz = eg.centerZ + Math.sin(ang) * eg.radius * 0.65;
        const ny = eg.baseY + Math.sin(elapsed * 0.9 + eg.phase) * 0.28;
        eg.group.position.set(nx, ny, nz);
        eg.group.rotation.y = -ang;
        const flap = Math.sin(elapsed * 4.8 + eg.phase * 2.1) * 0.42;
        eg.leftWing.rotation.z = -flap;
        eg.rightWing.rotation.z = flap;
      }

      // Sunlit Paddy Butterflies hovering smoothly over rice tips (shelter when raining)
      const showButterflies = curRain < 0.28 && !isDark;
      for (let i = 0; i < paddy.butterflies.length; i++) {
        const bf = paddy.butterflies[i];
        bf.group.visible = showButterflies;
        if (!showButterflies) continue;
        const a = elapsed * bf.speed + bf.phase;
        const nx = bf.centerX + Math.cos(a) * bf.orbitR + Math.sin(a * 2.1) * 0.22;
        const nz = bf.centerZ + Math.sin(a * 0.85) * bf.orbitR * 0.8;
        const ny = bf.baseY + Math.sin(elapsed * 2.3 + bf.phase) * 0.14;
        const prevX = bf.group.position.x;
        const prevZ = bf.group.position.z;
        bf.group.position.set(nx, ny, nz);
        bf.group.rotation.y = Math.atan2(nx - prevX, nz - prevZ);
        const wingBeat = Math.sin(elapsed * 14.5 + bf.phase * 3.0) * 0.72;
        bf.leftWing.rotation.z = -wingBeat;
        bf.rightWing.rotation.z = wingBeat;
      }

      // Floating sunlit golden-hour pollen / morning mist motes
      paddy.motesPoints.position.x = Math.sin(elapsed * 0.22) * 0.45;
      paddy.motesPoints.position.y = Math.cos(elapsed * 0.31) * 0.14;

      // Smoothly transition camera when user clicks a preset button; otherwise subtle gentle cinema breathing
      if (isTransitioningCamRef.current) {
        const camLerp = 1 - Math.exp(-5.5 * dt);
        camera.position.lerp(targetCamPosRef.current, camLerp);
        controls.target.lerp(targetLookAtRef.current, camLerp);
        if (
          camera.position.distanceToSquared(targetCamPosRef.current) < 0.0004 &&
          controls.target.distanceToSquared(targetLookAtRef.current) < 0.0004
        ) {
          isTransitioningCamRef.current = false;
        }
      } else if (!isUserInteracting && !isSoftwareGl) {
        camera.position.x += Math.sin(elapsed * 0.32) * 0.00045;
        camera.position.y += Math.cos(elapsed * 0.42) * 0.00025;
      }

      controls.update();
    }

    function stopLoop() {
      isRunning = false;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      frameId = 0;
    }

    let smoothDt = 0.016;
    function startLoop() {
      if (disposed || isRunning || !isInViewport || !isTabVisible) return;
      isRunning = true;
      lastTime = performance.now();
      tick();
    }

    function tick() {
      if (disposed || !isRunning || !isInViewport || !isTabVisible) {
        isRunning = false;
        return;
      }
      const now = performance.now();
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      smoothDt = smoothDt * 0.75 + rawDt * 0.25;

      if (!prefersReducedMotion) {
        step(smoothDt);
      } else {
        controls.update();
      }

      renderer.render(paddy.scene, camera);

      if (prefersReducedMotion) {
        isRunning = false;
        return;
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((entry) => entry.isIntersecting);
        isInViewport = visible;
        if (visible && isTabVisible) {
          startLoop();
        } else {
          stopLoop();
        }
      },
      {threshold: 0.01}
    );
    intersectionObserver.observe(container);

    const onVisibilityChange = () => {
      isTabVisible = !document.hidden;
      if (isTabVisible && isInViewport) {
        startLoop();
      } else {
        stopLoop();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    step(0.016);
    startLoop();

    return () => {
      disposed = true;
      stopLoop();
      if (resizeRafId) cancelAnimationFrame(resizeRafId);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      resizeTriggerRef.current = null;
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('end', onControlEnd);
      controls.dispose();
      paddy.dispose();
      envRT.dispose();
      pmrem.dispose();
      renderer.dispose();
    };
  }, []);

  const activeMm =
    weather === 'live'
      ? liveTelemetry.latestRain
        ? liveTelemetry.latestRain.amountMm
        : 0
      : weather === 'sun'
        ? 14
        : weather === 'shower'
          ? 44
          : 80;

  const activeRainDisplay = formatRainfallValue(activeMm, rainfallUnit, lang);

  const labels =
    lang === 'bn'
      ? {
          live: 'লাইভ ডেটা',
          sun: 'রোদ',
          shower: 'বৃষ্টি',
          downpour: 'ভারী বর্ষণ',
          overview: 'মাঠের দৃশ্য',
          gauge: 'বৃষ্টিমাপক',
          horizon: 'গ্রাম ও আকাশ',
          expand: 'পূর্ণ স্ক্রিন',
          collapse: 'ছোট করুন',
          liveDbPrefix: 'লাইভ IndexedDB',
          noDbYet: 'ডেটাবেস প্রস্তুত · ঘুরিয়ে দেখুন (3D)',
          previewMode: '3D প্রিভিউ',
          warningSevere: 'ভারী বৃষ্টি সতর্কতা',
          warningAdvisory: 'বৃষ্টি পরামর্শ',
        }
      : {
          live: 'Live DB',
          sun: 'Sun',
          shower: 'Monsoon',
          downpour: 'Heavy',
          overview: 'Field',
          gauge: 'Gauge',
          horizon: 'Horizon',
          expand: 'Fullscreen',
          collapse: 'Exit Fullscreen',
          liveDbPrefix: 'Live IndexedDB',
          noDbYet: 'Interactive 3D · Drag to orbit',
          previewMode: '3D Preview',
          warningSevere: 'Heavy Rain Alert',
          warningAdvisory: 'Rain Advisory',
        };

  if (webglFailed) {
    return (
      <div className="relative w-full h-full min-h-[340px] lg:min-h-[430px] rounded-2xl overflow-hidden border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#DCEEFB] dark:bg-[#13222D]">
        <img
          src={heroPaddyPhoto}
          alt="Golden morning light over rural West Bengal paddy fields in Tapan Block"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={
        expanded
          ? 'fixed inset-0 z-50 w-screen h-screen bg-[#DCEBF5] dark:bg-[#12212C] overflow-hidden'
          : 'relative w-full h-full min-h-[340px] lg:min-h-[430px] rounded-2xl overflow-hidden border border-[#E5DCC4] dark:border-[#2A3D35] bg-[#DCEBF5] dark:bg-[#12212C] shadow-sm'
      }
    >
      {/* Isolated True-3D WebGL Canvas */}
      <div ref={mountRef} className="absolute inset-0" />

      {/* Top-Left Live IndexedDB Telemetry Strip (solid/rgba surface, zero backdrop-filter over WebGL) */}
      <div className="pointer-events-none absolute top-3 left-3 right-14 flex items-start z-10">
        <div className="px-3 py-1.5 rounded-xl bg-[#FDFBF4]/94 dark:bg-[#131E19]/94 border border-[#E5DCC4] dark:border-[#2A3D35] text-[11px] leading-snug text-[#1B2A22] dark:text-[#F6F2E7] shadow-xs max-w-full">
          {weather === 'live' ? (
            liveTelemetry.hasRecords ? (
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                <span className="font-semibold text-[#0284C7] dark:text-[#38BDF8]">
                  {labels.liveDbPrefix}
                </span>
                <span className="opacity-45" aria-hidden="true">
                  ·
                </span>
                {liveTelemetry.villageName && (
                  <>
                    <span className="font-semibold">{liveTelemetry.villageName}</span>
                    <span className="opacity-45" aria-hidden="true">
                      ·
                    </span>
                  </>
                )}
                <span className="font-mono-num font-semibold">{activeRainDisplay}</span>
                {liveTelemetry.latestSoil && (
                  <>
                    <span className="opacity-45" aria-hidden="true">
                      ·
                    </span>
                    <span>{t.soilConditions[liveTelemetry.latestSoil.soilCondition]}</span>
                  </>
                )}
                {liveTelemetry.latestCrop && (
                  <>
                    <span className="opacity-45" aria-hidden="true">
                      ·
                    </span>
                    <span>{t.growthStages[liveTelemetry.latestCrop.growthStage]}</span>
                  </>
                )}
                {(liveTelemetry.warningSeverity === 'severe' ||
                  liveTelemetry.warningSeverity === 'advisory') && (
                  <>
                    <span className="opacity-45" aria-hidden="true">
                      ·
                    </span>
                    <span
                      className={`font-semibold ${
                        liveTelemetry.warningSeverity === 'severe'
                          ? 'text-[#B91C1C] dark:text-[#FCA5A5]'
                          : 'text-[#B45309] dark:text-[#FCD34D]'
                      }`}
                    >
                      {liveTelemetry.warningSeverity === 'severe'
                        ? labels.warningSevere
                        : labels.warningAdvisory}
                    </span>
                  </>
                )}
                {liveTelemetry.isSample && (
                  <>
                    <span className="opacity-45" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-[#B47B09] dark:text-[#F0B93E]">
                      {t.common.sampleTag}
                    </span>
                  </>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-x-1.5">
                <span className="font-semibold text-[#0284C7] dark:text-[#38BDF8]">
                  {labels.liveDbPrefix}
                </span>
                <span className="opacity-45" aria-hidden="true">
                  ·
                </span>
                <span className="text-[#4E6056] dark:text-[#A3B5AC]">{labels.noDbYet}</span>
              </div>
            )
          ) : (
            <div className="flex flex-wrap items-center gap-x-1.5">
              <span className="font-semibold text-[#B47B09] dark:text-[#F0B93E]">
                {labels.previewMode}
              </span>
              <span className="opacity-45" aria-hidden="true">
                ·
              </span>
              <span className="font-mono-num font-semibold">{activeRainDisplay}</span>
              <span className="opacity-45" aria-hidden="true">
                ·
              </span>
              <span className="text-[#4E6056] dark:text-[#A3B5AC]">{t.brand.region}</span>
            </div>
          )}
        </div>
      </div>

      {/* Top-Right Fullscreen Button */}
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-label={expanded ? labels.collapse : labels.expand}
        title={expanded ? labels.collapse : labels.expand}
        className="absolute top-3 right-3 z-10 min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-xl bg-[#FDFBF4]/94 dark:bg-[#131E19]/94 border border-[#E5DCC4] dark:border-[#2A3D35] text-[#1B2A22] dark:text-[#F6F2E7] hover:bg-[#FAF3DE] dark:hover:bg-[#1D2C26] transition-colors shadow-xs cursor-pointer"
      >
        {expanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
      </button>

      {/* Always-Visible Compact Floating Bottom Control Dock */}
      <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex flex-col items-center w-[calc(100%-1rem)] sm:w-auto max-w-[96%] z-10">
        <div className="flex flex-wrap items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-2xl bg-[#FDFBF4]/95 dark:bg-[#131E19]/95 border border-[#E5DCC4] dark:border-[#2A3D35] shadow-md">
          {/* Live DB + Weather Mode Switcher */}
          <div className="inline-flex flex-wrap justify-center items-center gap-1">
            {(
              [
                {key: 'live', label: labels.live, icon: Database},
                {key: 'sun', label: labels.sun, icon: Sun},
                {key: 'shower', label: labels.shower, icon: CloudDrizzle},
                {key: 'downpour', label: labels.downpour, icon: CloudRain},
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = weather === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setWeather(item.key)}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? item.key === 'live'
                        ? 'bg-[#1E6B45] text-white'
                        : 'bg-[#0284C7] text-white'
                      : 'text-[#4E6056] dark:text-[#A3B5AC] hover:bg-[#F3EBD3] dark:hover:bg-[#1D2C26]'
                  }`}
                >
                  <Icon className="w-3 h-3 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <span className="h-4 w-px bg-[#E5DCC4] dark:bg-[#2A3D35] hidden sm:inline-block" aria-hidden="true" />

          {/* Smooth Damped 3D Camera Presets */}
          <div className="inline-flex items-center gap-1">
            {(
              [
                {key: 'overview', label: labels.overview},
                {key: 'gauge', label: labels.gauge},
                {key: 'horizon', label: labels.horizon},
              ] as const
            ).map((cam) => {
              const active = preset === cam.key;
              return (
                <button
                  key={cam.key}
                  type="button"
                  onClick={() => handleSelectPreset(cam.key)}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#FAF3DE] dark:bg-[#24332C] text-[#B47B09] dark:text-[#F0B93E]'
                      : 'text-[#4E6056] dark:text-[#A3B5AC] hover:bg-[#F3EBD3] dark:hover:bg-[#1D2C26]'
                  }`}
                >
                  <Eye className="w-3 h-3 shrink-0" />
                  <span>{cam.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
