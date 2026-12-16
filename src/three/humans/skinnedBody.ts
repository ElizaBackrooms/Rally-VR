import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const ATHLETE_BONE_INDICES = {
  hips: 0,
  spine: 1,
  chest: 2,
  neck: 3,
  head: 4,
  upperArmR: 5,
  foreArmR: 6,
  handR: 7,
  upperArmL: 8,
  foreArmL: 9,
  handL: 10,
  thighR: 11,
  shinR: 12,
  thighL: 13,
  shinL: 14,
} as const;

export const ATHLETE_MATERIAL_SLOTS = {
  jersey: 0,
  sleeve: 1,
  skin: 2,
  shorts: 3,
  accent: 4,
  sock: 5,
} as const;

export const ATHLETE_UPPER_ARM_LEN = 0.295;
export const ATHLETE_LOWER_ARM_LEN = 0.27;
export const ATHLETE_THIGH_LEN = 0.405;
export const ATHLETE_SHIN_LEN = 0.365;

export interface AthleteBoneRig {
  bones: THREE.Bone[];
  skeleton: THREE.Skeleton;
  hips: THREE.Bone;
  spine: THREE.Bone;
  chest: THREE.Bone;
  neck: THREE.Bone;
  head: THREE.Bone;
  upperArmR: THREE.Bone;
  foreArmR: THREE.Bone;
  handR: THREE.Bone;
  upperArmL: THREE.Bone;
  foreArmL: THREE.Bone;
  handL: THREE.Bone;
  thighR: THREE.Bone;
  shinR: THREE.Bone;
  thighL: THREE.Bone;
  shinL: THREE.Bone;
}

/**
 * Builds the 15-bone hierarchical Three.js Skeleton for our pro table-tennis athlete
 * in clean A/T bind pose (facing +Z, standing on floor y = 0).
 */
export function createAthleteSkeleton(): AthleteBoneRig {
  const hips = new THREE.Bone();
  hips.name = 'hips';
  hips.position.set(0, 0.88, 0);

  const spine = new THREE.Bone();
  spine.name = 'spine';
  spine.position.set(0, 0.14, 0);
  hips.add(spine);

  const chest = new THREE.Bone();
  chest.name = 'chest';
  chest.position.set(0, 0.24, 0);
  spine.add(chest);

  const neck = new THREE.Bone();
  neck.name = 'neck';
  neck.position.set(0, 0.18, 0.008);
  chest.add(neck);

  const head = new THREE.Bone();
  head.name = 'head';
  head.position.set(0, 0.115, 0.01);
  neck.add(head);

  // Right arm extends along -X in bind pose
  const upperArmR = new THREE.Bone();
  upperArmR.name = 'upperArmR';
  upperArmR.position.set(-0.205, 0.125, 0.0);
  chest.add(upperArmR);

  const foreArmR = new THREE.Bone();
  foreArmR.name = 'foreArmR';
  foreArmR.position.set(-ATHLETE_UPPER_ARM_LEN, 0, 0);
  upperArmR.add(foreArmR);

  const handR = new THREE.Bone();
  handR.name = 'handR';
  handR.position.set(-ATHLETE_LOWER_ARM_LEN, 0, 0);
  foreArmR.add(handR);

  // Left arm extends along +X in bind pose
  const upperArmL = new THREE.Bone();
  upperArmL.name = 'upperArmL';
  upperArmL.position.set(0.205, 0.125, 0.0);
  chest.add(upperArmL);

  const foreArmL = new THREE.Bone();
  foreArmL.name = 'foreArmL';
  foreArmL.position.set(ATHLETE_UPPER_ARM_LEN, 0, 0);
  upperArmL.add(foreArmL);

  const handL = new THREE.Bone();
  handL.name = 'handL';
  handL.position.set(ATHLETE_LOWER_ARM_LEN, 0, 0);
  foreArmL.add(handL);

  // Legs extend along -Y in bind pose
  const thighR = new THREE.Bone();
  thighR.name = 'thighR';
  thighR.position.set(-0.105, -0.04, 0);
  hips.add(thighR);

  const shinR = new THREE.Bone();
  shinR.name = 'shinR';
  shinR.position.set(0, -ATHLETE_THIGH_LEN, 0);
  thighR.add(shinR);

  const thighL = new THREE.Bone();
  thighL.name = 'thighL';
  thighL.position.set(0.105, -0.04, 0);
  hips.add(thighL);

  const shinL = new THREE.Bone();
  shinL.name = 'shinL';
  shinL.position.set(0, -ATHLETE_THIGH_LEN, 0);
  thighL.add(shinL);

  const bones = [
    hips,
    spine,
    chest,
    neck,
    head,
    upperArmR,
    foreArmR,
    handR,
    upperArmL,
    foreArmL,
    handL,
    thighR,
    shinR,
    thighL,
    shinL,
  ];

  hips.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);
  skeleton.calculateInverses();

  return {
    bones,
    skeleton,
    hips,
    spine,
    chest,
    neck,
    head,
    upperArmR,
    foreArmR,
    handR,
    upperArmL,
    foreArmL,
    handL,
    thighR,
    shinR,
    thighL,
    shinL,
  };
}

interface LoftRing {
  /** Ring center coordinate in bind-pose space */
  cx: number;
  cy: number;
  cz: number;
  /** Cross-section radii */
  r1: number;
  r2: number;
  /** V texture coordinate */
  v: number;
  /** Up to 2 blended bone indices + weights (normalized automatically) */
  b0: number;
  w0: number;
  b1: number;
  w1: number;
  /** Material slot for the strip starting from this ring to the next */
  matSlot: number;
  /** Optional sculpting modifier per vertex around ring */
  sculpt?: (theta: number, x: number, y: number, z: number) => [number, number, number];
}

/**
 * Builds a smooth, continuous vertex-skinned anatomical tube loft split into material buckets.
 * Produces non-indexed geometry with verified outward normals, UVs, and normalized 4-bone skin weights.
 */
function buildSkinnedLoftSegments(
  rings: LoftRing[],
  axis: 'Y_UP' | 'X_NEG' | 'X_POS' | 'Y_NEG',
  radialSegs: number,
  capStart: boolean,
  capEnd: boolean,
  buckets: THREE.BufferGeometry[][],
): void {
  const ringVerts = (ring: LoftRing): { pos: number[][]; uv: number[][] } => {
    const pos: number[][] = [];
    const uv: number[][] = [];
    for (let c = 0; c <= radialSegs; c++) {
      const u = c / radialSegs;
      const theta = u * Math.PI * 2;
      let x = ring.cx;
      let y = ring.cy;
      let z = ring.cz;

      if (axis === 'Y_UP') {
        // u=0.5 (theta=PI) faces +Z (front chest), winding (a,b,e) yields outward normals
        x += -Math.sin(theta) * ring.r1;
        z += -Math.cos(theta) * ring.r2;
      } else if (axis === 'X_NEG') {
        y += Math.sin(theta) * ring.r1;
        z += Math.cos(theta) * ring.r2;
      } else if (axis === 'X_POS') {
        y += -Math.sin(theta) * ring.r1;
        z += Math.cos(theta) * ring.r2;
      } else {
        // Y_NEG: legs descending along -Y, winding (a,b,e) yields outward normals
        x += -Math.sin(theta) * ring.r1;
        z += Math.cos(theta) * ring.r2;
      }

      if (ring.sculpt) {
        const [sx, sy, sz] = ring.sculpt(theta, x, y, z);
        x = sx;
        y = sy;
        z = sz;
      }

      pos.push([x, y, z]);
      uv.push([u, ring.v]);
    }
    return { pos, uv };
  };

  const normWeights = (w0: number, w1: number): [number, number] => {
    const sum = w0 + w1;
    if (sum <= 1e-6) return [1, 0];
    return [w0 / sum, w1 / sum];
  };

  // Compute smooth seam-welded vertex normals across all rings & columns (eliminates faceted ring bands!)
  const numRings = rings.length;
  const cols = radialSegs + 1;
  const sampled = rings.map(ringVerts);
  const smoothNorms: THREE.Vector3[][] = Array.from({ length: numRings }, () =>
    Array.from({ length: cols }, () => new THREE.Vector3()),
  );
  const _va = new THREE.Vector3();
  const _vb = new THREE.Vector3();
  const _vd = new THREE.Vector3();
  const _ve = new THREE.Vector3();
  const _e1 = new THREE.Vector3();
  const _e2 = new THREE.Vector3();
  const _fn = new THREE.Vector3();

  for (let r = 0; r < numRings - 1; r++) {
    const sA = sampled[r];
    const sB = sampled[r + 1];
    for (let c = 0; c < radialSegs; c++) {
      _va.set(sA.pos[c][0], sA.pos[c][1], sA.pos[c][2]);
      _vb.set(sA.pos[c + 1][0], sA.pos[c + 1][1], sA.pos[c + 1][2]);
      _vd.set(sB.pos[c][0], sB.pos[c][1], sB.pos[c][2]);
      _ve.set(sB.pos[c + 1][0], sB.pos[c + 1][1], sB.pos[c + 1][2]);

      _e1.subVectors(_vb, _va);
      _e2.subVectors(_ve, _va);
      _fn.crossVectors(_e1, _e2);
      smoothNorms[r][c].add(_fn);
      smoothNorms[r][c + 1].add(_fn);
      smoothNorms[r + 1][c + 1].add(_fn);

      _e1.subVectors(_ve, _va);
      _e2.subVectors(_vd, _va);
      _fn.crossVectors(_e1, _e2);
      smoothNorms[r][c].add(_fn);
      smoothNorms[r + 1][c + 1].add(_fn);
      smoothNorms[r + 1][c].add(_fn);
    }
  }
  for (let r = 0; r < numRings; r++) {
    smoothNorms[r][0].add(smoothNorms[r][radialSegs]);
    smoothNorms[r][radialSegs].copy(smoothNorms[r][0]);
    for (let c = 0; c < cols; c++) {
      if (smoothNorms[r][c].lengthSq() > 1e-10) smoothNorms[r][c].normalize();
      else smoothNorms[r][c].set(0, 1, 0);
    }
  }

  for (let r = 0; r < rings.length - 1; r++) {
    const rA = rings[r];
    const rB = rings[r + 1];
    const sA = sampled[r];
    const sB = sampled[r + 1];
    const nA = smoothNorms[r];
    const nB = smoothNorms[r + 1];
    const [wA0, wA1] = normWeights(rA.w0, rA.w1);
    const [wB0, wB1] = normWeights(rB.w0, rB.w1);

    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const skinIndices: number[] = [];
    const skinWeights: number[] = [];

    const pushVert = (
      p: number[],
      n: THREE.Vector3,
      uvPair: number[],
      b0: number,
      b1: number,
      wa0: number,
      wa1: number,
    ) => {
      positions.push(p[0], p[1], p[2]);
      normals.push(n.x, n.y, n.z);
      uvs.push(uvPair[0], uvPair[1]);
      skinIndices.push(b0, b1, 0, 0);
      skinWeights.push(wa0, wa1, 0, 0);
    };

    for (let c = 0; c < radialSegs; c++) {
      const a = sA.pos[c];
      const b = sA.pos[c + 1];
      const d = sB.pos[c];
      const e = sB.pos[c + 1];

      const uvA = sA.uv[c];
      const uvB = sA.uv[c + 1];
      const uvD = sB.uv[c];
      const uvE = sB.uv[c + 1];

      pushVert(a, nA[c], uvA, rA.b0, rA.b1, wA0, wA1);
      pushVert(b, nA[c + 1], uvB, rA.b0, rA.b1, wA0, wA1);
      pushVert(e, nB[c + 1], uvE, rB.b0, rB.b1, wB0, wB1);

      pushVert(a, nA[c], uvA, rA.b0, rA.b1, wA0, wA1);
      pushVert(e, nB[c + 1], uvE, rB.b0, rB.b1, wB0, wB1);
      pushVert(d, nB[c], uvD, rB.b0, rB.b1, wB0, wB1);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
    buckets[rA.matSlot].push(geo);
  }

  // Optional clean end caps (pelvis underside, wrist cuff, ankle cuff)
  const addCap = (ring: LoftRing, sample: { pos: number[][]; uv: number[][] }, flip: boolean) => {
    const [w0, w1] = normWeights(ring.w0, ring.w1);
    const positions: number[] = [];
    const uvs: number[] = [];
    const skinIndices: number[] = [];
    const skinWeights: number[] = [];
    const center = [ring.cx, ring.cy, ring.cz];

    for (let c = 0; c < radialSegs; c++) {
      const p1 = sample.pos[c];
      const p2 = sample.pos[c + 1];
      const tri = flip ? [center, p2, p1] : [center, p1, p2];
      for (const p of tri) {
        positions.push(p[0], p[1], p[2]);
        uvs.push(0.5, ring.v);
        skinIndices.push(ring.b0, ring.b1, 0, 0);
        skinWeights.push(w0, w1, 0, 0);
      }
    }
    const capGeo = new THREE.BufferGeometry();
    capGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    capGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    capGeo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
    capGeo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
    capGeo.computeVertexNormals();
    buckets[ring.matSlot].push(capGeo);
  };

  if (capStart) addCap(rings[0], sampled[0], true);
  if (capEnd) addCap(rings[rings.length - 1], sampled[rings.length - 1], false);
}

/**
 * Generates ONE continuous multi-material `BufferGeometry` with smooth skeletal skinning weights
 * across pelvis -> spine -> chest -> neck, shoulders -> biceps -> elbows -> forearms -> wrists,
 * and hips -> shorts -> thighs -> knees -> calves -> socks -> ankles!
 *
 * Zero disconnected mannequin balls or floating limb joints.
 */
export function createContinuousSkinnedAthleteGeometry(): THREE.BufferGeometry {
  const B = ATHLETE_BONE_INDICES;
  const M = ATHLETE_MATERIAL_SLOTS;
  const buckets: THREE.BufferGeometry[][] = [[], [], [], [], [], []];

  // Smooth pectoral + lumbar sculpting for the torso rings
  const sculptTorso = (y: number) => (theta: number, x: number, _y: number, z: number): [number, number, number] => {
    let nz = z;
    if (z > 0.02 && y > 1.15 && y < 1.38) {
      const pec =
        Math.exp(-Math.pow((y - 1.29) / 0.075, 2)) *
        (0.38 + 0.62 * Math.sin(Math.min(Math.PI, Math.abs(x) * 14)));
      nz += pec * 0.015;
    }
    if (z < -0.02 && y > 0.96 && y < 1.16) {
      // Natural athletic lumbar arch
      nz += Math.exp(-Math.pow((y - 1.05) / 0.08, 2)) * 0.012;
    }
    // Subtle trapezius ridge near shoulders
    if (y > 1.36 && y < 1.44) {
      const trap = Math.abs(Math.sin(theta));
      return [x, y + trap * 0.008, nz];
    }
    return [x, y, nz];
  };

  // 1. CONTINUOUS PELVIS -> WAIST -> RIBCAGE -> CHEST -> TRAPEZIUS -> NECK LOFT
  const torsoRings: LoftRing[] = [
    // Pelvis shorts base
    { cx: 0, cy: 0.77, cz: 0, r1: 0.168, r2: 0.106, v: 0.0, b0: B.hips, w0: 1.0, b1: B.spine, w1: 0.0, matSlot: M.shorts },
    { cx: 0, cy: 0.85, cz: 0, r1: 0.184, r2: 0.118, v: 0.0, b0: B.hips, w0: 0.96, b1: B.spine, w1: 0.04, matSlot: M.shorts },
    { cx: 0, cy: 0.935, cz: 0, r1: 0.172, r2: 0.112, v: 0.0, b0: B.hips, w0: 0.82, b1: B.spine, w1: 0.18, matSlot: M.accent },
    // Waistband -> Jersey lower hem
    { cx: 0, cy: 0.965, cz: 0, r1: 0.164, r2: 0.108, v: 0.02, b0: B.hips, w0: 0.58, b1: B.spine, w1: 0.42, matSlot: M.jersey, sculpt: sculptTorso(0.965) },
    { cx: 0, cy: 1.03, cz: 0, r1: 0.155, r2: 0.103, v: 0.16, b0: B.spine, w0: 0.82, b1: B.hips, w1: 0.18, matSlot: M.jersey, sculpt: sculptTorso(1.03) },
    { cx: 0, cy: 1.11, cz: 0.004, r1: 0.168, r2: 0.112, v: 0.34, b0: B.spine, w0: 0.65, b1: B.chest, w1: 0.35, matSlot: M.jersey, sculpt: sculptTorso(1.11) },
    { cx: 0, cy: 1.19, cz: 0.008, r1: 0.19, r2: 0.123, v: 0.52, b0: B.chest, w0: 0.72, b1: B.spine, w1: 0.28, matSlot: M.jersey, sculpt: sculptTorso(1.19) },
    { cx: 0, cy: 1.28, cz: 0.009, r1: 0.214, r2: 0.132, v: 0.72, b0: B.chest, w0: 0.96, b1: B.spine, w1: 0.04, matSlot: M.jersey, sculpt: sculptTorso(1.28) },
    { cx: 0, cy: 1.365, cz: 0.006, r1: 0.212, r2: 0.118, v: 0.89, b0: B.chest, w0: 0.94, b1: B.neck, w1: 0.06, matSlot: M.jersey, sculpt: sculptTorso(1.365) },
    // Trapezius slope into athletic collar ring
    { cx: 0, cy: 1.425, cz: 0.007, r1: 0.128, r2: 0.086, v: 0.98, b0: B.chest, w0: 0.76, b1: B.neck, w1: 0.24, matSlot: M.accent },
    // Collar rim -> continuous sculpted skin neck up into cranial base
    { cx: 0, cy: 1.445, cz: 0.009, r1: 0.066, r2: 0.064, v: 0.0, b0: B.neck, w0: 0.62, b1: B.chest, w1: 0.38, matSlot: M.skin },
    { cx: 0, cy: 1.495, cz: 0.011, r1: 0.056, r2: 0.056, v: 0.5, b0: B.neck, w0: 0.74, b1: B.head, w1: 0.26, matSlot: M.skin },
    { cx: 0, cy: 1.545, cz: 0.013, r1: 0.054, r2: 0.056, v: 1.0, b0: B.head, w0: 0.82, b1: B.neck, w1: 0.18, matSlot: M.skin },
  ];
  buildSkinnedLoftSegments(torsoRings, 'Y_UP', 24, true, true, buckets);

  // 2. CONTINUOUS RIGHT & LEFT ARMS (SHOULDER DELTOID -> SLEEVE -> BICEP -> ELBOW -> FOREARM -> WRIST)
  const buildArmLoft = (isRight: boolean) => {
    const dir = isRight ? -1 : 1;
    const bUpper = isRight ? B.upperArmR : B.upperArmL;
    const bFore = isRight ? B.foreArmR : B.foreArmL;
    const bHand = isRight ? B.handR : B.handL;
    const shY = 1.385; // chest (1.26) + upperArm offset (0.125)
    const wristMat = isRight ? M.accent : M.skin;

    // Coordinates along X from inner shoulder socket (0.135) out to wrist (0.77)
    const armRings: LoftRing[] = [
      // Anchored smoothly inside upper chest ribcage with natural downward trapezius-deltoid curve
      { cx: dir * 0.135, cy: shY - 0.014, cz: 0.0, r1: 0.068, r2: 0.062, v: 0.0, b0: B.chest, w0: 0.85, b1: bUpper, w1: 0.15, matSlot: M.sleeve },
      { cx: dir * 0.19, cy: shY - 0.008, cz: 0.0, r1: 0.062, r2: 0.059, v: 0.12, b0: B.chest, w0: 0.48, b1: bUpper, w1: 0.52, matSlot: M.sleeve },
      { cx: dir * 0.242, cy: shY - 0.012, cz: 0.0, r1: 0.057, r2: 0.055, v: 0.25, b0: bUpper, w0: 0.88, b1: B.chest, w1: 0.12, matSlot: M.sleeve },
      { cx: dir * 0.31, cy: shY - 0.012, cz: 0.0, r1: 0.053, r2: 0.051, v: 0.4, b0: bUpper, w0: 1.0, b1: bFore, w1: 0.0, matSlot: M.sleeve },
      // Sleeve cuff hem -> sculpted bicep skin
      { cx: dir * 0.318, cy: shY - 0.01, cz: 0.0, r1: 0.046, r2: 0.045, v: 0.44, b0: bUpper, w0: 1.0, b1: bFore, w1: 0.0, matSlot: M.skin },
      { cx: dir * 0.39, cy: shY - 0.006, cz: 0.003, r1: 0.045, r2: 0.043, v: 0.55, b0: bUpper, w0: 0.96, b1: bFore, w1: 0.04, matSlot: M.skin },
      // Smooth 3-ring elbow joint flexion zone (around x = 0.50 = 0.205 + 0.295)
      { cx: dir * 0.468, cy: shY, cz: 0.0, r1: 0.039, r2: 0.038, v: 0.64, b0: bUpper, w0: 0.78, b1: bFore, w1: 0.22, matSlot: M.skin },
      { cx: dir * 0.5, cy: shY, cz: -0.003, r1: 0.037, r2: 0.037, v: 0.69, b0: bUpper, w0: 0.5, b1: bFore, w1: 0.5, matSlot: M.skin },
      { cx: dir * 0.532, cy: shY, cz: 0.002, r1: 0.04, r2: 0.038, v: 0.74, b0: bFore, w0: 0.8, b1: bUpper, w1: 0.2, matSlot: M.skin },
      // Muscular forearm belly tapering to wrist
      { cx: dir * 0.59, cy: shY, cz: 0.003, r1: 0.04, r2: 0.037, v: 0.82, b0: bFore, w0: 1.0, b1: bHand, w1: 0.0, matSlot: M.skin },
      { cx: dir * 0.68, cy: shY, cz: 0.0, r1: 0.03, r2: 0.027, v: 0.9, b0: bFore, w0: 0.95, b1: bHand, w1: 0.05, matSlot: wristMat },
      // Athletic wristband (on playing right arm) & wrist socket
      { cx: dir * 0.732, cy: shY, cz: 0.0, r1: 0.03, r2: 0.027, v: 0.96, b0: bFore, w0: 0.65, b1: bHand, w1: 0.35, matSlot: M.skin },
      { cx: dir * 0.77, cy: shY, cz: 0.0, r1: 0.025, r2: 0.022, v: 1.0, b0: bHand, w0: 0.85, b1: bFore, w1: 0.15, matSlot: M.skin },
    ];
    buildSkinnedLoftSegments(armRings, isRight ? 'X_NEG' : 'X_POS', 16, true, true, buckets);
  };
  buildArmLoft(true);
  buildArmLoft(false);

  // 3. CONTINUOUS RIGHT & LEFT LEGS (HIP -> SHORTS -> QUADRICEPS -> KNEE -> CALF -> SOCK -> ANKLE)
  const buildLegLoft = (isRight: boolean) => {
    const cx = isRight ? -0.105 : 0.105;
    const bThigh = isRight ? B.thighR : B.thighL;
    const bShin = isRight ? B.shinR : B.shinL;
    // Hip at y = 0.84, Knee at y = 0.435, Ankle at y = 0.07
    const legRings: LoftRing[] = [
      // Smooth hip socket blend inside pelvis shorts
      { cx, cy: 0.87, cz: 0.0, r1: 0.094, r2: 0.092, v: 0.0, b0: B.hips, w0: 0.68, b1: bThigh, w1: 0.32, matSlot: M.shorts },
      { cx, cy: 0.80, cz: 0.0, r1: 0.092, r2: 0.092, v: 0.12, b0: bThigh, w0: 0.78, b1: B.hips, w1: 0.22, matSlot: M.shorts },
      { cx, cy: 0.67, cz: 0.004, r1: 0.088, r2: 0.088, v: 0.28, b0: bThigh, w0: 1.0, b1: bShin, w1: 0.0, matSlot: M.shorts },
      // Athletic shorts lower hem -> muscular quadriceps skin
      { cx, cy: 0.662, cz: 0.004, r1: 0.075, r2: 0.076, v: 0.32, b0: bThigh, w0: 1.0, b1: bShin, w1: 0.0, matSlot: M.skin },
      { cx, cy: 0.56, cz: 0.005, r1: 0.068, r2: 0.07, v: 0.45, b0: bThigh, w0: 0.96, b1: bShin, w1: 0.04, matSlot: M.skin },
      // Smooth 3-ring knee flexion zone (around y = 0.435)
      { cx, cy: 0.475, cz: 0.006, r1: 0.056, r2: 0.058, v: 0.56, b0: bThigh, w0: 0.78, b1: bShin, w1: 0.22, matSlot: M.skin },
      { cx, cy: 0.435, cz: 0.008, r1: 0.054, r2: 0.056, v: 0.62, b0: bThigh, w0: 0.5, b1: bShin, w1: 0.5, matSlot: M.skin },
      { cx, cy: 0.395, cz: 0.002, r1: 0.054, r2: 0.056, v: 0.68, b0: bShin, w0: 0.8, b1: bThigh, w1: 0.2, matSlot: M.skin },
      // Sculpted gastrocnemius calf belly tapering to ankle
      { cx, cy: 0.32, cz: -0.006, r1: 0.056, r2: 0.06, v: 0.78, b0: bShin, w0: 1.0, b1: bThigh, w1: 0.0, matSlot: M.skin },
      { cx, cy: 0.215, cz: -0.002, r1: 0.044, r2: 0.045, v: 0.88, b0: bShin, w0: 1.0, b1: bThigh, w1: 0.0, matSlot: M.sock },
      // Crew sock cuff & ankle
      { cx, cy: 0.14, cz: 0.0, r1: 0.041, r2: 0.042, v: 0.95, b0: bShin, w0: 1.0, b1: bThigh, w1: 0.0, matSlot: M.sock },
      { cx, cy: 0.07, cz: 0.0, r1: 0.038, r2: 0.039, v: 1.0, b0: bShin, w0: 1.0, b1: bThigh, w1: 0.0, matSlot: M.sock },
    ];
    buildSkinnedLoftSegments(legRings, 'Y_NEG', 16, true, true, buckets);
  };
  buildLegLoft(true);
  buildLegLoft(false);

  // Merge each material bucket cleanly, then combine all 6 material buckets into ONE multi-material SkinnedMesh geometry!
  const mergedPerMat = buckets.map((bucket) => {
    const merged = mergeGeometries(bucket, false);
    bucket.forEach((g) => g.dispose());
    if (!merged) {
      throw new Error('Failed to merge skinned athlete material bucket');
    }
    return merged;
  });

  const fullGeo = mergeGeometries(mergedPerMat, true);
  mergedPerMat.forEach((g) => g.dispose());
  if (!fullGeo) {
    throw new Error('Failed to merge full skinned athlete geometry');
  }
  return fullGeo;
}
