import * as THREE from 'three';
import { PaddleSkin } from '../../game/skins';
import { buildPaddleRig, PaddleRig } from '../models';
import {
  createContactShadowTexture,
  createDetailedFaceMaps,
  createHairStrandTexture,
  createLayeredHairGeometry,
  createProJerseyMaps,
  createRealisticEyeTexture,
  createRealisticHeadGeometry,
  createSculptedSneakerGeometry,
  EYE_ANATOMY,
} from './anatomy';
import { computeGroundedFootwork, solveTwoBoneIK } from './kinematics';
import {
  applySubsurfaceSkinShader,
  createFabricNormalMap,
  createFacialNormalMap,
} from './skinShader';
import {
  ATHLETE_LOWER_ARM_LEN,
  ATHLETE_SHIN_LEN,
  ATHLETE_THIGH_LEN,
  ATHLETE_UPPER_ARM_LEN,
  createAthleteSkeleton,
  createContinuousSkinnedAthleteGeometry,
} from './skinnedBody';

export interface RealisticOpponentRig {
  group: THREE.Group;
  headGroup: THREE.Group;
  torsoGroup: THREE.Group;
  paddleAnchor: THREE.Group;
  paddleRig: PaddleRig;
  updatePose: (
    paddleWorldPos: THREE.Vector3,
    ballWorldPos: THREE.Vector3,
    swingPhase: number,
    elapsed: number,
    dt: number,
  ) => void;
  dispose: () => void;
}

const _pQuat = new THREE.Quaternion();
const _worldDir = new THREE.Vector3();
const _localDir = new THREE.Vector3();
const _axisNegX = new THREE.Vector3(-1, 0, 0);
const _axisPosX = new THREE.Vector3(1, 0, 0);
const _axisNegY = new THREE.Vector3(0, -1, 0);

/**
 * Orients a THREE.Bone so its bind-pose local axis (`restAxis`) aligns cleanly from
 * `startWorld` to `endWorld`, preserving exact parent-space hierarchy with zero GC.
 */
function aimBoneWorld(
  bone: THREE.Bone,
  restAxis: THREE.Vector3,
  startWorld: THREE.Vector3,
  endWorld: THREE.Vector3,
): void {
  const parent = bone.parent;
  if (!parent) return;
  _worldDir.subVectors(endWorld, startWorld);
  const len = _worldDir.length();
  if (len < 1e-4) return;
  _worldDir.multiplyScalar(1 / len);

  parent.getWorldQuaternion(_pQuat).invert();
  _localDir.copy(_worldDir).applyQuaternion(_pQuat);
  bone.quaternion.setFromUnitVectors(restAxis, _localDir);
  bone.updateMatrixWorld(true);
}

/**
 * Builds Segment 2 (Upgraded with Official Three.js Techniques):
 * - Continuous 15-Bone `THREE.SkinnedMesh` + `THREE.Skeleton` (zero disconnected mannequin seams!)
 * - Physically inspired Subsurface Scattering (SSS) Skin Shader via `onBeforeCompile`
 * - 512x512 Tangent-Space Facial Normal Map + Breathable Jersey Fabric Normal Map
 * - Integrated 44x34 Sculpted Cranial Head (seamless nose/lips/jawline) + Recessed Adult Eyes w/ Blinking Lids
 * - Layered Sculpted Hair Locks (`CatmullRomCurve3` + `TubeGeometry` merged via `BufferGeometryUtils`)
 * - Full-body Skeletal 2-Bone IK on both legs (grounded footwork at y=0) & both arms!
 */
export function buildRealisticOpponentRig(paddleSkin: PaddleSkin): RealisticOpponentRig {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];

  const skinHex = '#b77d59';
  const hairHex = '#1a1310';
  const faceMaps = createDetailedFaceMaps(skinHex, '#2d4638', hairHex, true);
  const faceNormalMap = createFacialNormalMap(512);
  const eyeTex = createRealisticEyeTexture('#335743', true);
  const jerseyMaps = createProJerseyMaps('#172554', '#dc2626', '#f59e0b');
  const jerseyNormalMap = createFabricNormalMap('jersey_mesh', 6, 6);
  const shortsNormalMap = createFabricNormalMap('blazer_twill', 5, 5);
  const hairTex = createHairStrandTexture();
  const shadowTex = createContactShadowTexture();
  texs.push(
    faceMaps.albedo,
    faceMaps.roughness,
    faceNormalMap,
    eyeTex,
    jerseyMaps.albedo,
    jerseyNormalMap,
    shortsNormalMap,
    hairTex,
    shadowTex,
  );

  // Calibrated PBR + SSS Skin Materials (balanced under bright arena spotlights)
  const skinMat = applySubsurfaceSkinShader(
    new THREE.MeshPhysicalMaterial({
      color: skinHex,
      roughness: 0.62,
      metalness: 0.0,
      sheen: 0.22,
      sheenRoughness: 0.76,
      sheenColor: new THREE.Color('#e6947c'),
    }),
    { scatterColor: '#d44832', scatterStrength: 0.22, rimStrength: 0.16 },
  );

  const faceMat = applySubsurfaceSkinShader(
    new THREE.MeshPhysicalMaterial({
      map: faceMaps.albedo,
      normalMap: faceNormalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: faceMaps.roughness,
      color: 0xffffff,
      roughness: 1.0,
      metalness: 0.0,
      sheen: 0.2,
      sheenRoughness: 0.78,
      sheenColor: new THREE.Color('#e6947c'),
    }),
    { scatterColor: '#d94b34', scatterStrength: 0.24, rimStrength: 0.18 },
  );

  const eyeMat = new THREE.MeshPhysicalMaterial({
    map: eyeTex,
    color: 0xffffff,
    roughness: 0.06,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
  });
  const eyelidMat = applySubsurfaceSkinShader(
    new THREE.MeshPhysicalMaterial({
      color: '#b47c58',
      roughness: 0.62,
    }),
    { scatterColor: '#d94d38', scatterStrength: 0.24, rimStrength: 0.14 },
  );

  const hairMat = new THREE.MeshPhysicalMaterial({
    map: hairTex,
    color: hairHex,
    roughness: 0.54,
    metalness: 0.05,
    sheen: 0.45,
    sheenRoughness: 0.48,
    sheenColor: new THREE.Color('#4a3930'),
  });

  const jerseyMat = new THREE.MeshPhysicalMaterial({
    map: jerseyMaps.albedo,
    normalMap: jerseyNormalMap,
    normalScale: new THREE.Vector2(0.22, 0.22),
    color: 0xffffff,
    roughness: 0.76,
    metalness: 0.02,
    sheen: 0.35,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color('#64748b'),
  });
  const sleeveMat = new THREE.MeshPhysicalMaterial({
    color: 0x172554,
    normalMap: jerseyNormalMap,
    normalScale: new THREE.Vector2(0.2, 0.2),
    roughness: 0.76,
    metalness: 0.02,
    sheen: 0.32,
    sheenRoughness: 0.74,
    sheenColor: new THREE.Color('#64748b'),
  });
  const shortsMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    normalMap: shortsNormalMap,
    normalScale: new THREE.Vector2(0.18, 0.18),
    roughness: 0.84,
    metalness: 0.02,
    sheen: 0.25,
    sheenRoughness: 0.82,
    sheenColor: new THREE.Color('#475569'),
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.84,
  });
  const sockMat = new THREE.MeshStandardMaterial({
    color: 0xf4f4f5,
    roughness: 0.9,
  });
  const shoeUpperMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.46,
    metalness: 0.08,
  });
  const shoeAccentMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.54,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.68,
  });
  const contactShadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.52,
  });

  mats.push(
    skinMat,
    faceMat,
    eyeMat,
    eyelidMat,
    hairMat,
    jerseyMat,
    sleeveMat,
    shortsMat,
    accentMat,
    sockMat,
    shoeUpperMat,
    shoeAccentMat,
    soleMat,
    contactShadowMat,
  );

  // Soft grounded studio contact shadow directly under athlete's stance
  const contactGeo = new THREE.CircleGeometry(0.52, 24);
  contactGeo.rotateX(-Math.PI / 2);
  geos.push(contactGeo);
  const contactShadow = new THREE.Mesh(contactGeo, contactShadowMat);
  contactShadow.position.set(0, 0.012, 0.02);
  group.add(contactShadow);

  // =========================================================================
  // CONTINUOUS 15-BONE THREE.SKINNEDMESH + THREE.SKELETON BODY
  // =========================================================================
  const rig = createAthleteSkeleton();
  const bodyGeo = createContinuousSkinnedAthleteGeometry();
  geos.push(bodyGeo);

  // Material slots match ATHLETE_MATERIAL_SLOTS: 0 jersey, 1 sleeve, 2 skin, 3 shorts, 4 accent, 5 sock
  const bodyMaterials = [jerseyMat, sleeveMat, skinMat, shortsMat, accentMat, sockMat];
  const skinnedBody = new THREE.SkinnedMesh(bodyGeo, bodyMaterials);
  skinnedBody.castShadow = true;
  skinnedBody.receiveShadow = true;
  skinnedBody.frustumCulled = false;
  skinnedBody.add(rig.hips);
  skinnedBody.bind(rig.skeleton);
  group.add(skinnedBody);

  // Expose torsoGroup reference aligned to chest bone
  const torsoGroup = new THREE.Group();
  rig.chest.add(torsoGroup);

  // =========================================================================
  // SCULPTED ANATOMICAL HEAD (ATTACHED DIRECTLY TO `head` BONE!)
  // =========================================================================
  const headGroup = new THREE.Group();
  rig.head.add(headGroup);

  const headGeo = createRealisticHeadGeometry(44, 34);
  geos.push(headGeo);
  const headMesh = new THREE.Mesh(headGeo, faceMat);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // Anatomical Recessed 3D Corneal Eyeballs + Natural Upper/Lower Eyelids + Sculpted 3D Brows
  const eyeBallGeo = new THREE.SphereGeometry(EYE_ANATOMY.radius, 18, 14);
  eyeBallGeo.rotateY(-Math.PI / 2); // Aligns iris center (u=0.5, v=0.5) straight toward +Z!
  const upperLidGeo = new THREE.SphereGeometry(
    EYE_ANATOMY.radius + 0.001,
    14,
    10,
    0,
    Math.PI * 2,
    0,
    Math.PI * 0.54,
  );
  const lowerLidGeo = new THREE.SphereGeometry(
    EYE_ANATOMY.radius + 0.0008,
    12,
    8,
    0,
    Math.PI * 2,
    Math.PI * 0.64,
    Math.PI * 0.36,
  );
  const browGeo = new THREE.CapsuleGeometry(0.003, 0.023, 4, 8);
  browGeo.rotateZ(Math.PI / 2);
  geos.push(eyeBallGeo, upperLidGeo, lowerLidGeo, browGeo);

  const eyeballs: THREE.Mesh[] = [];
  const eyelids: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const ex = side * EYE_ANATOMY.x;
    const ey = EYE_ANATOMY.y;
    const ez = EYE_ANATOMY.z + 0.0016;

    const eyeball = new THREE.Mesh(eyeBallGeo, eyeMat);
    eyeball.position.set(ex, ey, ez);
    headGroup.add(eyeball);
    eyeballs.push(eyeball);

    const upperLid = new THREE.Mesh(upperLidGeo, eyelidMat);
    upperLid.position.set(ex, ey, ez);
    upperLid.rotation.x = -0.24; // Natural focused lid resting cleanly over top ~20% of iris
    headGroup.add(upperLid);
    eyelids.push(upperLid);

    const lowerLid = new THREE.Mesh(lowerLidGeo, eyelidMat);
    lowerLid.position.set(ex, ey, ez);
    lowerLid.rotation.x = 0.18;
    headGroup.add(lowerLid);

    const brow = new THREE.Mesh(browGeo, hairMat);
    brow.position.set(ex, ey + 0.0195, ez + 0.0145);
    brow.rotation.z = side * -0.1;
    brow.rotation.y = side * -0.24;
    headGroup.add(brow);
  }

  // Sculpted Ears nested cleanly on cranial sides
  const earGeo = new THREE.SphereGeometry(0.022, 10, 8);
  earGeo.scale(0.38, 1.15, 0.7);
  geos.push(earGeo);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.position.set(side * 0.087, -0.004, -0.005);
    ear.rotation.y = side * -0.22;
    headGroup.add(ear);
  }

  // Layered Volumetric Sculpted Hair Locks (CatmullRomCurve3 + TubeGeometry merged cleanly!)
  const proHairGeo = createLayeredHairGeometry('pro_swept');
  geos.push(proHairGeo);
  const proHairMesh = new THREE.Mesh(proHairGeo, hairMat);
  proHairMesh.castShadow = true;
  headGroup.add(proHairMesh);

  // Sleek athletic headband resting high above forehead hairline
  const bandGeo = new THREE.TorusGeometry(0.087, 0.0074, 8, 24);
  bandGeo.rotateX(Math.PI / 2);
  bandGeo.scale(0.92, 1, 1.04);
  geos.push(bandGeo);
  const headband = new THREE.Mesh(bandGeo, accentMat);
  headband.position.set(0, 0.068, -0.004);
  headband.rotation.x = -0.22;
  headGroup.add(headband);

  // =========================================================================
  // SCULPTED HANDS ATTACHED TO `handR` AND `handL` BONES + GROUNDED SNEAKERS
  // =========================================================================
  const palmGeo = new THREE.SphereGeometry(0.034, 12, 10);
  palmGeo.scale(1.18, 0.85, 0.56);
  const fingersGeo = new THREE.CapsuleGeometry(0.019, 0.036, 5, 8);
  fingersGeo.rotateZ(Math.PI / 2);
  fingersGeo.scale(1.0, 1.12, 0.65);
  const thumbGeo = new THREE.CapsuleGeometry(0.0105, 0.032, 4, 6);
  geos.push(palmGeo, fingersGeo, thumbGeo);

  const attachSculptedHand = (bone: THREE.Bone, isRight: boolean) => {
    const dir = isRight ? -1 : 1;
    const hGroup = new THREE.Group();
    const palm = new THREE.Mesh(palmGeo, skinMat);
    palm.position.set(dir * 0.022, 0, 0);
    const fingers = new THREE.Mesh(fingersGeo, skinMat);
    fingers.position.set(dir * 0.048, -0.004, 0.012);
    fingers.rotation.y = dir * -0.35;
    const thumb = new THREE.Mesh(thumbGeo, skinMat);
    thumb.position.set(dir * 0.024, 0.022, 0.016);
    thumb.rotation.z = dir * 0.72;
    hGroup.add(palm, fingers, thumb);
    bone.add(hGroup);
  };
  attachSculptedHand(rig.handR, true);
  attachSculptedHand(rig.handL, false);

  // Sculpted Court Sneakers (always strictly grounded flat on y = footY!)
  const shoeGeo = createSculptedSneakerGeometry();
  const soleGeo = new THREE.BoxGeometry(0.104, 0.02, 0.245);
  const shoeStripeGeo = new THREE.BoxGeometry(0.106, 0.015, 0.11);
  geos.push(shoeGeo, soleGeo, shoeStripeGeo);

  const buildFootGroup = () => {
    const fg = new THREE.Group();
    const shoeMesh = new THREE.Mesh(shoeGeo, shoeUpperMat);
    shoeMesh.castShadow = true;
    const soleMesh = new THREE.Mesh(soleGeo, soleMat);
    soleMesh.position.set(0, 0.01, 0.045);
    const stripeMesh = new THREE.Mesh(shoeStripeGeo, shoeAccentMat);
    stripeMesh.position.set(0, 0.034, 0.042);
    fg.add(shoeMesh, soleMesh, stripeMesh);
    group.add(fg);
    return fg;
  };
  const leftFootGroup = buildFootGroup();
  const rightFootGroup = buildFootGroup();

  // Opponent paddle anchor (positioned directly by AI kinematics in world space)
  const paddleAnchor = new THREE.Group();
  const paddleRig = buildPaddleRig(paddleSkin);
  paddleRig.group.rotation.y = Math.PI;
  paddleAnchor.add(paddleRig.group);

  // Zero-GC scratch vectors for full-body skeletal 2-bone IK animation
  const _hipL = new THREE.Vector3();
  const _hipR = new THREE.Vector3();
  const _ankleL = new THREE.Vector3();
  const _ankleR = new THREE.Vector3();
  const _kneeL = new THREE.Vector3();
  const _kneeR = new THREE.Vector3();
  const _kneePoleL = new THREE.Vector3(0.22, 0.16, 0.96).normalize();
  const _kneePoleR = new THREE.Vector3(-0.22, 0.16, 0.96).normalize();

  const _shldR = new THREE.Vector3();
  const _wristR = new THREE.Vector3();
  const _elbowR = new THREE.Vector3();
  const _poleR = new THREE.Vector3(-0.68, -0.58, -0.34);

  const _shldL = new THREE.Vector3();
  const _wristL = new THREE.Vector3();
  const _elbowL = new THREE.Vector3();
  const _poleL = new THREE.Vector3(0.36, -0.84, -0.22).normalize();

  let stridePhase = 0;
  let prevBodyX = 0;
  let smoothVelX = 0;

  const updatePose = (
    paddleWorldPos: THREE.Vector3,
    ballWorldPos: THREE.Vector3,
    swingPhase: number,
    elapsed: number,
    dt: number,
  ) => {
    const safeDt = Math.max(0.001, Math.min(0.05, dt));
    const bodyDamp = 1 - Math.exp(-8.5 * safeDt);
    const targetBodyX = paddleWorldPos.x * 0.72 + 0.15;
    group.position.x = THREE.MathUtils.lerp(group.position.x, targetBodyX, bodyDamp);

    const rawVelX = (group.position.x - prevBodyX) / safeDt;
    prevBodyX = group.position.x;
    smoothVelX = THREE.MathUtils.lerp(smoothVelX, rawVelX, 1 - Math.exp(-10 * safeDt));

    const relX = paddleWorldPos.x - group.position.x;
    const isForehand = relX < 0.05;

    // 1. Athletic Pelvic Weight Shift, Split-Step Crouch & Spine-Chest X-Factor Coil
    const breath = Math.sin(elapsed * 2.5) * 0.008;
    const crouchDepth = 0.03 + swingPhase * 0.068 + Math.min(0.04, Math.abs(smoothVelX) * 0.022);
    rig.hips.position.y = 0.875 - crouchDepth;
    rig.hips.position.x = THREE.MathUtils.clamp(relX * 0.13, -0.085, 0.085);

    const targetHipYaw = THREE.MathUtils.clamp(
      relX * 0.3 + swingPhase * (isForehand ? 0.22 : -0.16),
      -0.34,
      0.34,
    );
    rig.hips.rotation.y = THREE.MathUtils.lerp(rig.hips.rotation.y, targetHipYaw, bodyDamp);

    // Split thoracic coil cleanly across spine & chest bones for smooth continuous waist twist!
    const targetUpperYaw = THREE.MathUtils.clamp(
      relX * 0.32 + swingPhase * (isForehand ? 0.36 : -0.26),
      -0.44,
      0.44,
    );
    rig.spine.rotation.y = THREE.MathUtils.lerp(rig.spine.rotation.y, targetUpperYaw * 0.45, bodyDamp * 1.15);
    rig.spine.rotation.x = 0.07 + swingPhase * 0.05 + Math.abs(relX) * 0.04;
    rig.spine.rotation.z = THREE.MathUtils.clamp(-relX * 0.07 - smoothVelX * 0.02, -0.11, 0.11);

    rig.chest.position.y = 0.24 + breath;
    rig.chest.rotation.y = THREE.MathUtils.lerp(rig.chest.rotation.y, targetUpperYaw * 0.55, bodyDamp * 1.15);
    rig.chest.rotation.x = 0.07 + swingPhase * 0.04 + Math.abs(relX) * 0.04;
    rig.chest.rotation.z = THREE.MathUtils.clamp(-relX * 0.07 - smoothVelX * 0.02, -0.11, 0.11);

    // 2. Neck & Head Track Live Ball + Natural Periodic Eyelid Blink
    const dxBall = ballWorldPos.x - group.position.x;
    const dzBall = Math.max(0.4, ballWorldPos.z - group.position.z);
    const totalTorsoYaw = rig.hips.rotation.y + rig.spine.rotation.y + rig.chest.rotation.y;
    const desiredHeadYaw = THREE.MathUtils.clamp(
      Math.atan2(dxBall, dzBall) - totalTorsoYaw * 0.72,
      -0.56,
      0.56,
    );
    const desiredHeadPitch = THREE.MathUtils.clamp((1.44 - ballWorldPos.y) * 0.26, -0.14, 0.32);

    rig.neck.rotation.y = THREE.MathUtils.lerp(rig.neck.rotation.y, desiredHeadYaw * 0.35, bodyDamp * 1.4);
    rig.neck.rotation.x = THREE.MathUtils.lerp(rig.neck.rotation.x, desiredHeadPitch * 0.35, bodyDamp * 1.4);
    rig.head.rotation.y = THREE.MathUtils.lerp(rig.head.rotation.y, desiredHeadYaw * 0.65, bodyDamp * 1.5);
    rig.head.rotation.x = THREE.MathUtils.lerp(rig.head.rotation.x, desiredHeadPitch * 0.65, bodyDamp * 1.5);

    const blinkCycle = elapsed % 3.6;
    const blinkT = blinkCycle < 0.14 ? Math.sin((blinkCycle / 0.14) * Math.PI) : 0;
    const lidPitch = -0.24 + blinkT * 0.64;
    eyelids[0].rotation.x = lidPitch;
    eyelids[1].rotation.x = lidPitch;

    // Live anatomical eyeball gaze tracking locked onto the live rally ball
    const eyeYaw = THREE.MathUtils.clamp((desiredHeadYaw - rig.head.rotation.y) * 0.55, -0.24, 0.24);
    const eyePitch = THREE.MathUtils.clamp((desiredHeadPitch - rig.head.rotation.x) * 0.45, -0.14, 0.16);
    eyeballs[0].rotation.set(eyePitch, eyeYaw, 0);
    eyeballs[1].rotation.set(eyePitch, eyeYaw, 0);

    // 3. Update world matrices for torso/hips before solving Skeletal 2-Bone IK!
    group.updateMatrixWorld(true);

    // --- SKELETAL 2-BONE LEG IK WITH GROUNDED ATHLETIC FOOTWORK ---
    const footwork = computeGroundedFootwork(smoothVelX, swingPhase, elapsed, stridePhase, safeDt);
    stridePhase = footwork.stridePhase;

    rig.thighL.getWorldPosition(_hipL);
    rig.thighR.getWorldPosition(_hipR);

    // Compute world ankle targets 7cm above grounded sneaker sole
    _ankleL.set(
      group.position.x + footwork.leftFootX,
      footwork.leftFootY + 0.07,
      group.position.z + footwork.leftFootZ,
    );
    _ankleR.set(
      group.position.x + footwork.rightFootX,
      footwork.rightFootY + 0.07,
      group.position.z + footwork.rightFootZ,
    );

    solveTwoBoneIK(_hipL, _ankleL, ATHLETE_THIGH_LEN, ATHLETE_SHIN_LEN, _kneePoleL, _kneeL);
    solveTwoBoneIK(_hipR, _ankleR, ATHLETE_THIGH_LEN, ATHLETE_SHIN_LEN, _kneePoleR, _kneeR);

    aimBoneWorld(rig.thighL, _axisNegY, _hipL, _kneeL);
    aimBoneWorld(rig.shinL, _axisNegY, _kneeL, _ankleL);
    leftFootGroup.position.set(footwork.leftFootX, footwork.leftFootY, footwork.leftFootZ);
    leftFootGroup.rotation.y = 0.22 + rig.hips.rotation.y * 0.35;

    aimBoneWorld(rig.thighR, _axisNegY, _hipR, _kneeR);
    aimBoneWorld(rig.shinR, _axisNegY, _kneeR, _ankleR);
    rightFootGroup.position.set(footwork.rightFootX, footwork.rightFootY, footwork.rightFootZ);
    rightFootGroup.rotation.y = -0.22 + rig.hips.rotation.y * 0.35;

    // --- SKELETAL 2-BONE RIGHT PLAYING ARM IK (GRIPS PADDLE HANDLE DIRECTLY) ---
    rig.upperArmR.getWorldPosition(_shldR);
    _wristR.set(paddleWorldPos.x, paddleWorldPos.y - 0.11, paddleWorldPos.z - 0.02);

    _poleR.set(relX > 0.12 ? 0.32 : -0.78, -0.58, -0.34).normalize();
    solveTwoBoneIK(_shldR, _wristR, ATHLETE_UPPER_ARM_LEN, ATHLETE_LOWER_ARM_LEN, _poleR, _elbowR);

    aimBoneWorld(rig.upperArmR, _axisNegX, _shldR, _elbowR);
    aimBoneWorld(rig.foreArmR, _axisNegX, _elbowR, _wristR);

    // --- SKELETAL 2-BONE LEFT BALANCE ARM IK (DYNAMIC COUNTERBALANCE GUARD) ---
    rig.upperArmL.getWorldPosition(_shldL);
    const balX = group.position.x + 0.175 - swingPhase * (isForehand ? 0.05 : -0.04) - relX * 0.12;
    const balY = 1.04 - crouchDepth + swingPhase * 0.05 + Math.sin(elapsed * 2.2) * 0.012;
    const balZ = group.position.z + 0.3 - swingPhase * 0.08;
    _wristL.set(balX, balY, balZ);

    solveTwoBoneIK(_shldL, _wristL, ATHLETE_UPPER_ARM_LEN, ATHLETE_LOWER_ARM_LEN, _poleL, _elbowL);
    aimBoneWorld(rig.upperArmL, _axisPosX, _shldL, _elbowL);
    aimBoneWorld(rig.foreArmL, _axisPosX, _elbowL, _wristL);
  };

  return {
    group,
    headGroup,
    torsoGroup,
    paddleAnchor,
    paddleRig,
    updatePose,
    dispose: () => {
      paddleRig.dispose();
      rig.skeleton.dispose();
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texs.forEach((t) => t.dispose());
    },
  };
}
