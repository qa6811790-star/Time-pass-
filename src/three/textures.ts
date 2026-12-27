import * as THREE from 'three';

const textureCache = new Map<string, THREE.CanvasTexture>();
let maxAniso = 8;

export function setGlobalMaxAnisotropy(value: number) {
  maxAniso = Math.max(1, Math.min(16, Math.floor(value)));
  for (const tex of textureCache.values()) {
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
  }
}

export function getGlobalMaxAnisotropy(): number {
  return maxAniso;
}

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  aoMap: THREE.CanvasTexture;
}

const isMobileTexBudget =
  typeof navigator !== 'undefined' &&
  (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
    (typeof window !== 'undefined' && window.innerWidth < 768));

// Scale heavy procedural canvases down on Android/mobile to save VRAM (~70% reduction)
function pbrRes(desktop: number, mobile: number): number {
  return isMobileTexBudget ? mobile : desktop;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(
  key: string,
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  isColor = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

// Convert a grayscale height canvas into a smooth tangent-space normal map
function heightToNormalCanvas(heightCanvas: HTMLCanvasElement, strength = 2.0): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hCtx = heightCanvas.getContext('2d')!;
  const src = hCtx.getImageData(0, 0, w, h).data;

  const [out, outCtx] = makeCanvas(w, h);
  const dst = outCtx.createImageData(w, h);
  const d = dst.data;

  const sample = (x: number, y: number) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const hL = sample(x - 1, y);
      const hR = sample(x + 1, y);
      const hU = sample(x, y - 1);
      const hD = sample(x, y + 1);

      const nx = (hL - hR) * strength;
      const ny = (hU - hD) * strength;
      const nz = 1.0;
      const invLen = 1.0 / Math.hypot(nx, ny, nz);

      const idx = (y * w + x) * 4;
      d[idx] = Math.round(((nx * invLen) * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round(((ny * invLen) * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round(((nz * invLen) * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  outCtx.putImageData(dst, 0, 0);
  return out;
}

// Convert a grayscale height canvas into a smooth local ambient occlusion (crevice darkening) map
function heightToAoCanvas(heightCanvas: HTMLCanvasElement, minAo = 0.56, contrast = 1.65): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hCtx = heightCanvas.getContext('2d')!;
  const src = hCtx.getImageData(0, 0, w, h).data;

  const [out, outCtx] = makeCanvas(w, h);
  const dst = outCtx.createImageData(w, h);
  const d = dst.data;

  const sample = (x: number, y: number) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const center = sample(x, y);
      // 4-tap neighbor average at 2px radius approximates micro-crevice cavity occlusion fast
      const avg = (sample(x - 2, y) + sample(x + 2, y) + sample(x, y - 2) + sample(x, y + 2)) * 0.25;
      const cavity = Math.max(0, avg - center) * contrast;
      const baseLift = 0.88 + center * 0.12;
      const ao = Math.max(minAo, Math.min(1.0, baseLift - cavity));
      const v = Math.round(ao * 255);
      const idx = (y * w + x) * 4;
      d[idx] = v;
      d[idx + 1] = v;
      d[idx + 2] = v;
      d[idx + 3] = 255;
    }
  }
  outCtx.putImageData(dst, 0, 0);
  return out;
}

// Fast deterministic hash for organic noise
function hash2(x: number, y: number, seed = 0): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

// High-res 1024px Herringbone Oak Parquet PBR Set (diffuse + normal + roughness)
export function getOakPbrSet(repeatX = 3, repeatY = 3): PbrTextureSet {
  const kBase = `oak_pbr_${repeatX}_${repeatY}`;
  if (textureCache.has(`${kBase}_map`)) {
    return {
      map: textureCache.get(`${kBase}_map`)!,
      normalMap: textureCache.get(`${kBase}_nrm`)!,
      roughnessMap: textureCache.get(`${kBase}_rgh`)!,
      aoMap: textureCache.get(`${kBase}_ao`)!,
    };
  }

  const size = pbrRes(1024, 512);
  const scaleF = size / 1024;
  const [cMap, mCtx] = makeCanvas(size, size);
  const [cHeight, hCtx] = makeCanvas(size, size);
  const [cRough, rCtx] = makeCanvas(size, size);
  mCtx.scale(scaleF, scaleF);
  hCtx.scale(scaleF, scaleF);
  rCtx.scale(scaleF, scaleF);
  const logicalSize = 1024;

  mCtx.fillStyle = '#5c412d';
  mCtx.fillRect(0, 0, logicalSize, logicalSize);
  hCtx.fillStyle = '#383838';
  hCtx.fillRect(0, 0, logicalSize, logicalSize);
  rCtx.fillStyle = '#c8c8c8';
  rCtx.fillRect(0, 0, logicalSize, logicalSize);

  const plankW = 128;
  const plankH = 32;
  const tones = ['#7d5c43', '#73533b', '#866349', '#6e4e37', '#805d43', '#6b4c35', '#8b684d'];

  for (let row = 0; row < logicalSize / plankH; row++) {
    const offset = (row % 2) * (plankW / 2) + ((row % 3) * 16);
    for (let col = -1; col < logicalSize / plankW + 2; col++) {
      const x = col * plankW + offset;
      const y = row * plankH;
      const rVal = hash2(col, row, 3);
      const tone = tones[Math.floor(rVal * tones.length) % tones.length];

      // Diffuse plank base
      mCtx.fillStyle = tone;
      mCtx.fillRect(x + 1, y + 1, plankW - 2, plankH - 2);

      // Smooth linear tonal gradient along each plank
      const pg = mCtx.createLinearGradient(x, y, x + plankW, y);
      pg.addColorStop(0, `rgba(255,232,204,${0.02 + rVal * 0.05})`);
      pg.addColorStop(0.5, 'rgba(0,0,0,0)');
      pg.addColorStop(1, `rgba(34,20,10,${0.05 + (1 - rVal) * 0.06})`);
      mCtx.fillStyle = pg;
      mCtx.fillRect(x + 1, y + 1, plankW - 2, plankH - 2);

      // Height base raised above seams
      const hShade = Math.round(180 + rVal * 32);
      hCtx.fillStyle = `rgb(${hShade},${hShade},${hShade})`;
      hCtx.fillRect(x + 2, y + 2, plankW - 4, plankH - 4);

      // Satin-oiled wood roughness variation per plank (0.28..0.46)
      const rShade = Math.round(78 + rVal * 42);
      rCtx.fillStyle = `rgb(${rShade},${rShade},${rShade})`;
      rCtx.fillRect(x + 1, y + 1, plankW - 2, plankH - 2);

      // Organic wavy oak wood grain streaks
      for (let g = 0; g < 11; g++) {
        const gy = y + 3 + g * 2.4 + (hash2(col, g, row) - 0.5) * 1.6;
        const dark = hash2(g, row, col) > 0.35;
        mCtx.strokeStyle = dark ? 'rgba(42,24,12,0.16)' : 'rgba(235,200,164,0.09)';
        mCtx.lineWidth = 0.9 + (g % 2) * 0.5;
        mCtx.beginPath();
        mCtx.moveTo(x + 2, gy);
        mCtx.bezierCurveTo(
          x + plankW * 0.33,
          gy + Math.sin(g + row) * 2.2,
          x + plankW * 0.66,
          gy - Math.cos(g + col) * 2.2,
          x + plankW - 2,
          gy + (rVal - 0.5) * 1.8,
        );
        mCtx.stroke();

        hCtx.strokeStyle = dark ? 'rgba(130,130,130,0.28)' : 'rgba(235,235,235,0.18)';
        hCtx.lineWidth = 0.8;
        hCtx.beginPath();
        hCtx.moveTo(x + 2, gy);
        hCtx.lineTo(x + plankW - 2, gy);
        hCtx.stroke();
      }
    }
  }

  const cNorm = heightToNormalCanvas(cHeight, 2.2);
  const cAo = heightToAoCanvas(cHeight, 0.52, 1.8);
  return {
    map: finalizeTexture(`${kBase}_map`, cMap, repeatX, repeatY, true),
    normalMap: finalizeTexture(`${kBase}_nrm`, cNorm, repeatX, repeatY, false),
    roughnessMap: finalizeTexture(`${kBase}_rgh`, cRough, repeatX, repeatY, false),
    aoMap: finalizeTexture(`${kBase}_ao`, cAo, repeatX, repeatY, false),
  };
}

export function getHerringboneOak(repeatX = 4, repeatY = 4): THREE.CanvasTexture {
  return getOakPbrSet(repeatX, repeatY).map;
}

// High-res 1024px Calacatta Marble PBR Set (flowing veins + specular polish)
export function getMarblePbrSet(repeatX = 1, repeatY = 1): PbrTextureSet {
  const kBase = `marble_pbr_${repeatX}_${repeatY}`;
  if (textureCache.has(`${kBase}_map`)) {
    return {
      map: textureCache.get(`${kBase}_map`)!,
      normalMap: textureCache.get(`${kBase}_nrm`)!,
      roughnessMap: textureCache.get(`${kBase}_rgh`)!,
      aoMap: textureCache.get(`${kBase}_ao`)!,
    };
  }

  const realSize = pbrRes(1024, 512);
  const scaleF = realSize / 1024;
  const size = 1024;
  const [cMap, mCtx] = makeCanvas(realSize, realSize);
  const [cHeight, hCtx] = makeCanvas(realSize, realSize);
  const [cRough, rCtx] = makeCanvas(realSize, realSize);
  mCtx.scale(scaleF, scaleF);
  hCtx.scale(scaleF, scaleF);
  rCtx.scale(scaleF, scaleF);

  mCtx.fillStyle = '#efeae4';
  mCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#dcdcdc';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#2c2c2c'; // Polished glossy marble base (~0.17 roughness)
  rCtx.fillRect(0, 0, size, size);

  // Soft cloudy mineral washes
  for (let i = 0; i < 42; i++) {
    const x = hash2(i, 1, 9) * size;
    const y = hash2(i, 2, 11) * size;
    const r = 90 + hash2(i, 3, 5) * 210;
    const grad = mCtx.createRadialGradient(x, y, 8, x, y, r);
    grad.addColorStop(0, i % 3 === 0 ? 'rgba(205,196,184,0.16)' : 'rgba(176,170,164,0.11)');
    grad.addColorStop(1, 'rgba(239,234,228,0)');
    mCtx.fillStyle = grad;
    mCtx.beginPath();
    mCtx.arc(x, y, r, 0, Math.PI * 2);
    mCtx.fill();
  }

  const drawVein = (
    sx: number,
    sy: number,
    color: string,
    width: number,
    seed: number,
    roughVal: number,
  ) => {
    const drawPath = (ctx: CanvasRenderingContext2D) => {
      ctx.beginPath();
      let x = sx;
      let y = sy;
      ctx.moveTo(x, y);
      for (let step = 0; step < 36; step++) {
        x += 28 + Math.sin(step * 0.65 + seed) * 24;
        y += 22 + Math.cos(step * 0.52 + seed * 1.3) * 32;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    };
    mCtx.strokeStyle = color;
    mCtx.lineWidth = width;
    mCtx.lineCap = 'round';
    mCtx.lineJoin = 'round';
    drawPath(mCtx);

    rCtx.strokeStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
    rCtx.lineWidth = width * 1.3;
    drawPath(rCtx);

    hCtx.strokeStyle = 'rgba(180,180,180,0.4)';
    hCtx.lineWidth = width * 0.9;
    drawPath(hCtx);
  };

  drawVein(-80, 40, 'rgba(116,110,108,0.34)', 7.5, 1.1, 78);
  drawVein(80, -40, 'rgba(150,142,135,0.22)', 4.5, 2.7, 66);
  drawVein(-40, 420, 'rgba(196,162,108,0.32)', 3.6, 4.3, 44);
  drawVein(280, 220, 'rgba(110,104,102,0.24)', 3.0, 6.2, 72);
  drawVein(520, -20, 'rgba(198,164,108,0.26)', 2.8, 8.1, 40);
  drawVein(10, 680, 'rgba(132,126,120,0.2)', 5.0, 9.4, 68);
  drawVein(420, 480, 'rgba(176,146,102,0.18)', 2.4, 11.2, 46);

  const cNorm = heightToNormalCanvas(cHeight, 0.9);
  const cAo = heightToAoCanvas(cHeight, 0.72, 1.3);
  return {
    map: finalizeTexture(`${kBase}_map`, cMap, repeatX, repeatY, true),
    normalMap: finalizeTexture(`${kBase}_nrm`, cNorm, repeatX, repeatY, false),
    roughnessMap: finalizeTexture(`${kBase}_rgh`, cRough, repeatX, repeatY, false),
    aoMap: finalizeTexture(`${kBase}_ao`, cAo, repeatX, repeatY, false),
  };
}

export function getCalacattaMarble(repeatX = 2, repeatY = 2): THREE.CanvasTexture {
  return getMarblePbrSet(repeatX, repeatY).map;
}

// High-res 1024px Honed Travertine Stone PBR Set
export function getTravertinePbrSet(repeatX = 2, repeatY = 2): PbrTextureSet {
  const kBase = `trav_pbr_${repeatX}_${repeatY}`;
  if (textureCache.has(`${kBase}_map`)) {
    return {
      map: textureCache.get(`${kBase}_map`)!,
      normalMap: textureCache.get(`${kBase}_nrm`)!,
      roughnessMap: textureCache.get(`${kBase}_rgh`)!,
      aoMap: textureCache.get(`${kBase}_ao`)!,
    };
  }

  const realSize = pbrRes(1024, 512);
  const scaleF = realSize / 1024;
  const size = 1024;
  const [cMap, mCtx] = makeCanvas(realSize, realSize);
  const [cHeight, hCtx] = makeCanvas(realSize, realSize);
  const [cRough, rCtx] = makeCanvas(realSize, realSize);
  mCtx.scale(scaleF, scaleF);
  hCtx.scale(scaleF, scaleF);
  rCtx.scale(scaleF, scaleF);

  mCtx.fillStyle = '#cfbfa9';
  mCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#cccccc';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#9c9c9c';
  rCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 2) {
    const shade =
      Math.sin(y * 0.045) * 10 + Math.cos(y * 0.14) * 6 + (hash2(y, 1, 7) - 0.5) * 8;
    mCtx.fillStyle =
      shade > 0 ? `rgba(248,238,224,${shade * 0.012})` : `rgba(104,84,66,${-shade * 0.015})`;
    mCtx.fillRect(0, y, size, 2);

    const hv = Math.max(120, Math.min(235, Math.round(196 + shade * 1.4)));
    hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    hCtx.fillRect(0, y, size, 2);
  }

  // Natural tiny travertine mineral pores
  for (let i = 0; i < 420; i++) {
    const x = hash2(i, 4, 2) * size;
    const y = hash2(i, 5, 8) * size;
    const rw = 8 + hash2(i, 6, 1) * 34;
    const rh = 1.5 + hash2(i, 7, 3) * 3;
    mCtx.fillStyle = 'rgba(92,74,58,0.12)';
    mCtx.beginPath();
    mCtx.ellipse(x, y, rw, rh, 0, 0, Math.PI * 2);
    mCtx.fill();

    hCtx.fillStyle = 'rgba(100,100,100,0.45)';
    hCtx.beginPath();
    hCtx.ellipse(x, y, rw, rh, 0, 0, Math.PI * 2);
    hCtx.fill();

    rCtx.fillStyle = 'rgba(215,215,215,0.6)';
    rCtx.beginPath();
    rCtx.ellipse(x, y, rw, rh, 0, 0, Math.PI * 2);
    rCtx.fill();
  }

  // Subtle architectural stone slab joints
  mCtx.fillStyle = 'rgba(84,68,56,0.22)';
  mCtx.fillRect(0, 511, size, 2);
  mCtx.fillRect(511, 0, 2, 512);
  mCtx.fillRect(255, 512, 2, 512);
  hCtx.fillStyle = '#404040';
  hCtx.fillRect(0, 510, size, 4);
  hCtx.fillRect(510, 0, 4, 512);
  hCtx.fillRect(254, 512, 4, 512);

  const cNorm = heightToNormalCanvas(cHeight, 1.9);
  const cAo = heightToAoCanvas(cHeight, 0.5, 2.0);
  return {
    map: finalizeTexture(`${kBase}_map`, cMap, repeatX, repeatY, true),
    normalMap: finalizeTexture(`${kBase}_nrm`, cNorm, repeatX, repeatY, false),
    roughnessMap: finalizeTexture(`${kBase}_rgh`, cRough, repeatX, repeatY, false),
    aoMap: finalizeTexture(`${kBase}_ao`, cAo, repeatX, repeatY, false),
  };
}

export function getTravertine(repeatX = 2, repeatY = 2): THREE.CanvasTexture {
  return getTravertinePbrSet(repeatX, repeatY).map;
}

// High-res 1024px Venetian Plaster Wall PBR Set
export function getPlasterPbrSet(repeatX = 2, repeatY = 1): PbrTextureSet {
  const kBase = `plaster_pbr_${repeatX}_${repeatY}`;
  if (textureCache.has(`${kBase}_map`)) {
    return {
      map: textureCache.get(`${kBase}_map`)!,
      normalMap: textureCache.get(`${kBase}_nrm`)!,
      roughnessMap: textureCache.get(`${kBase}_rgh`)!,
      aoMap: textureCache.get(`${kBase}_ao`)!,
    };
  }

  const realSize = pbrRes(512, 256);
  const scaleF = realSize / 512;
  const size = 512;
  const [cMap, mCtx] = makeCanvas(realSize, realSize);
  const [cHeight, hCtx] = makeCanvas(realSize, realSize);
  const [cRough, rCtx] = makeCanvas(realSize, realSize);
  mCtx.scale(scaleF, scaleF);
  hCtx.scale(scaleF, scaleF);
  rCtx.scale(scaleF, scaleF);

  mCtx.fillStyle = '#ddd3c7';
  mCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#888888';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d4d4d4';
  rCtx.fillRect(0, 0, size, size);

  // Soft trowel plaster clouds
  for (let i = 0; i < 65; i++) {
    const x = hash2(i, 1, 13) * size;
    const y = hash2(i, 2, 17) * size;
    const r = 45 + hash2(i, 3, 19) * 110;
    const light = i % 2 === 0;
    const g = mCtx.createRadialGradient(x, y, 4, x, y, r);
    g.addColorStop(0, light ? 'rgba(246,238,228,0.12)' : 'rgba(155,140,126,0.09)');
    g.addColorStop(1, 'rgba(221,211,199,0)');
    mCtx.fillStyle = g;
    mCtx.beginPath();
    mCtx.arc(x, y, r, 0, Math.PI * 2);
    mCtx.fill();

    const hg = hCtx.createRadialGradient(x, y, 4, x, y, r);
    hg.addColorStop(0, light ? 'rgba(168,168,168,0.22)' : 'rgba(98,98,98,0.22)');
    hg.addColorStop(1, 'rgba(136,136,136,0)');
    hCtx.fillStyle = hg;
    hCtx.beginPath();
    hCtx.arc(x, y, r, 0, Math.PI * 2);
    hCtx.fill();

    const rg = rCtx.createRadialGradient(x, y, 4, x, y, r);
    rg.addColorStop(0, light ? 'rgba(182,182,182,0.22)' : 'rgba(226,226,226,0.22)');
    rg.addColorStop(1, 'rgba(212,212,212,0)');
    rCtx.fillStyle = rg;
    rCtx.beginPath();
    rCtx.arc(x, y, r, 0, Math.PI * 2);
    rCtx.fill();
  }

  const cNorm = heightToNormalCanvas(cHeight, 0.95);
  const cAo = heightToAoCanvas(cHeight, 0.72, 1.4);
  return {
    map: finalizeTexture(`${kBase}_map`, cMap, repeatX, repeatY, true),
    normalMap: finalizeTexture(`${kBase}_nrm`, cNorm, repeatX, repeatY, false),
    roughnessMap: finalizeTexture(`${kBase}_rgh`, cRough, repeatX, repeatY, false),
    aoMap: finalizeTexture(`${kBase}_ao`, cAo, repeatX, repeatY, false),
  };
}

// High-res Bouclé Upholstery Weave PBR Set
export function getBouclePbrSet(repeatX = 4, repeatY = 4): PbrTextureSet {
  const kBase = `boucle_pbr_${repeatX}_${repeatY}`;
  if (textureCache.has(`${kBase}_map`)) {
    return {
      map: textureCache.get(`${kBase}_map`)!,
      normalMap: textureCache.get(`${kBase}_nrm`)!,
      roughnessMap: textureCache.get(`${kBase}_rgh`)!,
      aoMap: textureCache.get(`${kBase}_ao`)!,
    };
  }

  const realSize = pbrRes(512, 256);
  const scaleF = realSize / 512;
  const size = 512;
  const [cMap, mCtx] = makeCanvas(realSize, realSize);
  const [cHeight, hCtx] = makeCanvas(realSize, realSize);
  const [cRough, rCtx] = makeCanvas(realSize, realSize);
  mCtx.scale(scaleF, scaleF);
  hCtx.scale(scaleF, scaleF);
  rCtx.scale(scaleF, scaleF);

  mCtx.fillStyle = '#e6ddd2';
  mCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#e4e4e4';
  rCtx.fillRect(0, 0, size, size);

  // Tactile looped bouclé yarn texture
  for (let i = 0; i < 6500; i++) {
    const x = hash2(i, 1, 21) * size;
    const y = hash2(i, 2, 23) * size;
    const r = 1.6 + hash2(i, 3, 29) * 2.4;
    const bright = i % 2 === 0;
    mCtx.fillStyle = bright ? 'rgba(255,250,244,0.22)' : 'rgba(170,154,140,0.16)';
    mCtx.beginPath();
    mCtx.arc(x, y, r, 0, Math.PI * 2);
    mCtx.fill();

    hCtx.fillStyle = bright ? 'rgba(235,235,235,0.45)' : 'rgba(72,72,72,0.45)';
    hCtx.beginPath();
    hCtx.arc(x, y, r, 0, Math.PI * 2);
    hCtx.fill();
  }

  const cNorm = heightToNormalCanvas(cHeight, 2.2);
  const cAo = heightToAoCanvas(cHeight, 0.56, 1.85);
  return {
    map: finalizeTexture(`${kBase}_map`, cMap, repeatX, repeatY, true),
    normalMap: finalizeTexture(`${kBase}_nrm`, cNorm, repeatX, repeatY, false),
    roughnessMap: finalizeTexture(`${kBase}_rgh`, cRough, repeatX, repeatY, false),
    aoMap: finalizeTexture(`${kBase}_ao`, cAo, repeatX, repeatY, false),
  };
}

// High-res 1024px Silk-Wool Area Rug PBR Set
export function getPlushRugPbrSet(): PbrTextureSet {
  const kBase = 'plush_rug_pbr';
  if (textureCache.has(`${kBase}_map`)) {
    return {
      map: textureCache.get(`${kBase}_map`)!,
      normalMap: textureCache.get(`${kBase}_nrm`)!,
      roughnessMap: textureCache.get(`${kBase}_rgh`)!,
      aoMap: textureCache.get(`${kBase}_ao`)!,
    };
  }

  const realSize = pbrRes(1024, 512);
  const scaleF = realSize / 1024;
  const size = 1024;
  const [cMap, mCtx] = makeCanvas(realSize, realSize);
  const [cHeight, hCtx] = makeCanvas(realSize, realSize);
  const [cRough, rCtx] = makeCanvas(realSize, realSize);
  mCtx.scale(scaleF, scaleF);
  hCtx.scale(scaleF, scaleF);
  rCtx.scale(scaleF, scaleF);

  mCtx.fillStyle = '#ddd3c8';
  mCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#888888';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#dcdcdc';
  rCtx.fillRect(0, 0, size, size);

  // Soft woven silk pile flecks
  for (let i = 0; i < 14000; i++) {
    const x = hash2(i, 1, 31) * size;
    const y = hash2(i, 2, 37) * size;
    const light = i % 2 === 0;
    mCtx.fillStyle = light ? 'rgba(255,250,245,0.12)' : 'rgba(130,115,102,0.11)';
    mCtx.fillRect(x, y, 4, 2);
    hCtx.fillStyle = light ? 'rgba(210,210,210,0.32)' : 'rgba(92,92,92,0.32)';
    hCtx.fillRect(x, y, 4, 2);
  }

  // Editorial double border
  mCtx.strokeStyle = 'rgba(155,130,112,0.42)';
  mCtx.lineWidth = 10;
  mCtx.strokeRect(48, 48, size - 96, size - 96);
  mCtx.lineWidth = 3;
  mCtx.strokeRect(76, 76, size - 152, size - 152);

  hCtx.strokeStyle = 'rgba(230,230,230,0.5)';
  hCtx.lineWidth = 10;
  hCtx.strokeRect(48, 48, size - 96, size - 96);

  // Subtle carved diamond trellis
  mCtx.strokeStyle = 'rgba(165,142,126,0.2)';
  mCtx.lineWidth = 3;
  for (let i = -3; i <= 5; i++) {
    mCtx.beginPath();
    mCtx.moveTo(76, i * 210);
    mCtx.lineTo(size - 76, i * 210 + (size - 152));
    mCtx.stroke();
    mCtx.beginPath();
    mCtx.moveTo(size - 76, i * 210);
    mCtx.lineTo(76, i * 210 + (size - 152));
    mCtx.stroke();
  }

  const cNorm = heightToNormalCanvas(cHeight, 1.65);
  const cAo = heightToAoCanvas(cHeight, 0.58, 1.7);
  return {
    map: finalizeTexture(`${kBase}_map`, cMap, 1, 1, true),
    normalMap: finalizeTexture(`${kBase}_nrm`, cNorm, 1, 1, false),
    roughnessMap: finalizeTexture(`${kBase}_rgh`, cRough, 1, 1, false),
    aoMap: finalizeTexture(`${kBase}_ao`, cAo, 1, 1, false),
  };
}

export function getPlushRug(): THREE.CanvasTexture {
  return getPlushRugPbrSet().map;
}

// Twilight Panoramic City Backdrop Texture (replaces flat blue window rectangle!)
export function getTwilightCityBackdrop(): THREE.CanvasTexture {
  const key = 'twilight_city_backdrop';
  if (textureCache.has(key)) return textureCache.get(key)!;

  const [c, ctx] = makeCanvas(1024, 1024);
  const sky = ctx.createLinearGradient(0, 0, 0, 1024);
  sky.addColorStop(0.0, '#10142a');
  sky.addColorStop(0.32, '#1d2444');
  sky.addColorStop(0.58, '#4a3d5a');
  sky.addColorStop(0.76, '#9c675e');
  sky.addColorStop(0.9, '#c9886b');
  sky.addColorStop(1.0, '#2a2232');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1024, 1024);

  // Subtle soft distant dusk haze stars
  for (let i = 0; i < 80; i++) {
    const x = hash2(i, 1, 41) * 1024;
    const y = hash2(i, 2, 43) * 340;
    const r = 0.8 + hash2(i, 3, 47) * 1.4;
    ctx.fillStyle = `rgba(255,244,230,${0.18 + hash2(i, 4, 53) * 0.45})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant silhouette skyline towers
  for (let i = 0; i < 26; i++) {
    const bw = 38 + hash2(i, 5, 59) * 64;
    const bh = 160 + hash2(i, 6, 61) * 380;
    const bx = (i / 26) * 1024 - 18;
    const by = 1024 - bh;
    ctx.fillStyle = i % 3 === 0 ? '#171a2d' : '#1f2339';
    ctx.fillRect(bx, by, bw, bh);

    // Warm soft bokeh window glows
    for (let wy = by + 16; wy < 990; wy += 18) {
      for (let wx = bx + 6; wx < bx + bw - 8; wx += 14) {
        const lit = hash2(wx, wy, i);
        if (lit > 0.56) {
          ctx.fillStyle = lit > 0.84 ? 'rgba(255,214,152,0.82)' : 'rgba(232,182,130,0.48)';
          ctx.fillRect(wx, wy, 6, 7);
        }
      }
    }
  }

  // Soft golden bokeh orbs simulating shallow camera depth outside window
  for (let i = 0; i < 48; i++) {
    const x = hash2(i, 7, 67) * 1024;
    const y = 600 + hash2(i, 8, 71) * 380;
    const r = 8 + hash2(i, 9, 73) * 26;
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    const col = i % 3 === 0 ? '255,204,142' : i % 3 === 1 ? '242,168,148' : '156,192,238';
    g.addColorStop(0, `rgba(${col},0.34)`);
    g.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(key, c, 1, 1, true);
}

export function getLimestoneTile(repeatX = 4, repeatY = 4): THREE.CanvasTexture {
  const key = `limestone_${repeatX}_${repeatY}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#5c5550';
  ctx.fillRect(0, 0, 512, 512);

  const tiles = 4;
  const step = 512 / tiles;
  const shades = ['#9d9489', '#a59c90', '#968e84', '#aca296'];
  for (let r = 0; r < tiles; r++) {
    for (let col = 0; col < tiles; col++) {
      ctx.fillStyle = shades[(r * 3 + col) % shades.length];
      ctx.fillRect(col * step + 3, r * step + 3, step - 6, step - 6);
      ctx.fillStyle = 'rgba(255,248,238,0.06)';
      ctx.fillRect(col * step + 3, r * step + 3, step - 6, 4);
    }
  }
  return finalizeTexture(key, c, repeatX, repeatY, true);
}

export function getCobblestone(repeatX = 4, repeatY = 4): THREE.CanvasTexture {
  const key = `cobble_${repeatX}_${repeatY}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#252126';
  ctx.fillRect(0, 0, 512, 512);

  const rows = 12;
  const cols = 8;
  const h = 512 / rows;
  const w = 512 / cols;
  const shades = ['#474149', '#524b52', '#3d383f', '#5c535a', '#443d44'];

  for (let r = 0; r < rows; r++) {
    const ox = (r % 2) * (w / 2);
    for (let col = -1; col <= cols; col++) {
      const x = col * w + ox + 3;
      const y = r * h + 3;
      ctx.fillStyle = shades[(r * 5 + col * 3 + 50) % shades.length];
      ctx.beginPath();
      ctx.roundRect(x, y, w - 6, h - 6, 6);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 224, 190, 0.07)';
      ctx.fillRect(x + 4, y + 3, w - 14, 3);
    }
  }
  return finalizeTexture(key, c, repeatX, repeatY, true);
}

export function getCityWindowsTexture(): THREE.CanvasTexture {
  return getTwilightCityBackdrop();
}

export function getGalleryArtTexture(variant: 'a' | 'b'): THREE.CanvasTexture {
  const key = `art_${variant}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const [c, ctx] = makeCanvas(1024, 768);
  if (variant === 'a') {
    const bg = ctx.createLinearGradient(0, 0, 1024, 768);
    bg.addColorStop(0, '#f0e7dc');
    bg.addColorStop(0.55, '#d8c5b2');
    bg.addColorStop(1, '#bca38f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1024, 768);

    // Organic soft minimalist gallery washes
    const g1 = ctx.createRadialGradient(380, 410, 30, 380, 410, 260);
    g1.addColorStop(0, 'rgba(38,32,36,0.92)');
    g1.addColorStop(1, 'rgba(38,32,36,0)');
    ctx.fillStyle = g1;
    ctx.beginPath();
    ctx.arc(380, 410, 260, 0, Math.PI * 2);
    ctx.fill();

    const g2 = ctx.createRadialGradient(640, 340, 25, 640, 340, 220);
    g2.addColorStop(0, 'rgba(198,136,118,0.88)');
    g2.addColorStop(1, 'rgba(198,136,118,0)');
    ctx.fillStyle = g2;
    ctx.beginPath();
    ctx.arc(640, 340, 220, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(212,175,114,0.88)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(140, 620);
    ctx.bezierCurveTo(360, 210, 620, 580, 880, 190);
    ctx.stroke();
  } else {
    const bg = ctx.createLinearGradient(0, 0, 1024, 768);
    bg.addColorStop(0, '#1e2236');
    bg.addColorStop(1, '#4c3a44');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1024, 768);

    ctx.fillStyle = '#d8b47c';
    ctx.beginPath();
    ctx.roundRect(184, 148, 300, 480, 16);
    ctx.fill();
    ctx.fillStyle = '#e5dcd2';
    ctx.beginPath();
    ctx.arc(636, 390, 196, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b9776d';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.roundRect(240, 192, 544, 384, 12);
    ctx.stroke();
  }
  return finalizeTexture(key, c, 1, 1, true);
}

export function getContactShadowTexture(): THREE.CanvasTexture {
  const key = 'contact_shadow';
  if (textureCache.has(key)) return textureCache.get(key)!;

  const [c, ctx] = makeCanvas(256, 256);
  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 120);
  grad.addColorStop(0, 'rgba(8, 6, 12, 0.56)');
  grad.addColorStop(0.5, 'rgba(8, 6, 12, 0.24)');
  grad.addColorStop(1, 'rgba(8, 6, 12, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

// Seamless 256px human skin micro-pore & fine ridge normal map (linear NoColorSpace)
export function getSkinMicroNormalMap(): THREE.CanvasTexture {
  const key = 'skin_micro_normal';
  if (textureCache.has(key)) return textureCache.get(key)!;

  const size = 256;
  const [cHeight, hCtx] = makeCanvas(size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);

  // Subtle organic skin cell webbing lines
  hCtx.strokeStyle = 'rgba(104, 104, 104, 0.35)';
  hCtx.lineWidth = 0.7;
  for (let i = 0; i < 480; i++) {
    const x = hash2(i, 1, 91) * size;
    const y = hash2(i, 2, 97) * size;
    const a = hash2(i, 3, 103) * Math.PI * 2;
    const len = 5 + hash2(i, 4, 107) * 9;
    hCtx.beginPath();
    hCtx.moveTo(x, y);
    hCtx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    hCtx.stroke();
  }

  // Soft tiny skin pores with seamless wrap borders
  for (let i = 0; i < 1600; i++) {
    const x = hash2(i, 5, 113) * size;
    const y = hash2(i, 6, 127) * size;
    const r = 0.7 + hash2(i, 7, 131) * 1.45;
    const depth = 46 + hash2(i, 8, 137) * 38;
    const drawPore = (px: number, py: number) => {
      const g = hCtx.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, `rgba(${depth},${depth},${depth},0.65)`);
      g.addColorStop(0.7, 'rgba(148,148,148,0.28)');
      g.addColorStop(1, 'rgba(128,128,128,0)');
      hCtx.fillStyle = g;
      hCtx.beginPath();
      hCtx.arc(px, py, r, 0, Math.PI * 2);
      hCtx.fill();
    };
    drawPore(x, y);
    if (x < r) drawPore(x + size, y);
    if (x > size - r) drawPore(x - size, y);
    if (y < r) drawPore(x, y + size);
    if (y > size - r) drawPore(x, y - size);
  }

  const cNorm = heightToNormalCanvas(cHeight, 1.55);
  return finalizeTexture(key, cNorm, 1, 1, false);
}

// Seamless 256px tailored diagonal wool twill micro-weave normal map (linear NoColorSpace)
export function getWoolWeaveNormalMap(): THREE.CanvasTexture {
  const key = 'wool_weave_normal';
  if (textureCache.has(key)) return textureCache.get(key)!;

  const size = 256;
  const [cHeight, hCtx] = makeCanvas(size, size);
  const img = hCtx.createImageData(size, size);
  const d = img.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Classic 2x2 diagonal twill weave pattern + subtle fiber noise
      const twill = ((x + y) & 3) < 2 ? 1.0 : 0.0;
      const warp = Math.sin((x / 4) * Math.PI * 2) * 0.18;
      const weft = Math.sin((y / 4) * Math.PI * 2) * 0.18;
      const fiber = (hash2(x, y, 149) - 0.5) * 0.16;
      const v = Math.max(0, Math.min(255, Math.round(128 + (twill - 0.5) * 74 + (warp + weft + fiber) * 42)));
      const idx = (y * size + x) * 4;
      d[idx] = v;
      d[idx + 1] = v;
      d[idx + 2] = v;
      d[idx + 3] = 255;
    }
  }
  hCtx.putImageData(img, 0, 0);

  const cNorm = heightToNormalCanvas(cHeight, 1.9);
  return finalizeTexture(key, cNorm, 1, 1, false);
}

// Brushed Architectural Brass PBR Set (fine directional brushing + crevice AO + roughness variation)
export function getBrushedBrassPbrSet(repeatX = 1, repeatY = 1): PbrTextureSet {
  const kBase = `brass_pbr_${repeatX}_${repeatY}`;
  if (textureCache.has(`${kBase}_map`)) {
    return {
      map: textureCache.get(`${kBase}_map`)!,
      normalMap: textureCache.get(`${kBase}_nrm`)!,
      roughnessMap: textureCache.get(`${kBase}_rgh`)!,
      aoMap: textureCache.get(`${kBase}_ao`)!,
    };
  }

  const size = pbrRes(512, 256);
  const [cMap, mCtx] = makeCanvas(size, size);
  const [cHeight, hCtx] = makeCanvas(size, size);
  const [cRough, rCtx] = makeCanvas(size, size);

  mCtx.fillStyle = '#d4af72';
  mCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#3d3d3d'; // ~0.24 brushed satin roughness base
  rCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const r = hash2(y, 1, 163);
    const toneShift = (r - 0.5) * 18;
    const hVal = Math.max(85, Math.min(185, Math.round(128 + toneShift * 2.2)));
    const rVal = Math.max(40, Math.min(92, Math.round(60 + (r - 0.5) * 38)));

    mCtx.fillStyle =
      toneShift > 0 ? `rgba(246,222,170,${r * 0.14})` : `rgba(148,108,54,${(1 - r) * 0.14})`;
    mCtx.fillRect(0, y, size, 1);

    hCtx.fillStyle = `rgb(${hVal},${hVal},${hVal})`;
    hCtx.fillRect(0, y, size, 1);

    rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
    rCtx.fillRect(0, y, size, 1);
  }

  const cNorm = heightToNormalCanvas(cHeight, 1.35);
  const cAo = heightToAoCanvas(cHeight, 0.78, 1.25);
  return {
    map: finalizeTexture(`${kBase}_map`, cMap, repeatX, repeatY, true),
    normalMap: finalizeTexture(`${kBase}_nrm`, cNorm, repeatX, repeatY, false),
    roughnessMap: finalizeTexture(`${kBase}_rgh`, cRough, repeatX, repeatY, false),
    aoMap: finalizeTexture(`${kBase}_ao`, cAo, repeatX, repeatY, false),
  };
}

// Woven Slub Champagne-Linen Drapery PBR Set (replaces flat curtain shader)
export function getLinenDraperyPbrSet(repeatX = 2, repeatY = 4): PbrTextureSet {
  const kBase = `linen_pbr_${repeatX}_${repeatY}`;
  if (textureCache.has(`${kBase}_map`)) {
    return {
      map: textureCache.get(`${kBase}_map`)!,
      normalMap: textureCache.get(`${kBase}_nrm`)!,
      roughnessMap: textureCache.get(`${kBase}_rgh`)!,
      aoMap: textureCache.get(`${kBase}_ao`)!,
    };
  }

  const size = pbrRes(512, 256);
  const [cMap, mCtx] = makeCanvas(size, size);
  const [cHeight, hCtx] = makeCanvas(size, size);
  const [cRough, rCtx] = makeCanvas(size, size);

  mCtx.fillStyle = '#cfc3b4';
  mCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#dedede';
  rCtx.fillRect(0, 0, size, size);

  const step = 4;
  for (let y = 0; y < size; y += step) {
    const slub = hash2(y, 2, 179);
    mCtx.fillStyle = slub > 0.5 ? 'rgba(236,226,214,0.22)' : 'rgba(154,138,122,0.16)';
    mCtx.fillRect(0, y, size, 2);
    const hv = Math.round(135 + slub * 48);
    hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    hCtx.fillRect(0, y, size, 2);
  }
  for (let x = 0; x < size; x += step) {
    const slub = hash2(x, 4, 191);
    mCtx.fillStyle = slub > 0.5 ? 'rgba(242,232,220,0.16)' : 'rgba(142,126,110,0.14)';
    mCtx.fillRect(x, 0, 2, size);
    const rv = Math.round(212 + slub * 32);
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(x, 0, 2, size);
  }

  const cNorm = heightToNormalCanvas(cHeight, 1.85);
  const cAo = heightToAoCanvas(cHeight, 0.62, 1.65);
  return {
    map: finalizeTexture(`${kBase}_map`, cMap, repeatX, repeatY, true),
    normalMap: finalizeTexture(`${kBase}_nrm`, cNorm, repeatX, repeatY, false),
    roughnessMap: finalizeTexture(`${kBase}_rgh`, cRough, repeatX, repeatY, false),
    aoMap: finalizeTexture(`${kBase}_ao`, cAo, repeatX, repeatY, false),
  };
}

// Tactile Matte Speckled Stoneware Ceramic PBR Set (for sculpted planter urn)
export function getStonewareCeramicPbrSet(): PbrTextureSet {
  const kBase = 'stoneware_pbr';
  if (textureCache.has(`${kBase}_map`)) {
    return {
      map: textureCache.get(`${kBase}_map`)!,
      normalMap: textureCache.get(`${kBase}_nrm`)!,
      roughnessMap: textureCache.get(`${kBase}_rgh`)!,
      aoMap: textureCache.get(`${kBase}_ao`)!,
    };
  }

  const realSize = pbrRes(512, 256);
  const scaleF = realSize / 512;
  const size = 512;
  const [cMap, mCtx] = makeCanvas(realSize, realSize);
  const [cHeight, hCtx] = makeCanvas(realSize, realSize);
  const [cRough, rCtx] = makeCanvas(realSize, realSize);
  mCtx.scale(scaleF, scaleF);
  hCtx.scale(scaleF, scaleF);
  rCtx.scale(scaleF, scaleF);

  mCtx.fillStyle = '#d3c9bd';
  mCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#888888';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#adadad'; // ~0.68 honed ceramic satin
  rCtx.fillRect(0, 0, size, size);

  // Subtle pottery wheel horizontal throwing rings
  for (let y = 0; y < size; y += 3) {
    const wave = Math.sin(y * 0.22) * 14;
    const hv = Math.round(136 + wave);
    hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    hCtx.fillRect(0, y, size, 2);
    mCtx.fillStyle = wave > 0 ? 'rgba(244,238,230,0.06)' : 'rgba(122,110,98,0.06)';
    mCtx.fillRect(0, y, size, 2);
  }

  // Organic iron mineral speckles
  for (let i = 0; i < 1200; i++) {
    const x = hash2(i, 1, 211) * size;
    const y = hash2(i, 2, 223) * size;
    const r = 0.7 + hash2(i, 3, 227) * 1.6;
    mCtx.fillStyle = 'rgba(72,62,54,0.34)';
    mCtx.beginPath();
    mCtx.arc(x, y, r, 0, Math.PI * 2);
    mCtx.fill();
    rCtx.fillStyle = 'rgba(218,218,218,0.5)';
    rCtx.beginPath();
    rCtx.arc(x, y, r, 0, Math.PI * 2);
    rCtx.fill();
  }

  const cNorm = heightToNormalCanvas(cHeight, 1.5);
  const cAo = heightToAoCanvas(cHeight, 0.7, 1.4);
  return {
    map: finalizeTexture(`${kBase}_map`, cMap, 2, 1, true),
    normalMap: finalizeTexture(`${kBase}_nrm`, cNorm, 2, 1, false),
    roughnessMap: finalizeTexture(`${kBase}_rgh`, cRough, 2, 1, false),
    aoMap: finalizeTexture(`${kBase}_ao`, cAo, 2, 1, false),
  };
}

// Lightweight linear seam ambient occlusion gradient for wall-floor, wall-ceiling & fireplace junctions
export function getLinearAoTexture(): THREE.CanvasTexture {
  const key = 'linear_ao_seam';
  if (textureCache.has(key)) return textureCache.get(key)!;

  const [c, ctx] = makeCanvas(64, 128);
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0.0, 'rgba(8, 6, 12, 0.54)');
  grad.addColorStop(0.28, 'rgba(8, 6, 12, 0.24)');
  grad.addColorStop(0.68, 'rgba(8, 6, 12, 0.06)');
  grad.addColorStop(1.0, 'rgba(8, 6, 12, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 128);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

// Rich Smoked Walnut Wood PBR Set (architectural double doors, trays & dark trim accents)
export function getWalnutWoodPbrSet(repeatX = 1, repeatY = 2): PbrTextureSet {
  const kBase = `walnut_pbr_${repeatX}_${repeatY}`;
  if (textureCache.has(`${kBase}_map`)) {
    return {
      map: textureCache.get(`${kBase}_map`)!,
      normalMap: textureCache.get(`${kBase}_nrm`)!,
      roughnessMap: textureCache.get(`${kBase}_rgh`)!,
      aoMap: textureCache.get(`${kBase}_ao`)!,
    };
  }

  const realSize = pbrRes(512, 256);
  const scaleF = realSize / 512;
  const size = 512;
  const [cMap, mCtx] = makeCanvas(realSize, realSize);
  const [cHeight, hCtx] = makeCanvas(realSize, realSize);
  const [cRough, rCtx] = makeCanvas(realSize, realSize);
  mCtx.scale(scaleF, scaleF);
  hCtx.scale(scaleF, scaleF);
  rCtx.scale(scaleF, scaleF);

  mCtx.fillStyle = '#3b291f';
  mCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#888888';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#707070'; // Satin oiled walnut (~0.44)
  rCtx.fillRect(0, 0, size, size);

  for (let x = 0; x < size; x += 2) {
    const r = hash2(x, 3, 241);
    const wave = Math.sin(x * 0.08) * 8 + (r - 0.5) * 14;
    mCtx.fillStyle =
      wave > 0 ? `rgba(116,84,62,${wave * 0.015})` : `rgba(22,14,10,${-wave * 0.022})`;
    mCtx.fillRect(x, 0, 2, size);

    const hv = Math.max(85, Math.min(185, Math.round(136 + wave * 1.9)));
    hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    hCtx.fillRect(x, 0, 2, size);

    const rv = Math.max(76, Math.min(156, Math.round(112 - wave * 1.4)));
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(x, 0, 2, size);
  }

  // Flowing cathedral grain arcs
  for (let i = 0; i < 28; i++) {
    const gx = hash2(i, 1, 251) * size;
    const amp = 12 + hash2(i, 2, 257) * 26;
    mCtx.strokeStyle = i % 3 === 0 ? 'rgba(132,96,70,0.14)' : 'rgba(20,12,8,0.22)';
    mCtx.lineWidth = 1.2 + (i % 3) * 0.6;
    mCtx.beginPath();
    mCtx.moveTo(gx, 0);
    mCtx.bezierCurveTo(gx + amp, size * 0.33, gx - amp, size * 0.66, gx + amp * 0.25, size);
    mCtx.stroke();
  }

  const cNorm = heightToNormalCanvas(cHeight, 1.8);
  const cAo = heightToAoCanvas(cHeight, 0.64, 1.55);
  return {
    map: finalizeTexture(`${kBase}_map`, cMap, repeatX, repeatY, true),
    normalMap: finalizeTexture(`${kBase}_nrm`, cNorm, repeatX, repeatY, false),
    roughnessMap: finalizeTexture(`${kBase}_rgh`, cRough, repeatX, repeatY, false),
    aoMap: finalizeTexture(`${kBase}_ao`, cAo, repeatX, repeatY, false),
  };
}

