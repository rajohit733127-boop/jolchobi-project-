import * as THREE from 'three';

function createCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

// Deterministic pseudo-random helper so procedural textures look organic and consistent
function hash2d(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Rich 512x512 alluvial soil albedo & bump maps (damp clay, organic pebbles, moss flecks, desiccation lines)
 */
export function createSoilTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const [albedoCanvas, ctx] = createCanvas(size, size);
  const [bumpCanvas, bCtx] = createCanvas(size, size);

  // Rich Bengal alluvial earth base
  ctx.fillStyle = '#5D4B36';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Broad damp patches and lighter sun-dried loam mottling
  for (let i = 0; i < 90; i++) {
    const x = hash2d(i, 51) * size;
    const y = hash2d(i, 52) * size;
    const r = 18 + hash2d(i, 53) * 48;
    const dark = hash2d(i, 54) > 0.45;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, dark ? 'rgba(54, 42, 28, 0.34)' : 'rgba(128, 106, 74, 0.28)');
    g.addColorStop(1, 'rgba(93, 75, 54, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine clods, grit, and tiny mossy flecks
  for (let i = 0; i < 4200; i++) {
    const x = hash2d(i, 1) * size;
    const y = hash2d(i, 2) * size;
    const r = 0.8 + hash2d(i, 3) * 3.8;
    const shade = hash2d(i, 4);

    if (shade < 0.36) {
      ctx.fillStyle = 'rgba(48, 36, 24, 0.42)';
      bCtx.fillStyle = 'rgba(42, 42, 42, 0.42)';
    } else if (shade < 0.74) {
      ctx.fillStyle = 'rgba(134, 110, 78, 0.36)';
      bCtx.fillStyle = 'rgba(198, 198, 198, 0.38)';
    } else if (shade < 0.9) {
      ctx.fillStyle = 'rgba(84, 108, 48, 0.28)';
      bCtx.fillStyle = 'rgba(215, 215, 215, 0.32)';
    } else {
      ctx.fillStyle = 'rgba(162, 138, 102, 0.32)';
      bCtx.fillStyle = 'rgba(232, 232, 232, 0.4)';
    }
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Subtle natural soil cracks & footpath creases
  ctx.strokeStyle = 'rgba(38, 28, 18, 0.32)';
  bCtx.strokeStyle = 'rgba(24, 24, 24, 0.48)';
  ctx.lineWidth = 1.2;
  bCtx.lineWidth = 1.6;
  for (let c = 0; c < 42; c++) {
    let x = hash2d(c, 91) * size;
    let y = hash2d(c, 92) * size;
    ctx.beginPath();
    bCtx.beginPath();
    ctx.moveTo(x, y);
    bCtx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += (hash2d(c * 7 + s, 93) - 0.5) * 28;
      y += (hash2d(c * 7 + s, 94) - 0.5) * 28;
      ctx.lineTo(x, y);
      bCtx.lineTo(x, y);
    }
    ctx.stroke();
    bCtx.stroke();
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 10);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 10);
  bumpMap.anisotropy = maxAnisotropy;

  return {map, bumpMap};
}

/**
 * Seamless tileable 256x256 procedural water ripple Normal Map
 * Built from periodic wave superpositions so tiling has zero seams
 */
export function createWaterNormalMap(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size, size);
  const img = ctx.createImageData(size, size);
  const data = img.data;

  const waves: Array<[number, number, number, number]> = [
    [2, 1, 0.38, 0.4],
    [-3, 2, 0.28, 1.3],
    [4, -3, 0.22, 2.7],
    [-5, -4, 0.16, 0.8],
    [7, 3, 0.11, 4.1],
    [-6, 7, 0.09, 2.1],
    [11, -8, 0.06, 5.2],
  ];

  const twoPi = Math.PI * 2;
  const strength = 1.65;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      let dx = 0;
      let dy = 0;

      for (let w = 0; w < waves.length; w++) {
        const [fx, fy, amp, phase] = waves[w];
        const angle = twoPi * (u * fx + v * fy) + phase;
        const c = Math.cos(angle) * amp;
        dx += c * fx;
        dy += c * fy;
      }

      let nx = -dx * strength * 0.14;
      let ny = -dy * strength * 0.14;
      let nz = 1.0;
      const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx /= len;
      ny /= len;
      nz /= len;

      const idx = (y * size + x) * 4;
      data[idx + 0] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);

  const normalMap = new THREE.CanvasTexture(canvas);
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(16, 16);
  normalMap.anisotropy = maxAnisotropy;
  return normalMap;
}

/**
 * Weathered seasoned sal-wood & bamboo grain texture
 */
export function createWoodTexture(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [canvas, ctx] = createCanvas(256, 256);
  const [bCanvas, bCtx] = createCanvas(256, 256);

  ctx.fillStyle = '#6B4D32';
  ctx.fillRect(0, 0, 256, 256);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 256, 256);

  for (let x = 0; x < 256; x += 2) {
    const n = hash2d(x, 11);
    ctx.fillStyle = n > 0.5 ? 'rgba(46, 30, 16, 0.3)' : 'rgba(156, 122, 82, 0.25)';
    ctx.fillRect(x, 0, 1 + n * 2.2, 256);
    bCtx.fillStyle = n > 0.5 ? 'rgba(38, 38, 38, 0.42)' : 'rgba(218, 218, 218, 0.35)';
    bCtx.fillRect(x, 0, 1 + n * 2.2, 256);
  }

  // Subtle weathering knots and horizontal grain bands
  for (let k = 0; k < 18; k++) {
    const kx = hash2d(k, 71) * 256;
    const ky = hash2d(k, 72) * 256;
    ctx.fillStyle = 'rgba(42, 28, 16, 0.28)';
    ctx.beginPath();
    ctx.ellipse(kx, ky, 4, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  return {map, bumpMap};
}

/**
 * Ringed coconut / Bengal date palm trunk bark texture
 */
export function createPalmBarkTexture(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [canvas, ctx] = createCanvas(256, 256);
  const [bCanvas, bCtx] = createCanvas(256, 256);

  ctx.fillStyle = '#75624E';
  ctx.fillRect(0, 0, 256, 256);
  bCtx.fillStyle = '#7C7C7C';
  bCtx.fillRect(0, 0, 256, 256);

  // Horizontal frond scar rings characteristic of rural Bengal coconut palms
  for (let y = 0; y < 256; y += 10) {
    const jitter = (hash2d(y, 33) - 0.5) * 3;
    ctx.fillStyle = 'rgba(56, 44, 34, 0.55)';
    ctx.fillRect(0, y + jitter, 256, 3.5);
    ctx.fillStyle = 'rgba(154, 136, 114, 0.35)';
    ctx.fillRect(0, y + jitter + 3.5, 256, 2.5);

    bCtx.fillStyle = 'rgba(30, 30, 30, 0.65)';
    bCtx.fillRect(0, y + jitter, 256, 3.5);
    bCtx.fillStyle = 'rgba(220, 220, 220, 0.55)';
    bCtx.fillRect(0, y + jitter + 3.5, 256, 3);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1, 5);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(1, 5);
  bumpMap.anisotropy = maxAnisotropy;

  return {map, bumpMap};
}

/**
 * Feathery alpha-cutout pinnate coconut palm frond texture (individual tapering leaflets!)
 */
export function createPalmFrondTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 256);
  ctx.clearRect(0, 0, 512, 256);

  const midY = 128;

  // Central rachis stem
  const stemGrad = ctx.createLinearGradient(0, midY, 500, midY);
  stemGrad.addColorStop(0, '#5A7A2E');
  stemGrad.addColorStop(0.6, '#769E3C');
  stemGrad.addColorStop(1, '#98B84E');
  ctx.strokeStyle = stemGrad;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(8, midY);
  ctx.quadraticCurveTo(260, midY - 6, 502, midY + 4);
  ctx.stroke();

  // Draw 34 pairs of slender tapering palm leaflets along both sides of rachis
  const pairCount = 34;
  for (let i = 0; i < pairCount; i++) {
    const t = (i + 1) / (pairCount + 1);
    const baseX = 24 + t * 468;
    const baseY = midY + Math.sin(t * Math.PI) * -4;

    // Envelope tapers at base and tip, fullest in middle
    const env = Math.sin(Math.pow(t, 0.85) * Math.PI);
    const len = 34 + env * 86;
    const width = 4.2 + env * 3.2;

    for (const side of [-1, 1]) {
      const sweepX = baseX + len * (0.48 + t * 0.32);
      const tipY = baseY + side * len * (0.94 - t * 0.2);
      const ctrlX = baseX + len * 0.28;
      const ctrlY = baseY + side * len * 0.62;

      const shade = hash2d(i, side > 0 ? 1 : 2);
      const lGrad = ctx.createLinearGradient(baseX, baseY, sweepX, tipY);
      if (shade > 0.5) {
        lGrad.addColorStop(0, '#1F5627');
        lGrad.addColorStop(0.55, '#337B35');
        lGrad.addColorStop(1, '#649D3D');
      } else {
        lGrad.addColorStop(0, '#1A4B21');
        lGrad.addColorStop(0.55, '#2A6B2D');
        lGrad.addColorStop(1, '#528C37');
      }

      ctx.fillStyle = lGrad;
      ctx.beginPath();
      ctx.moveTo(baseX - width * 0.45, baseY);
      ctx.quadraticCurveTo(ctrlX - width * 0.4, ctrlY, sweepX, tipY);
      ctx.quadraticCurveTo(ctrlX + width * 0.55, ctrlY - side * 2, baseX + width * 0.55, baseY);
      ctx.closePath();
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Weathered Bengal rural mud-and-lime cottage plaster wall texture
 */
export function createPlasterWallTexture(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [canvas, ctx] = createCanvas(256, 256);
  const [bCanvas, bCtx] = createCanvas(256, 256);

  // Warm lime-cream upper wall transitioning to earthy mud splash skirt near ground
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#EFE2C6');
  grad.addColorStop(0.68, '#E4D0AA');
  grad.addColorStop(0.84, '#B9986E');
  grad.addColorStop(1, '#8A6B49');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 256, 256);

  // Subtle hand-plastered mud texture & rain weathering streaks
  for (let i = 0; i < 1200; i++) {
    const x = hash2d(i, 61) * 256;
    const y = hash2d(i, 62) * 256;
    const r = 1 + hash2d(i, 63) * 4;
    ctx.fillStyle =
      hash2d(i, 64) > 0.5 ? 'rgba(130, 102, 68, 0.14)' : 'rgba(255, 248, 232, 0.18)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    bCtx.fillStyle = hash2d(i, 64) > 0.5 ? 'rgba(55,55,55,0.22)' : 'rgba(205,205,205,0.22)';
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.anisotropy = maxAnisotropy;

  return {map, bumpMap};
}

/**
 * Crisp 512x512 optical borosilicate glass cylinder texture calibrated 0–100 mm
 * with frosted glass edges, vertical specular reflections, and IMD 64.5 mm / 35 mm lines
 */
export function createRainGaugeScaleTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  ctx.clearRect(0, 0, 512, 512);

  // Realistic optical glass body tint & dual vertical specular highlight ribbons
  const glassGrad = ctx.createLinearGradient(0, 0, 512, 0);
  glassGrad.addColorStop(0.0, 'rgba(218, 240, 255, 0.44)');
  glassGrad.addColorStop(0.11, 'rgba(255, 255, 255, 0.72)');
  glassGrad.addColorStop(0.22, 'rgba(226, 244, 255, 0.24)');
  glassGrad.addColorStop(0.48, 'rgba(232, 246, 255, 0.16)');
  glassGrad.addColorStop(0.68, 'rgba(255, 255, 255, 0.62)');
  glassGrad.addColorStop(0.76, 'rgba(220, 240, 255, 0.26)');
  glassGrad.addColorStop(0.92, 'rgba(248, 253, 255, 0.56)');
  glassGrad.addColorStop(1.0, 'rgba(218, 240, 255, 0.44)');
  ctx.fillStyle = glassGrad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle etched frosted bands at top & bottom where glass meets brass collars
  const topRim = ctx.createLinearGradient(0, 0, 0, 42);
  topRim.addColorStop(0, 'rgba(255, 255, 255, 0.58)');
  topRim.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = topRim;
  ctx.fillRect(0, 0, 512, 42);

  const botRim = ctx.createLinearGradient(0, 470, 0, 512);
  botRim.addColorStop(0, 'rgba(255, 255, 255, 0.0)');
  botRim.addColorStop(1, 'rgba(255, 255, 255, 0.54)');
  ctx.fillStyle = botRim;
  ctx.fillRect(0, 470, 512, 42);

  // Crisp etched graduation ticks on front face of cylinder (0 mm to 100 mm)
  const centerX = 256;
  const spineX = centerX - 48;

  // Subtle translucent backing behind numbers so markings stay razor-legible over bright sky
  ctx.fillStyle = 'rgba(250, 253, 255, 0.34)';
  ctx.fillRect(spineX - 36, 44, 152, 434);

  ctx.strokeStyle = 'rgba(10, 28, 42, 0.94)';
  ctx.fillStyle = 'rgba(10, 28, 42, 0.96)';
  ctx.font = 'bold 20px "JetBrains Mono", monospace';
  ctx.textBaseline = 'middle';

  // Vertical spine line
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(spineX, 54);
  ctx.lineTo(spineX, 466);
  ctx.stroke();

  // 0 mm to 100 mm markings (step 5 mm)
  for (let mm = 0; mm <= 100; mm += 5) {
    const t = mm / 100;
    const y = 462 - t * 396;
    const isMajor = mm % 20 === 0;
    const isTen = mm % 10 === 0;
    ctx.strokeStyle =
      mm === 65
        ? 'rgba(185, 28, 28, 0.96)'
        : mm === 35
          ? 'rgba(180, 110, 8, 0.95)'
          : 'rgba(10, 28, 42, 0.92)';
    ctx.lineWidth = isMajor ? 3.8 : isTen ? 2.8 : 2.0;
    ctx.beginPath();
    ctx.moveTo(spineX, y);
    ctx.lineTo(spineX + (isMajor ? 40 : isTen ? 27 : 16), y);
    ctx.stroke();

    if (isMajor) {
      ctx.fillStyle = 'rgba(10, 28, 42, 0.98)';
      ctx.fillText(`${mm}mm`, spineX + 46, y);
    }
  }

  // IMD Heavy Rain threshold line at 64.5 mm
  const yImd = 462 - (64.5 / 100) * 396;
  ctx.strokeStyle = 'rgba(185, 28, 28, 0.92)';
  ctx.lineWidth = 2.8;
  ctx.setLineDash([7, 4]);
  ctx.beginPath();
  ctx.moveTo(spineX - 18, yImd);
  ctx.lineTo(spineX + 104, yImd);
  ctx.stroke();

  // Advisory threshold line at 35 mm
  const yAdv = 462 - (35 / 100) * 396;
  ctx.strokeStyle = 'rgba(180, 110, 8, 0.88)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(spineX - 14, yAdv);
  ctx.lineTo(spineX + 94, yAdv);
  ctx.stroke();
  ctx.setLineDash([]);

  // Vertical instrument label
  ctx.save();
  ctx.translate(spineX - 20, 260);
  ctx.rotate(-Math.PI / 2);
  ctx.font = 'bold 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = 'rgba(2, 112, 178, 0.98)';
  ctx.textAlign = 'center';
  ctx.fillText('JOLCHHOBI · 0–100mm', 0, 0);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Layered golden-brown paddy straw thatch roof texture
 */
export function createThatchTexture(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [canvas, ctx] = createCanvas(256, 256);
  const [bCanvas, bCtx] = createCanvas(256, 256);

  ctx.fillStyle = '#B88A3C';
  ctx.fillRect(0, 0, 256, 256);
  bCtx.fillStyle = '#7A7A7A';
  bCtx.fillRect(0, 0, 256, 256);

  // Horizontal overlapping courses (traditional layered straw eaves)
  for (let row = 0; row < 256; row += 32) {
    ctx.fillStyle = 'rgba(72, 48, 18, 0.34)';
    ctx.fillRect(0, row, 256, 5);
    bCtx.fillStyle = 'rgba(28, 28, 28, 0.55)';
    bCtx.fillRect(0, row, 256, 5);
  }

  for (let i = 0; i < 1400; i++) {
    const x = hash2d(i, 21) * 256;
    const y = hash2d(i, 22) * 256;
    const len = 14 + hash2d(i, 23) * 26;
    const bright = hash2d(i, 24);
    ctx.strokeStyle =
      bright > 0.62
        ? 'rgba(228, 192, 108, 0.6)'
        : bright > 0.28
          ? 'rgba(156, 112, 42, 0.54)'
          : 'rgba(92, 62, 22, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (hash2d(i, 25) - 0.5) * 4, y + len);
    ctx.stroke();

    bCtx.strokeStyle = bright > 0.5 ? 'rgba(225,225,225,0.48)' : 'rgba(35,35,35,0.48)';
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(x, y + len);
    bCtx.stroke();
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 2);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 2);
  bumpMap.anisotropy = maxAnisotropy;

  return {map, bumpMap};
}

/**
 * Seamless 360-degree distant rural Bengal village treeline panorama:
 * Low misty blue-green horizon trees, sunlit mango/banyan domes, bamboo groves, and distant palms
 */
export function createDistantTreelineTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 256;
  const [canvas, ctx] = createCanvas(w, h);
  ctx.clearRect(0, 0, w, h);

  // Far atmospheric misty blue-sage horizon band (low profile so bright sky dominates!)
  const farGrad = ctx.createLinearGradient(0, h * 0.42, 0, h);
  farGrad.addColorStop(0, '#729396');
  farGrad.addColorStop(0.5, '#547868');
  farGrad.addColorStop(1, '#36583E');
  ctx.fillStyle = farGrad;
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 6) {
    const wave =
      Math.sin((x / w) * Math.PI * 14) * 10 +
      Math.sin((x / w) * Math.PI * 30 + 1.1) * 7 +
      Math.cos((x / w) * Math.PI * 58) * 4;
    ctx.lineTo(x, h * 0.68 - wave);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // Distant feathery palm tree silhouettes poking delicately above the village treeline
  for (let p = 0; p < 22; p++) {
    const px = ((p + 0.35 + hash2d(p, 111) * 0.5) / 22) * w;
    const baseY = h * 0.72;
    const topY = h * (0.44 + hash2d(p, 112) * 0.14);
    const lean = (hash2d(p, 113) - 0.5) * 14;

    ctx.strokeStyle = 'rgba(54, 78, 60, 0.85)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(px, baseY);
    ctx.quadraticCurveTo(px + lean * 0.4, (baseY + topY) * 0.5, px + lean, topY);
    ctx.stroke();

    // Small fan of 7 distant fronds
    const crownX = px + lean;
    const crownY = topY;
    for (let f = 0; f < 7; f++) {
      const a = (f / 7) * Math.PI * 2 + hash2d(p, f);
      const r = 8 + hash2d(p + f, 115) * 6;
      ctx.strokeStyle = 'rgba(46, 74, 48, 0.88)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(crownX, crownY);
      ctx.quadraticCurveTo(
        crownX + Math.cos(a) * r * 0.6,
        crownY + Math.sin(a) * r * 0.35 - 3,
        crownX + Math.cos(a) * r,
        crownY + Math.sin(a) * r * 0.6 + 4
      );
      ctx.stroke();
    }
  }

  // Organic layered mango & banyan canopy silhouettes with warm sunlit upper crowns
  for (let i = 0; i < 88; i++) {
    const cx = (i / 88) * w + (hash2d(i, 81) - 0.5) * 12;
    const r = 13 + hash2d(i, 82) * 20;
    const cy = h * 0.82 - hash2d(i, 83) * 26;
    const g = ctx.createRadialGradient(cx + r * 0.15, cy - r * 0.35, 3, cx, cy, r);
    const tone = hash2d(i, 84);
    if (tone > 0.55) {
      g.addColorStop(0, '#5A8542'); // warm sunlit canopy crown
      g.addColorStop(0.55, '#355F34');
      g.addColorStop(1, '#1E3C24');
    } else {
      g.addColorStop(0, '#46723B');
      g.addColorStop(0.6, '#2A5130');
      g.addColorStop(1, '#1A3521');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Solid base grounding strip so treeline sits seamlessly on horizon
  const baseGrad = ctx.createLinearGradient(0, h * 0.82, 0, h);
  baseGrad.addColorStop(0, '#254829');
  baseGrad.addColorStop(1, '#1A341E');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, h * 0.86, w, h * 0.14);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Rich leafy Bengal mango / banyan foliage canopy texture for 3D village shade trees
 */
export function createTreeFoliageTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size, size);
  ctx.fillStyle = '#244A24';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 650; i++) {
    const x = hash2d(i, 141) * size;
    const y = hash2d(i, 142) * size;
    const rx = 5 + hash2d(i, 143) * 9;
    const ry = 3 + hash2d(i, 144) * 5;
    const rot = hash2d(i, 145) * Math.PI * 2;
    const shade = hash2d(i, 146);

    if (shade < 0.32) {
      ctx.fillStyle = 'rgba(22, 52, 24, 0.82)';
    } else if (shade < 0.72) {
      ctx.fillStyle = 'rgba(48, 96, 38, 0.82)';
    } else {
      ctx.fillStyle = 'rgba(98, 142, 48, 0.78)';
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Fluffy volumetric-feel soft cloud sprite texture
 */
export function createSoftCloudTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 128);
  ctx.clearRect(0, 0, 256, 128);

  const puffs: Array<[number, number, number, number]> = [
    [128, 66, 56, 0.78],
    [82, 74, 42, 0.7],
    [174, 72, 44, 0.7],
    [110, 48, 38, 0.66],
    [152, 50, 36, 0.64],
    [54, 82, 28, 0.5],
    [202, 82, 28, 0.5],
  ];

  for (const [x, y, r, a] of puffs) {
    const g = ctx.createRadialGradient(x, y - r * 0.22, r * 0.1, x, y, r);
    g.addColorStop(0, `rgba(255, 254, 246, ${a})`);
    g.addColorStop(0.55, `rgba(238, 246, 254, ${a * 0.58})`);
    g.addColorStop(1, 'rgba(220, 236, 248, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Soft radial contact shadow decal texture so props sit grounded without floating
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(14, 20, 14, 0.68)');
  grad.addColorStop(0.5, 'rgba(14, 20, 14, 0.28)');
  grad.addColorStop(1, 'rgba(14, 20, 14, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}
