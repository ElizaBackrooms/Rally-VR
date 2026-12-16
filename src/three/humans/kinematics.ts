import * as THREE from 'three';

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

export type AudienceArchetypeId =
  | 'court_polo'
  | 'street_hoodie'
  | 'vip_blazer'
  | 'summer_casual'
  | 'superfan_knit';

export const AUDIENCE_ARCHETYPES: AudienceArchetypeId[] = [
  'court_polo',
  'street_hoodie',
  'vip_blazer',
  'summer_casual',
  'superfan_knit',
];

export interface AudienceComboProfile {
  archetype: AudienceArchetypeId;
  archetypeIndex: number;
  skinTone: string;
  hairColor: string;
  hairStyleIndex: number; // 0: undercut, 1: ponytail, 2: bob, 3: curly_crown, 4: side_part
  topColor: string;
  accentColor: string;
  trouserColor: string;
  hasCap: boolean;
  hasGlasses: boolean;
  hasScarf: boolean;
  widthScale: number;
  heightScale: number;
  postureVariant: number; // 0: relaxed lap, 1: leaning forward engaged, 2: upright attentive
}

export const REALISTIC_SKIN_TONES = [
  '#f2cfb8',
  '#e5b89a',
  '#d49f7c',
  '#c28864',
  '#a66e4c',
  '#865639',
  '#68412b',
  '#4d2f1f',
];

export const REALISTIC_HAIR_COLORS = [
  '#151210',
  '#261b15',
  '#3f291c',
  '#5e3d26',
  '#845d37',
  '#b48d56',
  '#763b29',
  '#a1a7b0',
];

export const REALISTIC_TROUSER_COLORS = [
  '#18181b',
  '#1e293b',
  '#27272a',
  '#2d3561',
  '#3f3f46',
  '#3b312a',
  '#1f2a37',
];

export const AUDIENCE_ACCENT_COLORS = [
  '#e11d48',
  '#f59e0b',
  '#0ea5e9',
  '#10b981',
  '#f8fafc',
  '#6366f1',
  '#fb7185',
  '#fbbf24',
];

/**
 * Deterministic hash mixing integer index & salt into [0, 1).
 */
export function deterministicHash(index: number, salt: number): number {
  let n = Math.imul(index + 1, 374761393) + Math.imul(salt + 1, 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/**
 * Generates a unique mix-and-match audience wardrobe, hairstyle, skin tone, and accessory profile
 * across 5 distinct visual archetypes so no two adjacent spectators look like clones.
 */
export function generateAudienceCombo(index: number, arenaPalette: string[]): AudienceComboProfile {
  const safePalette = arenaPalette.length > 0 ? arenaPalette : ['#334155', '#1d4ed8', '#dc2626'];
  // Balanced pseudo-random archetype assignment across all 5 styles
  const archetypeIndex = (index * 3 + Math.floor(deterministicHash(index, 11) * 5)) % 5;
  const archetype = AUDIENCE_ARCHETYPES[archetypeIndex];

  const skinIdx = Math.floor(deterministicHash(index, 23) * REALISTIC_SKIN_TONES.length);
  const hairIdx = Math.floor(deterministicHash(index, 37) * REALISTIC_HAIR_COLORS.length);
  const topIdx = Math.floor(deterministicHash(index, 53) * safePalette.length);
  const accentIdx = Math.floor(deterministicHash(index, 71) * AUDIENCE_ACCENT_COLORS.length);
  const trouserIdx = Math.floor(deterministicHash(index, 89) * REALISTIC_TROUSER_COLORS.length);

  // Interswap hairstyles across archetypes while keeping silhouette variety high
  const hRand = deterministicHash(index, 101);
  let hairStyleIndex = Math.floor(hRand * 5);
  if (archetype === 'summer_casual' && hRand > 0.25) {
    hairStyleIndex = hRand > 0.62 ? 1 : 2; // Ponytail or layered bob
  } else if (archetype === 'vip_blazer' && hRand > 0.4) {
    hairStyleIndex = hRand > 0.7 ? 2 : 4; // Bob or sleek side-part
  }

  const accRand = deterministicHash(index, 131);
  const hasCap =
    (archetype === 'court_polo' && accRand < 0.42) ||
    (archetype === 'street_hoodie' && accRand < 0.28) ||
    (archetype === 'superfan_knit' && accRand < 0.35);

  const glassRand = deterministicHash(index, 157);
  const hasGlasses =
    (archetype === 'vip_blazer' && glassRand < 0.52) ||
    (archetype !== 'vip_blazer' && glassRand < 0.16);

  const hasScarf =
    (archetype === 'superfan_knit' && deterministicHash(index, 173) < 0.58) ||
    (archetype === 'street_hoodie' && deterministicHash(index, 173) < 0.15);

  const widthScale = 0.9 + deterministicHash(index, 193) * 0.2;
  const heightScale = 0.94 + deterministicHash(index, 211) * 0.12;
  const postureVariant = Math.floor(deterministicHash(index, 229) * 3);

  return {
    archetype,
    archetypeIndex,
    skinTone: REALISTIC_SKIN_TONES[skinIdx],
    hairColor: REALISTIC_HAIR_COLORS[hairIdx],
    hairStyleIndex,
    topColor: safePalette[topIdx],
    accentColor: AUDIENCE_ACCENT_COLORS[accentIdx],
    trouserColor: REALISTIC_TROUSER_COLORS[trouserIdx],
    hasCap,
    hasGlasses,
    hasScarf,
    widthScale,
    heightScale,
    postureVariant,
  };
}

const _ikDir = new THREE.Vector3();
const _ikPerp = new THREE.Vector3();

/**
 * Analytic 2-bone Inverse Kinematics solver for realistic shoulder->elbow->wrist
 * and hip->knee->ankle articulation. Zero allocations.
 */
export function solveTwoBoneIK(
  root: THREE.Vector3,
  target: THREE.Vector3,
  upperLen: number,
  lowerLen: number,
  poleHint: THREE.Vector3,
  outMid: THREE.Vector3,
  outEnd?: THREE.Vector3,
): void {
  const toTarget = _ikDir.subVectors(target, root);
  const rawDist = toTarget.length();
  const minDist = Math.abs(upperLen - lowerLen) + 0.015;
  const maxDist = upperLen + lowerLen - 0.005;
  const dist = THREE.MathUtils.clamp(rawDist, minDist, maxDist);

  if (rawDist < 0.0001) {
    outMid.copy(root).addScaledVector(poleHint, upperLen);
    if (outEnd) outEnd.copy(target);
    return;
  }

  toTarget.multiplyScalar(1 / rawDist);

  const cosAngle = THREE.MathUtils.clamp(
    (upperLen * upperLen + dist * dist - lowerLen * lowerLen) / (2 * upperLen * dist),
    -1,
    1,
  );
  const sinAngle = Math.sqrt(Math.max(0, 1 - cosAngle * cosAngle));

  const perp = _ikPerp.copy(poleHint).addScaledVector(toTarget, -poleHint.dot(toTarget));
  if (perp.lengthSq() < 0.0001) {
    perp.set(0, -1, 0);
  } else {
    perp.normalize();
  }

  outMid
    .copy(root)
    .addScaledVector(toTarget, cosAngle * upperLen)
    .addScaledVector(perp, sinAngle * upperLen);

  if (outEnd) {
    outEnd.copy(root).addScaledVector(toTarget, dist);
  }
}

export interface FootworkState {
  leftFootX: number;
  leftFootY: number;
  leftFootZ: number;
  rightFootX: number;
  rightFootY: number;
  rightFootZ: number;
  stridePhase: number;
}

/**
 * Computes grounded athletic split-step & lateral footwork coordinates for a table-tennis player
 * so feet stay planted at y >= 0 and step alternately during lateral movement instead of sliding.
 */
export function computeGroundedFootwork(
  bodyVelX: number,
  swingPhase: number,
  elapsed: number,
  prevStridePhase: number,
  dt: number,
): FootworkState {
  const speed = Math.abs(bodyVelX);
  const moveFactor = Math.min(1, speed / 1.35);
  const stridePhase = prevStridePhase + dt * (2.6 + speed * 4.8);

  // Ready stance width widens slightly during active swing or fast lateral movement
  const stanceHalfWidth = 0.235 + swingPhase * 0.04 + moveFactor * 0.03;

  // Alternating foot lift & lateral stride offset during lateral shuffle
  const sinP = Math.sin(stridePhase);
  const leftLift = Math.max(0, sinP) * 0.055 * moveFactor;
  const rightLift = Math.max(0, -sinP) * 0.055 * moveFactor;

  // Subtle ready-stance split-step micro-bounce on balls of feet
  const splitBounce = Math.abs(Math.sin(elapsed * 3.1)) * 0.008 * (1 - moveFactor);

  // Staggered athletic stance: right-handed opponent facing +Z has left foot (+X) slightly forward
  // and right foot (-X) anchored slightly back for forehand torque!
  const leftStrideX = Math.cos(stridePhase) * 0.05 * moveFactor;
  const rightStrideX = -Math.cos(stridePhase) * 0.05 * moveFactor;

  return {
    leftFootX: stanceHalfWidth + leftStrideX,
    leftFootY: Math.max(0, leftLift + splitBounce),
    leftFootZ: 0.075 + swingPhase * 0.04,
    rightFootX: -stanceHalfWidth + rightStrideX,
    rightFootY: Math.max(0, rightLift + splitBounce),
    rightFootZ: -0.055 - swingPhase * 0.03,
    stridePhase,
  };
}
