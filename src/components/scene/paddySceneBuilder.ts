import * as THREE from 'three';
import {
  createContactShadowTexture,
  createDistantTreelineTexture,
  createPalmBarkTexture,
  createPalmFrondTexture,
  createPlasterWallTexture,
  createRainGaugeScaleTexture,
  createSoftCloudTexture,
  createSoilTextures,
  createThatchTexture,
  createTreeFoliageTexture,
  createWoodTexture,
} from './proceduralTextures';

export type WeatherMode = 'live' | 'sun' | 'shower' | 'downpour';

export interface LiveSceneMetrics {
  rainStrength: number; // 0 (sunny) .. 1 (heavy downpour)
  gaugeMm: number; // 0 .. 100 mm calibrated to cylinder ruler
  soilWaterY: number; // -0.095 (cracked dry) .. +0.075 (waterlogged)
  soilOpacity: number; // 0 (dry) .. 0.94 (flooded)
  cropHeightScale: number; // 0.32 (seedling) .. 1.18 (flowering/mature)
  cropMaturity: number; // 0 (emerald vegetative) .. 1 (golden harvest panicles)
  cropStress: number; // 0 (healthy) .. 0.65 (yellowing/wilting stress tint)
  windStrength: number; // 0.55 .. 1.85
}

export interface EgretRig {
  group: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  radius: number;
  speed: number;
  baseY: number;
  phase: number;
  centerX: number;
  centerZ: number;
}

export interface ButterflyRig {
  group: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  centerX: number;
  centerZ: number;
  baseY: number;
  orbitR: number;
  speed: number;
  phase: number;
}

export interface AnimatedPaddyScene {
  scene: THREE.Scene;
  skyUniforms: {
    uSunDir: {value: THREE.Vector3};
    uStorm: {value: number};
    uDark: {value: number};
    uTime: {value: number};
  };
  keyLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  rimLight: THREE.DirectionalLight;
  fog: THREE.FogExp2;
  waterPlane: THREE.Mesh;
  waterUniforms: {
    uTime: {value: number};
    uRainIntensity: {value: number};
    uStorm: {value: number};
    uDark: {value: number};
    uOpacity: {value: number};
    uSunDir: {value: THREE.Vector3};
    uFogColor: {value: THREE.Color};
    uFogDensity: {value: number};
  };
  paddyUniforms: {
    uTime: {value: number};
    uWind: {value: number};
    uCropScale: {value: number};
    uMaturity: {value: number};
    uStress: {value: number};
    uSunDir: {value: THREE.Vector3};
    uStorm: {value: number};
  };
  panicleMesh: THREE.InstancedMesh;
  panicleUniforms: {
    uTime: {value: number};
    uWind: {value: number};
    uCropScale: {value: number};
  };
  rainGaugeWater: THREE.Mesh;
  rainGaugeMeniscus: THREE.Mesh;
  funnelSplashMesh: THREE.InstancedMesh;
  funnelSplashData: Float32Array;
  hutWindowGlowMat: THREE.MeshStandardMaterial;
  rainMesh: THREE.InstancedMesh;
  rainData: Float32Array;
  rippleMesh: THREE.InstancedMesh;
  rippleData: Float32Array;
  motesPoints: THREE.Points;
  cloudsGroup: THREE.Group;
  cloudSprites: THREE.Sprite[];
  palmCrowns: THREE.Group[];
  egrets: EgretRig[];
  butterflies: ButterflyRig[];
  setThemePalette: (isDark: boolean) => void;
  updateAtmosphere: (storm: number, isDark: boolean) => void;
  dispose: () => void;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _tmpColA = new THREE.Color();
const _tmpColB = new THREE.Color();

function getMainBundCenterX(z: number): number {
  return 0.15 + (z + 2.4) * 0.16 + Math.sin(z * 0.24 + 0.4) * 0.42;
}

/**
 * Organic sculpted curved earthen bund (ail) with wet waterline mud, mossy shoulders, and footpath crown
 */
function createOrganicBundGeometry(
  length: number,
  zStart: number,
  centerXFn: (z: number) => number,
  widthScale = 1.0,
  heightScale = 1.0
): THREE.BufferGeometry {
  const segsZ = 72;
  const profile: Array<[number, number]> = [
    [-0.98, -0.15],
    [-0.74, 0.03],
    [-0.54, 0.23],
    [-0.34, 0.34],
    [0.0, 0.38],
    [0.34, 0.34],
    [0.54, 0.23],
    [0.74, 0.03],
    [0.98, -0.15],
  ];
  const cols = profile.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  for (let iz = 0; iz <= segsZ; iz++) {
    const tz = iz / segsZ;
    const z = zStart + tz * length;
    const cx = centerXFn(z);
    const wJitter = 1.0 + Math.sin(z * 0.72) * 0.09 + Math.cos(z * 1.85) * 0.04;
    const hJitter = 1.0 + Math.sin(z * 0.58 + 1.1) * 0.065 + Math.cos(z * 1.55) * 0.03;

    for (let ix = 0; ix < cols; ix++) {
      const [px, py] = profile[ix];
      const worldX = cx + px * widthScale * wJitter;
      const microBump =
        ix > 0 && ix < cols - 1
          ? Math.sin(z * 2.4 + ix * 1.7) * 0.016 + Math.cos(z * 5.2 - ix) * 0.008
          : 0;
      const worldY = py * heightScale * hJitter + microBump;

      positions.push(worldX, worldY, z);
      uvs.push(ix / (cols - 1), tz * 11);

      const absX = Math.abs(px);
      if (absX > 0.68) {
        colors.push(0.32, 0.27, 0.2); // dark rain-soaked shoreline mud
      } else if (absX > 0.38) {
        colors.push(0.46, 0.56, 0.28); // lush mossy bund edge
      } else {
        colors.push(0.76, 0.66, 0.5); // organic trodden clay footpath
      }
    }
  }

  for (let iz = 0; iz < segsZ; iz++) {
    for (let ix = 0; ix < cols - 1; ix++) {
      const a = iz * cols + ix;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Dense 11-blade slender gracefully arching rice hill geometry
 */
function createLushPaddyHillGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const bladeCount = 11;
  const segs = 5;
  let vertOffset = 0;

  for (let b = 0; b < bladeCount; b++) {
    const angle = (b / bladeCount) * Math.PI * 2 + (b % 3) * 0.21;
    const height = 0.62 + ((b * 17) % 10) * 0.036;
    const arch = 0.24 + (b % 3) * 0.1;
    const baseW = 0.022 + (b % 2) * 0.005;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const perpX = -sinA;
    const perpZ = cosA;
    const radialOffset = 0.02 + (b % 3) * 0.016;

    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const y = Math.sin(t * Math.PI * 0.56) * height;
      const outward = radialOffset + Math.pow(t, 1.72) * arch;
      const halfW = baseW * (1 - Math.pow(t, 1.2) * 0.92);
      const cx = cosA * outward;
      const cz = sinA * outward;

      positions.push(cx - perpX * halfW, y, cz - perpZ * halfW);
      positions.push(cx + perpX * halfW, y, cz + perpZ * halfW);
      uvs.push(0, t, 1, t);
    }

    for (let s = 0; s < segs; s++) {
      const i0 = vertOffset + s * 2;
      indices.push(i0, i0 + 1, i0 + 2, i0 + 1, i0 + 3, i0 + 2);
    }
    vertOffset += (segs + 1) * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Drooping golden rice panicle earheads
 */
function createPanicleGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const stalks = 3;
  const segs = 5;
  let offset = 0;

  for (let k = 0; k < stalks; k++) {
    const a = (k / stalks) * Math.PI * 2 + 0.5;
    const cosA = Math.cos(a);
    const sinA = Math.sin(a);
    const perpX = -sinA;
    const perpZ = cosA;
    const h = 0.86 + k * 0.06;

    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const y = h * (0.62 + Math.sin(t * Math.PI * 0.78) * 0.42 - t * t * 0.26);
      const r = 0.05 + t * 0.36;
      const halfW = 0.024 * Math.sin(t * Math.PI * 0.85 + 0.15) + 0.006;

      const cx = cosA * r;
      const cz = sinA * r;
      positions.push(cx - perpX * halfW, y, cz - perpZ * halfW);
      positions.push(cx + perpX * halfW, y, cz + perpZ * halfW);
      uvs.push(0, t, 1, t);
    }

    for (let s = 0; s < segs; s++) {
      const i0 = offset + s * 2;
      indices.push(i0, i0 + 1, i0 + 2, i0 + 1, i0 + 3, i0 + 2);
    }
    offset += (segs + 1) * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createBundGrassGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let offset = 0;

  for (let b = 0; b < 7; b++) {
    const a = (b / 7) * Math.PI * 2 + (b % 2) * 0.28;
    const h = 0.22 + (b % 3) * 0.095;
    const arch = 0.13 + (b % 2) * 0.07;
    const cosA = Math.cos(a);
    const sinA = Math.sin(a);
    const px = -sinA;
    const pz = cosA;

    for (let s = 0; s <= 3; s++) {
      const t = s / 3;
      const y = t * h;
      const out = t * t * arch;
      const hw = 0.02 * (1 - t * 0.9);
      positions.push(cosA * out - px * hw, y, sinA * out - pz * hw);
      positions.push(cosA * out + px * hw, y, sinA * out + pz * hw);
      uvs.push(0, t, 1, t);
    }
    for (let s = 0; s < 3; s++) {
      const i0 = offset + s * 2;
      indices.push(i0, i0 + 1, i0 + 2, i0 + 1, i0 + 3, i0 + 2);
    }
    offset += 8;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Custom GLSL Rayleigh-inspired Atmospheric Sky Dome with golden afternoon sun & monsoon clouds
 */
function createAtmosphericSkyDome(sunDir: THREE.Vector3, initialDark: boolean): {
  mesh: THREE.Mesh;
  uniforms: AnimatedPaddyScene['skyUniforms'];
} {
  const uniforms: AnimatedPaddyScene['skyUniforms'] = {
    uSunDir: {value: sunDir.clone()},
    uStorm: {value: 0.35},
    uDark: {value: initialDark ? 1.0 : 0.0},
    uTime: {value: 0.0},
  };

  const skyMat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform float uStorm;
      uniform float uDark;
      uniform float uTime;
      varying vec3 vWorldDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.52;
        for (int i = 0; i < 3; i++) {
          v += a * vnoise(p);
          p = p * 2.04 + vec2(13.1, 7.7);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, 0.0, 1.0);

        vec3 dayZenith = vec3(0.08, 0.39, 0.78);
        vec3 dayMid    = vec3(0.36, 0.69, 0.94);
        vec3 dayHoriz  = vec3(0.99, 0.91, 0.75);

        vec3 stormZenith = vec3(0.16, 0.24, 0.33);
        vec3 stormMid    = vec3(0.32, 0.42, 0.51);
        vec3 stormHoriz  = vec3(0.60, 0.67, 0.74);

        vec3 nightZenith = vec3(0.03, 0.08, 0.15);
        vec3 nightMid    = vec3(0.07, 0.16, 0.26);
        vec3 nightHoriz  = vec3(0.15, 0.23, 0.30);

        vec3 zCol = mix(mix(dayZenith, stormZenith, uStorm), nightZenith, uDark);
        vec3 mCol = mix(mix(dayMid, stormMid, uStorm), nightMid, uDark);
        vec3 hCol = mix(mix(dayHoriz, stormHoriz, uStorm), nightHoriz, uDark);

        vec3 col = mix(hCol, mCol, smoothstep(0.0, 0.22, h));
        col = mix(col, zCol, smoothstep(0.18, 0.76, h));

        // Layered photographic fbm sunlit cumulus & monsoon clouds in sky dome
        if (dir.y > 0.012) {
          vec2 skyUv = dir.xz / (dir.y + 0.19) * 1.15 + vec2(uTime * 0.012, uTime * 0.004);
          float n = fbm(skyUv * 1.55);
          float cloudMask = smoothstep(0.42 - uStorm * 0.18, 0.78, n) * smoothstep(0.012, 0.18, h);
          vec3 cloudLit = mix(vec3(1.0, 0.98, 0.92), vec3(0.48, 0.55, 0.63), uStorm);
          vec3 cloudShadow = mix(vec3(0.76, 0.84, 0.92), vec3(0.25, 0.31, 0.39), uStorm);
          float cloudShade = smoothstep(0.32, 0.76, vnoise(skyUv * 2.5 + vec2(0.24, -0.18)));
          vec3 cCol = mix(cloudShadow, cloudLit, cloudShade);
          cCol = mix(cCol, vec3(0.16, 0.25, 0.35), uDark);
          col = mix(col, cCol, cloudMask * (0.68 + uStorm * 0.26));
        }

        // Golden-hour sun disc & warm Mie scattering glow
        float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
        float sunVis = (1.0 - uStorm * 0.86) * (1.0 - uDark * 0.84);
        vec3 sunHalo = vec3(1.0, 0.85, 0.54) * pow(sunAmt, 6.0) * 0.56 * sunVis;
        vec3 sunCore = vec3(1.0, 0.98, 0.90) * smoothstep(0.9964, 0.9992, sunAmt) * 2.0 * sunVis;
        col += sunHalo + sunCore;

        // Warm sunlit horizon scattering band
        float horizMist = exp(-abs(dir.y) * 9.5);
        col = mix(col, hCol, horizMist * 0.52);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(90, 32, 20), skyMat);
  return {mesh, uniforms};
}

/**
 * Photographic Custom GLSL Mirror Paddy Water Shader:
 * - Multi-octave analytical ripples + live circular raindrop rings
 * - Schlick Fresnel sky/cloud reflection + sparkling golden sun glints
 * - Refracted muddy alluvial Bengal silt seabed + exponential fog dissolve
 */
function createPhotographicWaterMesh(
  sunDir: THREE.Vector3,
  fogColor: THREE.Color,
  fogDensity: number,
  initialDark: boolean
): {mesh: THREE.Mesh; uniforms: AnimatedPaddyScene['waterUniforms']} {
  const uniforms: AnimatedPaddyScene['waterUniforms'] = {
    uTime: {value: 0},
    uRainIntensity: {value: 0.45},
    uStorm: {value: 0.35},
    uDark: {value: initialDark ? 1.0 : 0.0},
    uOpacity: {value: 0.88},
    uSunDir: {value: sunDir.clone()},
    uFogColor: {value: fogColor.clone()},
    uFogDensity: {value: fogDensity},
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float uTime;
      uniform float uRainIntensity;
      varying vec3 vWorldPos;

      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        float w1 = sin(worldPos.x * 1.3 + uTime * 1.65) * cos(worldPos.z * 1.2 - uTime * 1.3);
        float w2 = sin((worldPos.x * 2.1 - worldPos.z * 1.9) + uTime * 2.4);
        worldPos.y += (w1 * 0.008 + w2 * 0.004) * (0.4 + uRainIntensity * 0.9);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uRainIntensity;
      uniform float uStorm;
      uniform float uDark;
      uniform float uOpacity;
      uniform vec3 uSunDir;
      uniform vec3 uFogColor;
      uniform float uFogDensity;

      varying vec3 vWorldPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.12);
        return fract(p.x * p.y);
      }

      // Analytical height gradient for crisp shimmering micro-waves + circular raindrop impacts
      vec2 waterSlope(vec2 p, float t, float rain) {
        vec2 slope = vec2(0.0);

        // 4 layered wind-driven capillary waves
        float a1 = p.x * 2.1 + p.y * 1.4 + t * 1.85;
        slope += vec2(2.1, 1.4) * cos(a1) * 0.022;

        float a2 = -p.x * 3.4 + p.y * 2.8 - t * 2.35;
        slope += vec2(-3.4, 2.8) * cos(a2) * 0.015;

        float a3 = p.x * 6.2 - p.y * 5.1 + t * 3.1;
        slope += vec2(6.2, -5.1) * cos(a3) * 0.009;

        float a4 = -p.x * 10.5 - p.y * 8.7 - t * 3.8;
        slope += vec2(-10.5, -8.7) * cos(a4) * 0.005;

        // Procedural tiled concentric raindrop impact ripples right in the water normals!
        if (rain > 0.04) {
          vec2 cell = floor(p * 0.9);
          vec2 local = fract(p * 0.9) - 0.5;
          float rnd = hash21(cell);
          float phase = fract(t * (0.75 + rnd * 0.55) + rnd * 6.28);
          vec2 center = (vec2(hash21(cell + 1.3), hash21(cell + 7.1)) - 0.5) * 0.45;
          vec2 dVec = local - center;
          float dist = length(dVec) + 0.0001;
          float ring = sin((dist - phase * 0.48) * 42.0) * exp(-abs(dist - phase * 0.48) * 14.0) * (1.0 - phase);
          slope += (dVec / dist) * ring * 0.28 * rain;
        }

        return slope * (0.75 + rain * 0.85);
      }

      vec3 sampleReflectedSky(vec3 R) {
        float h = clamp(R.y, 0.0, 1.0);
        vec3 dayZenith = vec3(0.14, 0.48, 0.84);
        vec3 dayMid    = vec3(0.48, 0.76, 0.96);
        vec3 dayHoriz  = vec3(0.99, 0.92, 0.77);

        vec3 stormZenith = vec3(0.24, 0.33, 0.43);
        vec3 stormMid    = vec3(0.44, 0.54, 0.64);
        vec3 stormHoriz  = vec3(0.68, 0.75, 0.82);

        vec3 nightZenith = vec3(0.05, 0.13, 0.23);
        vec3 nightMid    = vec3(0.12, 0.23, 0.35);
        vec3 nightHoriz  = vec3(0.22, 0.30, 0.38);

        vec3 zCol = mix(mix(dayZenith, stormZenith, uStorm), nightZenith, uDark);
        vec3 mCol = mix(mix(dayMid, stormMid, uStorm), nightMid, uDark);
        vec3 hCol = mix(mix(dayHoriz, stormHoriz, uStorm), nightHoriz, uDark);

        vec3 skyCol = mix(hCol, mCol, smoothstep(0.0, 0.28, h));
        skyCol = mix(skyCol, zCol, smoothstep(0.24, 0.82, h));

        // Soft reflected sunlit cumulus cloud patches mirroring across standing paddy water
        float cloudWave =
          sin(R.x * 5.8 + uTime * 0.16) * cos(R.z * 4.2 - uTime * 0.11) +
          0.45 * sin(R.x * 11.0 - R.z * 8.0 + uTime * 0.22);
        vec3 cloudTint = mix(vec3(1.0, 0.98, 0.92), vec3(0.58, 0.65, 0.73), uStorm);
        cloudTint = mix(cloudTint, vec3(0.20, 0.30, 0.42), uDark);
        skyCol = mix(skyCol, cloudTint, smoothstep(0.12, 0.82, cloudWave * 0.5 + 0.5) * 0.44);

        return skyCol;
      }

      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec2 slope = waterSlope(vWorldPos.xz, uTime, uRainIntensity);
        vec3 N = normalize(vec3(-slope.x, 1.0, -slope.y));

        // Enhanced shallow-paddy mirror Fresnel so sky & sunlit clouds reflect luminously between rice stalks
        float NdotV = max(dot(N, V), 0.0);
        float fresnel = 0.40 + 0.58 * pow(1.0 - NdotV, 2.1);

        // Refracted shallow Bengal alluvial paddy bed (warm sunlit olive-amber silt + soft caustics)
        float bedVar = sin(vWorldPos.x * 0.85) * cos(vWorldPos.z * 0.75) * 0.5 + 0.5;
        vec3 shallowMud = mix(vec3(0.18, 0.24, 0.15), vec3(0.30, 0.31, 0.19), bedVar);
        float caustic = pow(max(0.0, sin(vWorldPos.x * 4.5 + uTime * 1.4) * cos(vWorldPos.z * 4.2 - uTime * 1.1)), 3.0);
        shallowMud += vec3(0.16, 0.18, 0.10) * caustic * (1.0 - uStorm * 0.75) * (1.0 - uDark * 0.8);
        shallowMud = mix(shallowMud, vec3(0.06, 0.10, 0.09), uDark);

        // Reflected sky, clouds, and subtle green canopy tint near stalks
        vec3 R = reflect(-V, N);
        vec3 skyRefl = sampleReflectedSky(R);
        vec3 canopyBounce = mix(vec3(0.20, 0.42, 0.18), vec3(0.08, 0.15, 0.10), uDark);
        skyRefl = mix(skyRefl, canopyBounce, smoothstep(0.28, 0.0, R.y) * 0.18);

        vec3 col = mix(shallowMud, skyRefl, clamp(fresnel, 0.40, 0.96));

        // Razor-sharp golden afternoon sun sparkles dancing across water ripples
        vec3 sunDir = normalize(uSunDir);
        float sunVis = (1.0 - uStorm * 0.84) * (1.0 - uDark * 0.80);
        float specTight = pow(max(dot(R, sunDir), 0.0), 170.0);
        float specBroad = pow(max(dot(R, sunDir), 0.0), 22.0);
        col += vec3(1.0, 0.93, 0.70) * (specTight * 2.4 + specBroad * 0.34) * sunVis;

        // Exponential distance fog matching scene.fog seamlessly
        float dist = length(cameraPosition - vWorldPos);
        float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

        gl_FragColor = vec4(col, uOpacity);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(130, 130, 28, 28), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.025;
  mesh.renderOrder = 1;
  return {mesh, uniforms};
}

/**
 * Graceful White Bengal Paddy Egret (Bok Pakhi) gliding above the rice fields
 */
function buildBengalEgret(): EgretRig {
  const group = new THREE.Group();
  const featherMat = new THREE.MeshStandardMaterial({
    color: '#FAFBF7',
    roughness: 0.72,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const beakMat = new THREE.MeshStandardMaterial({color: '#E59B22', roughness: 0.5});

  // Slender aerodynamic body + neck + beak
  const body = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.42, 7), featherMat);
  body.rotation.x = Math.PI / 2;
  group.add(body);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.028, 0.22, 6), featherMat);
  neck.rotation.x = Math.PI / 2.4;
  neck.position.set(0, 0.03, 0.24);
  group.add(neck);

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.12, 5), beakMat);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.055, 0.36);
  group.add(beak);

  // Swept graceful white wing shape
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.quadraticCurveTo(0.28, 0.08, 0.56, -0.06);
  wingShape.quadraticCurveTo(0.28, -0.14, 0, -0.14);
  wingShape.closePath();
  const wingGeo = new THREE.ShapeGeometry(wingShape);
  wingGeo.rotateX(-Math.PI / 2);

  const leftWing = new THREE.Group();
  const lwMesh = new THREE.Mesh(wingGeo, featherMat);
  lwMesh.scale.x = -1;
  leftWing.add(lwMesh);
  leftWing.position.set(-0.04, 0.02, 0.06);
  group.add(leftWing);

  const rightWing = new THREE.Group();
  const rwMesh = new THREE.Mesh(wingGeo, featherMat);
  rightWing.add(rwMesh);
  rightWing.position.set(0.04, 0.02, 0.06);
  group.add(rightWing);

  return {
    group,
    leftWing,
    rightWing,
    radius: 6.5,
    speed: 0.24,
    baseY: 4.5,
    phase: 0,
    centerX: -1.5,
    centerZ: -5.5,
  };
}

/**
 * Delicate golden-amber & sky-blue butterfly fluttering gently above sunlit paddy panicles
 */
function buildPaddyButterfly(colorHex: string): ButterflyRig {
  const group = new THREE.Group();
  const wingMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.45,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const bodyMat = new THREE.MeshStandardMaterial({color: '#2B2118', roughness: 0.8});

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.045, 3, 6), bodyMat);
  body.rotation.x = Math.PI / 2;
  group.add(body);

  const wShape = new THREE.Shape();
  wShape.moveTo(0, 0.02);
  wShape.quadraticCurveTo(0.055, 0.048, 0.062, 0.008);
  wShape.quadraticCurveTo(0.045, -0.026, 0, -0.024);
  wShape.closePath();
  const wingGeo = new THREE.ShapeGeometry(wShape);
  wingGeo.rotateX(-Math.PI / 2);

  const leftWing = new THREE.Group();
  const lw = new THREE.Mesh(wingGeo, wingMat);
  lw.scale.x = -1;
  leftWing.add(lw);
  leftWing.position.set(-0.006, 0.004, 0);
  group.add(leftWing);

  const rightWing = new THREE.Group();
  const rw = new THREE.Mesh(wingGeo, wingMat);
  rightWing.add(rw);
  rightWing.position.set(0.006, 0.004, 0);
  group.add(rightWing);

  return {
    group,
    leftWing,
    rightWing,
    centerX: 0,
    centerZ: 0,
    baseY: 0.95,
    orbitR: 0.9,
    speed: 0.9,
    phase: 0,
  };
}

/**
 * Precision 11-part Foreground Field Rain Gauge Station (authentic weathered brass & galvanized steel)
 */
function buildRainGaugeStation(
  woodTex: {map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture},
  scaleTex: THREE.CanvasTexture,
  contactTex: THREE.CanvasTexture,
  isSoftwareGl: boolean
): {
  group: THREE.Group;
  waterColumn: THREE.Mesh;
  meniscus: THREE.Mesh;
  funnelSplashMesh: THREE.InstancedMesh;
  funnelSplashData: Float32Array;
} {
  const group = new THREE.Group();

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.5),
    new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.56,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.015;
  group.add(shadowPlane);

  const collarPoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.22, 0.0),
    new THREE.Vector2(0.19, 0.07),
    new THREE.Vector2(0.125, 0.14),
    new THREE.Vector2(0.095, 0.17),
  ];
  const woodMat = new THREE.MeshStandardMaterial({
    map: woodTex.map,
    bumpMap: woodTex.bumpMap,
    bumpScale: 0.04,
    roughness: 0.88,
    metalness: 0.0,
  });
  const collar = new THREE.Mesh(new THREE.LatheGeometry(collarPoints, 20), woodMat);
  collar.castShadow = true;
  collar.receiveShadow = true;
  group.add(collar);

  const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.094, 2.38, 16), woodMat);
  stake.position.y = 1.19;
  stake.castShadow = true;
  stake.receiveShadow = true;
  group.add(stake);

  const capPoints = [
    new THREE.Vector2(0.076, 0.0),
    new THREE.Vector2(0.088, 0.025),
    new THREE.Vector2(0.048, 0.08),
    new THREE.Vector2(0.0, 0.092),
  ];
  const stakeCap = new THREE.Mesh(
    new THREE.LatheGeometry(capPoints, 16),
    new THREE.MeshStandardMaterial({color: '#46301D', roughness: 0.85, metalness: 0.0})
  );
  stakeCap.position.y = 2.38;
  stakeCap.castShadow = true;
  group.add(stakeCap);

  // Authentic weathered field brass patina + galvanized steel clamps (never bright toy yellow!)
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#B88934',
    metalness: 0.82,
    roughness: 0.34,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: '#7E8D9B',
    metalness: 0.84,
    roughness: 0.36,
  });

  const gaugeOffsetZ = 0.26;
  [1.06, 1.88].forEach((ringY) => {
    const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.088, 0.055, 16), steelMat);
    strap.position.set(0, ringY, 0);
    group.add(strap);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.042, 0.22), steelMat);
    arm.position.set(0, ringY, 0.12);
    arm.castShadow = true;
    group.add(arm);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.184, 0.016, 12, 30), brassMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, ringY, gaugeOffsetZ);
    ring.castShadow = true;
    group.add(ring);

    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.085, 8), steelMat);
    bolt.rotation.z = Math.PI / 2;
    bolt.position.set(0, ringY, 0.095);
    group.add(bolt);
  });

  const baseCupPoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.184, 0.0),
    new THREE.Vector2(0.194, 0.055),
    new THREE.Vector2(0.174, 0.075),
  ];
  const baseCup = new THREE.Mesh(new THREE.LatheGeometry(baseCupPoints, 28), brassMat);
  baseCup.position.set(0, 0.82, gaugeOffsetZ);
  baseCup.castShadow = true;
  group.add(baseCup);

  const waterGeo = new THREE.CylinderGeometry(0.156, 0.156, 1.05, 28);
  waterGeo.translate(0, 0.525, 0);
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: '#0C7BB3',
    roughness: 0.06,
    metalness: 0.05,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.8,
  });
  const waterColumn = new THREE.Mesh(waterGeo, waterMat);
  waterColumn.position.set(0, 0.88, gaugeOffsetZ);
  waterColumn.scale.y = 0.25;
  waterColumn.renderOrder = 3;
  group.add(waterColumn);

  const meniscus = new THREE.Mesh(
    new THREE.TorusGeometry(0.153, 0.0085, 10, 30),
    new THREE.MeshStandardMaterial({
      color: '#E0F2FE',
      emissive: '#38BDF8',
      emissiveIntensity: 0.35,
      roughness: 0.1,
      metalness: 0.12,
    })
  );
  meniscus.rotation.x = Math.PI / 2;
  meniscus.position.set(0, 0.88 + 0.25 * 1.05, gaugeOffsetZ);
  meniscus.renderOrder = 4;
  group.add(meniscus);

  // Inner frosted borosilicate glass reflection wall so tube reads unmistakably solid from any angle
  const innerGlassMat = new THREE.MeshPhysicalMaterial({
    color: '#DDF2FF',
    transparent: true,
    opacity: isSoftwareGl ? 0.24 : 0.26,
    roughness: 0.08,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  const innerGlassCyl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.171, 0.171, 1.24, 32, 1, true),
    innerGlassMat
  );
  innerGlassCyl.position.set(0, 1.5, gaugeOffsetZ);
  innerGlassCyl.renderOrder = 4;
  group.add(innerGlassCyl);

  const glassMat = new THREE.MeshPhysicalMaterial({
    map: scaleTex,
    transparent: true,
    opacity: isSoftwareGl ? 0.78 : 0.9,
    roughness: 0.05,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.45,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const glassCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.176, 0.176, 1.24, 32, 1, true), glassMat);
  glassCyl.position.set(0, 1.5, gaugeOffsetZ);
  glassCyl.rotation.y = -Math.PI * 0.22;
  glassCyl.renderOrder = 5;
  group.add(glassCyl);

  // 3 slender galvanized steel support tie-rods & upper brass collar uniting base cup seamlessly to funnel
  const rodAngles = [-Math.PI * 0.72, Math.PI * 0.28, Math.PI * 0.85];
  rodAngles.forEach((ang) => {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 1.27, 8), steelMat);
    rod.position.set(
      Math.cos(ang) * 0.188,
      1.5,
      gaugeOffsetZ + Math.sin(ang) * 0.188
    );
    rod.castShadow = true;
    group.add(rod);
  });

  const upperCollar = new THREE.Mesh(new THREE.TorusGeometry(0.184, 0.015, 12, 30), brassMat);
  upperCollar.rotation.x = Math.PI / 2;
  upperCollar.position.set(0, 2.115, gaugeOffsetZ);
  upperCollar.castShadow = true;
  group.add(upperCollar);

  const funnelPoints = [
    new THREE.Vector2(0.165, 0.0),
    new THREE.Vector2(0.188, 0.02),
    new THREE.Vector2(0.246, 0.155),
    new THREE.Vector2(0.232, 0.168),
    new THREE.Vector2(0.135, 0.02),
  ];
  const funnel = new THREE.Mesh(new THREE.LatheGeometry(funnelPoints, 30), brassMat);
  funnel.position.set(0, 2.11, gaugeOffsetZ);
  funnel.castShadow = true;
  group.add(funnel);

  const splashCount = 14;
  const splashGeo = new THREE.SphereGeometry(0.011, 6, 6);
  const splashMat = new THREE.MeshBasicMaterial({
    color: '#E0F2FE',
    transparent: true,
    opacity: 0.78,
  });
  const funnelSplashMesh = new THREE.InstancedMesh(splashGeo, splashMat, splashCount);
  funnelSplashMesh.position.set(0, 2.26, gaugeOffsetZ);
  const funnelSplashData = new Float32Array(splashCount * 3);
  for (let i = 0; i < splashCount; i++) {
    funnelSplashData[i * 3 + 0] = (i / splashCount) * Math.PI * 2;
    funnelSplashData[i * 3 + 1] = Math.random();
    funnelSplashData[i * 3 + 2] = 1.6 + Math.random() * 1.4;
  }
  group.add(funnelSplashMesh);

  return {group, waterColumn, meniscus, funnelSplashMesh, funnelSplashData};
}

function buildBengalHomestead(
  thatchTex: {map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture},
  plasterTex: {map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture},
  woodTex: {map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture},
  contactTex: THREE.CanvasTexture
): {group: THREE.Group; windowGlowMat: THREE.MeshStandardMaterial} {
  const group = new THREE.Group();

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(6.0, 4.8),
    new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.46,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  group.add(shadow);

  const plinthMat = new THREE.MeshStandardMaterial({color: '#826748', roughness: 0.94, metalness: 0});
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(3.75, 0.34, 2.95), plinthMat);
  plinth.position.y = 0.17;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  const wallMat = new THREE.MeshStandardMaterial({
    map: plasterTex.map,
    bumpMap: plasterTex.bumpMap,
    bumpScale: 0.035,
    roughness: 0.92,
    metalness: 0,
  });
  const walls = new THREE.Mesh(new THREE.BoxGeometry(2.95, 1.42, 2.15), wallMat);
  walls.position.set(0, 0.34 + 0.71, -0.15);
  walls.castShadow = true;
  walls.receiveShadow = true;
  group.add(walls);

  const postMat = new THREE.MeshStandardMaterial({
    map: woodTex.map,
    bumpMap: woodTex.bumpMap,
    bumpScale: 0.025,
    roughness: 0.82,
    metalness: 0,
  });
  [-1.62, -0.58, 0.58, 1.62].forEach((px) => {
    const pFront = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.058, 1.52, 8), postMat);
    pFront.position.set(px, 1.08, 1.24);
    pFront.castShadow = true;
    group.add(pFront);
  });
  const frontBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 3.45, 8), postMat);
  frontBeam.rotation.z = Math.PI / 2;
  frontBeam.position.set(0, 1.82, 1.24);
  group.add(frontBeam);

  const roofShape = new THREE.Shape();
  roofShape.moveTo(-2.35, -0.12);
  roofShape.quadraticCurveTo(-0.96, 0.65, 0, 1.34);
  roofShape.quadraticCurveTo(0.96, 0.65, 2.35, -0.12);
  roofShape.lineTo(2.1, -0.24);
  roofShape.quadraticCurveTo(0.86, 0.44, 0, 1.04);
  roofShape.quadraticCurveTo(-0.86, 0.44, -2.1, -0.24);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 3.4,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.07,
    bevelSegments: 2,
  });
  roofGeo.center();
  const roofMat = new THREE.MeshStandardMaterial({
    map: thatchTex.map,
    bumpMap: thatchTex.bumpMap,
    bumpScale: 0.065,
    roughness: 0.94,
    metalness: 0.0,
  });
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.set(0, 2.26, 0.05);
  roof.castShadow = true;
  roof.receiveShadow = true;
  group.add(roof);

  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 3.66, 10), postMat);
  ridge.rotation.x = Math.PI / 2;
  ridge.position.set(0, 2.95, 0.05);
  group.add(ridge);

  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.12, 0.09), postMat);
  doorFrame.position.set(-0.35, 0.9, 0.93);
  group.add(doorFrame);

  const doorRecess = new THREE.Mesh(
    new THREE.BoxGeometry(0.6, 1.0, 0.1),
    new THREE.MeshStandardMaterial({color: '#20150D', roughness: 0.95})
  );
  doorRecess.position.set(-0.35, 0.86, 0.94);
  group.add(doorRecess);

  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: '#F5D68B',
    emissive: '#F59E0B',
    emissiveIntensity: 0.25,
    roughness: 0.5,
  });
  const winFrame = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.52, 0.08), postMat);
  winFrame.position.set(0.72, 1.12, 0.93);
  group.add(winFrame);

  const winPane = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.4, 0.09), windowGlowMat);
  winPane.position.set(0.72, 1.12, 0.94);
  group.add(winPane);

  // Conical golden paddy haystack (Khorer Gada)
  const stackPoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.74, 0.0),
    new THREE.Vector2(0.86, 0.65),
    new THREE.Vector2(0.78, 1.14),
    new THREE.Vector2(0.42, 1.6),
    new THREE.Vector2(0.0, 1.9),
  ];
  const haystack = new THREE.Mesh(new THREE.LatheGeometry(stackPoints, 18), roofMat);
  haystack.position.set(2.7, 0.0, -0.5);
  haystack.castShadow = true;
  haystack.receiveShadow = true;
  group.add(haystack);

  return {group, windowGlowMat};
}

/**
 * Multi-part lush rural Bengal mango / banyan shade tree (gnarled wood trunk + layered foliage domes)
 */
function buildBengalShadeTree(
  woodTex: {map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture},
  foliageTex: THREE.CanvasTexture,
  scale = 1.0
): THREE.Group {
  const tree = new THREE.Group();

  const trunkMat = new THREE.MeshStandardMaterial({
    map: woodTex.map,
    bumpMap: woodTex.bumpMap,
    bumpScale: 0.04,
    color: '#5C442E',
    roughness: 0.92,
  });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 1.9, 10), trunkMat);
  trunk.position.y = 0.95;
  trunk.castShadow = true;
  tree.add(trunk);

  // Two spreading branches
  [-1, 1].forEach((side) => {
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.12, 1.15, 8), trunkMat);
    branch.position.set(side * 0.36, 1.95, side * 0.12);
    branch.rotation.z = -side * 0.56;
    branch.castShadow = true;
    tree.add(branch);
  });

  const leafShades = ['#4B8536', '#3A702D', '#5E983A', '#2F5E27', '#538D38'];
  const puffSpecs: Array<[number, number, number, number, number]> = [
    [0.0, 2.75, 0.0, 1.38, 1.02],
    [-0.95, 2.35, 0.35, 1.05, 0.82],
    [0.98, 2.42, -0.25, 1.08, 0.85],
    [0.18, 2.45, 0.88, 0.98, 0.78],
    [-0.35, 2.55, -0.82, 1.02, 0.8],
    [0.42, 3.15, 0.18, 0.92, 0.75],
  ];

  puffSpecs.forEach(([px, py, pz, rx, ry], idx) => {
    const mat = new THREE.MeshStandardMaterial({
      map: foliageTex,
      color: leafShades[idx % leafShades.length],
      roughness: 0.82,
      metalness: 0.0,
    });
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(rx, 2), mat);
    puff.scale.set(1.0, ry / rx, 0.96);
    puff.position.set(px, py, pz);
    puff.castShadow = true;
    puff.receiveShadow = true;
    tree.add(puff);
  });

  tree.scale.setScalar(scale);
  return tree;
}

function createCurvedFrondGeometry(): THREE.BufferGeometry {
  const segsX = 8;
  const segsZ = 2;
  const len = 2.4;
  const width = 0.96;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let ix = 0; ix <= segsX; ix++) {
    const u = ix / segsX;
    const x = u * len;
    const archY = Math.sin(u * Math.PI * 0.72) * 0.42 - Math.pow(u, 2.2) * 0.64;

    for (let iz = 0; iz <= segsZ; iz++) {
      const v = iz / segsZ;
      const z = (v - 0.5) * width;
      const edgeDroop = Math.abs(v - 0.5) * -0.19 * (0.5 + u * 0.8);
      positions.push(x, archY + edgeDroop, z);
      uvs.push(u, v);
    }
  }

  const rowLen = segsZ + 1;
  for (let ix = 0; ix < segsX; ix++) {
    for (let iz = 0; iz < segsZ; iz++) {
      const a = ix * rowLen + iz;
      const b = a + 1;
      const c = a + rowLen;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildBengalPalm(
  barkTex: {map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture},
  frondGeo: THREE.BufferGeometry,
  frondMat: THREE.MeshStandardMaterial,
  height: number,
  leanX: number,
  leanZ: number
): {tree: THREE.Group; crown: THREE.Group} {
  const tree = new THREE.Group();

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(leanX * 0.25, height * 0.32, leanZ * 0.25),
    new THREE.Vector3(leanX * 0.72, height * 0.68, leanZ * 0.72),
    new THREE.Vector3(leanX, height, leanZ),
  ]);

  const trunkGeo = new THREE.TubeGeometry(curve, 18, 0.14, 10, false);
  const posAttr = trunkGeo.attributes.position;
  const centerPt = new THREE.Vector3();
  const vtx = new THREE.Vector3();
  for (let i = 0; i < posAttr.count; i++) {
    const ringIdx = Math.floor(i / 11);
    const t = Math.min(1, ringIdx / 18);
    curve.getPoint(t, centerPt);
    vtx.fromBufferAttribute(posAttr, i);
    const taper = 1.45 - t * 0.85;
    vtx.sub(centerPt).multiplyScalar(taper).add(centerPt);
    posAttr.setXYZ(i, vtx.x, vtx.y, vtx.z);
  }
  trunkGeo.computeVertexNormals();

  const trunkMat = new THREE.MeshStandardMaterial({
    map: barkTex.map,
    bumpMap: barkTex.bumpMap,
    bumpScale: 0.045,
    roughness: 0.92,
    metalness: 0,
  });
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.castShadow = true;
  tree.add(trunk);

  const crown = new THREE.Group();
  crown.position.set(leanX, height, leanZ);

  for (let i = 0; i < 12; i++) {
    const isUpper = i >= 7;
    const tierCount = isUpper ? 5 : 7;
    const tierIdx = isUpper ? i - 7 : i;
    const f = new THREE.Mesh(frondGeo, frondMat);
    f.rotation.y = (tierIdx / tierCount) * Math.PI * 2 + (isUpper ? 0.35 : 0);
    f.rotation.z = isUpper ? 0.38 + (tierIdx % 2) * 0.14 : -0.08 + (tierIdx % 3) * 0.1;
    const sc = isUpper ? 0.78 + (tierIdx % 2) * 0.1 : 0.96 + (tierIdx % 3) * 0.08;
    f.scale.setScalar(sc);
    crown.add(f);
  }

  const nutMat = new THREE.MeshStandardMaterial({color: '#6A7B2C', roughness: 0.65});
  for (let c = 0; c < 4; c++) {
    const a = (c / 4) * Math.PI * 2;
    const nut = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), nutMat);
    nut.scale.set(1, 1.18, 1);
    nut.position.set(Math.cos(a) * 0.15, -0.16, Math.sin(a) * 0.15);
    crown.add(nut);
  }

  tree.add(crown);
  return {tree, crown};
}

function buildSoftClouds(cloudTex: THREE.CanvasTexture): {
  group: THREE.Group;
  sprites: THREE.Sprite[];
} {
  const group = new THREE.Group();
  const sprites: THREE.Sprite[] = [];

  const cloudSpecs: Array<[number, number, number, number, number]> = [
    [-16, 11.8, -28, 15.5, 6.4],
    [-1, 13.4, -34, 19.0, 7.8],
    [15, 12.0, -25, 14.0, 5.8],
    [-25, 10.8, -19, 12.5, 5.2],
    [23, 12.6, -32, 16.0, 6.6],
    [7, 11.2, -21, 11.8, 4.9],
  ];

  cloudSpecs.forEach(([x, y, z, sx, sy]) => {
    const mat = new THREE.SpriteMaterial({
      map: cloudTex,
      color: '#FFFDF7',
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      fog: true,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(x, y, z);
    sprite.scale.set(sx, sy, 1);
    group.add(sprite);
    sprites.push(sprite);
  });

  return {group, sprites};
}

export function createAnimatedPaddyScene(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
  initialDark: boolean
): AnimatedPaddyScene {
  const scene = new THREE.Scene();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const sunDir = new THREE.Vector3(0.48, 0.28, -0.83).normalize();

  const fogColorDay = new THREE.Color('#DCEBF5');
  const fogColorStorm = new THREE.Color('#97AAB8');
  const fogColorDark = new THREE.Color('#12212C');

  const fog = new THREE.FogExp2(initialDark ? fogColorDark.getHex() : fogColorDay.getHex(), 0.0115);
  scene.fog = fog;
  scene.background = (initialDark ? fogColorDark : fogColorDay).clone();

  // 1. Custom GLSL Atmospheric Sky Dome
  const sky = createAtmosphericSkyDome(sunDir, initialDark);
  scene.add(sky.mesh);

  // 2. Golden-Hour Outdoor Lighting Rig (<= 3 lights, 1 shadow caster)
  const hemiLight = new THREE.HemisphereLight(
    initialDark ? '#5490BC' : '#A4D8FA',
    initialDark ? '#1E2419' : '#615D3C',
    initialDark ? 0.65 : 0.92
  );
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(
    initialDark ? '#AECDE8' : '#FFEBC2',
    initialDark ? 1.35 : 2.65
  );
  keyLight.position.copy(sunDir).multiplyScalar(24);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 48;
  keyLight.shadow.camera.left = -13;
  keyLight.shadow.camera.right = 13;
  keyLight.shadow.camera.top = 13;
  keyLight.shadow.camera.bottom = -13;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight('#F2C564', initialDark ? 0.42 : 0.92);
  rimLight.position.set(-11, 7.5, 13);
  scene.add(rimLight);

  // 3. Procedural PBR Textures
  const soilTex = createSoilTextures(maxAniso);
  const woodTex = createWoodTexture(maxAniso);
  const palmBarkTex = createPalmBarkTexture(maxAniso);
  const palmFrondTex = createPalmFrondTexture(maxAniso);
  const plasterTex = createPlasterWallTexture(maxAniso);
  const scaleTex = createRainGaugeScaleTexture(maxAniso);
  const thatchTex = createThatchTexture(maxAniso);
  const treelineTex = createDistantTreelineTexture(maxAniso);
  const foliageTex = createTreeFoliageTexture(maxAniso);
  const cloudTex = createSoftCloudTexture();
  const contactTex = createContactShadowTexture();

  // 4. Submerged Alluvial Earth Floor (revealed when live soil state is Dry!)
  const earthMat = new THREE.MeshStandardMaterial({
    map: soilTex.map,
    bumpMap: soilTex.bumpMap,
    bumpScale: 0.08,
    color: '#63513B',
    roughness: 0.94,
    metalness: 0.0,
  });
  const earthPlane = new THREE.Mesh(new THREE.PlaneGeometry(130, 130), earthMat);
  earthPlane.rotation.x = -Math.PI / 2;
  earthPlane.position.y = -0.07;
  earthPlane.receiveShadow = true;
  scene.add(earthPlane);

  // 5. Photographic Custom GLSL Fresnel Reflective Paddy Water
  const water = createPhotographicWaterMesh(sunDir, fog.color, fog.density, initialDark);
  scene.add(water.mesh);

  // 6. Organic Sculpted Curved Earthen Bunds (Ail) + Wild Bund Edge Grass
  const bundMat = new THREE.MeshStandardMaterial({
    map: soilTex.map,
    bumpMap: soilTex.bumpMap,
    bumpScale: 0.095,
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.0,
  });

  const mainBundGeo = createOrganicBundGeometry(34, -18, getMainBundCenterX, 1.0, 1.0);
  const mainBund = new THREE.Mesh(mainBundGeo, bundMat);
  mainBund.castShadow = true;
  mainBund.receiveShadow = true;
  scene.add(mainBund);

  const crossBundGeo = createOrganicBundGeometry(
    32,
    -16,
    (z) => -9.0 + Math.sin(z * 0.25) * 0.45,
    0.88,
    0.85
  );
  crossBundGeo.rotateY(Math.PI / 2);
  const crossBund = new THREE.Mesh(crossBundGeo, bundMat);
  crossBund.receiveShadow = true;
  scene.add(crossBund);

  // Wild grass tufts hugging both sloped shoulders of the bund
  const bundGrassGeo = createBundGrassGeometry();
  const bundGrassMat = new THREE.MeshStandardMaterial({
    color: '#FFFFFF',
    roughness: 0.72,
    side: THREE.DoubleSide,
  });
  const grassSpots: Array<[number, number, number]> = [];
  for (let gz = -11.5; gz <= 7.8; gz += 0.2) {
    const cx = getMainBundCenterX(gz);
    for (const side of [-1, 1]) {
      const jitterZ = Math.sin(gz * 17.3 + side * 4.1) * 0.09;
      const offsetX = side * (0.4 + Math.abs(Math.sin(gz * 9.1 + side)) * 0.3);
      if (Math.abs(gz - 1.45) < 0.44 && Math.abs(offsetX) < 0.48) continue;
      grassSpots.push([
        cx + offsetX,
        0.15 + (Math.abs(offsetX) < 0.54 ? 0.1 : 0.0),
        gz + jitterZ,
      ]);
    }
  }
  const bundGrassMesh = new THREE.InstancedMesh(bundGrassGeo, bundGrassMat, grassSpots.length);
  const gColA = new THREE.Color('#225824');
  const gColB = new THREE.Color('#568A2F');
  grassSpots.forEach(([gx, gy, gz], idx) => {
    const sc = 0.76 + ((idx * 29) % 45) / 100;
    _dummy.position.set(gx, gy, gz);
    _dummy.rotation.set(0, ((idx * 1.91) % 1) * Math.PI * 2, 0);
    _dummy.scale.set(sc, sc * (0.85 + ((idx * 13) % 30) / 100), sc);
    _dummy.updateMatrix();
    bundGrassMesh.setMatrixAt(idx, _dummy.matrix);
    _color.copy(gColA).lerp(gColB, ((idx * 37) % 100) / 100);
    bundGrassMesh.setColorAt(idx, _color);
  });
  bundGrassMesh.instanceMatrix.needsUpdate = true;
  if (bundGrassMesh.instanceColor) bundGrassMesh.instanceColor.needsUpdate = true;
  scene.add(bundGrassMesh);

  // 7. Natural Grassy Village Embankment Mound + Low Horizon 360° Distant Village Treeline
  const bankMat = new THREE.MeshStandardMaterial({
    map: soilTex.map,
    color: '#3F6232',
    roughness: 0.94,
    metalness: 0.0,
  });
  const villageMound = new THREE.Mesh(new THREE.CylinderGeometry(9.6, 13.5, 0.72, 28), bankMat);
  villageMound.position.set(-9.2, 0.22, -15.0);
  villageMound.scale.set(1.4, 1, 0.8);
  villageMound.receiveShadow = true;
  scene.add(villageMound);

  const treelineCyl = new THREE.Mesh(
    new THREE.CylinderGeometry(52, 52, 6.2, 48, 1, true),
    new THREE.MeshBasicMaterial({
      map: treelineTex,
      transparent: true,
      alphaTest: 0.14,
      side: THREE.BackSide,
      fog: true,
      depthWrite: false,
    })
  );
  treelineCyl.position.y = 2.05;
  scene.add(treelineCyl);

  // 8. Foreground Precision Field Rain Gauge Station seated flush on curved bund crest
  const gaugeZ = 1.45;
  const gaugeX = getMainBundCenterX(gaugeZ);
  const rainGauge = buildRainGaugeStation(woodTex, scaleTex, contactTex, isSoftwareGl);
  rainGauge.group.position.set(gaugeX, 0.35, gaugeZ);
  rainGauge.group.rotation.y = -0.32;
  scene.add(rainGauge.group);

  // 9. Rural Bengal Mud-and-Thatch Homestead + Haystack nestled cleanly to the midground-left
  const homestead = buildBengalHomestead(thatchTex, plasterTex, woodTex, contactTex);
  homestead.group.position.set(-8.2, 0.56, -14.2);
  homestead.group.rotation.y = 0.52;
  scene.add(homestead.group);

  // Lush Bengal village mango & banyan shade trees embracing the homestead & distant embankment
  const shadeTreeSpecs: Array<[number, number, number, number, number]> = [
    [-12.2, 0.52, -14.8, 1.15, 0.4],
    [-6.2, 0.48, -17.2, 1.05, 1.9],
    [-1.4, 0.25, -18.6, 1.25, 2.8],
    [8.2, 0.18, -18.0, 1.1, 0.9],
    [13.2, 0.18, -15.6, 1.2, 2.2],
  ];
  shadeTreeSpecs.forEach(([x, y, z, sc, rotY]) => {
    const shadeTree = buildBengalShadeTree(woodTex, foliageTex, sc);
    shadeTree.position.set(x, y, z);
    shadeTree.rotation.y = rotY;
    scene.add(shadeTree);
  });

  // 10. Authentic Bengal Coconut Palm Grove (proportioned so full feathery swaying crowns sit in-frame!)
  const frondGeo = createCurvedFrondGeometry();
  const frondMat = new THREE.MeshStandardMaterial({
    map: palmFrondTex,
    alphaTest: 0.4,
    roughness: 0.62,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const palmCrowns: THREE.Group[] = [];
  const palmSpecs: Array<[number, number, number, number, number, number]> = [
    [-11.2, 0.48, -15.8, 4.4, -0.82, 0.32],
    [-4.6, 0.42, -16.8, 4.9, 0.62, -0.22],
    [0.8, 0.2, -17.4, 4.5, -0.55, 0.28],
    [5.6, 0.2, -16.4, 4.8, 0.72, 0.24],
    [10.8, 0.2, -15.2, 4.2, -0.68, 0.3],
    [-15.2, 0.25, -13.0, 4.6, -0.64, -0.26],
  ];
  palmSpecs.forEach(([x, y, z, h, lx, lz]) => {
    const {tree, crown} = buildBengalPalm(palmBarkTex, frondGeo, frondMat, h, lx, lz);
    tree.position.set(x, y, z);
    scene.add(tree);
    palmCrowns.push(crown);
  });

  // 11. Dense Sunlit Row-Planted Paddy Field (~2,150 lush hills) with Backlit Subsurface Translucency
  const paddyUniforms = {
    uTime: {value: 0},
    uWind: {value: 1.0},
    uCropScale: {value: 0.95},
    uMaturity: {value: 0.4},
    uStress: {value: 0.0},
    uSunDir: {value: sunDir.clone()},
    uStorm: {value: 0.35},
  };

  const hillGeo = createLushPaddyHillGeometry();
  const paddyMat = new THREE.MeshStandardMaterial({
    color: '#FFFFFF',
    roughness: 0.56,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  paddyMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = paddyUniforms.uTime;
    shader.uniforms.uWind = paddyUniforms.uWind;
    shader.uniforms.uCropScale = paddyUniforms.uCropScale;
    shader.uniforms.uMaturity = paddyUniforms.uMaturity;
    shader.uniforms.uStress = paddyUniforms.uStress;
    shader.uniforms.uSunDir = paddyUniforms.uSunDir;
    shader.uniforms.uStorm = paddyUniforms.uStorm;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uTime;
         uniform float uWind;
         uniform float uCropScale;
         varying float vBladeT;
         varying vec3 vWorldPosPaddy;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vBladeT = uv.y;
         transformed.y *= uCropScale;
         vec4 worldBase = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
         float bend = smoothstep(0.04, 0.94, uv.y) * uCropScale;
         float wavePhase = worldBase.x * 0.42 + worldBase.z * 0.34 - uTime * (1.7 + uWind * 0.55);
         float gust = (sin(wavePhase) * 0.5 + 0.5) * 0.19 * uWind;
         float crossSway = sin(uTime * 2.4 + worldBase.z * 0.95 + worldBase.x * 0.5) * 0.065 * uWind;
         float flutter = cos(uTime * 4.2 + worldBase.x * 2.1) * 0.022 * uWind;
         transformed.x += (gust + crossSway + flutter) * bend;
         transformed.z += (gust * 0.55 + flutter) * bend;
         transformed.y -= abs(gust) * 0.14 * bend;
         vWorldPosPaddy = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uMaturity;
         uniform float uStress;
         uniform vec3 uSunDir;
         uniform float uStorm;
         varying float vBladeT;
         varying vec3 vWorldPosPaddy;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         // Deep wet waterline emerald AO -> vibrant Bengal chlorophyll -> luminous sunlit golden tips
         vec3 baseCol = vec3(0.04, 0.16, 0.06);
         vec3 midCol  = vec3(0.16, 0.45, 0.13);
         vec3 tipCol  = vec3(0.54, 0.72, 0.16);
         vec3 ripeTip = vec3(0.90, 0.70, 0.19);
         vec3 stressCol = vec3(0.76, 0.61, 0.18);

         vec3 bladeGrad = mix(baseCol, midCol, smoothstep(0.0, 0.44, vBladeT));
         vec3 topTarget = mix(tipCol, ripeTip, uMaturity);
         bladeGrad = mix(bladeGrad, topTarget, smoothstep(0.40, 1.0, vBladeT));
         bladeGrad = mix(bladeGrad, stressCol, uStress * smoothstep(0.24, 0.95, vBladeT));

         // Backlit subsurface scattering glow when golden sunlight shines through translucent rice leaves
         vec3 viewDir = normalize(cameraPosition - vWorldPosPaddy);
         float backlit = pow(max(dot(viewDir, -normalize(uSunDir)), 0.0), 2.8);
         vec3 sssGlow = vec3(0.48, 0.58, 0.10) * backlit * smoothstep(0.22, 0.96, vBladeT) * (1.0 - uStorm * 0.84) * 0.62;

         diffuseColor.rgb = diffuseColor.rgb * bladeGrad * 1.44 + sssGlow;`
      );
  };

  // Transplanted Bengal paddy rows (lush dense coverage with natural sunlit mirror-water lanes)
  const paddySpots: Array<[number, number, number]> = [];
  const rowStepX = 0.45;
  const colStepZ = 0.46;
  for (let gx = -12.6; gx <= 12.6; gx += rowStepX) {
    for (let gz = -9.6; gz <= 7.0; gz += colStepZ) {
      const bundX = getMainBundCenterX(gz);
      if (Math.abs(gx - bundX) < 1.04) continue;
      // Open mirror water reflection lane on right foreground so sunlit sky & clouds shimmer vividly
      if (gz > 0.6 && gz < 5.2 && gx > bundX + 1.0 && gx < bundX + 3.4) continue;
      // Subtle mirror pocket on midground-left so water gleams between paddy rows
      if (gz > -2.5 && gz < 1.4 && gx < bundX - 1.2 && gx > bundX - 3.0) continue;
      const jx = gx + Math.sin(gx * 13.7 + gz * 4.3) * 0.09;
      const jz = gz + Math.cos(gx * 6.1 + gz * 11.3) * 0.09;
      const toneVar = (Math.sin(jx * 0.36 + jz * 0.29) + 1) * 0.5;
      paddySpots.push([jx, jz, toneVar]);
    }
  }

  const paddyMesh = new THREE.InstancedMesh(hillGeo, paddyMat, paddySpots.length);
  paddyMesh.receiveShadow = true;

  const tintDeep = new THREE.Color('#5A8E52');
  const tintBright = new THREE.Color('#BBD67B');

  paddySpots.forEach(([px, pz, tone], idx) => {
    const scale = 0.86 + ((idx * 37) % 34) / 100;
    _dummy.position.set(px, -0.02, pz);
    _dummy.rotation.set(0, ((idx * 1.618) % 1) * Math.PI * 2, 0);
    _dummy.scale.set(scale, scale * (0.92 + ((idx * 17) % 24) / 100), scale);
    _dummy.updateMatrix();
    paddyMesh.setMatrixAt(idx, _dummy.matrix);

    _color.copy(tintDeep).lerp(tintBright, tone);
    paddyMesh.setColorAt(idx, _color);
  });
  paddyMesh.instanceMatrix.needsUpdate = true;
  if (paddyMesh.instanceColor) paddyMesh.instanceColor.needsUpdate = true;
  paddyMesh.computeBoundingSphere();
  scene.add(paddyMesh);

  // Golden Drooping Grain Panicles
  const panicleUniforms = {
    uTime: {value: 0},
    uWind: {value: 1.0},
    uCropScale: {value: 0.95},
  };
  const panicleGeo = createPanicleGeometry();
  const panicleMat = new THREE.MeshStandardMaterial({
    color: '#E5BC48',
    roughness: 0.64,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  panicleMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = panicleUniforms.uTime;
    shader.uniforms.uWind = panicleUniforms.uWind;
    shader.uniforms.uCropScale = panicleUniforms.uCropScale;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uTime;
         uniform float uWind;
         uniform float uCropScale;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         transformed.y *= uCropScale;
         vec4 worldBase = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
         float wavePhase = worldBase.x * 0.42 + worldBase.z * 0.34 - uTime * (1.7 + uWind * 0.55);
         float gust = (sin(wavePhase) * 0.5 + 0.5) * 0.19 * uWind;
         float crossSway = sin(uTime * 2.4 + worldBase.z * 0.95 + worldBase.x * 0.5) * 0.065 * uWind;
         transformed.x += (gust + crossSway) * uCropScale * 0.85;
         transformed.z += gust * 0.5 * uCropScale * 0.85;`
      );
  };

  const panicleSpots = paddySpots.filter((_, idx) => idx % 2 === 0);
  const panicleMesh = new THREE.InstancedMesh(panicleGeo, panicleMat, panicleSpots.length);
  panicleSpots.forEach(([px, pz], idx) => {
    const scale = 0.88 + ((idx * 23) % 28) / 100;
    _dummy.position.set(px, -0.02, pz);
    _dummy.rotation.set(0, ((idx * 2.31) % 1) * Math.PI * 2, 0);
    _dummy.scale.set(scale, scale, scale);
    _dummy.updateMatrix();
    panicleMesh.setMatrixAt(idx, _dummy.matrix);
  });
  panicleMesh.instanceMatrix.needsUpdate = true;
  panicleMesh.computeBoundingSphere();
  scene.add(panicleMesh);

  // 12. Graceful Gliding White Bengal Paddy Egrets (Bok Pakhi)
  const egrets: EgretRig[] = [
    {...buildBengalEgret(), radius: 7.4, speed: 0.22, baseY: 4.4, phase: 0.3, centerX: -1.8, centerZ: -6.2},
    {...buildBengalEgret(), radius: 9.2, speed: 0.18, baseY: 5.3, phase: 2.6, centerX: 2.2, centerZ: -8.5},
    {...buildBengalEgret(), radius: 6.0, speed: 0.26, baseY: 3.9, phase: 4.4, centerX: -4.2, centerZ: -4.8},
  ];
  egrets.forEach((eg) => {
    scene.add(eg.group);
  });

  // 12b. Sunlit Paddy Butterflies hovering near foreground rice & bund flowers
  const butterflySpecs = [
    {col: '#FBBF24', cx: -1.4, cz: 1.6, by: 0.95, r: 0.95, sp: 0.85, ph: 0.2},
    {col: '#F59E0B', cx: 1.9, cz: 0.6, by: 1.05, r: 1.1, sp: 0.72, ph: 1.9},
    {col: '#38BDF8', cx: -0.2, cz: 2.8, by: 0.88, r: 0.75, sp: 1.05, ph: 3.1},
    {col: '#FDE047', cx: 2.5, cz: 2.3, by: 1.12, r: 0.88, sp: 0.92, ph: 4.6},
    {col: '#FB923C', cx: -2.6, cz: -0.9, by: 1.02, r: 1.25, sp: 0.68, ph: 5.5},
  ];
  const butterflies: ButterflyRig[] = butterflySpecs.map((spec) => {
    const b = buildPaddyButterfly(spec.col);
    b.centerX = spec.cx;
    b.centerZ = spec.cz;
    b.baseY = spec.by;
    b.orbitR = spec.r;
    b.speed = spec.sp;
    b.phase = spec.ph;
    scene.add(b.group);
    return b;
  });

  // 13. Sunlit Golden-Hour Atmospheric Motes (floating pollen / morning mist specks)
  const moteCount = 72;
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3 + 0] = (Math.random() - 0.5) * 14;
    motePos[i * 3 + 1] = 0.6 + Math.random() * 3.4;
    motePos[i * 3 + 2] = (Math.random() - 0.5) * 12 - 1;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    color: '#FFF4C2',
    size: 0.045,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const motesPoints = new THREE.Points(moteGeo, moteMat);
  scene.add(motesPoints);

  // 14. Volumetric Soft Drifting Clouds
  const clouds = buildSoftClouds(cloudTex);
  scene.add(clouds.group);

  // 15. Instanced Falling Rain Streaks (380 slender monsoon streaks)
  const rainCount = 380;
  const rainGeo = new THREE.CylinderGeometry(0.0055, 0.0028, 0.68, 5);
  const rainMat = new THREE.MeshBasicMaterial({
    color: '#DCF2FF',
    transparent: true,
    opacity: 0.54,
    depthWrite: false,
  });
  const rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, rainCount);
  rainMesh.frustumCulled = false;
  const rainData = new Float32Array(rainCount * 4);
  for (let i = 0; i < rainCount; i++) {
    rainData[i * 4 + 0] = (Math.random() - 0.5) * 20;
    rainData[i * 4 + 1] = Math.random() * 11.5 + 0.4;
    rainData[i * 4 + 2] = (Math.random() - 0.5) * 18 - 1;
    rainData[i * 4 + 3] = 9.5 + Math.random() * 5.2;
  }
  scene.add(rainMesh);

  // 16. Instanced Concentric Raindrop Ripples on Standing Water (48 rings)
  const rippleCount = 48;
  const rippleGeo = new THREE.RingGeometry(0.045, 0.066, 22);
  rippleGeo.rotateX(-Math.PI / 2);
  const rippleMat = new THREE.MeshBasicMaterial({
    color: '#EBF8FF',
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const rippleMesh = new THREE.InstancedMesh(rippleGeo, rippleMat, rippleCount);
  rippleMesh.frustumCulled = false;
  rippleMesh.renderOrder = 2;
  const rippleData = new Float32Array(rippleCount * 4);
  for (let i = 0; i < rippleCount; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const rz = (Math.random() - 0.35) * 11;
    const bx = getMainBundCenterX(rz);
    rippleData[i * 4 + 0] = bx + side * (1.2 + Math.random() * 5.8);
    rippleData[i * 4 + 1] = rz;
    rippleData[i * 4 + 2] = Math.random();
    rippleData[i * 4 + 3] = 0.65 + Math.random() * 0.55;
  }
  scene.add(rippleMesh);

  // Unified Atmosphere Updater syncing Sky, Mirror Water, Fog, Lights, Clouds, and Golden Motes
  const updateAtmosphere = (storm: number, isDark: boolean) => {
    const s = Math.max(0, Math.min(1, storm));
    sky.uniforms.uStorm.value = s;
    sky.uniforms.uDark.value = isDark ? 1.0 : 0.0;
    water.uniforms.uStorm.value = s;
    water.uniforms.uDark.value = isDark ? 1.0 : 0.0;
    paddyUniforms.uStorm.value = s;

    if (isDark) {
      _tmpColA.copy(fogColorDark);
      fog.color.copy(_tmpColA);
      (scene.background as THREE.Color).copy(_tmpColA);
      fog.density = 0.019 + s * 0.008;

      hemiLight.color.set('#5592BD').lerp(_tmpColB.set('#385266'), s);
      hemiLight.groundColor.set('#20251B');
      hemiLight.intensity = 0.66 - s * 0.12;

      keyLight.color.set('#B4D4F0');
      keyLight.intensity = 1.4 - s * 0.45;
      rimLight.intensity = 0.45 - s * 0.15;
      homestead.windowGlowMat.emissiveIntensity = 1.25;
      moteMat.opacity = 0.0;
    } else {
      _tmpColA.copy(fogColorDay).lerp(fogColorStorm, s);
      fog.color.copy(_tmpColA);
      (scene.background as THREE.Color).copy(_tmpColA);
      fog.density = 0.0108 + s * 0.0095;

      hemiLight.color.set('#B4E2FF').lerp(_tmpColB.set('#809AAF'), s);
      hemiLight.groundColor.set('#6C643F').lerp(_tmpColB.set('#444E3D'), s);
      hemiLight.intensity = 0.98 - s * 0.14;

      keyLight.color.set('#FFF0C8').lerp(_tmpColB.set('#C9DAE8'), s);
      keyLight.intensity = 2.75 - s * 1.22;
      rimLight.intensity = 0.96 - s * 0.48;
      homestead.windowGlowMat.emissiveIntensity = 0.12 + s * 0.9;
      moteMat.opacity = Math.max(0, (1 - s * 1.4) * 0.48);
    }

    water.uniforms.uFogColor.value.copy(fog.color);
    water.uniforms.uFogDensity.value = fog.density;

    const cloudDay = _tmpColA.set(isDark ? '#3A5164' : '#FFFDF7');
    const cloudStorm = _tmpColB.set(isDark ? '#243440' : '#7B8D9B');
    cloudDay.lerp(cloudStorm, s);
    for (let i = 0; i < clouds.sprites.length; i++) {
      const spMat = clouds.sprites[i].material as THREE.SpriteMaterial;
      spMat.color.copy(cloudDay);
      spMat.opacity = isDark ? 0.52 + s * 0.26 : 0.76 + s * 0.18;
    }
  };

  const setThemePalette = (isDark: boolean) => {
    updateAtmosphere(sky.uniforms.uStorm.value, isDark);
  };

  updateAtmosphere(0.28, initialDark);

  const dispose = () => {
    scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.Points).isPoints) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) {
          m.material.forEach((mat) => mat.dispose());
        } else {
          m.material?.dispose();
        }
      } else if ((obj as THREE.Sprite).isSprite) {
        (obj as THREE.Sprite).material?.dispose();
      }
    });
    soilTex.map.dispose();
    soilTex.bumpMap.dispose();
    woodTex.map.dispose();
    woodTex.bumpMap.dispose();
    palmBarkTex.map.dispose();
    palmBarkTex.bumpMap.dispose();
    palmFrondTex.dispose();
    plasterTex.map.dispose();
    plasterTex.bumpMap.dispose();
    scaleTex.dispose();
    thatchTex.map.dispose();
    thatchTex.bumpMap.dispose();
    treelineTex.dispose();
    foliageTex.dispose();
    cloudTex.dispose();
    contactTex.dispose();
  };

  return {
    scene,
    skyUniforms: sky.uniforms,
    keyLight,
    hemiLight,
    rimLight,
    fog,
    waterPlane: water.mesh,
    waterUniforms: water.uniforms,
    paddyUniforms,
    panicleMesh,
    panicleUniforms,
    rainGaugeWater: rainGauge.waterColumn,
    rainGaugeMeniscus: rainGauge.meniscus,
    funnelSplashMesh: rainGauge.funnelSplashMesh,
    funnelSplashData: rainGauge.funnelSplashData,
    hutWindowGlowMat: homestead.windowGlowMat,
    rainMesh,
    rainData,
    rippleMesh,
    rippleData,
    motesPoints,
    cloudsGroup: clouds.group,
    cloudSprites: clouds.sprites,
    palmCrowns,
    egrets,
    butterflies,
    setThemePalette,
    updateAtmosphere,
    dispose,
  };
}
