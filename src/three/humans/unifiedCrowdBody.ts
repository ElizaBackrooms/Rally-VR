import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { AudienceArchetypeId } from './kinematics';

/**
 * Region IDs baked into the `aPartId` vertex attribute of a seamless unified spectator body:
 *  0 = Garment Torso (chest/back — receives garment chest texture + aTopColor)
 *  1 = Skin (continuous neck, bare arms, hands — receives aSkinColor + warm SSS scatter)
 *  2 = Trousers (continuous seated pelvis, thighs, knees, shins — receives aTrouserColor)
 *  3 = Shoes (continuous sneakers/footwear — receives aShoeColor)
 *  4 = Garment Sleeves & 3D Collars/Hoods (clean solid aTopColor — never bleeds chest print!)
 */
export const CROWD_PART_IDS = {
  top: 0,
  skin: 1,
  trouser: 2,
  shoe: 3,
  sleeve: 4,
} as const;

interface UnifiedTubePoint {
  pos: THREE.Vector3;
  rx: number;
  ry: number;
  partId: number;
  armWeight: number;
  v: number;
}

/**
 * Computes smooth welded vertex normals across a grid of `(ringCount x (radialSegs + 1))` vertices,
 * including seamless circumferential wrap between column `0` and column `radialSegs` so there
 * are ZERO polygon facet gridlines or back-seam creases!
 */
function computeSmoothGridNormals(
  ringVerts: THREE.Vector3[][],
  radialSegs: number,
  outwardFlip = false,
): THREE.Vector3[][] {
  const numRings = ringVerts.length;
  const cols = radialSegs + 1;
  const normals: THREE.Vector3[][] = Array.from({ length: numRings }, () =>
    Array.from({ length: cols }, () => new THREE.Vector3()),
  );

  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const fn = new THREE.Vector3();

  for (let r = 0; r < numRings - 1; r++) {
    for (let c = 0; c < radialSegs; c++) {
      const a = ringVerts[r][c];
      const b = ringVerts[r][c + 1];
      const d = ringVerts[r + 1][c];
      const e = ringVerts[r + 1][c + 1];

      // Triangle 1: a -> b -> e
      e1.subVectors(b, a);
      e2.subVectors(e, a);
      fn.crossVectors(e1, e2);
      if (outwardFlip) fn.negate();
      normals[r][c].add(fn);
      normals[r][c + 1].add(fn);
      normals[r + 1][c + 1].add(fn);

      // Triangle 2: a -> e -> d
      e1.subVectors(e, a);
      e2.subVectors(d, a);
      fn.crossVectors(e1, e2);
      if (outwardFlip) fn.negate();
      normals[r][c].add(fn);
      normals[r + 1][c + 1].add(fn);
      normals[r + 1][c].add(fn);
    }
  }

  // Weld circumferential UV seam (column 0 === column radialSegs) and normalize
  for (let r = 0; r < numRings; r++) {
    normals[r][0].add(normals[r][radialSegs]);
    normals[r][radialSegs].copy(normals[r][0]);
    for (let c = 0; c < cols; c++) {
      if (normals[r][c].lengthSq() > 1e-10) {
        normals[r][c].normalize();
      } else {
        normals[r][c].set(0, 1, 0);
      }
    }
  }

  return normals;
}

/**
 * Builds a single continuous smooth anatomical tube along a 3D spline with parallel-transported
 * frames, smooth seam-welded vertex normals (ZERO gridlines!), closed rounded end caps, and
 * per-vertex `aPartId` + `aArmWeight` attributes for seamless multi-region tinting and GPU cheering.
 */
function buildSeamlessSplineLimb(
  curvePoints: [number, number, number][],
  radii: [number, number][],
  partFn: (t: number) => number,
  armWeightFn: (t: number) => number,
  tubularSegs: number,
  radialSegs: number,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(
    curvePoints.map((p) => new THREE.Vector3(p[0], p[1], p[2])),
  );

  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const rings: {
    pts: THREE.Vector3[];
    uvs: [number, number][];
    partId: number;
    armWeight: number;
    center: THREE.Vector3;
    tangent: THREE.Vector3;
  }[] = [];

  const sampleRadius = (t: number): [number, number] => {
    const f = t * (radii.length - 1);
    const i0 = Math.min(radii.length - 1, Math.floor(f));
    const i1 = Math.min(radii.length - 1, i0 + 1);
    const frac = f - i0;
    return [
      radii[i0][0] + (radii[i1][0] - radii[i0][0]) * frac,
      radii[i0][1] + (radii[i1][1] - radii[i0][1]) * frac,
    ];
  };

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    const center = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const T = frames.tangents[i];
    const [rx, ry] = sampleRadius(t);
    const partId = partFn(t);
    const armWeight = armWeightFn(t);

    const pts: THREE.Vector3[] = [];
    const uvs: [number, number][] = [];
    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      const p = new THREE.Vector3()
        .copy(center)
        .addScaledVector(N, cosT * rx)
        .addScaledVector(B, sinT * ry);
      pts.push(p);
      uvs.push([u, t]);
    }
    rings.push({ pts, uvs, partId, armWeight, center, tangent: T });
  }

  // Smooth seam-welded vertex normals across all rings & columns (eliminates all facet gridlines!)
  const smoothNormals = computeSmoothGridNormals(
    rings.map((r) => r.pts),
    radialSegs,
    false,
  );

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const partIds: number[] = [];
  const armWeights: number[] = [];

  const pushVert = (
    p: THREE.Vector3,
    n: THREE.Vector3,
    uv: [number, number],
    part: number,
    aw: number,
  ) => {
    positions.push(p.x, p.y, p.z);
    normals.push(n.x, n.y, n.z);
    uvs.push(uv[0], uv[1]);
    partIds.push(part);
    armWeights.push(aw);
  };

  for (let i = 0; i < tubularSegs; i++) {
    const rA = rings[i];
    const rB = rings[i + 1];
    const nA = smoothNormals[i];
    const nB = smoothNormals[i + 1];
    const stripPart = rA.partId;

    for (let j = 0; j < radialSegs; j++) {
      pushVert(rA.pts[j], nA[j], rA.uvs[j], stripPart, rA.armWeight);
      pushVert(rA.pts[j + 1], nA[j + 1], rA.uvs[j + 1], stripPart, rA.armWeight);
      pushVert(rB.pts[j + 1], nB[j + 1], rB.uvs[j + 1], stripPart, rB.armWeight);

      pushVert(rA.pts[j], nA[j], rA.uvs[j], stripPart, rA.armWeight);
      pushVert(rB.pts[j + 1], nB[j + 1], rB.uvs[j + 1], stripPart, rB.armWeight);
      pushVert(rB.pts[j], nB[j], rB.uvs[j], stripPart, rB.armWeight);
    }
  }

  // Smooth rounded end caps matching adjacent ring normals
  const addCap = (ringIdx: number, flip: boolean) => {
    const ring = rings[ringIdx];
    const ringNorms = smoothNormals[ringIdx];
    const capNorm = ring.tangent.clone().multiplyScalar(flip ? -1 : 1).normalize();
    for (let j = 0; j < radialSegs; j++) {
      if (flip) {
        pushVert(ring.center, capNorm, [0.5, ring.uvs[0][1]], ring.partId, ring.armWeight);
        pushVert(ring.pts[j + 1], ringNorms[j + 1], ring.uvs[j + 1], ring.partId, ring.armWeight);
        pushVert(ring.pts[j], ringNorms[j], ring.uvs[j], ring.partId, ring.armWeight);
      } else {
        pushVert(ring.center, capNorm, [0.5, ring.uvs[0][1]], ring.partId, ring.armWeight);
        pushVert(ring.pts[j], ringNorms[j], ring.uvs[j], ring.partId, ring.armWeight);
        pushVert(ring.pts[j + 1], ringNorms[j + 1], ring.uvs[j + 1], ring.partId, ring.armWeight);
      }
    }
  };
  addCap(0, true);
  addCap(rings.length - 1, false);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aPartId', new THREE.Float32BufferAttribute(partIds, 1));
  geo.setAttribute('aArmWeight', new THREE.Float32BufferAttribute(armWeights, 1));
  return geo;
}

/**
 * Stamps uniform `aPartId` & `aArmWeight = 0` onto a standard Three.js BufferGeometry
 * while preserving its smooth indexed vertex normals before converting to non-indexed.
 */
function tagStandardGeo(
  src: THREE.BufferGeometry,
  partId: number,
  armWeight = 0,
): THREE.BufferGeometry {
  if (!src.attributes.normal) src.computeVertexNormals();
  const g = src.index ? src.toNonIndexed() : src.clone();
  src.dispose();
  const count = g.attributes.position.count;
  if (!g.attributes.uv) {
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2));
  }
  const pArr = new Float32Array(count).fill(partId);
  const aArr = new Float32Array(count).fill(armWeight);
  g.setAttribute('aPartId', new THREE.Float32BufferAttribute(pArr, 1));
  g.setAttribute('aArmWeight', new THREE.Float32BufferAttribute(aArr, 1));
  for (const key of Object.keys(g.attributes)) {
    if (
      key !== 'position' &&
      key !== 'normal' &&
      key !== 'uv' &&
      key !== 'aPartId' &&
      key !== 'aArmWeight'
    ) {
      g.deleteAttribute(key);
    }
  }
  return g;
}

/**
 * Builds the continuous pelvis -> waist -> chest -> shoulders -> trapezius -> neck loft
 * with smooth seam-welded vertex normals (ZERO polygon gridlines!) and UV u = 0.5 facing +Z.
 */
function buildContinuousSeatedTorsoAndNeck(archetype: AudienceArchetypeId): THREE.BufferGeometry {
  const isHoodie = archetype === 'street_hoodie';
  const isBlazer = archetype === 'vip_blazer';
  const isSlim = archetype === 'summer_casual';

  const hipR = isHoodie ? 0.184 : isBlazer ? 0.178 : isSlim ? 0.156 : 0.168;
  const waistR = isHoodie ? 0.18 : isBlazer ? 0.17 : isSlim ? 0.142 : 0.154;
  const chestR = isHoodie ? 0.214 : isBlazer ? 0.218 : isSlim ? 0.186 : 0.206;
  const shldR = isBlazer ? 0.226 : isSlim ? 0.19 : 0.212;
  const zScale = isHoodie ? 0.72 : 0.66;

  // Higher-density smooth contour rings for organic cloth drape
  const rings: UnifiedTubePoint[] = [
    { pos: new THREE.Vector3(0, 0.13, 0.01), rx: hipR * 1.02, ry: hipR * 0.74, partId: CROWD_PART_IDS.trouser, armWeight: 0, v: 0.0 },
    { pos: new THREE.Vector3(0, 0.20, 0.006), rx: hipR * 1.04, ry: hipR * 0.72, partId: CROWD_PART_IDS.trouser, armWeight: 0, v: 0.0 },
    { pos: new THREE.Vector3(0, 0.23, 0.004), rx: hipR, ry: hipR * zScale, partId: CROWD_PART_IDS.top, armWeight: 0, v: 0.02 },
    { pos: new THREE.Vector3(0, 0.28, 0.003), rx: (hipR + waistR) * 0.5, ry: (hipR + waistR) * 0.5 * zScale, partId: CROWD_PART_IDS.top, armWeight: 0, v: 0.13 },
    { pos: new THREE.Vector3(0, 0.34, 0.003), rx: waistR, ry: waistR * zScale, partId: CROWD_PART_IDS.top, armWeight: 0, v: 0.26 },
    { pos: new THREE.Vector3(0, 0.41, 0.005), rx: waistR * 1.08, ry: waistR * 1.08 * zScale, partId: CROWD_PART_IDS.top, armWeight: 0, v: 0.42 },
    { pos: new THREE.Vector3(0, 0.48, 0.007), rx: (waistR * 1.1 + chestR) * 0.5, ry: (waistR * 1.1 + chestR) * 0.5 * zScale, partId: CROWD_PART_IDS.top, armWeight: 0, v: 0.57 },
    { pos: new THREE.Vector3(0, 0.55, 0.008), rx: chestR, ry: chestR * zScale, partId: CROWD_PART_IDS.top, armWeight: 0, v: 0.72 },
    { pos: new THREE.Vector3(0, 0.615, 0.004), rx: shldR, ry: shldR * 0.60, partId: CROWD_PART_IDS.top, armWeight: 0, v: 0.87 },
    { pos: new THREE.Vector3(0, 0.665, 0.005), rx: 0.125, ry: 0.088, partId: CROWD_PART_IDS.top, armWeight: 0, v: 0.98 },
    { pos: new THREE.Vector3(0, 0.68, 0.008), rx: 0.056, ry: 0.055, partId: CROWD_PART_IDS.skin, armWeight: 0, v: 1.0 },
    { pos: new THREE.Vector3(0, 0.74, 0.009), rx: 0.049, ry: 0.05, partId: CROWD_PART_IDS.skin, armWeight: 0, v: 1.0 },
    { pos: new THREE.Vector3(0, 0.80, 0.01), rx: 0.048, ry: 0.05, partId: CROWD_PART_IDS.skin, armWeight: 0, v: 1.0 },
  ];

  const radialSegs = 22;
  const sampled = rings.map((r) => {
    const pts: THREE.Vector3[] = [];
    const uvs: [number, number][] = [];
    for (let c = 0; c <= radialSegs; c++) {
      const u = c / radialSegs;
      const theta = u * Math.PI * 2;
      const x = r.pos.x - Math.sin(theta) * r.rx;
      let z = r.pos.z - Math.cos(theta) * r.ry;
      if (z > 0.02 && r.pos.y > 0.44 && r.pos.y < 0.62) {
        const pec =
          Math.exp(-Math.pow((r.pos.y - 0.53) / 0.07, 2)) *
          (0.35 + 0.65 * Math.sin(Math.min(Math.PI, Math.abs(x) * 14)));
        z += pec * 0.011;
      }
      if (z < -0.02 && r.pos.y > 0.24 && r.pos.y < 0.42) {
        z += Math.exp(-Math.pow((r.pos.y - 0.33) / 0.08, 2)) * 0.01;
      }
      pts.push(new THREE.Vector3(x, r.pos.y, z));
      uvs.push([u, r.v]);
    }
    return { pts, uvs };
  });

  // Compute smooth welded vertex normals across all torso/neck rings!
  const smoothNormals = computeSmoothGridNormals(
    sampled.map((s) => s.pts),
    radialSegs,
    false,
  );

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const partIds: number[] = [];
  const armWeights: number[] = [];

  const pushVert = (p: THREE.Vector3, n: THREE.Vector3, uv: [number, number], part: number) => {
    positions.push(p.x, p.y, p.z);
    normals.push(n.x, n.y, n.z);
    uvs.push(uv[0], uv[1]);
    partIds.push(part);
    armWeights.push(0);
  };

  for (let r = 0; r < rings.length - 1; r++) {
    const sA = sampled[r];
    const sB = sampled[r + 1];
    const nA = smoothNormals[r];
    const nB = smoothNormals[r + 1];
    const part = rings[r].partId;
    for (let c = 0; c < radialSegs; c++) {
      pushVert(sA.pts[c], nA[c], sA.uvs[c], part);
      pushVert(sA.pts[c + 1], nA[c + 1], sA.uvs[c + 1], part);
      pushVert(sB.pts[c + 1], nB[c + 1], sB.uvs[c + 1], part);

      pushVert(sA.pts[c], nA[c], sA.uvs[c], part);
      pushVert(sB.pts[c + 1], nB[c + 1], sB.uvs[c + 1], part);
      pushVert(sB.pts[c], nB[c], sB.uvs[c], part);
    }
  }

  const downNorm = new THREE.Vector3(0, -1, 0);
  const upNorm = new THREE.Vector3(0, 1, 0);
  for (let c = 0; c < radialSegs; c++) {
    pushVert(rings[0].pos, downNorm, [0.5, 0], rings[0].partId);
    pushVert(sampled[0].pts[c + 1], downNorm, [0.5, 0], rings[0].partId);
    pushVert(sampled[0].pts[c], downNorm, [0.5, 0], rings[0].partId);

    const last = rings.length - 1;
    pushVert(rings[last].pos, upNorm, [0.5, 1], rings[last].partId);
    pushVert(sampled[last].pts[c], upNorm, [0.5, 1], rings[last].partId);
    pushVert(sampled[last].pts[c + 1], upNorm, [0.5, 1], rings[last].partId);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aPartId', new THREE.Float32BufferAttribute(partIds, 1));
  geo.setAttribute('aArmWeight', new THREE.Float32BufferAttribute(armWeights, 1));
  return geo;
}

/**
 * Builds ONE COMPLETE, SEAMLESS, NON-SECTIONAL SEATED HUMAN BODY with smooth welded
 * vertex normals (ZERO polygon gridlines!) for a given audience archetype.
 */
export function createUnifiedSeatedSpectatorGeometry(
  archetype: AudienceArchetypeId,
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // 1. Continuous Torso + Seated Pelvis + Neck
  parts.push(buildContinuousSeatedTorsoAndNeck(archetype));

  // 2. Continuous Left & Right Arms
  const isSlim = archetype === 'summer_casual';
  const isHoodie = archetype === 'street_hoodie';
  const isBlazer = archetype === 'vip_blazer';
  const shX = isSlim ? 0.145 : isBlazer ? 0.17 : 0.16;

  const sleeveCutoff =
    archetype === 'summer_casual'
      ? 0.19
      : archetype === 'court_polo'
        ? 0.34
        : 0.84;

  const armPartFn = (t: number) =>
    t < sleeveCutoff ? CROWD_PART_IDS.sleeve : CROWD_PART_IDS.skin;

  const armWeightFn = (t: number) => THREE.MathUtils.smoothstep(t, 0.04, 0.24);

  const armRadii: [number, number][] = [
    [0.062, 0.058],
    [0.054, 0.052],
    [0.045, 0.044],
    [0.039, 0.038],
    [0.038, 0.035],
    [0.028, 0.026],
    [0.032, 0.022],
    [0.012, 0.01],
  ];

  const elbowFwd = isHoodie ? 0.075 : isBlazer ? 0.045 : 0.06;
  const handInX = isHoodie ? 0.095 : isBlazer ? 0.115 : 0.13;
  const handY = isHoodie ? 0.255 : 0.228;
  const handZ = isHoodie ? 0.205 : 0.265;

  for (const side of [-1, 1]) {
    const pts: [number, number, number][] = [
      [side * (shX - 0.005), 0.578, 0.002],
      [side * (shX + 0.054), 0.552, 0.01],
      [side * (shX + 0.07), 0.442, 0.035],
      [side * (shX + 0.066), 0.335, elbowFwd],
      [side * (handInX + 0.045), 0.265, handZ * 0.62],
      [side * (handInX + 0.012), handY + 0.008, handZ * 0.88],
      [side * handInX, handY, handZ],
      [side * (handInX - 0.015), handY - 0.008, handZ + 0.045],
    ];
    parts.push(buildSeamlessSplineLimb(pts, armRadii, armPartFn, armWeightFn, 16, 12));
  }

  // 3. Continuous Seated Left & Right Legs
  const legRadii: [number, number][] = [
    [0.08, 0.078],
    [0.072, 0.072],
    [0.056, 0.056],
    [0.05, 0.052],
    [0.043, 0.045],
    [0.036, 0.036],
    [0.042, 0.034],
    [0.026, 0.02],
  ];

  const legPartFn = (t: number) =>
    t < 0.82 ? CROWD_PART_IDS.trouser : CROWD_PART_IDS.shoe;
  const zeroWeight = () => 0;

  for (const side of [-1, 1]) {
    const legPts: [number, number, number][] = [
      [side * 0.088, 0.185, 0.0],
      [side * 0.104, 0.182, 0.145],
      [side * 0.112, 0.165, 0.285],
      [side * 0.11, 0.035, 0.305],
      [side * 0.108, -0.095, 0.285],
      [side * 0.108, -0.155, 0.282],
      [side * 0.11, -0.168, 0.345],
      [side * 0.112, -0.172, 0.395],
    ];
    parts.push(buildSeamlessSplineLimb(legPts, legRadii, legPartFn, zeroWeight, 16, 12));
  }

  // 4. Clean Smooth 3D Collar/Hood/Hem Details (using `sleeve` solid color ID — zero box seams or chest print bleed!)
  if (archetype === 'court_polo') {
    const collar = new THREE.TorusGeometry(0.074, 0.015, 10, 20);
    collar.rotateX(Math.PI / 2);
    collar.scale(1.1, 1.0, 0.96);
    collar.translate(0, 0.665, 0.008);
    parts.push(tagStandardGeo(collar, CROWD_PART_IDS.sleeve));
  } else if (archetype === 'vip_blazer') {
    const collar = new THREE.TorusGeometry(0.078, 0.015, 10, 20);
    collar.rotateX(Math.PI / 2);
    collar.scale(1.12, 1.0, 0.95);
    collar.translate(0, 0.662, 0.004);
    parts.push(tagStandardGeo(collar, CROWD_PART_IDS.sleeve));
  } else if (archetype === 'street_hoodie') {
    const hoodArc = Math.PI * 1.22;
    const hood = new THREE.TorusGeometry(0.088, 0.03, 12, 22, hoodArc);
    hood.rotateZ(-hoodArc * 0.5 - Math.PI * 0.5);
    hood.rotateX(Math.PI * 0.44);
    hood.translate(0, 0.658, -0.022);
    parts.push(tagStandardGeo(hood, CROWD_PART_IDS.sleeve));
  } else if (archetype === 'superfan_knit') {
    const ribNeck = new THREE.TorusGeometry(0.072, 0.017, 10, 20);
    ribNeck.rotateX(Math.PI / 2);
    ribNeck.scale(1.08, 1.0, 0.98);
    ribNeck.translate(0, 0.662, 0.006);
    parts.push(tagStandardGeo(ribNeck, CROWD_PART_IDS.sleeve));
  }

  const merged = mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose());
  if (!merged) {
    throw new Error(`Failed to merge unified spectator body for ${archetype}`);
  }
  return merged;
}

export interface UnifiedCrowdShaderUniforms {
  uTime: { value: number };
  uCheerEnergy: { value: number };
}

/**
 * Enhances a `MeshPhysicalMaterial` for seamless unified instanced spectator bodies:
 * - Reads per-instance `aTopColor`, `aSkinColor`, `aTrouserColor`, `aShoeColor`, `aCheerData`
 * - Applies garment detail texture + fabric sheen ONLY to garment vertices (`aPartId == 0`)
 * - Applies warm Subsurface Scattering (SSS) ONLY to continuous skin vertices (`aPartId == 1`)
 * - Smoothly rotates continuous arms upward around the shoulder pivot during crowd cheers.
 */
export function applyUnifiedCrowdBodyShader(
  material: THREE.MeshPhysicalMaterial,
  sharedUniforms: UnifiedCrowdShaderUniforms,
  cacheTag: string,
): THREE.MeshPhysicalMaterial {
  material.customProgramCacheKey = () => `rally_unified_crowd_v3_${cacheTag}`;

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sharedUniforms.uTime;
    shader.uniforms.uCheerEnergy = sharedUniforms.uCheerEnergy;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
attribute float aPartId;
attribute float aArmWeight;
attribute vec3 aTopColor;
attribute vec3 aSkinColor;
attribute vec3 aTrouserColor;
attribute vec3 aShoeColor;
attribute vec2 aCheerData;
uniform float uTime;
uniform float uCheerEnergy;
varying float vPartId;
varying vec3 vPartTint;
`,
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <beginnormal_vertex>',
      `#include <beginnormal_vertex>
float _crowdLift = 0.0;
if ( aArmWeight > 0.001 && uCheerEnergy > 0.01 ) {
  float _osc = 0.72 + 0.28 * sin( uTime * 9.5 + aCheerData.x );
  _crowdLift = clamp( uCheerEnergy * aCheerData.y * _osc * 1.38 * aArmWeight, 0.0, 1.55 );
  float _cn = cos( _crowdLift );
  float _sn = sin( _crowdLift );
  objectNormal = vec3(
    objectNormal.x,
    objectNormal.y * _cn + objectNormal.z * _sn,
    -objectNormal.y * _sn + objectNormal.z * _cn
  );
}
`,
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
vPartId = aPartId;
if ( aPartId < 0.5 || aPartId > 3.5 ) {
  // Torso (0) & Sleeves/Collars (4) share the garment top color cleanly!
  vPartTint = aTopColor;
} else if ( aPartId < 1.5 ) {
  vPartTint = aSkinColor;
} else if ( aPartId < 2.5 ) {
  vPartTint = aTrouserColor;
} else {
  vPartTint = aShoeColor;
}

if ( aArmWeight > 0.001 && uCheerEnergy > 0.01 ) {
  float _side = transformed.x >= 0.0 ? 1.0 : -1.0;
  vec3 _shPivot = vec3( _side * 0.165, 0.575, 0.0 );
  vec3 _rel = transformed - _shPivot;
  float _c = cos( _crowdLift );
  float _s = sin( _crowdLift );
  vec3 _rot = vec3(
    _rel.x,
    _rel.y * _c + _rel.z * _s,
    -_rel.y * _s + _rel.z * _c
  );
  float _clap = sin( uTime * 16.0 + aCheerData.x ) * 0.025 * uCheerEnergy * aArmWeight;
  _rot.x -= _side * ( 0.03 * uCheerEnergy * aArmWeight + _clap );
  transformed = _shPivot + _rot;
}
`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>
varying float vPartId;
varying vec3 vPartTint;
`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#ifdef USE_MAP
  vec4 sampledDiffuseColor = texture2D( map, vMapUv );
  if ( vPartId < 0.5 ) {
    // Pure white accents (blazer inner dress shirt, drawstrings, pocket square, chest band) stay crisp white!
    float _whiteMask = smoothstep( 0.84, 0.96, min( sampledDiffuseColor.r, min( sampledDiffuseColor.g, sampledDiffuseColor.b ) ) );
    vec3 _dyedCloth = sampledDiffuseColor.rgb * 1.24 * vPartTint;
    vec3 _crispWhite = vec3( 0.92, 0.94, 0.96 );
    diffuseColor.rgb *= mix( _dyedCloth, _crispWhite, _whiteMask );
  } else if ( vPartId > 3.5 ) {
    // Sleeves & 3D collars match the exact calibrated upper-chest dyed-cloth luminance (zero shoulder step!)
    diffuseColor.rgb *= vPartTint * 0.915;
  } else {
    diffuseColor.rgb *= vPartTint;
  }
#else
  diffuseColor.rgb *= vPartTint;
#endif
`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
if ( vPartId > 0.5 && vPartId < 1.5 ) {
  float _sssLum = dot( reflectedLight.directDiffuse, vec3( 0.299, 0.587, 0.114 ) );
  float _sssBand = smoothstep( 0.01, 0.28, _sssLum ) * ( 1.0 - smoothstep( 0.24, 0.88, _sssLum ) );
  vec3 _sssCol = vec3( 0.83, 0.28, 0.20 );
  float _sssFres = pow( 1.0 - clamp( dot( normal, normalize( vViewPosition ) ), 0.0, 1.0 ), 2.6 );
  reflectedLight.directDiffuse += _sssCol * diffuseColor.rgb * ( _sssBand * 0.18 + _sssFres * 0.14 );
}
`,
    );
  };

  material.needsUpdate = true;
  return material;
}
