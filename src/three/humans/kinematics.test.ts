import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  AUDIENCE_ARCHETYPES,
  computeGroundedFootwork,
  generateAudienceCombo,
  solveTwoBoneIK,
} from './kinematics';
import {
  createAthleteSkeleton,
  createContinuousSkinnedAthleteGeometry,
} from './skinnedBody';
import {
  createArchetypeTorsoWithDetails,
  createContinuousSeatedLegGeometry,
  createLayeredHairGeometry,
  createPairedCrowdEyesGeometry,
  createRealisticHeadGeometry,
  EYE_ANATOMY,
} from './anatomy';
import { createUnifiedSeatedSpectatorGeometry } from './unifiedCrowdBody';
import {
  createBenchSeatGeometry,
  createCurvedPalmFrondGeometry,
  createStadiumSeatGeometry,
  createZabutonCushionGeometry,
} from '../arenaSceneCraft';

test('2-bone IK solver preserves exact upper and lower limb lengths for reachable targets', () => {
  const shoulder = new THREE.Vector3(-0.22, 1.32, 0.02);
  const target = new THREE.Vector3(-0.14, 0.96, 0.28);
  const upperLen = 0.295;
  const lowerLen = 0.27;
  const pole = new THREE.Vector3(-0.65, -0.58, -0.35).normalize();
  const elbow = new THREE.Vector3();
  const solvedEnd = new THREE.Vector3();

  solveTwoBoneIK(shoulder, target, upperLen, lowerLen, pole, elbow, solvedEnd);

  assert.ok(Math.abs(elbow.distanceTo(shoulder) - upperLen) < 1e-4);
  assert.ok(Math.abs(elbow.distanceTo(target) - lowerLen) < 1e-4);
  assert.ok(Number.isFinite(elbow.x) && Number.isFinite(elbow.y) && Number.isFinite(elbow.z));
});

test('2-bone IK solver clamps over-extended targets gracefully without NaN', () => {
  const hip = new THREE.Vector3(0.11, 0.82, 0);
  const farAnkle = new THREE.Vector3(0.11, -1.5, 0.2);
  const knee = new THREE.Vector3();
  const pole = new THREE.Vector3(0, 0.2, 1).normalize();

  solveTwoBoneIK(hip, farAnkle, 0.42, 0.39, pole, knee);

  assert.ok(Number.isFinite(knee.x) && Number.isFinite(knee.y) && Number.isFinite(knee.z));
  assert.ok(Math.abs(knee.distanceTo(hip) - 0.42) < 1e-4);
});

test('5-archetype audience combo generator produces all 5 styles and rich mix-and-match diversity', () => {
  const palette = ['#dc2626', '#2563eb', '#10b981', '#f59e0b', '#6366f1', '#f43f5e'];
  const archetypesSeen = new Set<string>();
  const hairStylesSeen = new Set<number>();
  const combosSeen = new Set<string>();
  let caps = 0;
  let glasses = 0;
  let scarves = 0;

  for (let i = 0; i < 180; i++) {
    const combo = generateAudienceCombo(i, palette);
    archetypesSeen.add(combo.archetype);
    hairStylesSeen.add(combo.hairStyleIndex);
    combosSeen.add(
      `${combo.archetype}|${combo.skinTone}|${combo.hairColor}|${combo.hairStyleIndex}|${combo.topColor}|${combo.hasCap}|${combo.hasGlasses}`,
    );
    if (combo.hasCap) caps++;
    if (combo.hasGlasses) glasses++;
    if (combo.hasScarf) scarves++;
  }

  assert.equal(archetypesSeen.size, AUDIENCE_ARCHETYPES.length);
  assert.equal(hairStylesSeen.size, 5);
  assert.ok(combosSeen.size >= 140, `Expected high visual uniqueness, got ${combosSeen.size}`);
  assert.ok(caps > 10 && glasses > 15 && scarves > 10);
});

test('grounded footwork keeps both feet on or above floor and alternates lift when moving laterally', () => {
  let stride = 0;
  let maxLeftLift = 0;
  let maxRightLift = 0;

  for (let step = 0; step < 60; step++) {
    const fw = computeGroundedFootwork(2.2, 0.2, step * 0.03, stride, 0.03);
    stride = fw.stridePhase;
    assert.ok(fw.leftFootY >= 0);
    assert.ok(fw.rightFootY >= 0);
    if (fw.leftFootY > maxLeftLift) maxLeftLift = fw.leftFootY;
    if (fw.rightFootY > maxRightLift) maxRightLift = fw.rightFootY;
  }

  assert.ok(maxLeftLift > 0.03, 'Expected left foot stepping lift during lateral footwork');
  assert.ok(maxRightLift > 0.03, 'Expected right foot stepping lift during lateral footwork');
});

test('continuous SkinnedMesh athlete has valid 15-bone skeleton, 6 material groups, and normalized skin weights', () => {
  const rig = createAthleteSkeleton();
  assert.equal(rig.bones.length, 15);
  assert.equal(rig.skeleton.boneInverses.length, 15);

  const geo = createContinuousSkinnedAthleteGeometry();
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const skinIdx = geo.attributes.skinIndex;
  const skinWt = geo.attributes.skinWeight;

  assert.ok(pos && pos.count > 2000);
  assert.ok(norm && norm.count === pos.count);
  assert.ok(skinIdx && skinIdx.count === pos.count);
  assert.ok(skinWt && skinWt.count === pos.count);
  assert.equal(geo.groups.length, 6);

  for (let i = 0; i < pos.count; i++) {
    assert.ok(Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)));
    const wSum = skinWt.getX(i) + skinWt.getY(i) + skinWt.getZ(i) + skinWt.getW(i);
    assert.ok(Math.abs(wSum - 1.0) < 1e-4, `Vertex ${i} skinWeight sum was ${wSum}`);
    assert.ok(skinIdx.getX(i) < 15 && skinIdx.getY(i) < 15);
  }

  geo.dispose();
  rig.skeleton.dispose();
});

test('sculpted head, layered hair locks, 3D archetype garments, and unified seamless spectator bodies merge cleanly', () => {
  const head = createRealisticHeadGeometry(32, 24);
  assert.ok(head.attributes.position.count > 500);
  head.dispose();

  for (const style of ['pro_swept', 'undercut', 'ponytail', 'bob', 'curly', 'side_part'] as const) {
    const hair = createLayeredHairGeometry(style);
    assert.ok(hair.attributes.position.count > 100, `Hair ${style} empty`);
    assert.ok(hair.attributes.normal && hair.attributes.uv);
    hair.dispose();
  }

  for (const arch of AUDIENCE_ARCHETYPES) {
    const torso = createArchetypeTorsoWithDetails(arch);
    assert.ok(torso.attributes.position.count > 200, `Torso ${arch} empty`);
    torso.dispose();

    const unified = createUnifiedSeatedSpectatorGeometry(arch);
    const pos = unified.attributes.position;
    const partId = unified.attributes.aPartId;
    const armWt = unified.attributes.aArmWeight;
    assert.ok(pos && pos.count > 1500, `Unified spectator ${arch} too sparse`);
    assert.ok(partId && partId.count === pos.count);
    assert.ok(armWt && armWt.count === pos.count);
    for (let i = 0; i < pos.count; i++) {
      assert.ok(Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)));
      assert.ok(partId.getX(i) >= 0 && partId.getX(i) <= 4);
      assert.ok(armWt.getX(i) >= 0 && armWt.getX(i) <= 1);
    }
    unified.dispose();
  }

  const seatedLeg = createContinuousSeatedLegGeometry();
  assert.ok(seatedLeg.attributes.position.count > 200);
  seatedLeg.dispose();
});

test('EYE_ANATOMY spherical UV coordinates align strictly to 3D orbital sockets and paired crowd eyes are symmetric', () => {
  const R = 0.105;
  const theta = EYE_ANATOMY.uvY * Math.PI;
  const dphi = EYE_ANATOMY.uvSep * Math.PI * 2;
  const projX = R * Math.sin(dphi) * Math.sin(theta) * 0.84;
  const projY = R * Math.cos(theta) * 1.15;

  assert.ok(Math.abs(projX - EYE_ANATOMY.x) < 0.001, `Eye UV X mismatch: ${projX} vs ${EYE_ANATOMY.x}`);
  assert.ok(Math.abs(projY - EYE_ANATOMY.y) < 0.001, `Eye UV Y mismatch: ${projY} vs ${EYE_ANATOMY.y}`);

  const crowdEyes = createPairedCrowdEyesGeometry();
  crowdEyes.computeBoundingBox();
  const bb = crowdEyes.boundingBox!;
  assert.ok(Math.abs((bb.min.x + bb.max.x) * 0.5) < 1e-4, 'Paired eyes must be centered symmetrically');
  assert.ok(bb.max.z > 0.088 && bb.max.z < 0.098, `Crowd eyes cornea Z out of socket range: ${bb.max.z}`);
  crowdEyes.dispose();

  for (const geo of [
    createStadiumSeatGeometry(),
    createBenchSeatGeometry(),
    createZabutonCushionGeometry(),
    createCurvedPalmFrondGeometry(),
  ]) {
    assert.ok(geo.attributes.position.count > 24);
    assert.ok(geo.attributes.normal && geo.attributes.uv);
    geo.dispose();
  }
});
