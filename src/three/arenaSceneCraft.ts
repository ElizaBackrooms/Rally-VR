import * as THREE from 'three';
import { CrowdMemberSpec } from './humans';
import { mergeNormalizedGeometries } from './humans/anatomy';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

// ============================================================================
// 1. COMPOSITE 3D AUDIENCE SEATING GEOMETRIES (GROUNDED UNDER EVERY SPECTATOR!)
// ============================================================================

/**
 * Molded ergonomic championship stadium bucket seat (seat pan + angled backrest + riser mount).
 * Designed around `unifiedCrowdBody` seated coordinates: pelvis rests cleanly at `y = +0.12`,
 * feet ground cleanly on tier at `y = -0.20`, facing `+Z`.
 */
export function createStadiumSeatGeometry(): THREE.BufferGeometry {
  const pan = new THREE.BoxGeometry(0.44, 0.065, 0.38);
  pan.translate(0, 0.085, 0.03);

  const backrest = new THREE.BoxGeometry(0.44, 0.44, 0.065);
  backrest.rotateX(-0.14);
  backrest.translate(0, 0.31, -0.155);

  const leftArm = new THREE.BoxGeometry(0.045, 0.16, 0.32);
  leftArm.translate(-0.22, 0.19, 0.0);

  const rightArm = new THREE.BoxGeometry(0.045, 0.16, 0.32);
  rightArm.translate(0.22, 0.19, 0.0);

  const pedestal = new THREE.BoxGeometry(0.18, 0.25, 0.2);
  pedestal.translate(0, -0.06, -0.02);

  return mergeNormalizedGeometries([pan, backrest, leftArm, rightArm, pedestal]);
}

/**
 * Architectural lounge / boardwalk / club bench module with beveled seat slat, low back rail,
 * and twin grounded legs (pelvis rests cleanly on `y = +0.11`, legs ground on `y = -0.20`).
 */
export function createBenchSeatGeometry(): THREE.BufferGeometry {
  const seat = new THREE.BoxGeometry(0.64, 0.06, 0.38);
  seat.translate(0, 0.085, 0.02);

  const backRail = new THREE.BoxGeometry(0.64, 0.18, 0.05);
  backRail.rotateX(-0.12);
  backRail.translate(0, 0.26, -0.16);

  const legL = new THREE.BoxGeometry(0.055, 0.28, 0.32);
  legL.translate(-0.26, -0.065, 0.0);

  const legR = new THREE.BoxGeometry(0.055, 0.28, 0.32);
  legR.translate(0.26, -0.065, 0.0);

  return mergeNormalizedGeometries([seat, backRail, legL, legR]);
}

/**
 * Traditional Japanese tatami zabuton floor cushion on a low cedar viewing dais
 * (`kyoto-dojo` gallery spectators sit cleanly with legs supported!).
 */
export function createZabutonCushionGeometry(): THREE.BufferGeometry {
  const dais = new THREE.BoxGeometry(0.62, 0.24, 0.48);
  dais.translate(0, -0.08, 0.04);

  const cushion = new THREE.BoxGeometry(0.48, 0.08, 0.42);
  cushion.translate(0, 0.08, 0.03);

  return mergeNormalizedGeometries([dais, cushion]);
}

/**
 * Populates an InstancedMesh of grounded seats aligned 1-to-1 underneath every audience member.
 */
export function buildInstancedAudienceSeating(
  members: CrowdMemberSpec[],
  seatGeo: THREE.BufferGeometry,
  seatMat: THREE.Material,
  tintHexes: string[],
): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(seatGeo, seatMat, members.length);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  for (let i = 0; i < members.length; i++) {
    const m = members[i];
    dummy.position.set(m.baseX, m.baseY, m.baseZ);
    dummy.rotation.set(0, m.rotY, 0);
    dummy.scale.setScalar(m.scale);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);

    color.set(tintHexes[i % tintHexes.length]);
    mesh.setColorAt(i, color);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.frustumCulled = false;
  return mesh;
}

// ============================================================================
// 2. THREE.JS VOLUMETRIC SPOTLIGHT SHADER & STADIUM LED RIBBON
// ============================================================================

/**
 * Soft atmospheric volumetric light cone ShaderMaterial (vertical falloff + grazing Fresnel fade
 * so cone edges never look harsh, zero extra render passes — works smoothly on GPU & SwiftShader!).
 */
export function createVolumetricBeamMaterial(
  colorHex: string,
  opacity = 0.14,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
    },
    vertexShader: `
varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewPos;
void main() {
  vUv = uv;
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  vViewPos = -mvPos.xyz;
  vNormalView = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mvPos;
}
`,
    fragmentShader: `
uniform vec3 uColor;
uniform float uOpacity;
varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewPos;
void main() {
  // vUv.y = 1.0 at lamp apex, 0.0 at floor base
  float verticalFade = smoothstep(0.0, 0.55, vUv.y) * smoothstep(1.0, 0.86, vUv.y);
  float edgeFade = pow(abs(dot(normalize(vNormalView), normalize(vViewPos))), 1.55);
  float alpha = verticalFade * edgeFade * uOpacity;
  gl_FragColor = vec4(uColor, alpha);
}
`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/**
 * Generates a glowing horizontal stadium LED fascia ribbon texture for the upper concourse ring.
 */
export function createStadiumRibbonTexture(
  accentHex: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const W = 1024;
  const H = 96;
  const [canvas, ctx] = makeCanvas(W, H);

  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, W, H);

  // Subtle top & bottom glowing LED rails
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 4, W, 6);
  ctx.fillRect(0, H - 10, W, 6);

  ctx.font = '800 26px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const labels = ['WORLD CHAMPIONSHIP', 'CENTER COURT', 'LIVE BROADCAST', 'FINALS ARENA'];
  const slotW = W / labels.length;
  for (let i = 0; i < labels.length; i++) {
    const x = (i + 0.5) * slotW;
    ctx.fillStyle = i % 2 === 0 ? '#f8fafc' : accentHex;
    ctx.fillText(labels[i], x, H * 0.52);

    // Subtle separator dot between segments so phrases never touch
    ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.beginPath();
    ctx.arc(i * slotW, H * 0.52, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Composite 3D Court-Side Umpire Chair + Score Flipper Stand for championship authenticity.
 */
export function createUmpireStationGroup(
  disposables: { geos: THREE.BufferGeometry[]; mats: THREE.Material[] },
): THREE.Group {
  const g = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.72 });
  const deskMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.2 });
  const cardMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.38, metalness: 0.35 });
  disposables.mats.push(metalMat, deskMat, cardMat, accentMat);

  const deskTopGeo = new THREE.BoxGeometry(0.95, 0.06, 0.42);
  const legGeo = new THREE.BoxGeometry(0.05, 0.78, 0.05);
  const cardGeo = new THREE.BoxGeometry(0.24, 0.18, 0.04);
  const trimGeo = new THREE.BoxGeometry(0.96, 0.03, 0.44);
  disposables.geos.push(deskTopGeo, legGeo, cardGeo, trimGeo);

  const desk = new THREE.Mesh(deskTopGeo, deskMat);
  desk.position.set(0, 0.78, 0);
  const trim = new THREE.Mesh(trimGeo, accentMat);
  trim.position.set(0, 0.74, 0);
  g.add(desk, trim);

  for (const lx of [-0.42, 0.42]) {
    for (const lz of [-0.16, 0.16]) {
      const leg = new THREE.Mesh(legGeo, metalMat);
      leg.position.set(lx, 0.39, lz);
      g.add(leg);
    }
  }

  for (const cx of [-0.16, 0.16]) {
    const card = new THREE.Mesh(cardGeo, cardMat);
    card.position.set(cx, 0.9, 0);
    g.add(card);
  }
  return g;
}

// ============================================================================
// 3. PROCEDURAL TEXTURES FOR SKYLINE, BRICK CLUB & SHIMMERING SHADER OCEAN
// ============================================================================

/**
 * Generates an illuminated skyscraper window-grid albedo & emissive facade texture
 * for the Sunset Skyline Terrace metropolis horizon.
 */
export function createCityWindowTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const W = 256;
  const H = 512;
  const [canvas, ctx] = makeCanvas(W, H);

  ctx.fillStyle = '#161533';
  ctx.fillRect(0, 0, W, H);

  const cols = 8;
  const rows = 26;
  const cellW = W / cols;
  const cellH = H / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const h = Math.sin((r * 37 + c * 17) * 12.9898) * 43758.5453;
      const rnd = h - Math.floor(h);
      if (rnd > 0.42) {
        if (rnd > 0.84) {
          ctx.fillStyle = '#fef08a'; // Warm penthouse glow
        } else if (rnd > 0.65) {
          ctx.fillStyle = '#fed7aa'; // Warm amber interior
        } else {
          ctx.fillStyle = '#93c5fd'; // Cool modern office glow
        }
        ctx.fillRect(c * cellW + 5, r * cellH + 4, cellW - 10, cellH - 8);
      } else {
        ctx.fillStyle = '#1f1d45';
        ctx.fillRect(c * cellW + 5, r * cellH + 4, cellW - 10, cellH - 8);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates seamless exposed Berlin industrial red-brick albedo + grayscale mortar bump maps.
 */
export function createExposedBrickMaps(maxAnisotropy: number): {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const W = 512;
  const H = 512;
  const [aCanvas, aCtx] = makeCanvas(W, H);
  const [bCanvas, bCtx] = makeCanvas(W, H);

  // Dark recessed mortar bed
  aCtx.fillStyle = '#1f1918';
  aCtx.fillRect(0, 0, W, H);
  bCtx.fillStyle = '#383838';
  bCtx.fillRect(0, 0, W, H);

  const rows = 16;
  const cols = 8;
  const bh = H / rows;
  const bw = W / cols;

  const brickTones = ['#5e261d', '#6d2d22', '#4c1e18', '#753427', '#532119', '#66291f'];
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (bw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * bw + offset;
      const y = r * bh;
      const tone = brickTones[Math.abs(r * 7 + c * 3) % brickTones.length];
      aCtx.fillStyle = tone;
      aCtx.fillRect(x + 3, y + 3, bw - 6, bh - 6);

      // Subtle weathered brick highlight on top edge
      aCtx.fillStyle = 'rgba(255, 210, 180, 0.08)';
      aCtx.fillRect(x + 4, y + 4, bw - 8, 4);

      bCtx.fillStyle = '#d4d4d4';
      bCtx.fillRect(x + 3, y + 3, bw - 6, bh - 6);
    }
  }

  const albedo = new THREE.CanvasTexture(aCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(3.5, 1.5);
  albedo.anisotropy = Math.min(8, maxAnisotropy);
  albedo.needsUpdate = true;

  const bump = new THREE.CanvasTexture(bCanvas);
  bump.colorSpace = THREE.NoColorSpace;
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(3.5, 1.5);
  bump.needsUpdate = true;

  return { albedo, bump };
}

/**
 * Generates an animated Three.js PBR ocean material via `onBeforeCompile` with
 * multi-frequency Gerstner-inspired wave shimmer, Fresnel turquoise-to-cobalt depth gradient,
 * and coastal horizon sunlight glint (`beach-pavilion`).
 */
export function createAnimatedOceanMaterial(): {
  material: THREE.MeshPhysicalMaterial;
  uTime: { value: number };
} {
  const uTime = { value: 0 };
  const material = new THREE.MeshPhysicalMaterial({
    color: 0x0284c7,
    roughness: 0.16,
    metalness: 0.1,
    clearcoat: 0.72,
    clearcoatRoughness: 0.12,
  });

  material.customProgramCacheKey = () => 'rally_animated_ocean_v1';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uOceanTime = uTime;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
varying vec3 vOceanWorldPos;
`,
    );
    shader.vertexShader = shader.vertexShader.replace(
      '#include <worldpos_vertex>',
      `#include <worldpos_vertex>
vOceanWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>
uniform float uOceanTime;
varying vec3 vOceanWorldPos;
`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
{
  vec2 wp = vOceanWorldPos.xz;
  float w1 = sin(wp.x * 0.75 + uOceanTime * 1.65 + cos(wp.y * 0.45) * 1.4);
  float w2 = sin(wp.y * 1.15 - uOceanTime * 1.25 + wp.x * 0.35);
  float w3 = sin((wp.x - wp.y) * 1.85 + uOceanTime * 2.1);
  float wave = (w1 * 0.5 + w2 * 0.32 + w3 * 0.18);
  float distFade = clamp(length(wp) / 48.0, 0.0, 1.0);
  vec3 shallowCol = vec3(0.04, 0.58, 0.72);
  vec3 deepCol = vec3(0.01, 0.24, 0.52);
  vec3 foamTint = vec3(0.75, 0.94, 1.0);
  float crest = smoothstep(0.58, 0.96, wave);
  diffuseColor.rgb = mix(shallowCol, deepCol, distFade) + foamTint * crest * 0.24;
}
`,
    );
  };
  material.needsUpdate = true;
  return { material, uTime };
}

/**
 * Builds a gracefully arched 3D tropical palm frond geometry (curved spine + tapered serrated silhouette)
 * instead of flat rectangular planes.
 */
export function createCurvedPalmFrondGeometry(): THREE.BufferGeometry {
  const segs = 10;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const x = t * 2.45;
    const archY = Math.sin(t * Math.PI * 0.88) * 0.38 - t * t * 0.52;
    const halfW = Math.sin(Math.pow(t, 0.75) * Math.PI) * 0.34;
    const droop = halfW * 0.24;

    // Left leaflet edge, center spine, right leaflet edge
    positions.push(x, archY - droop, -halfW);
    uvs.push(t, 0);
    positions.push(x, archY, 0);
    uvs.push(t, 0.5);
    positions.push(x, archY - droop, halfW);
    uvs.push(t, 1);

    if (i < segs) {
      const base = i * 3;
      const next = (i + 1) * 3;
      indices.push(base, base + 1, next + 1, base, next + 1, next);
      indices.push(base + 1, base + 2, next + 2, base + 1, next + 2, next + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a single smooth organically curved and tapered tropical palm trunk using
 * `CatmullRomCurve3` + `TubeGeometry` with zero stepped-cylinder seams.
 */
export function createCurvedPalmTrunkGeometry(leanDir: number): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.08 * leanDir, 1.5, 0.04),
    new THREE.Vector3(0.32 * leanDir, 3.4, 0.02),
    new THREE.Vector3(0.72 * leanDir, 5.45, 0),
  ]);
  const geo = new THREE.TubeGeometry(curve, 18, 0.165, 10, false);
  const pos = geo.attributes.position;
  const center = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const t = THREE.MathUtils.clamp(v.y / 5.45, 0, 1);
    curve.getPoint(t, center);
    // Natural palm flare at base + gentle taper toward crown + subtle organic bark ring ridges
    const taper = 1.18 - t * 0.54 + Math.sin(t * Math.PI * 16) * 0.035;
    v.sub(center).multiplyScalar(taper).add(center);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// ============================================================================
// 4. LIVE AMBIENT ARENA EFFECTS (CAMERA FLASHES & AUTUMN MAPLE PETALS)
// ============================================================================

/**
 * Creates a lightweight single-draw-call InstancedMesh of stadium camera flashes
 * sparkling organically across the audience during championship rallies and cheers!
 */
export function createCrowdCameraFlashes(
  members: CrowdMemberSpec[],
  disposables: { geos: THREE.BufferGeometry[]; mats: THREE.Material[] },
): {
  mesh: THREE.InstancedMesh;
  update: (elapsed: number, cheerEnergy: number) => void;
} {
  const count = Math.min(28, Math.max(8, Math.floor(members.length / 8)));
  const geo = new THREE.OctahedronGeometry(0.11, 0);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.geos.push(geo);
  disposables.mats.push(mat);

  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;

  const anchors: { x: number; y: number; z: number; period: number; offset: number }[] = [];
  for (let i = 0; i < count; i++) {
    const m = members[(i * 7 + 3) % Math.max(1, members.length)];
    anchors.push({
      x: m ? m.baseX : 0,
      y: m ? m.baseY + 0.72 : 2,
      z: m ? m.baseZ + 0.16 : -6,
      period: 2.2 + (i % 7) * 0.65,
      offset: i * 0.93,
    });
  }

  const dummy = new THREE.Object3D();
  const update = (elapsed: number, cheerEnergy: number) => {
    const rate = 1 + cheerEnergy * 2.4;
    for (let i = 0; i < count; i++) {
      const a = anchors[i];
      const phase = ((elapsed * rate + a.offset) % a.period) / a.period;
      const active = phase < 0.045;
      const sc = active ? Math.sin((phase / 0.045) * Math.PI) * (0.85 + cheerEnergy * 0.75) : 0.0001;
      dummy.position.set(a.x, a.y, a.z);
      dummy.rotation.set(elapsed * 2, i, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  update(0, 0);
  return { mesh, update };
}

/**
 * Creates gently drifting autumn maple petals for the Kyoto Cedar Pavilion courtyard vista.
 */
export function createDriftingMaplePetals(
  count: number,
  disposables: { geos: THREE.BufferGeometry[]; mats: THREE.Material[] },
): {
  mesh: THREE.InstancedMesh;
  update: (elapsed: number) => void;
} {
  const geo = new THREE.PlaneGeometry(0.11, 0.07);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.75,
    side: THREE.DoubleSide,
  });
  disposables.geos.push(geo);
  disposables.mats.push(mat);

  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;

  const palette = ['#d97706', '#b45309', '#be123c', '#f59e0b'];
  const col = new THREE.Color();
  const seeds: { x: number; z: number; speed: number; phase: number }[] = [];

  for (let i = 0; i < count; i++) {
    col.set(palette[i % palette.length]);
    mesh.setColorAt(i, col);
    seeds.push({
      x: ((i * 1.73) % 12) - 6,
      z: -5.6 - ((i * 2.17) % 5.5),
      speed: 0.28 + (i % 5) * 0.07,
      phase: i * 1.15,
    });
  }
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

  const dummy = new THREE.Object3D();
  const update = (elapsed: number) => {
    for (let i = 0; i < count; i++) {
      const s = seeds[i];
      const y = 4.6 - ((elapsed * s.speed + s.phase) % 4.4);
      const x = s.x + Math.sin(elapsed * 0.9 + s.phase) * 0.65;
      const z = s.z + Math.cos(elapsed * 0.7 + s.phase) * 0.35;
      dummy.position.set(x, y, z);
      dummy.rotation.set(elapsed * 1.1 + s.phase, elapsed * 0.8, Math.sin(elapsed + s.phase));
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  update(0);
  return { mesh, update };
}

// ============================================================================
// 5. CINEMATIC ARENA BACKGROUND CRAFT (SKY DOMES, LANDMARKS & WALL ART)
// ============================================================================

/**
 * Generates an atmospheric painted sky dome texture tailored to each of the 5 arenas:
 * twilight clouds & setting sun for Rooftop, sunny cumulus sky for Beach, autumn dusk
 * clouds for Kyoto, and subtle arena ceiling lighting halos for indoor venues.
 */
export function createRichSkyDomeTexture(
  arenaId: string,
  topColor: string,
  bottomColor: string,
): THREE.CanvasTexture {
  const W = 1024;
  const H = 512;
  const [canvas, ctx] = makeCanvas(W, H);

  const grad = ctx.createLinearGradient(0, 0, 0, H);
  if (arenaId === 'rooftop-skyline') {
    grad.addColorStop(0, '#0f1035');
    grad.addColorStop(0.28, '#281d57');
    grad.addColorStop(0.46, '#7c3252');
    grad.addColorStop(0.56, '#d96b43');
    grad.addColorStop(0.64, '#f59e56');
    grad.addColorStop(0.74, '#4c2c3d');
    grad.addColorStop(1, '#1e1b2e');
  } else if (arenaId === 'beach-pavilion') {
    grad.addColorStop(0, '#0284c7');
    grad.addColorStop(0.32, '#38bdf8');
    grad.addColorStop(0.54, '#bae6fd');
    grad.addColorStop(0.64, '#fef3c7');
    grad.addColorStop(1, '#7dd3fc');
  } else if (arenaId === 'kyoto-dojo') {
    grad.addColorStop(0, '#1e1b33');
    grad.addColorStop(0.32, '#4a2b38');
    grad.addColorStop(0.52, '#a8553a');
    grad.addColorStop(0.63, '#e89b63');
    grad.addColorStop(0.76, '#5c3824');
    grad.addColorStop(1, '#2c1e16');
  } else {
    grad.addColorStop(0, topColor);
    grad.addColorStop(0.62, bottomColor);
    grad.addColorStop(1, bottomColor);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle stars in upper twilight zenith (Rooftop & Kyoto)
  if (arenaId === 'rooftop-skyline' || arenaId === 'kyoto-dojo') {
    for (let i = 0; i < 90; i++) {
      const sx = ((i * 197 + 41) % W);
      const sy = ((i * 73 + 17) % Math.floor(H * 0.28));
      const a = 0.25 + ((i * 13) % 10) * 0.05;
      ctx.fillStyle = `rgba(255, 250, 235, ${a.toFixed(2)})`;
      ctx.fillRect(sx, sy, i % 4 === 0 ? 2 : 1.3, i % 4 === 0 ? 2 : 1.3);
    }
  }

  // Painted atmospheric clouds & warm solar halo for outdoor / courtyard arenas
  if (arenaId === 'rooftop-skyline' || arenaId === 'beach-pavilion' || arenaId === 'kyoto-dojo') {
    const sunX = arenaId === 'beach-pavilion' ? W * 0.68 : W * 0.5;
    const sunY = arenaId === 'beach-pavilion' ? H * 0.44 : H * 0.53;
    const haloR = arenaId === 'beach-pavilion' ? 140 : 185;
    const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, haloR);
    if (arenaId === 'beach-pavilion') {
      halo.addColorStop(0, 'rgba(255, 253, 230, 0.95)');
      halo.addColorStop(0.25, 'rgba(254, 240, 138, 0.45)');
      halo.addColorStop(1, 'rgba(254, 240, 138, 0)');
    } else {
      halo.addColorStop(0, 'rgba(255, 237, 180, 0.72)');
      halo.addColorStop(0.35, 'rgba(251, 146, 60, 0.34)');
      halo.addColorStop(1, 'rgba(251, 146, 60, 0)');
    }
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, W, H);

    // Layered soft cumulus / dusk cloud wisps
    const cloudCount = arenaId === 'beach-pavilion' ? 22 : 16;
    for (let i = 0; i < cloudCount; i++) {
      const cx = (i / cloudCount) * W + ((i * 47) % 60) - 30;
      const cy = H * (0.28 + ((i * 29) % 22) * 0.01);
      const cw = 70 + ((i * 31) % 90);
      const ch = 14 + ((i * 17) % 18);
      const cGrad = ctx.createLinearGradient(cx, cy - ch, cx, cy + ch);
      if (arenaId === 'beach-pavilion') {
        cGrad.addColorStop(0, 'rgba(255, 255, 255, 0.78)');
        cGrad.addColorStop(1, 'rgba(224, 242, 254, 0.12)');
      } else if (arenaId === 'rooftop-skyline') {
        cGrad.addColorStop(0, 'rgba(253, 186, 116, 0.42)');
        cGrad.addColorStop(1, 'rgba(131, 24, 67, 0.08)');
      } else {
        cGrad.addColorStop(0, 'rgba(254, 215, 170, 0.35)');
        cGrad.addColorStop(1, 'rgba(124, 45, 18, 0.06)');
      }
      ctx.fillStyle = cGrad;
      for (let p = -2; p <= 2; p++) {
        ctx.beginPath();
        ctx.ellipse(
          cx + p * cw * 0.22,
          cy + Math.abs(p) * 3.5,
          cw * (0.34 - Math.abs(p) * 0.045),
          ch * (1.0 - Math.abs(p) * 0.14),
          0,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Creates a crisp Championship Pennant Banner texture for hanging from the Olympic Arena rafters.
 */
export function createChampionshipBannerTexture(
  title: string,
  subtitle: string,
  accentHex: string,
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(192, 384);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 192, 384);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 172, 340);

  // Crest emblem
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(96, 108, 38, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.arc(96, 108, 14, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 34px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 96, 206);

  ctx.fillStyle = accentHex;
  ctx.font = '700 22px "Barlow Condensed", sans-serif';
  ctx.fillText(subtitle, 96, 248);

  // Diagonal trim bars
  ctx.fillStyle = accentHex;
  ctx.fillRect(36, 286, 120, 6);
  ctx.fillStyle = 'rgba(248, 250, 252, 0.45)';
  ctx.fillRect(54, 304, 84, 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds a traditional 3-tier Japanese Pagoda architectural silhouette for the Kyoto courtyard horizon.
 */
export function createKyotoPagodaGroup(
  disposables: { geos: THREE.BufferGeometry[]; mats: THREE.Material[] },
): THREE.Group {
  const g = new THREE.Group();
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x3b2114, roughness: 0.72 });
  const roofTileMat = new THREE.MeshStandardMaterial({ color: 0x262936, roughness: 0.62, metalness: 0.16 });
  const warmWindowMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.65,
    roughness: 0.5,
  });
  const spireMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.3, metalness: 0.75 });
  disposables.mats.push(darkWoodMat, roofTileMat, warmWindowMat, spireMat);

  // Stone plinth foundation
  const plinthGeo = new THREE.BoxGeometry(3.4, 0.7, 3.4);
  disposables.geos.push(plinthGeo);
  const plinth = new THREE.Mesh(plinthGeo, roofTileMat);
  plinth.position.y = 0.35;
  g.add(plinth);

  const tiers = [
    { y: 0.7, bodyW: 2.5, bodyH: 1.45, roofR: 2.55, roofH: 0.65 },
    { y: 2.35, bodyW: 1.95, bodyH: 1.25, roofR: 2.1, roofH: 0.58 },
    { y: 3.8, bodyW: 1.45, bodyH: 1.05, roofR: 1.65, roofH: 0.55 },
  ];

  for (const t of tiers) {
    const bodyGeo = new THREE.BoxGeometry(t.bodyW, t.bodyH, t.bodyW);
    const winGeo = new THREE.PlaneGeometry(t.bodyW * 0.54, t.bodyH * 0.45);
    const roofGeo = new THREE.ConeGeometry(t.roofR, t.roofH, 4);
    roofGeo.rotateY(Math.PI / 4);
    disposables.geos.push(bodyGeo, winGeo, roofGeo);

    const body = new THREE.Mesh(bodyGeo, darkWoodMat);
    body.position.y = t.y + t.bodyH / 2;
    g.add(body);

    const win = new THREE.Mesh(winGeo, warmWindowMat);
    win.position.set(0, t.y + t.bodyH * 0.52, t.bodyW / 2 + 0.02);
    g.add(win);

    const roof = new THREE.Mesh(roofGeo, roofTileMat);
    roof.position.y = t.y + t.bodyH + t.roofH * 0.32;
    g.add(roof);
  }

  // Golden sorin spire finial
  const spireGeo = new THREE.CylinderGeometry(0.03, 0.08, 1.35, 8);
  disposables.geos.push(spireGeo);
  const spire = new THREE.Mesh(spireGeo, spireMat);
  spire.position.y = 5.85;
  g.add(spire);

  return g;
}

/**
 * Builds an illuminated distant Suspension Bridge silhouette for the Sunset Skyline Terrace vista.
 */
export function createSkylineBridgeGroup(
  disposables: { geos: THREE.BufferGeometry[]; mats: THREE.Material[] },
): THREE.Group {
  const g = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x3b2f45, roughness: 0.5, metalness: 0.65 });
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
  disposables.mats.push(steelMat, lightMat);

  const deckGeo = new THREE.BoxGeometry(36, 0.45, 0.9);
  const pylonGeo = new THREE.BoxGeometry(0.55, 11.5, 0.7);
  const crossGeo = new THREE.BoxGeometry(2.6, 0.4, 0.55);
  const lampGeo = new THREE.SphereGeometry(0.14, 6, 6);
  disposables.geos.push(deckGeo, pylonGeo, crossGeo, lampGeo);

  const deck = new THREE.Mesh(deckGeo, steelMat);
  deck.position.y = 2.6;
  g.add(deck);

  for (const px of [-8.5, 8.5]) {
    for (const pz of [-0.55, 0.55]) {
      const tower = new THREE.Mesh(pylonGeo, steelMat);
      tower.position.set(px, 5.75, pz);
      g.add(tower);
    }
    for (const cy of [6.8, 9.6]) {
      const cross = new THREE.Mesh(crossGeo, steelMat);
      cross.rotation.y = Math.PI / 2;
      cross.position.set(px, cy, 0);
      g.add(cross);
    }
  }

  // Main glowing catenary cables
  const cableSpans: [number, number, number][] = [
    [-18, -8.5, 10.9],
    [-8.5, 8.5, 10.9],
    [8.5, 18, 10.9],
  ];
  for (const [x0, x1, topY] of cableSpans) {
    const pts: THREE.Vector3[] = [];
    const midX = (x0 + x1) / 2;
    for (let s = 0; s <= 12; s++) {
      const t = s / 12;
      const x = THREE.MathUtils.lerp(x0, x1, t);
      const edge0 = x0 === -18 ? 2.8 : topY;
      const edge1 = x1 === 18 ? 2.8 : topY;
      const sag = Math.sin(t * Math.PI) * (x0 === -8.5 ? 5.6 : 2.1);
      const y = THREE.MathUtils.lerp(edge0, edge1, t) - sag;
      pts.push(new THREE.Vector3(x, y, 0));
      if (s > 0 && s < 12 && s % 2 === 0) {
        const lamp = new THREE.Mesh(lampGeo, lightMat);
        lamp.position.set(x, y, 0.15);
        g.add(lamp);
      }
    }
    const cGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.08, 6, false);
    disposables.geos.push(cGeo);
    g.add(new THREE.Mesh(cGeo, steelMat));
    void midX;
  }

  // Warm road deck light string
  for (let x = -16; x <= 16; x += 2.0) {
    const lamp = new THREE.Mesh(lampGeo, lightMat);
    lamp.position.set(x, 3.02, 0.42);
    g.add(lamp);
  }

  return g;
}

/**
 * Creates a crisp vintage Berlin Table Tennis Club neon marquee + wall poster texture.
 */
export function createClubMarqueeTexture(
  headline: string,
  subline: string,
  accentHex: string,
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 160);
  ctx.fillStyle = '#0e0d12';
  ctx.fillRect(0, 0, 512, 160);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 5;
  ctx.strokeRect(8, 8, 496, 144);

  ctx.shadowColor = accentHex;
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 44px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(headline, 256, 66);

  ctx.shadowBlur = 8;
  ctx.fillStyle = accentHex;
  ctx.font = '700 22px "Barlow Condensed", sans-serif';
  ctx.fillText(subline, 256, 118);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds a sleek 3D coastal sailboat (hull + mast + mainsail + jib) for the Beach Pavilion ocean vista.
 */
export function createSailboatGroup(
  hullColor: string,
  sailAccent: string,
  disposables: { geos: THREE.BufferGeometry[]; mats: THREE.Material[] },
): THREE.Group {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: hullColor, roughness: 0.35, metalness: 0.1 });
  const sailMat = new THREE.MeshStandardMaterial({
    color: 0xfefce8,
    roughness: 0.65,
    side: THREE.DoubleSide,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: sailAccent,
    roughness: 0.55,
    side: THREE.DoubleSide,
  });
  const mastMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.7 });
  disposables.mats.push(hullMat, sailMat, stripeMat, mastMat);

  const hullGeo = new THREE.ConeGeometry(0.55, 2.8, 6);
  hullGeo.rotateZ(Math.PI / 2);
  hullGeo.scale(1.0, 0.45, 0.65);
  const mastGeo = new THREE.CylinderGeometry(0.03, 0.04, 3.2, 8);

  const mainShape = new THREE.Shape();
  mainShape.moveTo(0, 0);
  mainShape.lineTo(-1.35, 0);
  mainShape.quadraticCurveTo(-0.55, 1.45, 0, 2.85);
  mainShape.closePath();
  const mainGeo = new THREE.ShapeGeometry(mainShape);

  const jibShape = new THREE.Shape();
  jibShape.moveTo(0.08, 0.1);
  jibShape.lineTo(1.15, 0.1);
  jibShape.lineTo(0.08, 2.35);
  jibShape.closePath();
  const jibGeo = new THREE.ShapeGeometry(jibShape);

  disposables.geos.push(hullGeo, mastGeo, mainGeo, jibGeo);

  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.position.y = 0.2;
  const mast = new THREE.Mesh(mastGeo, mastMat);
  mast.position.y = 1.75;
  const mainSail = new THREE.Mesh(mainGeo, sailMat);
  mainSail.position.y = 0.5;
  const jibSail = new THREE.Mesh(jibGeo, stripeMat);
  jibSail.position.y = 0.5;

  g.add(hull, mast, mainSail, jibSail);
  return g;
}

