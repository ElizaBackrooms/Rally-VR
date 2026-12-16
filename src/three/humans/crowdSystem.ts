import * as THREE from 'three';
import {
  createArchetypeGarmentTexture,
  createCrowdFaceDetailTexture,
  createGlassesGeometry,
  createHairStrandTexture,
  createLayeredHairGeometry,
  createPairedCrowdEyesGeometry,
  createRealisticEyeTexture,
  createRealisticHeadGeometry,
  createSportsCapGeometry,
  mergeNormalizedGeometries,
} from './anatomy';
import {
  AUDIENCE_ARCHETYPES,
  AudienceComboProfile,
  generateAudienceCombo,
} from './kinematics';
import {
  applySubsurfaceSkinShader,
  createFabricNormalMap,
  createFacialNormalMap,
} from './skinShader';
import {
  applyUnifiedCrowdBodyShader,
  createUnifiedSeatedSpectatorGeometry,
  UnifiedCrowdShaderUniforms,
} from './unifiedCrowdBody';

export interface CrowdMemberSpec {
  baseX: number;
  baseY: number;
  baseZ: number;
  rotY: number;
  scale: number;
  phase: number;
  excitability: number;
}

interface CrowdEntry {
  spec: CrowdMemberSpec;
  combo: AudienceComboProfile;
  globalIdx: number;
  archetypeSlot: number;
  hairStyleSlot: number;
  capSlot: number;
  glassesSlot: number;
  scarfSlot: number;
}

const SHOE_COLORS = ['#18181b', '#27272a', '#334155', '#e2e8f0', '#3f2e26'];

/**
 * Builds Segment 3 (Seamless Non-Sectional Unified Spectator Crowd):
 * Every audience member is rendered with ONE continuous seamless seated human body
 * (pelvis + continuous thighs/knees/shins/shoes + waist/chest/shoulders/neck +
 * continuous curved arms/elbows/forearms/hands — ZERO floating or sectional body parts!).
 *
 * Keeps all 5 swappable clothing archetypes (`court_polo`, `street_hoodie`, `vip_blazer`,
 * `summer_casual`, `superfan_knit`), per-instance mix-and-match shirt/trouser/skin/shoe colors,
 * fabric normal maps + sheen, warm subsurface skin shading, 5 sculpted layered 3D hairstyles,
 * caps, glasses, fan scarves, live ball-tracking heads, and seamless GPU arm-cheering!
 */
export function buildRealisticCrowd(
  members: CrowdMemberSpec[],
  palette: string[],
  parent: THREE.Group,
  disposables: {
    geos: THREE.BufferGeometry[];
    mats: THREE.Material[];
    texs: THREE.Texture[];
  },
) {
  const count = members.length;
  const entries: CrowdEntry[] = [];

  const archetypeCounts = [0, 0, 0, 0, 0];
  const hairCounts = [0, 0, 0, 0, 0];
  let capCount = 0;
  let glassesCount = 0;
  let scarfCount = 0;

  for (let i = 0; i < count; i++) {
    const combo = generateAudienceCombo(i, palette);
    const archetypeSlot = archetypeCounts[combo.archetypeIndex]++;
    const hairStyleSlot = hairCounts[combo.hairStyleIndex]++;
    const capSlot = combo.hasCap ? capCount++ : -1;
    const glassesSlot = combo.hasGlasses ? glassesCount++ : -1;
    const scarfSlot = combo.hasScarf ? scarfCount++ : -1;

    entries.push({
      spec: members[i],
      combo,
      globalIdx: i,
      archetypeSlot,
      hairStyleSlot,
      capSlot,
      glassesSlot,
      scarfSlot,
    });
  }

  // --- SEAMLESS UNIFIED ONE-PIECE SPECTATOR BODIES (5 ARCHETYPES) ---
  const unifiedBodyGeos = AUDIENCE_ARCHETYPES.map((arch) =>
    createUnifiedSeatedSpectatorGeometry(arch),
  );

  // Sculpted Head + Paired 3D Glossy Eyeballs + 5 Layered Multi-Lock Hairstyles + Accessories
  const headGeo = createRealisticHeadGeometry(20, 16);
  const crowdEyesGeo = createPairedCrowdEyesGeometry();
  const hairGeos = [
    createLayeredHairGeometry('undercut'),
    createLayeredHairGeometry('ponytail'),
    createLayeredHairGeometry('bob'),
    createLayeredHairGeometry('curly'),
    createLayeredHairGeometry('side_part'),
  ];
  const capGeo = createSportsCapGeometry();
  const glassesGeo = createGlassesGeometry();
  const scarfGeo = (() => {
    const loop = new THREE.TorusGeometry(0.082, 0.022, 10, 20);
    loop.rotateX(Math.PI / 2);
    loop.scale(1.12, 0.92, 1.04);
    return mergeNormalizedGeometries([loop]);
  })();

  disposables.geos.push(
    ...unifiedBodyGeos,
    headGeo,
    crowdEyesGeo,
    ...hairGeos,
    capGeo,
    glassesGeo,
    scarfGeo,
  );

  // --- TEXTURES, NORMAL MAPS & MATERIALS ---
  const faceTex = createCrowdFaceDetailTexture();
  const faceNormalMap = createFacialNormalMap(256);
  const crowdEyeTex = createRealisticEyeTexture('#3a3128', true);
  const hairTex = createHairStrandTexture();
  const garmentTexs = AUDIENCE_ARCHETYPES.map((arch) => createArchetypeGarmentTexture(arch));
  const scarfNormalMap = createFabricNormalMap('hoodie_fleece', 3, 3);
  disposables.texs.push(faceTex, faceNormalMap, crowdEyeTex, hairTex, ...garmentTexs, scarfNormalMap);

  const sharedUniforms: UnifiedCrowdShaderUniforms = {
    uTime: { value: 0 },
    uCheerEnergy: { value: 0 },
  };

  const bodyMats = garmentTexs.map((tex, idx) =>
    applyUnifiedCrowdBodyShader(
      new THREE.MeshPhysicalMaterial({
        map: tex,
        color: 0xffffff,
        roughness: idx === 2 ? 0.72 : idx === 1 ? 0.88 : 0.82,
        metalness: idx === 2 ? 0.04 : 0.02,
        sheen: idx === 1 ? 0.36 : 0.26,
        sheenRoughness: 0.78,
        sheenColor: new THREE.Color('#cbd5e1'),
      }),
      sharedUniforms,
      AUDIENCE_ARCHETYPES[idx],
    ),
  );

  const faceMat = applySubsurfaceSkinShader(
    new THREE.MeshPhysicalMaterial({
      map: faceTex,
      normalMap: faceNormalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      color: 0xffffff,
      roughness: 0.6,
      metalness: 0.0,
      sheen: 0.18,
      sheenRoughness: 0.8,
      sheenColor: new THREE.Color('#e6947c'),
    }),
    { scatterColor: '#d44832', scatterStrength: 0.2, rimStrength: 0.14 },
  );

  const crowdEyeMat = new THREE.MeshPhysicalMaterial({
    map: crowdEyeTex,
    color: 0xffffff,
    roughness: 0.07,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });

  const hairMat = new THREE.MeshPhysicalMaterial({
    map: hairTex,
    color: 0xffffff,
    roughness: 0.58,
    metalness: 0.05,
    sheen: 0.38,
    sheenRoughness: 0.52,
    sheenColor: new THREE.Color('#8c7a6e'),
  });

  const capMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.78,
    metalness: 0.04,
  });
  const glassesMat = new THREE.MeshStandardMaterial({
    color: 0x1a1a22,
    roughness: 0.22,
    metalness: 0.55,
  });
  const scarfMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    normalMap: scarfNormalMap,
    normalScale: new THREE.Vector2(0.18, 0.18),
    roughness: 0.9,
    sheen: 0.3,
    sheenRoughness: 0.85,
  });

  disposables.mats.push(...bodyMats, faceMat, crowdEyeMat, hairMat, capMat, glassesMat, scarfMat);

  // --- ALLOCATE PER-INSTANCE MULTI-REGION ATTRIBUTES FOR THE 5 UNIFIED BODY BATCHES ---
  const topColArrs = archetypeCounts.map((c) => new Float32Array(Math.max(1, c) * 3));
  const skinColArrs = archetypeCounts.map((c) => new Float32Array(Math.max(1, c) * 3));
  const trouserColArrs = archetypeCounts.map((c) => new Float32Array(Math.max(1, c) * 3));
  const shoeColArrs = archetypeCounts.map((c) => new Float32Array(Math.max(1, c) * 3));
  const cheerDataArrs = archetypeCounts.map((c) => new Float32Array(Math.max(1, c) * 2));

  const color = new THREE.Color();
  const skinCol = new THREE.Color();
  const topCol = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const e = entries[i];
    const c = e.combo;
    const archIdx = c.archetypeIndex;
    const slot3 = e.archetypeSlot * 3;
    const slot2 = e.archetypeSlot * 2;

    topCol.set(c.topColor);
    topCol.offsetHSL(((i * 11) % 7 - 3) * 0.006, -0.04, ((i % 5) - 2) * 0.032);
    if (c.archetype === 'vip_blazer') {
      topCol.multiplyScalar(0.68);
    }
    topColArrs[archIdx][slot3] = topCol.r;
    topColArrs[archIdx][slot3 + 1] = topCol.g;
    topColArrs[archIdx][slot3 + 2] = topCol.b;

    skinCol.set(c.skinTone);
    skinColArrs[archIdx][slot3] = skinCol.r;
    skinColArrs[archIdx][slot3 + 1] = skinCol.g;
    skinColArrs[archIdx][slot3 + 2] = skinCol.b;

    color.set(c.trouserColor);
    trouserColArrs[archIdx][slot3] = color.r;
    trouserColArrs[archIdx][slot3 + 1] = color.g;
    trouserColArrs[archIdx][slot3 + 2] = color.b;

    color.set(SHOE_COLORS[i % SHOE_COLORS.length]);
    shoeColArrs[archIdx][slot3] = color.r;
    shoeColArrs[archIdx][slot3 + 1] = color.g;
    shoeColArrs[archIdx][slot3 + 2] = color.b;

    cheerDataArrs[archIdx][slot2] = e.spec.phase;
    cheerDataArrs[archIdx][slot2 + 1] = e.spec.excitability;
  }

  // Attach InstancedBufferAttributes directly to each archetype's unified geometry
  const bodyBatches = archetypeCounts.map((c, idx) => {
    if (c <= 0) return null;
    const geo = unifiedBodyGeos[idx];
    geo.setAttribute('aTopColor', new THREE.InstancedBufferAttribute(topColArrs[idx], 3));
    geo.setAttribute('aSkinColor', new THREE.InstancedBufferAttribute(skinColArrs[idx], 3));
    geo.setAttribute('aTrouserColor', new THREE.InstancedBufferAttribute(trouserColArrs[idx], 3));
    geo.setAttribute('aShoeColor', new THREE.InstancedBufferAttribute(shoeColArrs[idx], 3));
    geo.setAttribute('aCheerData', new THREE.InstancedBufferAttribute(cheerDataArrs[idx], 2));
    return new THREE.InstancedMesh(geo, bodyMats[idx], c);
  });

  // Heads, Glossy 3D Eyes, Hairstyles & Accessories InstancedMeshes
  const heads = new THREE.InstancedMesh(headGeo, faceMat, count);
  const eyesMesh = new THREE.InstancedMesh(crowdEyesGeo, crowdEyeMat, count);
  const hairBatches = hairCounts.map((c, idx) =>
    c > 0 ? new THREE.InstancedMesh(hairGeos[idx], hairMat, c) : null,
  );
  const capMesh = capCount > 0 ? new THREE.InstancedMesh(capGeo, capMat, capCount) : null;
  const glassesMesh =
    glassesCount > 0 ? new THREE.InstancedMesh(glassesGeo, glassesMat, glassesCount) : null;
  const scarfMesh = scarfCount > 0 ? new THREE.InstancedMesh(scarfGeo, scarfMat, scarfCount) : null;

  const allMeshes: THREE.InstancedMesh[] = [heads, eyesMesh];
  for (const m of bodyBatches) if (m) allMeshes.push(m);
  for (const m of hairBatches) if (m) allMeshes.push(m);
  if (capMesh) allMeshes.push(capMesh);
  if (glassesMesh) allMeshes.push(glassesMesh);
  if (scarfMesh) allMeshes.push(scarfMesh);

  allMeshes.forEach((m) => {
    m.frustumCulled = false;
  });

  // Apply per-instance head, hair, cap & scarf colors
  for (let i = 0; i < count; i++) {
    const e = entries[i];
    const c = e.combo;

    skinCol.set(c.skinTone);
    heads.setColorAt(i, skinCol);

    const hMesh = hairBatches[c.hairStyleIndex];
    if (hMesh) {
      color.set(c.hairColor);
      hMesh.setColorAt(e.hairStyleSlot, color);
    }
    if (capMesh && e.capSlot >= 0) {
      color.set(c.accentColor);
      capMesh.setColorAt(e.capSlot, color);
    }
    if (scarfMesh && e.scarfSlot >= 0) {
      color.set(c.accentColor);
      scarfMesh.setColorAt(e.scarfSlot, color);
    }
  }

  allMeshes.forEach((m) => {
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });

  parent.add(...allMeshes);

  const dummy = new THREE.Object3D();
  dummy.rotation.order = 'YXZ';

  // --- LIVE AUDIENCE ANIMATION (UNIFIED BODIES + BALL-TRACKING HEADS + GPU CHEERING) ---
  const updateCrowd = (elapsed: number, cheerEnergy: number, ballPos: THREE.Vector3) => {
    sharedUniforms.uTime.value = elapsed;
    sharedUniforms.uCheerEnergy.value = cheerEnergy;

    for (let i = 0; i < count; i++) {
      const e = entries[i];
      const m = e.spec;
      const c = e.combo;
      const sc = m.scale * c.heightScale;
      const bw = c.widthScale;

      const breath = Math.sin(elapsed * 1.65 + m.phase) * 0.008;
      const cheerBounce =
        cheerEnergy > 0.02
          ? Math.abs(Math.sin(elapsed * 8.4 + m.phase * 2.3)) * 0.11 * cheerEnergy * m.excitability
          : 0;
      const y = m.baseY + breath + cheerBounce;

      // Staggered live ball tracking + relaxed idle glance
      const toBallYaw = Math.atan2(ballPos.x - m.baseX, ballPos.z - m.baseZ);
      let relYaw = toBallYaw - m.rotY;
      while (relYaw > Math.PI) relYaw -= Math.PI * 2;
      while (relYaw < -Math.PI) relYaw += Math.PI * 2;
      const idleGlance = Math.sin(elapsed * 0.45 + m.phase * 3.1) * 0.11;
      const clampedHeadYaw = THREE.MathUtils.clamp(relYaw * 0.88 + idleGlance, -0.48, 0.48);

      const cosR = Math.cos(m.rotY);
      const sinR = Math.sin(m.rotY);

      // 1. Unified Seamless Seated Body (zero floating or sectional segments!)
      const bodyMesh = bodyBatches[c.archetypeIndex];
      if (bodyMesh) {
        dummy.position.set(m.baseX, y, m.baseZ);
        dummy.rotation.set(0, m.rotY, 0);
        dummy.scale.set(sc * bw, sc, sc);
        dummy.updateMatrix();
        bodyMesh.setMatrixAt(e.archetypeSlot, dummy.matrix);
      }

      // 2. Draped 3D Fan Scarf around continuous collar
      if (scarfMesh && e.scarfSlot >= 0) {
        dummy.position.set(m.baseX + sinR * 0.006 * sc, y + 0.655 * sc, m.baseZ + cosR * 0.006 * sc);
        dummy.rotation.set(0.06, m.rotY, 0);
        dummy.scale.set(sc * bw, sc, sc);
        dummy.updateMatrix();
        scarfMesh.setMatrixAt(e.scarfSlot, dummy.matrix);
      }

      // 3. Sculpted Head seated seamlessly atop continuous neck, tracking the live rally
      const headX = m.baseX + sinR * 0.01 * sc;
      const headY = y + 0.812 * sc;
      const headZ = m.baseZ + cosR * 0.01 * sc;
      const headRotY = m.rotY + clampedHeadYaw;
      const headPitch = 0.05 + (ballPos.y < 0.85 ? 0.06 : -0.02);

      dummy.position.set(headX, headY, headZ);
      dummy.rotation.set(headPitch, headRotY, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      heads.setMatrixAt(i, dummy.matrix);
      eyesMesh.setMatrixAt(i, dummy.matrix);

      // 4. Layered Multi-Lock 3D Hairstyle
      const hMesh = hairBatches[c.hairStyleIndex];
      if (hMesh) {
        dummy.position.set(headX, headY, headZ);
        dummy.rotation.set(headPitch, headRotY, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        hMesh.setMatrixAt(e.hairStyleSlot, dummy.matrix);
      }

      // 5. Optional Sports Cap & Eyeglasses
      if (capMesh && e.capSlot >= 0) {
        dummy.position.set(headX, headY + 0.028 * sc, headZ);
        dummy.rotation.set(headPitch - 0.08, headRotY, 0);
        dummy.scale.setScalar(sc * 1.03);
        dummy.updateMatrix();
        capMesh.setMatrixAt(e.capSlot, dummy.matrix);
      }
      if (glassesMesh && e.glassesSlot >= 0) {
        dummy.position.set(headX, headY, headZ);
        dummy.rotation.set(headPitch, headRotY, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        glassesMesh.setMatrixAt(e.glassesSlot, dummy.matrix);
      }
    }

    allMeshes.forEach((m) => {
      m.instanceMatrix.needsUpdate = true;
    });
  };

  updateCrowd(0, 0, new THREE.Vector3(0, 0.8, 0));
  return updateCrowd;
}
