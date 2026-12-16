import * as THREE from 'three';
import { SurfaceBrandLayer } from '../game/customStudio';
import { TABLE_CONSTANTS } from '../game/physics';
import { BallSkin, PaddleSkin, TableSkin } from '../game/skins';
import {
  createBallTexture,
  createContactShadowTexture,
  createNetMeshTexture,
  createPaddleRubberBumpTexture,
  createPaddleRubberTexture,
  createTableTextures,
  hasActiveBranding,
} from './textures';

export interface TableRig {
  group: THREE.Group;
  applySkin: (skin: TableSkin, maxAnisotropy: number, customTable?: SurfaceBrandLayer | null) => void;
  dispose: () => void;
}

export interface PaddleRig {
  group: THREE.Group;
  applySkin: (skin: PaddleSkin, maxAnisotropy?: number, customPaddle?: SurfaceBrandLayer | null) => void;
  setSwingGlow: (intensity: number) => void;
  dispose: () => void;
}

export interface BallRig {
  mesh: THREE.Mesh;
  shadowDisc: THREE.Mesh;
  trailMesh: THREE.InstancedMesh;
  applySkin: (skin: BallSkin, maxAnisotropy: number, customBall?: SurfaceBrandLayer | null) => void;
  updateTrail: (pos: THREE.Vector3, active: boolean, dt: number) => void;
  resetTrail: () => void;
  dispose: () => void;
}

export interface OpponentRig {
  group: THREE.Group;
  headGroup: THREE.Group;
  torsoGroup: THREE.Group;
  paddleAnchor: THREE.Group;
  paddleRig: PaddleRig;
  dispose: () => void;
}

/**
 * Builds a composite 12-part regulation ITTF Ping Pong Table with steel A-frame truss,
 * caster wheels, bevel apron, C-clamp net posts, woven net mesh, and top tape.
 */
export function buildPingPongTable(
  initialSkin: TableSkin,
  maxAnisotropy: number,
  isSoftwareGl: boolean,
  initialCustomTable?: SurfaceBrandLayer | null,
): TableRig {
  const group = new THREE.Group();
  const L = TABLE_CONSTANTS.LENGTH;
  const W = TABLE_CONSTANTS.WIDTH;
  const H = TABLE_CONSTANTS.HEIGHT;
  const T = TABLE_CONSTANTS.THICKNESS;

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  let activeTopTex: THREE.CanvasTexture | null = null;
  let activeBumpTex: THREE.CanvasTexture | null = null;

  const topMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: initialSkin.roughness,
    metalness: initialSkin.metalness,
    clearcoat: isSoftwareGl ? 0 : initialSkin.clearcoat,
    clearcoatRoughness: 0.28,
  });
  const apronMat = new THREE.MeshStandardMaterial({
    color: initialSkin.apronColor,
    roughness: 0.42,
    metalness: 0.35,
  });
  const legMat = new THREE.MeshStandardMaterial({
    color: initialSkin.legColor,
    roughness: 0.32,
    metalness: 0.72,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd4d4d8,
    roughness: 0.18,
    metalness: 0.9,
  });
  const rubberWheelMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.82,
    metalness: 0.05,
  });
  const netMeshTex = createNetMeshTexture();
  const netMat = new THREE.MeshStandardMaterial({
    color: initialSkin.netColor,
    alphaMap: netMeshTex,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    roughness: 0.85,
  });
  const netTapeMat = new THREE.MeshStandardMaterial({
    color: initialSkin.netTapeColor,
    roughness: 0.45,
    metalness: 0.05,
    emissive: initialSkin.emissiveLines ? new THREE.Color(initialSkin.netTapeColor) : new THREE.Color(0x000000),
    emissiveIntensity: initialSkin.emissiveLines ? 0.55 : 0,
  });
  disposableMats.push(topMat, apronMat, legMat, chromeMat, rubberWheelMat, netMat, netTapeMat);

  // 1. Primary playing surface slab (multi-material: textured top face, solid apron edges)
  const slabGeo = new THREE.BoxGeometry(W, T, L);
  disposableGeos.push(slabGeo);
  const slabMats = [apronMat, apronMat, topMat, apronMat, apronMat, apronMat];
  const tableTop = new THREE.Mesh(slabGeo, slabMats);
  tableTop.position.set(0, H - T / 2, 0);
  tableTop.receiveShadow = true;
  tableTop.castShadow = true;
  group.add(tableTop);

  // 2. Recessed perimeter metallic apron frame under slab
  const apronGeo = new THREE.BoxGeometry(W - 0.06, 0.06, L - 0.06);
  disposableGeos.push(apronGeo);
  const apron = new THREE.Mesh(apronGeo, apronMat);
  apron.position.set(0, H - T - 0.03, 0);
  apron.castShadow = true;
  group.add(apron);

  // 3. Central folding spine chassis + undercarriage beam
  const spineGeo = new THREE.BoxGeometry(W - 0.3, 0.08, 0.14);
  disposableGeos.push(spineGeo);
  const spine = new THREE.Mesh(spineGeo, legMat);
  spine.position.set(0, H - T - 0.09, 0);
  group.add(spine);

  // 4. Four outer angled structural legs + rubber floor levelers
  const legGeo = new THREE.BoxGeometry(0.055, H - T - 0.05, 0.055);
  const footGeo = new THREE.CylinderGeometry(0.042, 0.046, 0.024, 16);
  const crossGeo = new THREE.BoxGeometry(W - 0.26, 0.038, 0.038);
  const diagGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.92, 10);
  const wheelGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.026, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  disposableGeos.push(legGeo, footGeo, crossGeo, diagGeo, wheelGeo);

  const legPositions: [number, number][] = [
    [-W / 2 + 0.16, -L / 2 + 0.24],
    [W / 2 - 0.16, -L / 2 + 0.24],
    [-W / 2 + 0.16, L / 2 - 0.24],
    [W / 2 - 0.16, L / 2 - 0.24],
  ];

  for (const [lx, lz] of legPositions) {
    const leg = new THREE.Mesh(legGeo, legMat);
    leg.position.set(lx, (H - T - 0.05) / 2 + 0.02, lz);
    leg.castShadow = true;
    group.add(leg);

    const foot = new THREE.Mesh(footGeo, rubberWheelMat);
    foot.position.set(lx, 0.012, lz);
    group.add(foot);

    // Diagonal brace back toward center undercarriage
    const brace = new THREE.Mesh(diagGeo, legMat);
    brace.position.set(lx * 0.92, 0.36, lz * 0.52);
    brace.rotation.x = lz > 0 ? 0.84 : -0.84;
    group.add(brace);
  }

  // Crossbars at each end + central caster wheel carriage
  for (const endSign of [-1, 1]) {
    const cross = new THREE.Mesh(crossGeo, legMat);
    cross.position.set(0, 0.22, endSign * (L / 2 - 0.24));
    group.add(cross);
  }

  // Central transport wheel carriage (4 locking tournament casters)
  for (const sx of [-0.46, 0.46]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, H - 0.16, 0.06), legMat);
    post.position.set(sx, (H - 0.16) / 2 + 0.06, 0);
    group.add(post);
    disposableGeos.push(post.geometry);

    for (const sz of [-0.12, 0.12]) {
      const wheel = new THREE.Mesh(wheelGeo, rubberWheelMat);
      wheel.position.set(sx, 0.052, sz);
      group.add(wheel);

      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.032, 12).rotateZ(Math.PI / 2), chromeMat);
      hub.position.set(sx, 0.052, sz);
      group.add(hub);
      disposableGeos.push(hub.geometry);
    }
  }

  // 5. Regulation Net Assembly: C-clamps, tension posts, top tape, woven mesh
  const netHalfW = TABLE_CONSTANTS.NET_HALF_WIDTH;
  const netH = TABLE_CONSTANTS.NET_HEIGHT;

  const postGeo = new THREE.CylinderGeometry(0.011, 0.013, netH + 0.025, 14);
  const clampGeo = new THREE.BoxGeometry(0.045, 0.08, 0.055);
  const armGeo = new THREE.BoxGeometry(netHalfW - W / 2 + 0.04, 0.018, 0.026);
  const knobGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.016, 12);
  disposableGeos.push(postGeo, clampGeo, armGeo, knobGeo);

  for (const side of [-1, 1]) {
    const clamp = new THREE.Mesh(clampGeo, legMat);
    clamp.position.set(side * (W / 2 + 0.012), H - 0.022, 0);
    group.add(clamp);

    const arm = new THREE.Mesh(armGeo, chromeMat);
    arm.position.set(side * (W / 2 + (netHalfW - W / 2) / 2), H + 0.008, 0);
    group.add(arm);

    const post = new THREE.Mesh(postGeo, chromeMat);
    post.position.set(side * netHalfW, H + netH / 2 + 0.004, 0);
    post.castShadow = true;
    group.add(post);

    const knob = new THREE.Mesh(knobGeo, apronMat);
    knob.position.set(side * netHalfW, H + netH + 0.018, 0);
    group.add(knob);
  }

  // Net mesh plane
  const netGeo = new THREE.PlaneGeometry(netHalfW * 2, netH - 0.016);
  disposableGeos.push(netGeo);
  const netMesh = new THREE.Mesh(netGeo, netMat);
  netMesh.position.set(0, H + (netH - 0.016) / 2 + 0.004, 0);
  group.add(netMesh);

  // Crisp regulation white top tape along net cord
  const tapeGeo = new THREE.BoxGeometry(netHalfW * 2 + 0.008, 0.017, 0.007);
  disposableGeos.push(tapeGeo);
  const netTape = new THREE.Mesh(tapeGeo, netTapeMat);
  netTape.position.set(0, H + netH - 0.007, 0);
  group.add(netTape);

  // Ground contact shadow plane under the table
  const contactTex = createContactShadowTexture();
  const shadowGeo = new THREE.PlaneGeometry(W + 1.1, L + 1.1);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: contactTex,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  disposableGeos.push(shadowGeo);
  disposableMats.push(shadowMat);
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.position.y = 0.008;
  group.add(contactShadow);

  const applySkin = (
    skin: TableSkin,
    aniso: number,
    customTable?: SurfaceBrandLayer | null,
  ) => {
    if (activeTopTex) activeTopTex.dispose();
    if (activeBumpTex) activeBumpTex.dispose();

    const { map, bumpMap } = createTableTextures(skin, aniso, customTable);
    activeTopTex = map;
    activeBumpTex = bumpMap;

    topMat.map = map;
    topMat.bumpMap = bumpMap;
    topMat.bumpScale = skin.pattern === 'matte-pro' ? 0.0015 : 0.0045;
    topMat.roughness = skin.roughness;
    topMat.metalness = skin.metalness;
    topMat.clearcoat = isSoftwareGl ? 0 : skin.clearcoat;
    topMat.emissive.set(skin.emissiveLines ? skin.lineColor : '#000000');
    topMat.emissiveIntensity = skin.emissiveLines ? 0.08 : 0;
    topMat.needsUpdate = true;

    apronMat.color.set(skin.apronColor);
    legMat.color.set(skin.legColor);
    netMat.color.set(skin.netColor);
    netTapeMat.color.set(skin.netTapeColor);
    netTapeMat.emissive.set(skin.emissiveLines ? skin.netTapeColor : '#000000');
    netTapeMat.emissiveIntensity = skin.emissiveLines ? 0.65 : 0;
  };

  applySkin(initialSkin, maxAnisotropy, initialCustomTable);

  return {
    group,
    applySkin,
    dispose: () => {
      activeTopTex?.dispose();
      activeBumpTex?.dispose();
      netMeshTex.dispose();
      contactTex.dispose();
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
    },
  };
}

/**
 * Builds a realistic composite 7-part Table Tennis Paddle using ExtrudeGeometry blade,
 * pimpled forehand/backhand rubber sheets, edge tape, sculpted flared handle, inlay stripe, and butt cap.
 * Centered on the sweet spot of the blade face for exact physics-visual alignment.
 */
export function buildPaddleRig(
  initialSkin: PaddleSkin,
  maxAnisotropy = 4,
  initialCustomPaddle?: SurfaceBrandLayer | null,
): PaddleRig {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  let activeForehandTex: THREE.CanvasTexture | null = null;
  let activeBackhandTex: THREE.CanvasTexture | null = null;

  // Teardrop regulation paddle silhouette (~152mm wide x 158mm tall)
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.022, -0.078);
  bladeShape.bezierCurveTo(-0.068, -0.068, -0.079, -0.022, -0.077, 0.015);
  bladeShape.bezierCurveTo(-0.075, 0.058, -0.044, 0.082, 0, 0.084);
  bladeShape.bezierCurveTo(0.044, 0.082, 0.075, 0.058, 0.077, 0.015);
  bladeShape.bezierCurveTo(0.079, -0.022, 0.068, -0.068, 0.022, -0.078);
  bladeShape.lineTo(-0.022, -0.078);

  const rubberBump = createPaddleRubberBumpTexture();

  // 1. Multi-ply wood/carbon blade core
  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.0065,
    bevelEnabled: true,
    bevelThickness: 0.001,
    bevelSize: 0.001,
    bevelSegments: 2,
    curveSegments: 24,
  });
  bladeGeo.translate(0, 0, -0.00325);
  geos.push(bladeGeo);

  const bladeMat = new THREE.MeshStandardMaterial({
    color: initialSkin.bladeWoodColor,
    roughness: 0.42,
    metalness: initialSkin.bladeMetalness,
  });
  const bladeMesh = new THREE.Mesh(bladeGeo, bladeMat);
  bladeMesh.castShadow = true;
  group.add(bladeMesh);

  // 2. Forehand & backhand rubber sheet geometry with normalized 0..1 UVs for crisp custom logos
  const rubberGeo = new THREE.ShapeGeometry(bladeShape, 24);
  rubberGeo.computeBoundingBox();
  if (rubberGeo.boundingBox) {
    const bb = rubberGeo.boundingBox;
    const spanX = Math.max(0.0001, bb.max.x - bb.min.x);
    const spanY = Math.max(0.0001, bb.max.y - bb.min.y);
    const posAttr = rubberGeo.attributes.position;
    const uvAttr = rubberGeo.attributes.uv;
    for (let i = 0; i < posAttr.count; i++) {
      const u = (posAttr.getX(i) - bb.min.x) / spanX;
      const v = (posAttr.getY(i) - bb.min.y) / spanY;
      uvAttr.setXY(i, u, v);
    }
    uvAttr.needsUpdate = true;
  }
  geos.push(rubberGeo);

  const forehandMat = new THREE.MeshStandardMaterial({
    color: initialSkin.forehandColor,
    roughness: initialSkin.rubberRoughness,
    metalness: 0.04,
    bumpMap: rubberBump,
    bumpScale: 0.0022,
  });
  const backhandMat = new THREE.MeshStandardMaterial({
    color: initialSkin.backhandColor,
    roughness: initialSkin.rubberRoughness,
    metalness: 0.04,
    bumpMap: rubberBump,
    bumpScale: 0.0022,
  });

  // 2. Forehand signature colored rubber sheet (+Z faces player & studio camera)
  const forehandMesh = new THREE.Mesh(rubberGeo, forehandMat);
  forehandMesh.position.z = 0.0052;
  group.add(forehandMesh);

  // 3. Backhand complementary rubber sheet (-Z reverse side)
  const backhandMesh = new THREE.Mesh(rubberGeo, backhandMat);
  backhandMesh.position.z = -0.0052;
  backhandMesh.rotation.y = Math.PI;
  group.add(backhandMesh);

  // 4. Perimeter edge tape rim (scaled slightly larger, thin extrusion)
  const edgeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.0095,
    bevelEnabled: false,
    curveSegments: 24,
  });
  edgeGeo.translate(0, 0, -0.00475);
  edgeGeo.scale(1.012, 1.012, 1);
  geos.push(edgeGeo);
  const edgeMat = new THREE.MeshStandardMaterial({
    color: initialSkin.edgeTapeColor,
    roughness: 0.65,
    metalness: 0.12,
  });
  // Keep edge tape slightly thinner in Z than rubber sheets so rubber stays cleanly exposed
  const edgeMesh = new THREE.Mesh(edgeGeo, edgeMat);
  edgeMesh.scale.z = 0.85;
  group.add(edgeMesh);

  // 5. Flared ergonomic handle (LatheGeometry compressed into oval cross-section)
  const handlePts = [
    new THREE.Vector2(0.0155, -0.072),
    new THREE.Vector2(0.0138, -0.095),
    new THREE.Vector2(0.0145, -0.132),
    new THREE.Vector2(0.0195, -0.172),
    new THREE.Vector2(0.018, -0.178),
    new THREE.Vector2(0.0, -0.178),
  ];
  const handleGeo = new THREE.LatheGeometry(handlePts, 20);
  handleGeo.scale(1.05, 1, 0.72);
  geos.push(handleGeo);
  const handleMat = new THREE.MeshStandardMaterial({
    color: initialSkin.handlePrimary,
    roughness: 0.56,
    metalness: 0.05,
  });
  const handleMesh = new THREE.Mesh(handleGeo, handleMat);
  handleMesh.castShadow = true;
  group.add(handleMesh);

  // 6. Center inlaid grip stripe along both sides of handle
  const stripeGeo = new THREE.BoxGeometry(0.0085, 0.096, 0.0245);
  geos.push(stripeGeo);
  const stripeMat = new THREE.MeshStandardMaterial({
    color: initialSkin.handleStripe,
    roughness: 0.45,
    metalness: 0.15,
  });
  const stripeMesh = new THREE.Mesh(stripeGeo, stripeMat);
  stripeMesh.position.set(0, -0.125, 0);
  group.add(stripeMesh);

  // 7. Metallic butt cap emblem at base of handle
  const capGeo = new THREE.CylinderGeometry(0.017, 0.017, 0.007, 18);
  capGeo.scale(1.05, 1, 0.72);
  geos.push(capGeo);
  const capMat = new THREE.MeshStandardMaterial({
    color: initialSkin.buttCapColor,
    roughness: 0.22,
    metalness: 0.85,
  });
  const capMesh = new THREE.Mesh(capGeo, capMat);
  capMesh.position.set(0, -0.177, 0);
  group.add(capMesh);

  // 8. Subtle sculpted VR hand grip collar wrapping mid-handle
  const gripRingGeo = new THREE.TorusGeometry(0.0175, 0.0045, 8, 18);
  gripRingGeo.rotateX(Math.PI / 2);
  gripRingGeo.scale(1.06, 1, 0.76);
  geos.push(gripRingGeo);
  const gripRingMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.82,
    metalness: 0.1,
  });
  const gripRing = new THREE.Mesh(gripRingGeo, gripRingMat);
  gripRing.position.set(0, -0.095, 0);
  group.add(gripRing);

  // Subtle swing-power rim highlight ring (stays invisible when idle)
  const glowGeo = new THREE.RingGeometry(0.078, 0.086, 28);
  geos.push(glowGeo);
  const glowMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const glowRing = new THREE.Mesh(glowGeo, glowMat);
  glowRing.position.set(0, 0.004, 0.007);
  group.add(glowRing);

  mats.push(bladeMat, forehandMat, backhandMat, edgeMat, handleMat, stripeMat, capMat, gripRingMat, glowMat);

  const applySkin = (
    skin: PaddleSkin,
    aniso = maxAnisotropy,
    customPaddle?: SurfaceBrandLayer | null,
  ) => {
    if (activeForehandTex) {
      activeForehandTex.dispose();
      activeForehandTex = null;
    }
    if (activeBackhandTex) {
      activeBackhandTex.dispose();
      activeBackhandTex = null;
    }

    bladeMat.color.set(skin.bladeWoodColor);
    bladeMat.metalness = skin.bladeMetalness;

    if (hasActiveBranding(customPaddle)) {
      activeForehandTex = createPaddleRubberTexture(skin.forehandColor, 'forehand', aniso, customPaddle);
      activeBackhandTex = createPaddleRubberTexture(skin.backhandColor, 'backhand', aniso, customPaddle);
      forehandMat.map = activeForehandTex;
      forehandMat.color.set(0xffffff);
      backhandMat.map = activeBackhandTex;
      backhandMat.color.set(0xffffff);
    } else {
      forehandMat.map = null;
      forehandMat.color.set(skin.forehandColor);
      backhandMat.map = null;
      backhandMat.color.set(skin.backhandColor);
    }
    forehandMat.roughness = skin.rubberRoughness;
    forehandMat.needsUpdate = true;
    backhandMat.roughness = skin.rubberRoughness;
    backhandMat.needsUpdate = true;

    edgeMat.color.set(skin.edgeTapeColor);
    handleMat.color.set(skin.handlePrimary);
    stripeMat.color.set(skin.handleStripe);
    capMat.color.set(skin.buttCapColor);
  };

  applySkin(initialSkin, maxAnisotropy, initialCustomPaddle);

  const setSwingGlow = (intensity: number) => {
    glowMat.opacity = Math.max(0, Math.min(0.42, intensity * 0.42));
  };

  return {
    group,
    applySkin,
    setSwingGlow,
    dispose: () => {
      activeForehandTex?.dispose();
      activeBackhandTex?.dispose();
      rubberBump.dispose();
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

/**
 * Builds the 40mm ITTF ping pong ball with procedural skin textures,
 * a live ground/table contact shadow disc (crucial depth cue), and a zero-GC pooled spin trail.
 */
export function buildBallRig(
  initialSkin: BallSkin,
  maxAnisotropy: number,
  isSoftwareGl: boolean,
  initialCustomBall?: SurfaceBrandLayer | null,
): BallRig {
  const geo = new THREE.SphereGeometry(TABLE_CONSTANTS.BALL_RADIUS, 24, 18);
  let activeTex: THREE.CanvasTexture | null = null;

  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: initialSkin.roughness,
    metalness: initialSkin.metalness,
    clearcoat: isSoftwareGl ? 0 : initialSkin.clearcoat,
    clearcoatRoughness: 0.25,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;

  // Dynamic projected shadow directly under ball on table/floor
  const contactTex = createContactShadowTexture();
  const shadowGeo = new THREE.CircleGeometry(0.036, 16);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: contactTex,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);

  // Zero-GC instanced motion trail (18 pooled dots)
  const TRAIL_COUNT = 18;
  const trailGeo = new THREE.SphereGeometry(TABLE_CONSTANTS.BALL_RADIUS * 0.7, 8, 6);
  const trailMat = new THREE.MeshBasicMaterial({
    color: initialSkin.trailColor,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const trailMesh = new THREE.InstancedMesh(trailGeo, trailMat, TRAIL_COUNT);
  trailMesh.frustumCulled = false;

  const trailPoints: THREE.Vector3[] = Array.from({ length: TRAIL_COUNT }, () => new THREE.Vector3(0, -10, 0));
  let trailHead = 0;
  let sampleAccum = 0;
  const dummy = new THREE.Object3D();

  const syncTrailInstances = () => {
    for (let i = 0; i < TRAIL_COUNT; i++) {
      const idx = (trailHead - i + TRAIL_COUNT) % TRAIL_COUNT;
      const p = trailPoints[idx];
      const frac = 1 - i / TRAIL_COUNT;
      const scale = p.y < -5 ? 0 : frac * 0.78;
      dummy.position.copy(p);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      trailMesh.setMatrixAt(i, dummy.matrix);
    }
    trailMesh.instanceMatrix.needsUpdate = true;
  };

  const resetTrail = () => {
    for (let i = 0; i < TRAIL_COUNT; i++) {
      trailPoints[i].set(0, -10, 0);
    }
    syncTrailInstances();
  };

  const updateTrail = (pos: THREE.Vector3, active: boolean, dt: number) => {
    if (!active) {
      resetTrail();
      return;
    }
    sampleAccum += dt;
    if (sampleAccum >= 0.012) {
      sampleAccum = 0;
      trailHead = (trailHead + 1) % TRAIL_COUNT;
      trailPoints[trailHead].copy(pos);
      syncTrailInstances();
    }
  };

  const applySkin = (
    skin: BallSkin,
    aniso: number,
    customBall?: SurfaceBrandLayer | null,
  ) => {
    if (activeTex) activeTex.dispose();
    activeTex = createBallTexture(skin, aniso, customBall);
    mat.map = activeTex;
    mat.roughness = skin.roughness;
    mat.metalness = skin.metalness;
    mat.clearcoat = isSoftwareGl ? 0 : skin.clearcoat;
    mat.emissive.set(skin.emissive ?? '#000000');
    mat.emissiveIntensity = skin.emissiveIntensity ?? 0;
    mat.needsUpdate = true;
    trailMat.color.set(skin.trailColor);
  };

  applySkin(initialSkin, maxAnisotropy, initialCustomBall);
  resetTrail();

  return {
    mesh,
    shadowDisc,
    trailMesh,
    applySkin,
    updateTrail,
    resetTrail,
    dispose: () => {
      activeTex?.dispose();
      contactTex.dispose();
      geo.dispose();
      mat.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      trailGeo.dispose();
      trailMat.dispose();
    },
  };
}

/**
 * Builds a composite athletic VR opponent across the table (athletic jersey, contoured shoulders,
 * lower stance hips, sleek VR visor helmet that tracks the ball, and articulated paddle).
 */
export function buildOpponentRig(paddleSkin: PaddleSkin): OpponentRig {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const jerseyMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.76,
    metalness: 0.06,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.48,
    metalness: 0.25,
  });
  const shortsMat = new THREE.MeshStandardMaterial({
    color: 0x09090b,
    roughness: 0.85,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xd4d4d8,
    roughness: 0.34,
    metalness: 0.22,
  });
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0x09090b,
    roughness: 0.12,
    metalness: 0.88,
    clearcoat: 0.85,
  });
  const visorGlowMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });
  mats.push(jerseyMat, trimMat, shortsMat, headMat, visorMat, visorGlowMat);

  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 1.04, 0);
  group.add(torsoGroup);

  // Sculpted athletic chest & waist
  const torsoGeo = new THREE.CylinderGeometry(0.175, 0.125, 0.44, 18);
  torsoGeo.scale(1.18, 1, 0.62);
  geos.push(torsoGeo);
  const torsoMesh = new THREE.Mesh(torsoGeo, jerseyMat);
  torsoMesh.castShadow = true;
  torsoGroup.add(torsoMesh);

  // Athletic chest chevron stripe
  const stripeGeo = new THREE.BoxGeometry(0.32, 0.045, 0.215);
  geos.push(stripeGeo);
  const stripeMesh = new THREE.Mesh(stripeGeo, trimMat);
  stripeMesh.position.set(0, 0.08, 0.005);
  torsoGroup.add(stripeMesh);

  // Lower athletic stance (waist + upper legs so body never floats above table edge)
  const hipGeo = new THREE.CylinderGeometry(0.125, 0.145, 0.32, 14);
  hipGeo.scale(1.12, 1, 0.64);
  geos.push(hipGeo);
  const hipMesh = new THREE.Mesh(hipGeo, shortsMat);
  hipMesh.position.set(0, -0.36, 0);
  torsoGroup.add(hipMesh);

  // Tapered shoulders
  const shoulderGeo = new THREE.CapsuleGeometry(0.056, 0.32, 8, 14);
  shoulderGeo.rotateZ(Math.PI / 2);
  geos.push(shoulderGeo);
  const shoulderMesh = new THREE.Mesh(shoulderGeo, jerseyMat);
  shoulderMesh.position.set(0, 0.175, 0);
  torsoGroup.add(shoulderMesh);

  // Neck
  const collarGeo = new THREE.CylinderGeometry(0.058, 0.068, 0.08, 14);
  geos.push(collarGeo);
  const collarMesh = new THREE.Mesh(collarGeo, headMat);
  collarMesh.position.set(0, 0.255, 0);
  torsoGroup.add(collarMesh);

  // Head + VR Headset assembly
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.39, 0);
  torsoGroup.add(headGroup);

  const skullGeo = new THREE.SphereGeometry(0.104, 20, 16);
  skullGeo.scale(0.92, 1.06, 1.0);
  geos.push(skullGeo);
  const skullMesh = new THREE.Mesh(skullGeo, headMat);
  skullMesh.castShadow = true;
  headGroup.add(skullMesh);

  // Sleek curved VR headset visor (+Z faces player)
  const visorGeo = new THREE.BoxGeometry(0.172, 0.072, 0.082);
  geos.push(visorGeo);
  const visorMesh = new THREE.Mesh(visorGeo, visorMat);
  visorMesh.position.set(0, 0.008, 0.076);
  headGroup.add(visorMesh);

  const visorStripGeo = new THREE.BoxGeometry(0.138, 0.01, 0.01);
  geos.push(visorStripGeo);
  const visorStrip = new THREE.Mesh(visorStripGeo, visorGlowMat);
  visorStrip.position.set(0, 0.008, 0.118);
  headGroup.add(visorStrip);

  const strapGeo = new THREE.TorusGeometry(0.104, 0.012, 8, 22);
  strapGeo.rotateX(Math.PI / 2);
  geos.push(strapGeo);
  const strapMesh = new THREE.Mesh(strapGeo, visorMat);
  strapMesh.position.set(0, 0.012, 0);
  headGroup.add(strapMesh);

  // Opponent paddle anchor (positioned directly by AI kinematics in world space)
  const paddleAnchor = new THREE.Group();
  const paddleRig = buildPaddleRig(paddleSkin);
  paddleRig.group.rotation.y = Math.PI;
  paddleAnchor.add(paddleRig.group);

  return {
    group,
    headGroup,
    torsoGroup,
    paddleAnchor,
    paddleRig,
    dispose: () => {
      paddleRig.dispose();
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
