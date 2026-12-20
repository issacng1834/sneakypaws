import * as THREE from 'three';

let cachedGradientMap: THREE.DataTexture | null = null;
const cachedEyeTextures = new Map<string, THREE.CanvasTexture>();
let cachedTorsoGeometry: THREE.BufferGeometry | null = null;

/**
 * 3-step Japanese anime cel-shading gradient map.
 */
export function getToonGradientMap(): THREE.DataTexture {
  if (cachedGradientMap) return cachedGradientMap;

  const data = new Uint8Array([
    138, 138, 138, 255,
    206, 206, 206, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cachedGradientMap = tex;
  return tex;
}

/**
 * Anime-style layered iris CanvasTexture (dark upper shadow, main iris color, bright lower crescent).
 */
export function getAnimeEyeTexture(irisHex: string): THREE.CanvasTexture {
  const cached = cachedEyeTextures.get(irisHex);
  if (cached) return cached;

  if (typeof document === 'undefined') {
    const fallback = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, THREE.RGBAFormat);
    fallback.needsUpdate = true;
    return fallback as unknown as THREE.CanvasTexture;
  }

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#fffdf8';
    ctx.fillRect(0, 0, size, size);

    const cx = size / 2;
    const cy = size / 2;
    const r = size * 0.44;

    // Outer dark rim
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = '#241b17';
    ctx.fill();

    // Main gradient iris
    const grad = ctx.createLinearGradient(0, cy - r, 0, cy + r);
    const base = new THREE.Color(irisHex);
    const dark = base.clone().multiplyScalar(0.55);
    const bright = base.clone().lerp(new THREE.Color('#fff9d6'), 0.45);
    grad.addColorStop(0, `#${dark.getHexString()}`);
    grad.addColorStop(0.52, `#${base.getHexString()}`);
    grad.addColorStop(1, `#${bright.getHexString()}`);

    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.9, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    // Upper shadow crescent
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.14, r * 0.78, Math.PI * 1.05, Math.PI * 1.95);
    ctx.fillStyle = 'rgba(20, 14, 18, 0.34)';
    ctx.fill();

    // Lower luminous anime bounce arc
    ctx.beginPath();
    ctx.arc(cx, cy + r * 0.25, r * 0.56, 0.12 * Math.PI, 0.88 * Math.PI);
    ctx.strokeStyle = 'rgba(255, 255, 240, 0.72)';
    ctx.lineWidth = 6;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedEyeTextures.set(irisHex, tex);
  return tex;
}

/**
 * Smooth organic cat torso crafted with a 14-point SplineCurve + LatheGeometry,
 * rotated horizontally along +Z (chest forward, rump backward) with subtle arched spine.
 */
export function createOrganicCatTorsoGeometry(): THREE.BufferGeometry {
  if (cachedTorsoGeometry) return cachedTorsoGeometry;

  const profilePoints = [
    new THREE.Vector2(0.001, -0.27),
    new THREE.Vector2(0.09, -0.255),
    new THREE.Vector2(0.155, -0.21),
    new THREE.Vector2(0.185, -0.14),
    new THREE.Vector2(0.19, -0.06),
    new THREE.Vector2(0.175, 0.02),
    new THREE.Vector2(0.165, 0.09),
    new THREE.Vector2(0.168, 0.16),
    new THREE.Vector2(0.158, 0.215),
    new THREE.Vector2(0.132, 0.255),
    new THREE.Vector2(0.088, 0.285),
    new THREE.Vector2(0.045, 0.302),
    new THREE.Vector2(0.001, 0.31),
  ];

  const spline = new THREE.SplineCurve(profilePoints);
  const sampled = spline.getPoints(28);
  const geom = new THREE.LatheGeometry(sampled, 28);

  // Rotate so Lathe Y axis aligns with +Z (front chest -> +Z, rump -> -Z)
  geom.rotateX(Math.PI / 2);

  // Sculpt gentle feline back arch & wider soft belly/hips
  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);

    // Subtle horizontal widening near hips & chest
    const hipWeight = THREE.MathUtils.smoothstep(-z, -0.05, 0.22);
    x *= 0.96 + hipWeight * 0.08;

    // Gentle spine arch in the middle-back & slightly flattened underside
    const midArch = Math.exp(-Math.pow((z + 0.04) / 0.16, 2)) * 0.026;
    if (y > 0) {
      y = y * 0.94 + midArch;
    } else {
      y = y * 0.86 + midArch * 0.35;
    }

    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geom.computeVertexNormals();

  cachedTorsoGeometry = geom;
  return geom;
}
