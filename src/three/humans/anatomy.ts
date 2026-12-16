import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { AudienceArchetypeId } from './kinematics';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

/**
 * Normalizes a list of BufferGeometries (non-indexed, position + normal + uv) and merges them
 * cleanly via Three.js `BufferGeometryUtils.mergeGeometries`.
 */
export function mergeNormalizedGeometries(inputs: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const prepared = inputs.map((src) => {
    const g = src.index ? src.toNonIndexed() : src.clone();
    src.dispose();
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) {
      const count = g.attributes.position.count;
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2));
    }
    // Strip extra attributes so mergeGeometries never mismatches
    for (const key of Object.keys(g.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv') {
        g.deleteAttribute(key);
      }
    }
    return g;
  });

  const merged = mergeGeometries(prepared, false);
  prepared.forEach((g) => g.dispose());
  if (!merged) {
    throw new Error('mergeNormalizedGeometries failed to merge input geometries');
  }
  return merged;
}

// ============================================================================
// CANONICAL ANATOMICAL EYE ALIGNMENT (EXACT SPHERICAL-TO-3D PROJECTION)
// ============================================================================
/**
 * Shared exact coordinates linking `createRealisticHeadGeometry` orbital recesses,
 * `createFacialNormalMap`, `createDetailedFaceMaps`, `createCrowdFaceDetailTexture`,
 * opponent 3D eyeballs, instanced crowd 3D eyeballs, and eyeglasses so ZERO eye drift
 * or double-eye ghosting can ever occur.
 */
export const EYE_ANATOMY = {
  /** Half interpupillary distance (~5.9cm adult IPD) in meters */
  x: 0.0295,
  /** Vertical anatomical eye line on sculpted head in meters */
  y: 0.01,
  /** Recessed eyeball center Z inside orbital socket (anterior cornea sits flush at ~0.0914) */
  z: 0.0802,
  /** Anatomical adult eyeball radius (~22.4mm diameter) */
  radius: 0.0112,
  /** Exact spherical UV horizontal offset from u=0.5 matching x=±0.0295 on scaled cranial head */
  uvSep: 0.0545,
  /** Exact spherical canvas Y fraction matching y=+0.010 on scaled cranial head */
  uvY: 0.4736,
} as const;

// ============================================================================
// SEGMENT 1A: HIGH-CRAFT PROCEDURAL PBR TEXTURES (FACE, EYES, SKIN, HAIR, 5 OUTFITS)
// ============================================================================

export interface DetailedFaceMaps {
  albedo: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
}

/**
 * Generates paired SRGB albedo + linear skin roughness maps for the hero athlete head.
 * Calibrated to realistic adult facial proportions (eyes ~1/5th face width), natural dermal
 * warmth across cheeks/nose/ears, fine feathered brows, subtle stubble, and differential T-zone sheen.
 */
export function createDetailedFaceMaps(
  skinHex: string,
  eyeHex: string,
  hairHex: string,
  hasStubble = true,
): DetailedFaceMaps {
  const W = 512;
  const H = 512;
  const [canvas, ctx] = makeCanvas(W, H);

  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, W, H);

  // Fine organic skin melanin & dermal vascular micro-variation
  for (let i = 0; i < 900; i++) {
    const px = (i * 197) % W;
    const py = (i * 313) % H;
    const warm = i % 2 === 0;
    ctx.fillStyle = warm ? 'rgba(255, 224, 198, 0.028)' : 'rgba(92, 40, 26, 0.028)';
    ctx.fillRect(px, py, 2.5, 2.5);
  }

  // Cranial & jawline ambient occlusion gradient
  const vGrad = ctx.createLinearGradient(0, 0, 0, H);
  vGrad.addColorStop(0, 'rgba(22, 11, 8, 0.44)');
  vGrad.addColorStop(0.24, 'rgba(255, 238, 224, 0.08)');
  vGrad.addColorStop(0.55, 'rgba(255, 238, 224, 0.0)');
  vGrad.addColorStop(0.8, 'rgba(42, 18, 12, 0.24)');
  vGrad.addColorStop(1, 'rgba(16, 8, 5, 0.48)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, W, H);

  const cx = W * 0.5;
  const eyeY = H * EYE_ANATOMY.uvY;
  const eyeSep = W * EYE_ANATOMY.uvSep;

  const radial = (x: number, y: number, r: number, color: string) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };

  // Subsurface cheek blush, cheekbone highlight, and subtle hollow under zygoma
  radial(cx - eyeSep * 1.28, H * 0.555, 34, 'rgba(188, 68, 54, 0.24)');
  radial(cx + eyeSep * 1.28, H * 0.555, 34, 'rgba(188, 68, 54, 0.24)');
  radial(cx - eyeSep * 1.15, H * 0.53, 19, 'rgba(255, 240, 228, 0.18)');
  radial(cx + eyeSep * 1.15, H * 0.53, 19, 'rgba(255, 240, 228, 0.18)');
  radial(cx - eyeSep * 1.75, H * 0.615, 32, 'rgba(52, 22, 14, 0.22)');
  radial(cx + eyeSep * 1.75, H * 0.615, 32, 'rgba(52, 22, 14, 0.22)');

  // Nose bridge highlight, subtle nostril wing AO, and forehead light plane
  radial(cx, H * 0.525, 16, 'rgba(255, 244, 232, 0.22)');
  radial(cx, H * 0.395, 42, 'rgba(255, 242, 230, 0.14)');
  radial(cx - 11, H * 0.545, 12, 'rgba(56, 26, 18, 0.22)');
  radial(cx + 11, H * 0.545, 12, 'rgba(56, 26, 18, 0.22)');

  // Deep recessed orbital sockets aligned strictly to the 3D eyeball sockets (ZERO duplicate painted sclera!)
  radial(cx - eyeSep, eyeY - 1, 22, 'rgba(38, 16, 11, 0.44)');
  radial(cx + eyeSep, eyeY - 1, 22, 'rgba(38, 16, 11, 0.44)');

  for (const side of [-1, 1]) {
    const ex = cx + side * eyeSep;

    // Subtle dark orbital cavity backing inside the eye recess behind the 3D eyeball
    ctx.fillStyle = 'rgba(26, 12, 9, 0.55)';
    ctx.beginPath();
    ctx.ellipse(ex, eyeY, 11.8, 6.2, side * -0.03, 0, Math.PI * 2);
    ctx.fill();

    // Crisp upper lash rim & supratarsal eyelid crease framing the 3D eyeball cleanly
    ctx.strokeStyle = 'rgba(22, 12, 9, 0.85)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(ex - 12, eyeY - 0.5);
    ctx.quadraticCurveTo(ex, eyeY - 7.4, ex + 12, eyeY - 0.5);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(46, 20, 14, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(ex - 12.5, eyeY - 6.5);
    ctx.quadraticCurveTo(ex, eyeY - 12.8, ex + 12.5, eyeY - 6.2);
    ctx.stroke();

    // Subtle lower lid waterline shadow
    ctx.strokeStyle = 'rgba(65, 34, 26, 0.34)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(ex - 9.5, eyeY + 5.8);
    ctx.quadraticCurveTo(ex, eyeY + 8.4, ex + 9.5, eyeY + 5.5);
    ctx.stroke();

    // Feathered individual eyebrow strokes aligned cleanly above the orbital ridge
    ctx.strokeStyle = hairHex;
    ctx.lineWidth = 1.8;
    for (let s = -7; s <= 7; s++) {
      const t = s / 7;
      const bx = ex + t * 14.5;
      const arch = Math.cos(t * Math.PI * 0.5) * 4.8;
      const by = eyeY - 15.0 - arch;
      ctx.beginPath();
      ctx.moveTo(bx - side * 1.6, by + 2.4);
      ctx.lineTo(bx + side * 2.8, by - 2.0);
      ctx.stroke();
    }
  }

  // Nostrils & subtle underside shadow
  ctx.fillStyle = 'rgba(46, 18, 12, 0.38)';
  ctx.beginPath();
  ctx.ellipse(cx, H * 0.58, 12.2, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(18, 6, 5, 0.78)';
  ctx.beginPath();
  ctx.ellipse(cx - 5.2, H * 0.58, 3.2, 1.8, -0.24, 0, Math.PI * 2);
  ctx.ellipse(cx + 5.2, H * 0.58, 3.2, 1.8, 0.24, 0, Math.PI * 2);
  ctx.fill();

  // Subtle athletic stubble across chin & jaw
  if (hasStubble) {
    ctx.fillStyle = 'rgba(26, 16, 13, 0.22)';
    ctx.beginPath();
    ctx.ellipse(cx, H * 0.678, 50, 35, 0, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = 'rgba(22, 14, 11, 0.16)';
    for (let i = 0; i < 300; i++) {
      const ang = (i / 300) * Math.PI;
      const rad = 16 + ((i * 29) % 34);
      const sx = cx + Math.cos(ang) * rad * 1.15;
      const sy = H * 0.648 + Math.sin(ang) * rad * 0.78;
      ctx.fillRect(sx, sy, 1.3, 1.3);
    }
  }

  // Sculpted natural lips with Cupid's bow & lower-lip catchlight
  ctx.fillStyle = 'rgba(134, 56, 52, 0.85)';
  ctx.beginPath();
  ctx.moveTo(cx - 19, H * 0.632);
  ctx.quadraticCurveTo(cx - 7.5, H * 0.62, cx, H * 0.626);
  ctx.quadraticCurveTo(cx + 7.5, H * 0.62, cx + 19, H * 0.632);
  ctx.quadraticCurveTo(cx, H * 0.652, cx - 19, H * 0.632);
  ctx.fill();

  ctx.strokeStyle = 'rgba(42, 14, 13, 0.8)';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(cx - 17.5, H * 0.632);
  ctx.quadraticCurveTo(cx, H * 0.636, cx + 17.5, H * 0.632);
  ctx.stroke();

  radial(cx, H * 0.642, 8, 'rgba(255, 224, 215, 0.2)');
  radial(cx, H * 0.666, 14, 'rgba(44, 18, 12, 0.28)');
  radial(cx, H * 0.694, 15, 'rgba(255, 240, 228, 0.14)');

  // Soft hairline scalp blend under layered 3D hair locks
  const hairGrad = ctx.createLinearGradient(0, 0, 0, H * 0.33);
  hairGrad.addColorStop(0, hairHex);
  hairGrad.addColorStop(0.64, hairHex);
  hairGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = hairGrad;
  ctx.fillRect(0, 0, W, H * 0.33);

  const albedo = new THREE.CanvasTexture(canvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.needsUpdate = true;

  // Paired linear roughness map (natural sebum sheen on nose/forehead/lips, matte stubble/cheeks)
  const [rCanvas, rCtx] = makeCanvas(256, 256);
  rCtx.fillStyle = 'rgb(164,164,164)'; // ~0.64 baseline human skin roughness
  rCtx.fillRect(0, 0, 256, 256);
  const paintRoughSpot = (x: number, y: number, r: number, val: number) => {
    const g = rCtx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${val},${val},${val},0.85)`);
    g.addColorStop(1, 'rgba(164,164,164,0)');
    rCtx.fillStyle = g;
    rCtx.beginPath();
    rCtx.arc(x, y, r, 0, Math.PI * 2);
    rCtx.fill();
  };
  paintRoughSpot(128, 134, 15, 114); // Nose bridge/tip sheen (~0.45)
  paintRoughSpot(128, 102, 26, 128); // Forehead sheen (~0.50)
  paintRoughSpot(128, 162, 13, 102); // Lips subtle moisture (~0.40)
  if (hasStubble) {
    paintRoughSpot(128, 178, 34, 212); // Matte beard/jaw (~0.83)
  }

  const roughness = new THREE.CanvasTexture(rCanvas);
  roughness.colorSpace = THREE.NoColorSpace;
  roughness.needsUpdate = true;

  return { albedo, roughness };
}

/**
 * Generates a photorealistic procedural eyeball albedo map (256x256) mapped to a
 * SphereGeometry rotated `-Math.PI / 2` around Y so `(u=0.5, v=0.5)` faces directly `+Z`.
 * Features natural warm ivory sclera, dark limbal ring, radial-fiber iris, subtle collarette,
 * crisp jet-black pupil, and bright corneal studio catchlight.
 */
export function createRealisticEyeTexture(
  irisHex = '#3b4f3a',
  includeEyelidShadow = true,
): THREE.CanvasTexture {
  const W = 256;
  const H = 256;
  const [canvas, ctx] = makeCanvas(W, H);

  // Natural ivory sclera (slightly warm-shaded away from front center)
  ctx.fillStyle = '#efeae2';
  ctx.fillRect(0, 0, W, H);

  const cx = W * 0.5;
  const cy = H * 0.5;

  // Soft bright corneal-zone sclera around the iris
  const scleraGlow = ctx.createRadialGradient(cx, cy, 12, cx, cy, 64);
  scleraGlow.addColorStop(0, '#faf8f4');
  scleraGlow.addColorStop(0.65, '#f2eee7');
  scleraGlow.addColorStop(1, '#d8c9c0');
  ctx.fillStyle = scleraGlow;
  ctx.fillRect(0, 0, W, H);

  // Subtle upper eyelid cast shadow across the top of the eyeball for realistic depth
  if (includeEyelidShadow) {
    const lidShade = ctx.createLinearGradient(0, cy - 42, 0, cy - 10);
    lidShade.addColorStop(0, 'rgba(28, 22, 24, 0.36)');
    lidShade.addColorStop(0.55, 'rgba(34, 26, 28, 0.11)');
    lidShade.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = lidShade;
    ctx.fillRect(0, 0, W, H * 0.48);
  }

  // True adult human iris proportion (~11.5mm iris on 22.4mm eyeball) with equirectangular 2:1 aspect compensation
  const irisRy = 42;
  const irisRx = 21.5;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(irisRx / irisRy, 1);

  // Dark outer limbal ring
  ctx.fillStyle = '#14171c';
  ctx.beginPath();
  ctx.arc(0, 0, irisRy + 2.8, 0, Math.PI * 2);
  ctx.fill();

  // Base iris stroma gradient
  const irisGrad = ctx.createRadialGradient(0, 0, 9, 0, 0, irisRy);
  irisGrad.addColorStop(0, '#1c2224');
  irisGrad.addColorStop(0.38, irisHex);
  irisGrad.addColorStop(0.84, irisHex);
  irisGrad.addColorStop(1, '#181c20');
  ctx.fillStyle = irisGrad;
  ctx.beginPath();
  ctx.arc(0, 0, irisRy, 0, Math.PI * 2);
  ctx.fill();

  // Radial iris muscle fibers & subtle golden-amber inner collarette ring
  for (let i = 0; i < 42; i++) {
    const a = (i / 42) * Math.PI * 2;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 16, Math.sin(a) * 16);
    ctx.lineTo(Math.cos(a) * (irisRy - 3), Math.sin(a) * (irisRy - 3));
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(218, 175, 108, 0.3)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, 21.5, 0, Math.PI * 2);
  ctx.stroke();

  // Crisp jet-black pupil
  ctx.fillStyle = '#07080a';
  ctx.beginPath();
  ctx.arc(0, 0, 16.5, 0, Math.PI * 2);
  ctx.fill();

  // Dual studio corneal catchlights (brings human eyes instantly to life!)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.beginPath();
  ctx.arc(-9.5, -9.5, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
  ctx.beginPath();
  ctx.arc(8.0, 7.5, 2.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates an instanced crowd face detail map (multiplied by per-instance skin tone)
 * aligned strictly to `EYE_ANATOMY` spherical coordinates. Real 3D glossy eyeballs sit
 * directly inside the dark orbital sockets so whites of the eyes stay crisp ivory on ALL skin tones!
 */
export function createCrowdFaceDetailTexture(): THREE.CanvasTexture {
  const W = 256;
  const H = 256;
  const [canvas, ctx] = makeCanvas(W, H);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  // Natural sculptural ambient occlusion gradient
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#a6978f');
  g.addColorStop(0.27, '#ffffff');
  g.addColorStop(0.68, '#f1e7e0');
  g.addColorStop(1, '#988981');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  const cx = W * 0.5;
  const eyeY = H * EYE_ANATOMY.uvY;
  const eyeSep = W * EYE_ANATOMY.uvSep;

  // Warm cheek flush
  ctx.fillStyle = 'rgba(204, 112, 104, 0.28)';
  ctx.beginPath();
  ctx.arc(cx - eyeSep * 1.25, H * 0.56, 15, 0, Math.PI * 2);
  ctx.arc(cx + eyeSep * 1.25, H * 0.56, 15, 0, Math.PI * 2);
  ctx.fill();

  for (const side of [-1, 1]) {
    const ex = cx + side * eyeSep;

    // Soft warm orbital socket shadow behind the real 3D instanced eyeballs (no harsh dark under-eye ring!)
    ctx.fillStyle = 'rgba(54, 28, 22, 0.28)';
    ctx.beginPath();
    ctx.ellipse(ex, eyeY - 0.5, 6.8, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Crisp upper lash line framing the top of the 3D eyeball
    ctx.strokeStyle = '#140e0c';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(ex - 6.6, eyeY - 0.3);
    ctx.quadraticCurveTo(ex, eyeY - 4.4, ex + 6.6, eyeY - 0.3);
    ctx.stroke();

    // Very soft lower lid warmth
    ctx.strokeStyle = 'rgba(72, 42, 34, 0.14)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(ex - 4.8, eyeY + 3.1);
    ctx.quadraticCurveTo(ex, eyeY + 4.1, ex + 4.8, eyeY + 3.1);
    ctx.stroke();

    // Natural tapered brow aligned cleanly above the orbital ridge
    ctx.strokeStyle = '#1e1410';
    ctx.lineWidth = 2.3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex - 6.6, eyeY - 7.4);
    ctx.quadraticCurveTo(ex, eyeY - 10.4, ex + 6.6, eyeY - 7.4);
    ctx.stroke();
  }

  // Nose bridge underside shadow
  ctx.fillStyle = 'rgba(66, 40, 32, 0.45)';
  ctx.beginPath();
  ctx.ellipse(cx, H * 0.578, 6.0, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Natural expressive mouth
  ctx.fillStyle = 'rgba(132, 58, 56, 0.78)';
  ctx.beginPath();
  ctx.ellipse(cx, H * 0.642, 9.2, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(42, 15, 14, 0.74)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx - 8.0, H * 0.64);
  ctx.quadraticCurveTo(cx, H * 0.65, cx + 8.0, H * 0.64);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates directional multi-tone hair strand texture for realistic anisotropic sheen.
 */
export function createHairStrandTexture(): THREE.CanvasTexture {
  const S = 128;
  const [canvas, ctx] = makeCanvas(S, S);
  ctx.fillStyle = '#dcdcdc';
  ctx.fillRect(0, 0, S, S);
  for (let x = 0; x < S; x += 2) {
    const lum = 180 + ((x * 41) % 68);
    ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
    ctx.fillRect(x, 0, 1.5, S);
  }
  const sheen = ctx.createLinearGradient(0, 0, 0, S);
  sheen.addColorStop(0, 'rgba(0,0,0,0.12)');
  sheen.addColorStop(0.32, 'rgba(255,255,255,0.28)');
  sheen.addColorStop(0.54, 'rgba(255,255,255,0.0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.24)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, S, S);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates pro-tour breathable jersey albedo map (paired with our Sobel fabric normal map).
 */
export function createProJerseyMaps(
  primaryHex: string,
  accentHex: string,
  trimHex: string,
): { albedo: THREE.CanvasTexture } {
  const W = 512;
  const H = 512;
  const [canvas, ctx] = makeCanvas(W, H);

  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, W, H);

  // Subtle fabric light contour & seam shading
  const shade = ctx.createLinearGradient(0, 0, 0, H);
  shade.addColorStop(0, 'rgba(255,255,255,0.09)');
  shade.addColorStop(0.5, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(0,0,0,0.24)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, W, H);

  // Dynamic diagonal pro-tour jersey chevron
  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.moveTo(0, H * 0.25);
  ctx.lineTo(W * 0.5, H * 0.34);
  ctx.lineTo(W, H * 0.25);
  ctx.lineTo(W, H * 0.37);
  ctx.lineTo(W * 0.5, H * 0.46);
  ctx.lineTo(0, H * 0.37);
  ctx.closePath();
  ctx.fill();

  // Sharp gold/white piping trim
  ctx.fillStyle = trimHex;
  ctx.fillRect(0, 0, W, H * 0.06);
  ctx.beginPath();
  ctx.moveTo(0, H * 0.37);
  ctx.lineTo(W * 0.5, H * 0.46);
  ctx.lineTo(W, H * 0.37);
  ctx.lineTo(W, H * 0.39);
  ctx.lineTo(W * 0.5, H * 0.48);
  ctx.lineTo(0, H * 0.39);
  ctx.closePath();
  ctx.fill();

  // Breathable athletic side ventilation mesh panels
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(W * 0.23, 0, 14, H);
  ctx.fillRect(W * 0.75, 0, 14, H);

  // Pro emblem on front chest (u=0.5 faces +Z)
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 22px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('RALLY PRO', W * 0.5, H * 0.23);

  const albedo = new THREE.CanvasTexture(canvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.needsUpdate = true;

  return { albedo };
}

/**
 * Generates 5 distinct clothing textures for the 5 swappable audience archetypes
 * (grayscale/white base so per-instance `setColorAt` dyes each shirt/jacket/hoodie uniquely!).
 */
export function createArchetypeGarmentTexture(style: AudienceArchetypeId): THREE.CanvasTexture {
  const S = 512;
  const [canvas, ctx] = makeCanvas(S, S);
  // Keep dyed fabric base strictly <= #e0e0e0 so pure #ffffff cleanly triggers the untinted-white shader mask
  const drape = ctx.createLinearGradient(0, 0, 0, S);
  drape.addColorStop(0, '#dcdcdc');
  drape.addColorStop(0.3, '#e0e0e0');
  drape.addColorStop(0.78, '#dadada');
  drape.addColorStop(1, '#cecece');
  ctx.fillStyle = drape;
  ctx.fillRect(0, 0, S, S);

  const frontX = S * 0.5;

  if (style === 'court_polo') {
    // Clean athletic polo: slim tailored placket + 2 aspect-corrected crisp white buttons (never blurry dashes!)
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(frontX - 6, 10, 12, 92);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(frontX, 44, 2.6, 4.4, 0, 0, Math.PI * 2);
    ctx.ellipse(frontX, 78, 2.6, 4.4, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'street_hoodie') {
    // Smooth brushed hoodie: crisp slender white drawstrings + whisper-soft kangaroo pouch (zero dark outline seam!)
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(frontX - 13, 18);
    ctx.quadraticCurveTo(frontX - 14, 82, frontX - 15, 138);
    ctx.moveTo(frontX + 13, 18);
    ctx.quadraticCurveTo(frontX + 14, 82, frontX + 15, 138);
    ctx.stroke();

    ctx.fillStyle = 'rgba(0,0,0,0.06)';
    ctx.beginPath();
    ctx.roundRect(frontX - 54, S * 0.65, 108, 86, 16);
    ctx.fill();
  } else if (style === 'vip_blazer') {
    // Tailored suit blazer: aspect-corrected crisp white V-shirt, sleek dark silk tie, clean lapels & pocket square
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(frontX - 38, 0);
    ctx.lineTo(frontX + 38, 0);
    ctx.lineTo(frontX, S * 0.45);
    ctx.closePath();
    ctx.fill();

    // Crisp slender dark silk tie nested inside the white dress shirt
    ctx.fillStyle = '#1e2633';
    ctx.beginPath();
    ctx.moveTo(frontX - 5.5, 6);
    ctx.lineTo(frontX + 5.5, 6);
    ctx.lineTo(frontX + 7.5, S * 0.37);
    ctx.lineTo(frontX, S * 0.43);
    ctx.lineTo(frontX - 7.5, S * 0.37);
    ctx.closePath();
    ctx.fill();

    // Subtle crisp lapel line
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(frontX - 39, 0);
    ctx.lineTo(frontX - 1, S * 0.46);
    ctx.moveTo(frontX + 39, 0);
    ctx.lineTo(frontX + 1, S * 0.46);
    ctx.stroke();

    // Crisp pure white breast pocket square
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(frontX + 26, S * 0.32, 22, 8);
  } else if (style === 'summer_casual') {
    // Clean, unblemished smooth summer tee (zero artificial chest seams!)
  } else {
    // Clean modern championship color-blocked crew sweater (single crisp accent band across chest)
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, S * 0.30, S, S * 0.13);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// ============================================================================
// SEGMENT 1B: SCULPTED ANATOMICAL 3D GEOMETRIES (THREE.JS STUDIO STYLE)
// ============================================================================

/**
 * Sculpted anatomical human head with continuous integrated nose bridge/tip/alae,
 * recessed orbital sockets, supraorbital brow ridge, zygomatic cheekbones, sculpted
 * vermilion lip projection, defined jawline, and chin boss — ZERO floating primitives!
 * UV u = 0.5 aligned directly to +Z.
 */
export function createRealisticHeadGeometry(widthSegs = 40, heightSegs = 32): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.105, widthSegs, heightSegs);
  geo.rotateY(-Math.PI / 2);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Realistic adult cranial proportions (height ~24cm, width ~17.4cm, depth ~20.6cm)
    y *= 1.15;
    x *= 0.84;
    z *= 0.99;

    // Back occipital cranium fullness
    if (z < -0.02 && y > -0.02) {
      z -= 0.009 * Math.exp(-Math.pow((y - 0.022) / 0.068, 2));
    }

    // Tapered mandible / gonial jaw angle & chin projection
    if (y < 0.008) {
      const jawT = Math.min(1, (0.008 - y) / 0.125);
      const jawCurve = Math.pow(jawT, 1.16);
      x *= 1 - jawCurve * 0.37;

      if (z > 0) {
        const chinGauss =
          Math.exp(-Math.pow(x / 0.032, 2)) * Math.exp(-Math.pow((y + 0.088) / 0.022, 2));
        z += chinGauss * 0.016;
      }
    }

    // Front facial plane sculpting (+Z)
    if (z > 0.03) {
      // Supraorbital brow ridge
      const brow =
        Math.exp(-Math.pow((y - 0.03) / 0.015, 2)) * Math.exp(-Math.pow(x / 0.064, 2));
      z += brow * 0.0085;

      // Recessed orbital eye sockets (left & right) strictly aligned to EYE_ANATOMY!
      const leftSock =
        Math.exp(-Math.pow((x + EYE_ANATOMY.x) / 0.0165, 2)) *
        Math.exp(-Math.pow((y - EYE_ANATOMY.y) / 0.011, 2));
      const rightSock =
        Math.exp(-Math.pow((x - EYE_ANATOMY.x) / 0.0165, 2)) *
        Math.exp(-Math.pow((y - EYE_ANATOMY.y) / 0.011, 2));
      z -= (leftSock + rightSock) * 0.0135;

      // Continuous sculpted nasal bridge, rounded tip, and nostril alae integrated into head mesh!
      const noseBridge =
        Math.exp(-Math.pow(x / 0.011, 2)) * Math.exp(-Math.pow((y + 0.002) / 0.022, 2));
      const noseTip =
        Math.exp(-Math.pow(x / 0.013, 2)) * Math.exp(-Math.pow((y + 0.018) / 0.012, 2));
      const leftAla =
        Math.exp(-Math.pow((x + 0.0115) / 0.0075, 2)) * Math.exp(-Math.pow((y + 0.021) / 0.007, 2));
      const rightAla =
        Math.exp(-Math.pow((x - 0.0115) / 0.0075, 2)) * Math.exp(-Math.pow((y + 0.021) / 0.007, 2));
      z += noseBridge * 0.014 + noseTip * 0.019 + (leftAla + rightAla) * 0.0085;

      // Subtle under-nose septum recess
      const subNasal =
        Math.exp(-Math.pow(x / 0.015, 2)) * Math.exp(-Math.pow((y + 0.031) / 0.006, 2));
      z -= subNasal * 0.005;

      // Sculpted zygomatic cheekbones
      const leftCheek =
        Math.exp(-Math.pow((x + 0.05) / 0.023, 2)) * Math.exp(-Math.pow((y + 0.015) / 0.02, 2));
      const rightCheek =
        Math.exp(-Math.pow((x - 0.05) / 0.023, 2)) * Math.exp(-Math.pow((y + 0.015) / 0.02, 2));
      z += (leftCheek + rightCheek) * 0.009;
      x += (rightCheek - leftCheek) * 0.0055;

      // Sculpted upper & lower vermilion lip volume + subtle mouth parting recess
      const upperLip =
        Math.exp(-Math.pow(x / 0.023, 2)) * Math.exp(-Math.pow((y + 0.045) / 0.007, 2));
      const lowerLip =
        Math.exp(-Math.pow(x / 0.021, 2)) * Math.exp(-Math.pow((y + 0.055) / 0.0075, 2));
      const lipPart =
        Math.exp(-Math.pow(x / 0.022, 2)) * Math.exp(-Math.pow((y + 0.05) / 0.0025, 2));
      z += upperLip * 0.008 + lowerLip * 0.0085 - lipPart * 0.0038;

      // Mentolabial crease between lower lip and chin
      const mento =
        Math.exp(-Math.pow(x / 0.024, 2)) * Math.exp(-Math.pow((y + 0.068) / 0.008, 2));
      z -= mento * 0.0055;
    }

    pos.setXYZ(i, x, y, z);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Helper to create a tapered curved hair lock using `THREE.TubeGeometry` along a
 * `THREE.CatmullRomCurve3` so hair has authentic directional sculpted strands instead of blobs.
 */
function buildTaperedHairLock(
  points: [number, number, number][],
  baseRadius: number,
  flatZ = 0.72,
  tubularSegs = 10,
  radialSegs = 6,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(
    points.map((p) => new THREE.Vector3(p[0], p[1], p[2])),
  );
  const geo = new THREE.TubeGeometry(curve, tubularSegs, baseRadius, radialSegs, false);

  // Taper tip & root cleanly along the spline so every strand looks like sculpted hair!
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const center = new THREE.Vector3();
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    const t = THREE.MathUtils.clamp(uv.getX(i), 0, 1);
    curve.getPointAt(t, center);
    v.set(pos.getX(i), pos.getY(i), pos.getZ(i)).sub(center);

    // Smooth taper: fuller near crown/root, tapered sleekly at tips
    const taper = 0.42 + 0.68 * Math.sin(Math.pow(t, 0.72) * Math.PI);
    v.x *= taper;
    v.y *= taper;
    v.z *= taper * flatZ;

    pos.setXYZ(i, center.x + v.x, center.y + v.y, center.z + v.z);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds sculpted multi-lock layered 3D hair geometries using `CatmullRomCurve3` + `TubeGeometry`
 * merged cleanly via `BufferGeometryUtils.mergeGeometries`. All crowns strictly stay above the
 * forehead hairline so eyes and eyebrows are never obstructed!
 */
export function createLayeredHairGeometry(
  style: 'pro_swept' | 'undercut' | 'ponytail' | 'bob' | 'curly' | 'side_part',
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Tight sculpted scalp base cap seated cleanly behind forehead hairline
  const baseCap = new THREE.SphereGeometry(0.108, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.45);
  baseCap.scale(0.89, 1.07, 1.02);
  baseCap.rotateX(-0.37);
  baseCap.translate(0, 0.015, -0.014);
  parts.push(baseCap);

  if (style === 'pro_swept') {
    // Hero athlete layered swept undercut: 7 sculpted directional top locks + tapered sides + back nape
    const lockSpecs: [number, number, number][][] = [
      // Swept top crest locks sweeping up and slightly right/back
      [
        [-0.048, 0.088, 0.056],
        [-0.025, 0.125, 0.042],
        [0.012, 0.132, -0.008],
        [0.026, 0.104, -0.072],
      ],
      [
        [-0.018, 0.094, 0.068],
        [0.006, 0.134, 0.046],
        [0.032, 0.132, -0.012],
        [0.042, 0.098, -0.078],
      ],
      [
        [0.018, 0.092, 0.066],
        [0.036, 0.128, 0.036],
        [0.052, 0.12, -0.024],
        [0.056, 0.082, -0.082],
      ],
      [
        [-0.066, 0.072, 0.034],
        [-0.064, 0.108, 0.006],
        [-0.052, 0.104, -0.052],
        [-0.036, 0.068, -0.095],
      ],
      [
        [0.058, 0.072, 0.034],
        [0.068, 0.104, 0.0],
        [0.064, 0.094, -0.054],
        [0.046, 0.056, -0.095],
      ],
      // Left & right tapered temple fade locks
      [
        [-0.082, 0.062, 0.014],
        [-0.088, 0.034, -0.008],
        [-0.083, 0.006, -0.025],
      ],
      [
        [0.082, 0.062, 0.014],
        [0.088, 0.034, -0.008],
        [0.083, 0.006, -0.025],
      ],
      // Sculpted occipital nape sweep
      [
        [-0.042, 0.058, -0.092],
        [-0.036, 0.012, -0.104],
        [-0.026, -0.038, -0.088],
      ],
      [
        [0.0, 0.064, -0.096],
        [0.0, 0.014, -0.108],
        [0.0, -0.042, -0.092],
      ],
      [
        [0.042, 0.058, -0.092],
        [0.036, 0.012, -0.104],
        [0.026, -0.038, -0.088],
      ],
    ];
    for (let i = 0; i < lockSpecs.length; i++) {
      const r = i < 5 ? 0.027 : i < 7 ? 0.016 : 0.026;
      parts.push(buildTaperedHairLock(lockSpecs[i], r, 0.78, 10, 7));
    }
  } else if (style === 'undercut') {
    const locks: [number, number, number][][] = [
      [
        [-0.035, 0.09, 0.052],
        [-0.01, 0.128, 0.032],
        [0.012, 0.12, -0.035],
        [0.01, 0.078, -0.09],
      ],
      [
        [0.012, 0.092, 0.056],
        [0.032, 0.126, 0.024],
        [0.042, 0.112, -0.042],
        [0.034, 0.07, -0.092],
      ],
      [
        [-0.058, 0.072, 0.026],
        [-0.054, 0.106, -0.015],
        [-0.038, 0.074, -0.088],
      ],
    ];
    locks.forEach((l) => parts.push(buildTaperedHairLock(l, 0.027, 0.76, 8, 6)));
  } else if (style === 'ponytail') {
    // Sleek pulled-back crown + 3 flowing curved ponytail locks cascading down the back!
    const tailLocks: [number, number, number][][] = [
      [
        [0, 0.068, -0.092],
        [0, 0.054, -0.138],
        [0, -0.015, -0.156],
        [0, -0.105, -0.142],
      ],
      [
        [-0.016, 0.062, -0.094],
        [-0.026, 0.042, -0.136],
        [-0.024, -0.025, -0.152],
        [-0.018, -0.095, -0.138],
      ],
      [
        [0.016, 0.062, -0.094],
        [0.026, 0.042, -0.136],
        [0.024, -0.025, -0.152],
        [0.018, -0.095, -0.138],
      ],
    ];
    tailLocks.forEach((l, idx) =>
      parts.push(buildTaperedHairLock(l, idx === 0 ? 0.03 : 0.022, 0.85, 8, 6)),
    );
  } else if (style === 'bob') {
    // Layered chin-length bob with curved side curtains & sculpted back layers
    const bobLocks: [number, number, number][][] = [
      // Left & right sculpted cheek-framing curtains
      [
        [0.052, 0.095, 0.022],
        [0.094, 0.042, 0.008],
        [0.095, -0.028, 0.004],
        [0.076, -0.084, 0.012],
      ],
      [
        [-0.052, 0.095, 0.022],
        [-0.094, 0.042, 0.008],
        [-0.095, -0.028, 0.004],
        [-0.076, -0.084, 0.012],
      ],
      // Back layered curtains
      [
        [0.048, 0.082, -0.052],
        [0.064, 0.015, -0.084],
        [0.052, -0.076, -0.072],
      ],
      [
        [0.0, 0.088, -0.066],
        [0.0, 0.018, -0.104],
        [0.0, -0.082, -0.088],
      ],
      [
        [-0.048, 0.082, -0.052],
        [-0.064, 0.015, -0.084],
        [-0.052, -0.076, -0.072],
      ],
    ];
    bobLocks.forEach((l) => parts.push(buildTaperedHairLock(l, 0.032, 0.78, 8, 6)));
  } else if (style === 'curly') {
    // Textured voluminous natural curly crown built from clustered sculpted puffs
    const curls: [number, number, number, number][] = [
      [0, 0.118, 0.008, 0.052],
      [-0.046, 0.105, 0.018, 0.044],
      [0.046, 0.105, 0.018, 0.044],
      [-0.066, 0.076, -0.024, 0.042],
      [0.066, 0.076, -0.024, 0.042],
      [0, 0.095, -0.058, 0.05],
      [-0.044, 0.048, -0.072, 0.042],
      [0.044, 0.048, -0.072, 0.042],
      [0, 0.022, -0.082, 0.045],
    ];
    for (const [cx, cy, cz, rad] of curls) {
      const puff = new THREE.IcosahedronGeometry(rad, 1);
      puff.translate(cx, cy, cz);
      parts.push(puff);
    }
  } else {
    // Classic side-part tailored crop
    const partLocks: [number, number, number][][] = [
      [
        [-0.048, 0.09, 0.052],
        [0.004, 0.124, 0.046],
        [0.056, 0.108, 0.016],
        [0.074, 0.062, -0.038],
      ],
      [
        [-0.034, 0.096, 0.024],
        [0.016, 0.124, -0.006],
        [0.056, 0.096, -0.054],
      ],
      [
        [-0.068, 0.076, 0.016],
        [-0.078, 0.038, -0.02],
        [-0.062, 0.004, -0.066],
      ],
    ];
    partLocks.forEach((l) => parts.push(buildTaperedHairLock(l, 0.026, 0.74, 8, 6)));
  }

  return mergeNormalizedGeometries(parts);
}

/**
 * Sculpted anatomical human torso using LatheGeometry + pectoral/lumbar sculpting
 * (UV u=0.5 faces +Z front chest).
 */
export function createSculptedTorsoGeometry(
  radialSegs = 20,
  silhouette: 'athletic' | 'hoodie' | 'blazer' | 'slim' = 'athletic',
): THREE.BufferGeometry {
  const hipR =
    silhouette === 'hoodie' ? 0.156 : silhouette === 'blazer' ? 0.152 : silhouette === 'slim' ? 0.132 : 0.142;
  const waistR =
    silhouette === 'hoodie' ? 0.154 : silhouette === 'blazer' ? 0.144 : silhouette === 'slim' ? 0.118 : 0.13;
  const chestR =
    silhouette === 'hoodie' ? 0.184 : silhouette === 'blazer' ? 0.186 : silhouette === 'slim' ? 0.158 : 0.178;
  const shldR = silhouette === 'blazer' ? 0.196 : silhouette === 'slim' ? 0.162 : 0.184;

  const pts = [
    new THREE.Vector2(0.0, -0.25),
    new THREE.Vector2(hipR, -0.25),
    new THREE.Vector2(hipR * 0.98, -0.19),
    new THREE.Vector2(waistR, -0.1),
    new THREE.Vector2(waistR * 1.1, 0.01),
    new THREE.Vector2(chestR, 0.12),
    new THREE.Vector2(shldR, 0.195),
    new THREE.Vector2(0.108, 0.245),
    new THREE.Vector2(0.058, 0.26),
    new THREE.Vector2(0.0, 0.26),
  ];

  const geo = new THREE.LatheGeometry(pts, radialSegs);
  geo.rotateY(Math.PI); // Aligns u=0.5 front chest directly to +Z!
  geo.scale(1.18, 1.0, silhouette === 'hoodie' ? 0.74 : 0.67);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    if (z > 0.03 && y > 0.02 && y < 0.2) {
      const pec =
        Math.exp(-Math.pow((y - 0.11) / 0.075, 2)) *
        (0.4 + 0.6 * Math.sin(Math.min(Math.PI, Math.abs(x) * 14)));
      z += pec * 0.012;
    }
    if (z < -0.03 && y < -0.02) {
      z += Math.exp(-Math.pow((y + 0.12) / 0.08, 2)) * 0.01;
    }
    pos.setZ(i, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds sculpted 3D archetype torso geometry WITH real 3D garment details merged via
 * `BufferGeometryUtils.mergeGeometries` (folded polo collar, blazer lapels & structured shoulders,
 * hoodie ribbed hem + front kangaroo pocket bevel, knit collar cuff).
 */
export function createArchetypeTorsoWithDetails(
  archetype: AudienceArchetypeId,
): THREE.BufferGeometry {
  const silhouette =
    archetype === 'street_hoodie'
      ? 'hoodie'
      : archetype === 'vip_blazer'
        ? 'blazer'
        : archetype === 'summer_casual'
          ? 'slim'
          : 'athletic';

  const base = createSculptedTorsoGeometry(16, silhouette);
  const parts: THREE.BufferGeometry[] = [base];

  if (archetype === 'court_polo') {
    // 3D Folded Polo Collar Ring around neckline
    const collar = new THREE.TorusGeometry(0.074, 0.016, 7, 16);
    collar.rotateX(Math.PI / 2);
    collar.scale(1.1, 1.0, 0.96);
    collar.translate(0, 0.245, 0.008);
    parts.push(collar);
  } else if (archetype === 'vip_blazer') {
    // Sleek Tailored Blazer Collar & Flush V-Lapels + Subtle Shoulder Structure
    const collar = new THREE.TorusGeometry(0.078, 0.015, 7, 16);
    collar.rotateX(Math.PI / 2);
    collar.scale(1.12, 1.0, 0.95);
    collar.translate(0, 0.242, 0.004);
    parts.push(collar);

    for (const side of [-1, 1]) {
      const lapel = new THREE.BoxGeometry(0.028, 0.22, 0.012);
      lapel.rotateZ(side * 0.25);
      lapel.rotateY(side * -0.22);
      lapel.rotateX(-0.08);
      lapel.translate(side * 0.052, 0.132, 0.106);
      parts.push(lapel);

      const pad = new THREE.SphereGeometry(0.062, 10, 8);
      pad.scale(1.12, 0.68, 0.88);
      pad.translate(side * 0.195, 0.184, 0);
      parts.push(pad);
    }
  } else if (archetype === 'street_hoodie') {
    // Soft Flush Front Kangaroo Pocket + Cozy Ribbed Waistband
    const pocket = new THREE.BoxGeometry(0.165, 0.105, 0.014);
    pocket.translate(0, -0.108, 0.102);
    parts.push(pocket);

    const hem = new THREE.TorusGeometry(0.156, 0.015, 7, 16);
    hem.rotateX(Math.PI / 2);
    hem.scale(1.18, 1.0, 0.74);
    hem.translate(0, -0.235, 0);
    parts.push(hem);
  } else if (archetype === 'superfan_knit') {
    // 3D Thick Ribbed Sweater Neckline Cuff
    const ribNeck = new THREE.TorusGeometry(0.072, 0.018, 7, 16);
    ribNeck.rotateX(Math.PI / 2);
    ribNeck.scale(1.08, 1.0, 0.98);
    ribNeck.translate(0, 0.242, 0.006);
    parts.push(ribNeck);
  }

  return mergeNormalizedGeometries(parts);
}

/**
 * Builds a continuous seated spectator leg (bent horizontal thigh -> rounded knee ->
 * descending lower shin -> casual sneaker) merged into ONE clean BufferGeometry so spectators
 * sit naturally and solidly on bleachers! Origin sits at hip pivot, facing +Z.
 */
export function createContinuousSeatedLegGeometry(): THREE.BufferGeometry {
  const thigh = createSculptedLimbGeometry(0.32, 0.07, 0.066, 0.052, -0.12, 10);
  thigh.rotateX(Math.PI * 0.48); // Extends forward along +Z
  thigh.translate(0, -0.01, 0.15);

  const knee = new THREE.SphereGeometry(0.052, 8, 8);
  knee.translate(0, -0.02, 0.305);

  const shin = createSculptedLimbGeometry(0.34, 0.048, 0.05, 0.036, -0.2, 10);
  shin.rotateX(Math.PI - 0.14); // Descends down (-Y) slightly tucked under bleacher
  shin.translate(0, -0.185, 0.285);

  const shoe = new THREE.CapsuleGeometry(0.036, 0.11, 5, 8);
  shoe.rotateX(Math.PI / 2);
  shoe.scale(1.05, 0.72, 1.0);
  shoe.translate(0, -0.355, 0.315);

  return mergeNormalizedGeometries([thigh, knee, shin, shoe]);
}

/**
 * Sculpted anatomical limb segment (bicep/forearm/thigh/calf) using LatheGeometry
 * aligned along local Y from -len/2 (proximal joint) to +len/2 (distal joint).
 */
export function createSculptedLimbGeometry(
  len: number,
  proximalR: number,
  bellyR: number,
  distalR: number,
  bellyPos = -0.15,
  radialSegs = 14,
): THREE.BufferGeometry {
  const half = len * 0.5;
  const bellyY = len * bellyPos;
  const pts = [
    new THREE.Vector2(0.002, -half),
    new THREE.Vector2(proximalR * 0.88, -half),
    new THREE.Vector2(proximalR, -half * 0.75),
    new THREE.Vector2(bellyR, bellyY),
    new THREE.Vector2((bellyR + distalR) * 0.5, half * 0.45),
    new THREE.Vector2(distalR, half * 0.88),
    new THREE.Vector2(distalR * 0.84, half),
    new THREE.Vector2(0.002, half),
  ];
  const geo = new THREE.LatheGeometry(pts, radialSegs);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted athletic court sneaker geometry with rounded toe box, ankle collar, and clean midsole.
 * Bottom sits strictly flush at local y = 0.
 */
export function createSculptedSneakerGeometry(): THREE.BufferGeometry {
  const geo = new THREE.CapsuleGeometry(0.046, 0.145, 6, 12);
  geo.rotateX(Math.PI / 2);
  geo.scale(1.12, 0.78, 1.0);
  geo.translate(0, 0.044, 0.042);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);
    if (y < 0.018) y = 0.018;
    if (z > 0.08) {
      const t = Math.min(1, (z - 0.08) / 0.09);
      x *= 1 - t * 0.18;
      y = 0.018 + (y - 0.018) * (1 - t * 0.25);
    }
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a clean baseball cap geometry (dome + curved front brim) merged cleanly.
 */
export function createSportsCapGeometry(): THREE.BufferGeometry {
  const dome = new THREE.SphereGeometry(0.112, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.48);
  dome.scale(0.93, 1.04, 1.05);
  dome.rotateX(-0.2);

  const brim = new THREE.CylinderGeometry(
    0.088,
    0.098,
    0.014,
    14,
    1,
    false,
    -Math.PI * 0.34,
    Math.PI * 0.68,
  );
  brim.scale(1.04, 1.0, 1.48);
  brim.translate(0, 0.026, 0.068);
  brim.rotateX(0.08);

  return mergeNormalizedGeometries([dome, brim]);
}

/**
 * Builds ONE merged paired left+right 3D eyeball geometry seated strictly inside
 * `EYE_ANATOMY` orbital sockets so every instanced audience member gets crisp, glossy
 * 3D eyes with bright natural ivory sclera across all skin tones in a single draw call!
 */
export function createPairedCrowdEyesGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    const eye = new THREE.SphereGeometry(EYE_ANATOMY.radius, 12, 10);
    // Align sphere UV (u=0.5, v=0.5) iris directly toward +Z front!
    eye.rotateY(-Math.PI / 2);
    // Slight anatomical almond framing & subtle toe-out following facial plane curvature
    eye.scale(1.04, 0.78, 0.72);
    eye.rotateY(side * 0.06);
    eye.translate(side * EYE_ANATOMY.x, EYE_ANATOMY.y, EYE_ANATOMY.z + 0.0024);
    parts.push(eye);
  }
  return mergeNormalizedGeometries(parts);
}

/**
 * Creates sleek modern eyeglasses geometry (two slim rim frames + bridge + temples)
 * centered strictly over `EYE_ANATOMY` sockets facing +Z.
 */
export function createGlassesGeometry(): THREE.BufferGeometry {
  const ex = EYE_ANATOMY.x;
  const ey = EYE_ANATOMY.y;
  const ez = 0.0985;
  const parts = [
    new THREE.TorusGeometry(0.0175, 0.0028, 6, 16).translate(-ex, ey, ez),
    new THREE.TorusGeometry(0.0175, 0.0028, 6, 16).translate(ex, ey, ez),
    new THREE.BoxGeometry(0.022, 0.0034, 0.0038).translate(0, ey + 0.003, ez + 0.001),
    new THREE.BoxGeometry(0.003, 0.0035, 0.088).translate(-(ex + 0.018), ey + 0.002, ez - 0.044),
    new THREE.BoxGeometry(0.003, 0.0035, 0.088).translate(ex + 0.018, ey + 0.002, ez - 0.044),
  ];
  return mergeNormalizedGeometries(parts);
}

/**
 * Generates a soft radial contact shadow texture for grounding actors cleanly on the floor.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const S = 128;
  const [canvas, ctx] = makeCanvas(S, S);
  const g = ctx.createRadialGradient(S / 2, S / 2, 4, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(6, 10, 18, 0.56)');
  g.addColorStop(0.55, 'rgba(6, 10, 18, 0.24)');
  g.addColorStop(1, 'rgba(6, 10, 18, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}
