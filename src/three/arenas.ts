import * as THREE from 'three';
import {
  CustomStudioState,
  FLOOR_MATERIAL_PRESETS,
} from '../game/customStudio';
import { ArenaSkin } from '../game/skins';
import {
  buildInstancedAudienceSeating,
  createAnimatedOceanMaterial,
  createBenchSeatGeometry,
  createChampionshipBannerTexture,
  createCityWindowTexture,
  createClubMarqueeTexture,
  createCrowdCameraFlashes,
  createCurvedPalmFrondGeometry,
  createCurvedPalmTrunkGeometry,
  createDriftingMaplePetals,
  createExposedBrickMaps,
  createKyotoPagodaGroup,
  createRichSkyDomeTexture,
  createSailboatGroup,
  createSkylineBridgeGroup,
  createStadiumRibbonTexture,
  createStadiumSeatGeometry,
  createUmpireStationGroup,
  createVolumetricBeamMaterial,
  createZabutonCushionGeometry,
} from './arenaSceneCraft';
import { buildRealisticCrowd, CrowdMemberSpec } from './humans';
import { createCustomFloorTexture, createSponsorBannerTexture } from './textures';

export interface ArenaBuildResult {
  group: THREE.Group;
  update: (elapsed: number, cheerEnergy: number, ballPos: THREE.Vector3) => void;
  updateScoreboard: (playerScore: number, aiScore: number, playerSets: number, aiSets: number) => void;
  applyCustomFloorAndBranding: (studio: CustomStudioState) => void;
  dispose: () => void;
}

/**
 * Generates a rich painted sky dome tailored to each arena theme so outdoor & indoor
 * backdrops feature atmospheric horizons, twilight clouds, and depth.
 */
function buildSkyDome(
  arenaId: string,
  topColor: string,
  bottomColor: string,
  disposables: { geos: THREE.BufferGeometry[]; mats: THREE.Material[]; texs: THREE.Texture[] },
): THREE.Mesh {
  const tex = createRichSkyDomeTexture(arenaId, topColor, bottomColor);
  const geo = new THREE.SphereGeometry(56, 32, 20);
  const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false });
  disposables.geos.push(geo);
  disposables.mats.push(mat);
  disposables.texs.push(tex);
  return new THREE.Mesh(geo, mat);
}

/**
 * Creates a live diegetic stadium scoreboard screen texture mounted inside the 3D arena.
 */
function createDiegeticScoreboard(
  accentHex: string,
  disposables: { geos: THREE.BufferGeometry[]; mats: THREE.Material[]; texs: THREE.Texture[] },
) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  disposables.texs.push(tex);

  const draw = (pScore: number, aScore: number, pSets: number, aSets: number) => {
    ctx.fillStyle = '#09090b';
    ctx.fillRect(0, 0, 512, 192);
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 504, 184);

    ctx.fillStyle = '#a1a1aa';
    ctx.font = '700 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('RALLY CHAMPIONSHIP', 256, 36);

    ctx.fillStyle = '#f4f4f5';
    ctx.font = '700 24px sans-serif';
    ctx.fillText('YOU', 128, 74);
    ctx.fillText('RIVAL', 384, 74);

    ctx.fillStyle = accentHex;
    ctx.font = '800 72px monospace';
    ctx.fillText(String(pScore).padStart(2, '0'), 128, 152);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(String(aScore).padStart(2, '0'), 384, 152);

    ctx.fillStyle = '#71717a';
    ctx.font = '700 26px monospace';
    ctx.fillText(`${pSets} - ${aSets}`, 256, 134);
    ctx.font = '600 14px sans-serif';
    ctx.fillText('SETS', 256, 156);

    tex.needsUpdate = true;
  };

  draw(0, 0, 0, 0);

  const screenGeo = new THREE.PlaneGeometry(3.4, 1.25);
  const screenMat = new THREE.MeshBasicMaterial({ map: tex });
  const frameGeo = new THREE.BoxGeometry(3.6, 1.45, 0.16);
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.35, metalness: 0.7 });
  disposables.geos.push(screenGeo, frameGeo);
  disposables.mats.push(screenMat, frameMat);

  const boardGroup = new THREE.Group();
  const frame = new THREE.Mesh(frameGeo, frameMat);
  const screen = new THREE.Mesh(screenGeo, screenMat);
  screen.position.z = 0.085;
  boardGroup.add(frame, screen);

  return { boardGroup, draw };
}

/**
 * Builds one of the 5 distinct Three.js Championship Audience Arenas with grounded 3D seating,
 * procedural PBR architecture, custom shaders, and live atmospheric motion.
 */
export function buildArenaEnvironment(
  skin: ArenaSkin,
  maxAnisotropy: number,
  customStudio: CustomStudioState,
): ArenaBuildResult {
  const group = new THREE.Group();
  const disposables = {
    geos: [] as THREE.BufferGeometry[],
    mats: [] as THREE.Material[],
    texs: [] as THREE.Texture[],
  };

  // Atmospheric painted sky dome
  const skyDome = buildSkyDome(skin.id, skin.skyTop, skin.skyBottom, disposables);
  group.add(skyDome);

  // Ground / Custom Flooring surface (live-updatable via applyCustomFloorAndBranding)
  let activeFloorTex: THREE.CanvasTexture = createCustomFloorTexture(
    skin,
    customStudio.floor,
    maxAnisotropy,
  );
  const initialFloorPreset =
    FLOOR_MATERIAL_PRESETS.find((p) => p.id === customStudio.floor.materialPreset) ??
    FLOOR_MATERIAL_PRESETS[0];

  const floorSize = skin.outdoor ? 32 : 24;
  const floorGeo = new THREE.PlaneGeometry(floorSize, floorSize);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = new THREE.MeshStandardMaterial({
    map: activeFloorTex,
    color: 0xffffff,
    roughness:
      customStudio.floor.materialPreset === 'arena-default' && !customStudio.floor.useCustomColors
        ? skin.id === 'olympic-arena'
          ? 0.58
          : 0.72
        : customStudio.floor.roughness || initialFloorPreset.roughness,
    metalness: customStudio.floor.materialPreset === 'obsidian-carbon' ? 0.16 : 0.05,
  });
  disposables.geos.push(floorGeo);
  disposables.mats.push(floorMat);
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.receiveShadow = true;
  group.add(floor);

  // Live-updatable perimeter Sponsor Barrier Material (showcases 50 open brands across arenas)
  let activeSponsorTex: THREE.CanvasTexture = createSponsorBannerTexture(
    customStudio.sponsorBarriersBrandId,
    customStudio.sponsorBarriersText,
    skin.accentLightColor,
    maxAnisotropy,
  );
  const sponsorBarrierMat = new THREE.MeshStandardMaterial({
    map: activeSponsorTex,
    color: 0xffffff,
    roughness: 0.45,
    metalness: 0.12,
  });
  disposables.mats.push(sponsorBarrierMat);

  // Diegetic Scoreboard placed cleanly in the background vista
  const scoreboard = createDiegeticScoreboard(skin.accentLightColor, disposables);

  const crowdMembers: CrowdMemberSpec[] = [];
  let oceanTimeUniform: { value: number } | null = null;
  let oceanMesh: THREE.Mesh | null = null;
  let lanternGroup: THREE.Group | null = null;
  let updateCameraFlashes: ((elapsed: number, cheerEnergy: number) => void) | null = null;
  let updateMaplePetals: ((elapsed: number) => void) | null = null;
  let beaconMat: THREE.MeshBasicMaterial | null = null;
  const sailboats: { group: THREE.Group; baseX: number; baseY: number; baseZ: number; phase: number; speed: number }[] = [];

  // Deterministic pseudo-random helper
  const prand = (seed: number) => {
    const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };

  if (skin.id === 'olympic-arena') {
    // 1. GRAND CHAMPIONSHIP ARENA (Molded Stadium Seats + Upper Concourse + LED Ribbon + Volumetric Beams)
    const barrierMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.2 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.35, metalness: 0.3 });
    const standMat = new THREE.MeshStandardMaterial({ color: 0x1a2438, roughness: 0.82, metalness: 0.08 });
    const upperWallMat = new THREE.MeshStandardMaterial({ color: 0x0d1526, roughness: 0.75, metalness: 0.15 });
    const skyboxGlassMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.35,
      roughness: 0.2,
      metalness: 0.3,
    });
    const trussMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.3, metalness: 0.82 });
    const lightPanelMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const seatMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.54, metalness: 0.08 });
    const ribbonTex = createStadiumRibbonTexture(skin.accentLightColor, maxAnisotropy);
    const ribbonMat = new THREE.MeshBasicMaterial({ map: ribbonTex });
    const beamMat = createVolumetricBeamMaterial('#dbeafe', 0.085);
    disposables.texs.push(ribbonTex);
    disposables.mats.push(
      barrierMat,
      stripeMat,
      standMat,
      upperWallMat,
      skyboxGlassMat,
      trussMat,
      lightPanelMat,
      seatMat,
      ribbonMat,
      beamMat,
    );

    // Inner court mat surround
    const outerFloorGeo = new THREE.RingGeometry(5.6, 13.5, 4);
    outerFloorGeo.rotateX(-Math.PI / 2);
    outerFloorGeo.rotateY(Math.PI / 4);
    const outerFloorMat = new THREE.MeshStandardMaterial({ color: 0x172554, roughness: 0.7 });
    disposables.geos.push(outerFloorGeo);
    disposables.mats.push(outerFloorMat);
    const outerFloor = new THREE.Mesh(outerFloorGeo, outerFloorMat);
    outerFloor.position.y = 0.014;
    group.add(outerFloor);

    // Court perimeter sponsor boards
    const sideBarGeo = new THREE.BoxGeometry(0.12, 0.72, 9.2);
    const endBarGeo = new THREE.BoxGeometry(7.0, 0.72, 0.12);
    const sideTrimGeo = new THREE.BoxGeometry(0.14, 0.08, 9.2);
    const endTrimGeo = new THREE.BoxGeometry(7.0, 0.08, 0.14);
    disposables.geos.push(sideBarGeo, endBarGeo, sideTrimGeo, endTrimGeo);
    for (const sx of [-3.5, 3.5]) {
      const b = new THREE.Mesh(sideBarGeo, sponsorBarrierMat);
      b.position.set(sx, 0.36, 0);
      group.add(b);
      const t = new THREE.Mesh(sideTrimGeo, stripeMat);
      t.position.set(sx, 0.68, 0);
      group.add(t);
    }
    for (const sz of [-4.6, 4.6]) {
      const b = new THREE.Mesh(endBarGeo, sponsorBarrierMat);
      b.position.set(0, 0.36, sz);
      group.add(b);
      const t = new THREE.Mesh(endTrimGeo, stripeMat);
      t.position.set(0, 0.68, sz);
      group.add(t);
    }

    // Court-side official umpire station
    const umpireStation = createUmpireStationGroup(disposables);
    umpireStation.position.set(-2.35, 0, 0);
    umpireStation.rotation.y = Math.PI / 2;
    group.add(umpireStation);

    // Tiered stadium bleachers on back (-Z), left (-X), right (+X) with subtle aisle strips
    const aisleLightMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    disposables.mats.push(aisleLightMat);
    const aisleStripGeo = new THREE.BoxGeometry(0.32, 0.03, 0.12);
    disposables.geos.push(aisleStripGeo);

    for (let tier = 0; tier < 5; tier++) {
      const rise = 0.65 + tier * 0.58;
      const dist = 5.4 + tier * 0.92;
      const backStepGeo = new THREE.BoxGeometry(16.2, 0.56, 0.92);
      disposables.geos.push(backStepGeo);
      const backStep = new THREE.Mesh(backStepGeo, standMat);
      backStep.position.set(0, rise - 0.28, -dist);
      group.add(backStep);

      // Subtle glowing amber aisle step markers at x = ±3.8
      for (const ax of [-3.8, 3.8]) {
        const marker = new THREE.Mesh(aisleStripGeo, aisleLightMat);
        marker.position.set(ax, rise + 0.015, -dist + 0.42);
        group.add(marker);
      }

      // Populate back stadium crowd seated cleanly inside bucket seats (baseY = rise + 0.19)
      for (let c = -13; c <= 13; c++) {
        // Keep clean aisle corridor around x = ±3.8
        const cx = c * 0.54;
        if (Math.abs(Math.abs(cx) - 3.8) < 0.32) continue;
        const seed = tier * 50 + c + 100;
        if (prand(seed) > 0.12) {
          crowdMembers.push({
            baseX: cx + (prand(seed + 1) - 0.5) * 0.08,
            baseY: rise + 0.19,
            baseZ: -dist + (prand(seed + 2) - 0.5) * 0.08,
            rotY: 0,
            scale: 0.9 + prand(seed + 3) * 0.14,
            phase: prand(seed + 4) * Math.PI * 2,
            excitability: 0.75 + prand(seed + 5) * 0.55,
          });
        }
      }

      // Left & right bleachers
      const sideStepGeo = new THREE.BoxGeometry(0.92, 0.56, 11.4);
      disposables.geos.push(sideStepGeo);
      for (const side of [-1, 1]) {
        const xDist = 4.4 + tier * 0.92;
        const step = new THREE.Mesh(sideStepGeo, standMat);
        step.position.set(side * xDist, rise - 0.28, -0.4);
        group.add(step);

        for (let r = -8; r <= 7; r++) {
          const seed = (side > 0 ? 500 : 900) + tier * 40 + r;
          if (prand(seed) > 0.2) {
            crowdMembers.push({
              baseX: side * xDist,
              baseY: rise + 0.19,
              baseZ: r * 0.62,
              rotY: side > 0 ? -Math.PI / 2 : Math.PI / 2,
              scale: 0.9 + prand(seed + 3) * 0.14,
              phase: prand(seed + 4) * Math.PI * 2,
              excitability: 0.7 + prand(seed + 5) * 0.5,
            });
          }
        }
      }
    }

    // Grounded Instanced Molded Stadium Bucket Seats directly beneath every spectator!
    const stadiumSeatGeo = createStadiumSeatGeometry();
    disposables.geos.push(stadiumSeatGeo);
    const stadiumSeats = buildInstancedAudienceSeating(
      crowdMembers,
      stadiumSeatGeo,
      seatMat,
      ['#172554', '#1e293b', '#1e3a8a', '#0f172a'],
    );
    group.add(stadiumSeats);

    // Upper Concourse Arena Wall, Glowing LED Ribbon Board & VIP Skybox Windows
    const backUpperWallGeo = new THREE.BoxGeometry(19.5, 4.2, 0.35);
    const sideUpperWallGeo = new THREE.BoxGeometry(0.35, 4.2, 16.5);
    const backRibbonGeo = new THREE.PlaneGeometry(18.6, 0.72);
    const sideRibbonGeo = new THREE.PlaneGeometry(15.6, 0.72);
    const skyboxPaneGeo = new THREE.PlaneGeometry(2.1, 0.85);
    disposables.geos.push(backUpperWallGeo, sideUpperWallGeo, backRibbonGeo, sideRibbonGeo, skyboxPaneGeo);

    const backUpper = new THREE.Mesh(backUpperWallGeo, upperWallMat);
    backUpper.position.set(0, 5.1, -9.85);
    group.add(backUpper);

    const backRibbon = new THREE.Mesh(backRibbonGeo, ribbonMat);
    backRibbon.position.set(0, 3.85, -9.64);
    group.add(backRibbon);

    // Warm glowing VIP skybox suites with crisp architectural steel mullions & depth frames
    const mullionVGeo = new THREE.BoxGeometry(0.06, 0.92, 0.08);
    const mullionHGeo = new THREE.BoxGeometry(2.2, 0.06, 0.08);
    disposables.geos.push(mullionVGeo, mullionHGeo);
    for (let b = -3; b <= 3; b++) {
      const bx = b * 2.55;
      const pane = new THREE.Mesh(skyboxPaneGeo, skyboxGlassMat);
      pane.position.set(bx, 5.15, -9.64);
      group.add(pane);
      for (const mx of [-1.05, 0, 1.05]) {
        const mv = new THREE.Mesh(mullionVGeo, trussMat);
        mv.position.set(bx + mx, 5.15, -9.6);
        group.add(mv);
      }
      for (const my of [4.7, 5.6]) {
        const mh = new THREE.Mesh(mullionHGeo, trussMat);
        mh.position.set(bx, my, -9.6);
        group.add(mh);
      }
    }

    // Hanging Championship Pennant Banners along the upper stadium concourse (framed in camera sightline)
    const bannerSpecs: [string, string, number][] = [
      ['FINALS', '2026', -6.8],
      ['GRAND', 'SLAM', -4.6],
      ['PRO', 'TOUR', -2.5],
      ['WORLD', 'CUP', 2.5],
      ['MASTERS', '40+', 4.6],
      ['OPEN', 'SERIES', 6.8],
    ];
    const bannerGeo = new THREE.PlaneGeometry(0.92, 1.72);
    disposables.geos.push(bannerGeo);
    for (const [title, sub, bx] of bannerSpecs) {
      const bTex = createChampionshipBannerTexture(title, sub, skin.accentLightColor);
      const bMat = new THREE.MeshStandardMaterial({ map: bTex, roughness: 0.72, side: THREE.DoubleSide });
      disposables.texs.push(bTex);
      disposables.mats.push(bMat);
      const banner = new THREE.Mesh(bannerGeo, bMat);
      banner.position.set(bx, 4.95, -8.72);
      group.add(banner);
    }

    // Vaulted Stadium Roof Dome Canopy + Curved Steel Arch Ribs (eliminates dark empty ceiling void!)
    const roofDeckGeo = new THREE.CylinderGeometry(11.8, 11.8, 22, 24, 1, true, 0, Math.PI);
    roofDeckGeo.rotateZ(Math.PI / 2);
    roofDeckGeo.rotateY(Math.PI / 2);
    const roofDeckMat = new THREE.MeshStandardMaterial({
      color: 0x0b1222,
      roughness: 0.85,
      metalness: 0.25,
      side: THREE.BackSide,
    });
    const archRibGeo = new THREE.TorusGeometry(11.35, 0.14, 8, 28, Math.PI);
    const floodBankGeo = new THREE.BoxGeometry(1.5, 0.36, 0.18);
    disposables.geos.push(roofDeckGeo, archRibGeo, floodBankGeo);
    disposables.mats.push(roofDeckMat);

    const roofDeck = new THREE.Mesh(roofDeckGeo, roofDeckMat);
    roofDeck.position.set(0, 3.6, -1.6);
    group.add(roofDeck);

    for (const rz of [-8.4, -5.2, -2.0, 1.2, 4.4]) {
      const rib = new THREE.Mesh(archRibGeo, trussMat);
      rib.position.set(0, 3.55, rz);
      group.add(rib);
    }

    // Glowing overhead stadium floodlight banks along upper rim
    for (const fx of [-5.8, -2.2, 2.2, 5.8]) {
      const flood = new THREE.Mesh(floodBankGeo, lightPanelMat);
      flood.position.set(fx, 6.95, -9.2);
      flood.rotation.x = 0.35;
      group.add(flood);
    }

    for (const side of [-1, 1]) {
      const sideUpper = new THREE.Mesh(sideUpperWallGeo, upperWallMat);
      sideUpper.position.set(side * 8.95, 5.1, -1.6);
      group.add(sideUpper);

      const sideRibbon = new THREE.Mesh(sideRibbonGeo, ribbonMat);
      sideRibbon.position.set(side * 8.74, 3.85, -1.6);
      sideRibbon.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      group.add(sideRibbon);
    }

    // Overhead Aluminum Broadcast Lattice Trusses + Softbox Panels + Volumetric Spotlight Cones
    const trussGeo = new THREE.BoxGeometry(11.2, 0.22, 0.22);
    const crossStrutGeo = new THREE.BoxGeometry(0.14, 0.14, 5.0);
    const panelGeo = new THREE.PlaneGeometry(1.6, 0.55);
    panelGeo.rotateX(Math.PI / 2);
    const beamConeGeo = new THREE.ConeGeometry(2.25, 5.0, 20, 1, true);
    disposables.geos.push(trussGeo, crossStrutGeo, panelGeo, beamConeGeo);

    for (const lx of [-3.4, 3.4]) {
      const strut = new THREE.Mesh(crossStrutGeo, trussMat);
      strut.position.set(lx, 5.45, 0);
      group.add(strut);
    }

    for (const tz of [-2.4, 0, 2.4]) {
      const beam = new THREE.Mesh(trussGeo, trussMat);
      beam.position.set(0, 5.4, tz);
      group.add(beam);

      for (const lx of [-2.6, 0, 2.6]) {
        const panel = new THREE.Mesh(panelGeo, lightPanelMat);
        panel.position.set(lx, 5.26, tz);
        group.add(panel);
      }
    }

    // Subtle broadcast volumetric light cones aimed toward center court
    for (const [bx, bz] of [
      [-2.4, -1.8],
      [2.4, -1.8],
      [0, 0],
    ]) {
      const cone = new THREE.Mesh(beamConeGeo, beamMat);
      cone.position.set(bx, 2.85, bz);
      cone.rotation.z = bx * 0.08;
      cone.rotation.x = bz * 0.05;
      group.add(cone);
    }

    // Live Stadium Camera Flashes sparkling in the crowd!
    const flashes = createCrowdCameraFlashes(crowdMembers, disposables);
    group.add(flashes.mesh);
    updateCameraFlashes = flashes.update;

    // Mount stadium jumbotron scoreboard cleanly framed inside 1st-person view
    scoreboard.boardGroup.position.set(0, 3.25, -6.5);
    scoreboard.boardGroup.scale.setScalar(0.8);
    group.add(scoreboard.boardGroup);
  } else if (skin.id === 'kyoto-dojo') {
    // 2. KYOTO CEDAR PAVILION (Zabuton Cushions + Stone Lanterns + Reflection Pond + Drifting Maple Petals)
    const cedarMat = new THREE.MeshStandardMaterial({ color: 0x4a2c18, roughness: 0.62, metalness: 0.04 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.9, metalness: 0.04 });
    const zabutonMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86 });

    // Procedural Shoji paper + cedar kumiko lattice + subtle warm bamboo silhouette
    const shojiCanvas = document.createElement('canvas');
    shojiCanvas.width = 512;
    shojiCanvas.height = 256;
    const sCtx = shojiCanvas.getContext('2d')!;
    const paperGrad = sCtx.createLinearGradient(0, 0, 0, 256);
    paperGrad.addColorStop(0, '#fef9e7');
    paperGrad.addColorStop(1, '#fde68a');
    sCtx.fillStyle = paperGrad;
    sCtx.fillRect(0, 0, 512, 256);

    // Delicate soft bamboo silhouette behind translucent washi paper
    sCtx.strokeStyle = 'rgba(84, 62, 38, 0.14)';
    sCtx.lineWidth = 8;
    for (const bx of [110, 145, 365, 392]) {
      sCtx.beginPath();
      sCtx.moveTo(bx, 256);
      sCtx.quadraticCurveTo(bx + 12, 128, bx - 8, 0);
      sCtx.stroke();
    }
    sCtx.strokeStyle = '#4a2c18';
    sCtx.lineWidth = 6;
    for (let x = 0; x <= 512; x += 64) {
      sCtx.beginPath();
      sCtx.moveTo(x, 0);
      sCtx.lineTo(x, 256);
      sCtx.stroke();
    }
    for (let y = 0; y <= 256; y += 64) {
      sCtx.beginPath();
      sCtx.moveTo(0, y);
      sCtx.lineTo(512, y);
      sCtx.stroke();
    }
    const shojiTex = new THREE.CanvasTexture(shojiCanvas);
    shojiTex.wrapS = THREE.RepeatWrapping;
    shojiTex.wrapT = THREE.RepeatWrapping;
    shojiTex.repeat.set(3, 1);
    shojiTex.colorSpace = THREE.SRGBColorSpace;
    disposables.texs.push(shojiTex);

    const shojiMat = new THREE.MeshStandardMaterial({
      map: shojiTex,
      color: 0xffffff,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.18,
      roughness: 0.88,
    });
    const tatamiMat = new THREE.MeshStandardMaterial({ color: 0x7c8f56, roughness: 0.88 });
    const lanternMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfb923c,
      emissiveIntensity: 0.8,
      roughness: 0.5,
    });
    const pondMat = new THREE.MeshPhysicalMaterial({
      color: 0x164e63,
      roughness: 0.08,
      metalness: 0.15,
      clearcoat: 0.9,
      clearcoatRoughness: 0.06,
    });
    disposables.mats.push(cedarMat, stoneMat, zabutonMat, shojiMat, tatamiMat, lanternMat, pondMat);

    // Perimeter tatami viewing galleries
    const tatamiGeo = new THREE.BoxGeometry(1.75, 0.06, 9.8);
    disposables.geos.push(tatamiGeo);
    for (const sx of [-4.2, 4.2]) {
      const mat = new THREE.Mesh(tatamiGeo, tatamiMat);
      mat.position.set(sx, 0.03, 0);
      group.add(mat);
    }

    // Timber structural columns, upper lintels & roof rafters
    const pillarGeo = new THREE.BoxGeometry(0.28, 5.2, 0.28);
    const beamGeo = new THREE.BoxGeometry(11.4, 0.24, 0.24);
    const eaveGeo = new THREE.BoxGeometry(12.2, 0.16, 1.4);
    disposables.geos.push(pillarGeo, beamGeo, eaveGeo);

    for (const pz of [-5.2, -1.8, 1.8, 5.2]) {
      for (const px of [-5.2, 5.2]) {
        const pillar = new THREE.Mesh(pillarGeo, cedarMat);
        pillar.position.set(px, 2.6, pz);
        group.add(pillar);
      }
      const rafter = new THREE.Mesh(beamGeo, cedarMat);
      rafter.position.set(0, 4.9, pz);
      group.add(rafter);
    }
    const backEave = new THREE.Mesh(eaveGeo, cedarMat);
    backEave.position.set(0, 4.7, -5.6);
    backEave.rotation.x = 0.22;
    group.add(backEave);

    // Warm glowing kumiko shoji screens on left & right
    const shojiGeo = new THREE.PlaneGeometry(10.2, 3.8);
    disposables.geos.push(shojiGeo);
    for (const side of [-1, 1]) {
      const shoji = new THREE.Mesh(shojiGeo, shojiMat);
      shoji.position.set(side * 5.3, 2.2, 0);
      shoji.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      group.add(shoji);
    }

    // Back timber balustrade looking out onto tranquil reflection pond & autumn maple garden
    const railGeo = new THREE.BoxGeometry(10.6, 0.82, 0.16);
    disposables.geos.push(railGeo);
    const backRail = new THREE.Mesh(railGeo, cedarMat);
    backRail.position.set(0, 0.41, -5.2);
    group.add(backRail);

    // Courtyard reflection pond beyond veranda
    const pondGeo = new THREE.PlaneGeometry(18, 9);
    pondGeo.rotateX(-Math.PI / 2);
    disposables.geos.push(pondGeo);
    const pond = new THREE.Mesh(pondGeo, pondMat);
    pond.position.set(0, -0.04, -10.2);
    group.add(pond);

    // Sculpted Stone Garden Lanterns (Tōrō) flanking the courtyard view
    const toroPedGeo = new THREE.CylinderGeometry(0.14, 0.22, 0.72, 6);
    const toroCoreGeo = new THREE.BoxGeometry(0.24, 0.26, 0.24);
    const toroRoofGeo = new THREE.ConeGeometry(0.38, 0.24, 6);
    disposables.geos.push(toroPedGeo, toroCoreGeo, toroRoofGeo);
    for (const lx of [-3.6, 3.6]) {
      const toro = new THREE.Group();
      toro.position.set(lx, 0, -6.9);
      const ped = new THREE.Mesh(toroPedGeo, stoneMat);
      ped.position.y = 0.36;
      const core = new THREE.Mesh(toroCoreGeo, lanternMat);
      core.position.y = 0.85;
      const roof = new THREE.Mesh(toroRoofGeo, stoneMat);
      roof.position.y = 1.1;
      toro.add(ped, core, roof);
      group.add(toro);
    }

    // Composite multi-cluster autumn maple trees beyond veranda
    const trunkGeo = new THREE.CylinderGeometry(0.11, 0.2, 3.6, 8);
    const clusterGeo = new THREE.DodecahedronGeometry(0.78, 1);
    const mapleAmberMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.86 });
    const mapleCrimsonMat = new THREE.MeshStandardMaterial({ color: 0x881337, roughness: 0.86 });
    const mapleGoldMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.84 });
    disposables.geos.push(trunkGeo, clusterGeo);
    disposables.mats.push(mapleAmberMat, mapleCrimsonMat, mapleGoldMat);
    const foliageMats = [mapleAmberMat, mapleCrimsonMat, mapleGoldMat];

    for (let t = 0; t < 5; t++) {
      const tx = -7.6 + t * 3.8;
      const tz = -9.2 - (t % 2) * 2.1;
      const tree = new THREE.Group();
      tree.position.set(tx, 0, tz);

      const trunk = new THREE.Mesh(trunkGeo, cedarMat);
      trunk.position.set(0, 1.8, 0);
      trunk.rotation.z = (t % 2 === 0 ? 1 : -1) * 0.06;
      tree.add(trunk);

      const offsets: [number, number, number, number][] = [
        [0, 3.8, 0, 1.15],
        [-0.85, 3.3, 0.25, 0.9],
        [0.9, 3.4, -0.2, 0.92],
        [-0.3, 4.35, -0.3, 0.82],
        [0.45, 4.15, 0.4, 0.78],
      ];
      offsets.forEach(([ox, oy, oz, sc], idx) => {
        const c = new THREE.Mesh(clusterGeo, foliageMats[(t + idx) % foliageMats.length]);
        c.position.set(ox, oy, oz);
        c.scale.set(sc * 1.25, sc * 0.72, sc);
        tree.add(c);
      });
      group.add(tree);
    }

    // Coffered Cedar Pavilion Ceiling Deck overhead so interior feels cozy and complete
    const ceilingGeo = new THREE.PlaneGeometry(11.4, 11.4);
    ceilingGeo.rotateX(Math.PI / 2);
    const ceilingMat = new THREE.MeshStandardMaterial({ color: 0x352013, roughness: 0.85 });
    disposables.geos.push(ceilingGeo);
    disposables.mats.push(ceilingMat);
    const ceiling = new THREE.Mesh(ceilingGeo, ceilingMat);
    ceiling.position.set(0, 5.06, 0);
    group.add(ceiling);

    // Traditional 3-Tier Kyoto Pagoda rising clearly in the courtyard garden vista
    const pagoda = createKyotoPagodaGroup(disposables);
    pagoda.position.set(-4.6, 0.25, -13.0);
    pagoda.scale.setScalar(1.18);
    pagoda.rotation.y = 0.22;
    group.add(pagoda);

    // Graceful Arched Vermilion Taiko-bashi Garden Bridge over the reflection pond
    const vermilionMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.52 });
    const bridgeDeckMat = new THREE.MeshStandardMaterial({ color: 0x5c3822, roughness: 0.72 });
    const lilyMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.7 });
    const lotusMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.55 });
    disposables.mats.push(vermilionMat, bridgeDeckMat, lilyMat, lotusMat);

    const bridgeGroup = new THREE.Group();
    bridgeGroup.position.set(-2.4, 0, -10.8);
    bridgeGroup.rotation.y = 0.22;
    const plankGeo = new THREE.BoxGeometry(0.42, 0.08, 1.35);
    const railPostGeo = new THREE.BoxGeometry(0.08, 0.65, 0.08);
    disposables.geos.push(plankGeo, railPostGeo);
    for (let s = -5; s <= 5; s++) {
      const t = s / 5;
      const archY = 0.72 * (1 - t * t) + 0.06;
      const plank = new THREE.Mesh(plankGeo, bridgeDeckMat);
      plank.position.set(s * 0.44, archY, 0);
      plank.rotation.z = -t * 0.26;
      bridgeGroup.add(plank);
      if (Math.abs(s) === 5 || Math.abs(s) === 2 || s === 0) {
        for (const rz of [-0.62, 0.62]) {
          const post = new THREE.Mesh(railPostGeo, vermilionMat);
          post.position.set(s * 0.44, archY + 0.34, rz);
          bridgeGroup.add(post);
        }
      }
    }
    const bridgeArchCurveL = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.2, 0.68, -0.62),
      new THREE.Vector3(0, 1.4, -0.62),
      new THREE.Vector3(2.2, 0.68, -0.62),
    ]);
    const bridgeArchCurveR = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.2, 0.68, 0.62),
      new THREE.Vector3(0, 1.4, 0.62),
      new THREE.Vector3(2.2, 0.68, 0.62),
    ]);
    const railTubeL = new THREE.TubeGeometry(bridgeArchCurveL, 14, 0.045, 6, false);
    const railTubeR = new THREE.TubeGeometry(bridgeArchCurveR, 14, 0.045, 6, false);
    disposables.geos.push(railTubeL, railTubeR);
    bridgeGroup.add(new THREE.Mesh(railTubeL, vermilionMat), new THREE.Mesh(railTubeR, vermilionMat));
    group.add(bridgeGroup);

    // Floating emerald lily pads & lotus blossoms on reflection pond
    const lilyGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.02, 12);
    const lotusGeo = new THREE.DodecahedronGeometry(0.08, 0);
    disposables.geos.push(lilyGeo, lotusGeo);
    const lilyCoords: [number, number][] = [
      [-5.2, -8.2],
      [-4.4, -8.6],
      [1.8, -8.4],
      [2.6, -9.1],
      [4.5, -8.8],
      [-0.8, -7.8],
    ];
    for (let i = 0; i < lilyCoords.length; i++) {
      const [lx, lz] = lilyCoords[i];
      const pad = new THREE.Mesh(lilyGeo, lilyMat);
      pad.position.set(lx, -0.02, lz);
      group.add(pad);
      if (i % 2 === 0) {
        const bud = new THREE.Mesh(lotusGeo, lotusMat);
        bud.position.set(lx, 0.04, lz);
        group.add(bud);
      }
    }

    // Layered Misty Japanese Mountain Ridges & Distant Snow-Capped Mt. Fuji Silhouette
    const nearHillMat = new THREE.MeshStandardMaterial({ color: 0x3b2a26, roughness: 0.92 });
    const farMtnMat = new THREE.MeshStandardMaterial({ color: 0x4d3544, roughness: 0.94 });
    const snowCapMat = new THREE.MeshStandardMaterial({ color: 0xfde8d7, roughness: 0.78 });
    disposables.mats.push(nearHillMat, farMtnMat, snowCapMat);
    const hillGeo = new THREE.ConeGeometry(1, 1, 7);
    const fujiGeo = new THREE.ConeGeometry(14, 11.5, 16);
    const fujiCapGeo = new THREE.ConeGeometry(4.4, 3.6, 16);
    disposables.geos.push(hillGeo, fujiGeo, fujiCapGeo);

    const fuji = new THREE.Mesh(fujiGeo, farMtnMat);
    fuji.position.set(-1.4, 6.1, -32);
    group.add(fuji);
    const fujiCap = new THREE.Mesh(fujiCapGeo, snowCapMat);
    fujiCap.position.set(-1.4, 10.15, -32);
    group.add(fujiCap);

    const hills: [number, number, number, number, boolean][] = [
      [-18, -22, 11, 6.2, true],
      [-9, -25, 10, 5.8, false],
      [8, -26, 12, 6.6, false],
      [19, -22, 11, 7.0, true],
      [0, -28, 14, 5.2, false],
    ];
    for (const [hx, hz, hr, hh, isNear] of hills) {
      const m = new THREE.Mesh(hillGeo, isNear ? nearHillMat : farMtnMat);
      m.scale.set(hr, hh, hr * 0.7);
      m.position.set(hx, hh * 0.42 - 0.5, hz);
      group.add(m);
    }

    // Gently drifting autumn maple petals across courtyard
    const petals = createDriftingMaplePetals(36, disposables);
    group.add(petals.mesh);
    updateMaplePetals = petals.update;

    // Hanging silk lanterns with dark cedar end caps & cord
    lanternGroup = new THREE.Group();
    const lanternGeo = new THREE.SphereGeometry(0.2, 14, 10);
    lanternGeo.scale(1, 1.35, 1);
    const capGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.05, 12);
    const cordGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.9, 6);
    disposables.geos.push(lanternGeo, capGeo, cordGeo);
    for (const lx of [-3.4, 3.4]) {
      for (const lz of [-3.4, 0, 3.4]) {
        const lWrap = new THREE.Group();
        lWrap.position.set(lx, 3.8, lz);
        const body = new THREE.Mesh(lanternGeo, lanternMat);
        const topCap = new THREE.Mesh(capGeo, cedarMat);
        topCap.position.y = 0.27;
        const botCap = new THREE.Mesh(capGeo, cedarMat);
        botCap.position.y = -0.27;
        const cord = new THREE.Mesh(cordGeo, cedarMat);
        cord.position.y = 0.72;
        lWrap.add(body, topCap, botCap, cord);
        lanternGroup.add(lWrap);
      }
    }
    group.add(lanternGroup);

    // Grounded seated dojo gallery spectators on Zabuton cushions (baseY = 0.25 so feet rest flush on tatami!)
    for (let i = -7; i <= 7; i++) {
      for (const side of [-1, 1]) {
        const seed = 300 + i + (side > 0 ? 100 : 0);
        crowdMembers.push({
          baseX: side * 4.15,
          baseY: 0.25,
          baseZ: i * 0.64,
          rotY: side > 0 ? -Math.PI / 2 : Math.PI / 2,
          scale: 0.88 + prand(seed) * 0.13,
          phase: prand(seed + 1) * Math.PI * 2,
          excitability: 0.6 + prand(seed + 2) * 0.4,
        });
      }
    }
    for (let c = -6; c <= 6; c++) {
      const seed = 700 + c;
      crowdMembers.push({
        baseX: c * 0.72,
        baseY: 0.22,
        baseZ: -4.55,
        rotY: 0,
        scale: 0.9 + prand(seed) * 0.13,
        phase: prand(seed + 1) * Math.PI * 2,
        excitability: 0.65 + prand(seed + 2) * 0.4,
      });
    }

    const zabutonGeo = createZabutonCushionGeometry();
    disposables.geos.push(zabutonGeo);
    const cushions = buildInstancedAudienceSeating(
      crowdMembers,
      zabutonGeo,
      zabutonMat,
      ['#7c2d12', '#1e3a5f', '#78350f', '#3f3f46'],
    );
    group.add(cushions);

    // Scoreboard cleanly framed at eye-level backdrop height
    scoreboard.boardGroup.position.set(0, 2.45, -5.2);
    scoreboard.boardGroup.scale.setScalar(0.72);
    group.add(scoreboard.boardGroup);
  } else if (skin.id === 'rooftop-skyline') {
    // 3. SUNSET SKYLINE TERRACE (Teak Lounge Benches + Illuminated Skyscraper Windows + Festoon Cables)
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.35, metalness: 0.78 });
    const teakMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, metalness: 0.06 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.22,
      roughness: 0.12,
      metalness: 0.2,
      depthWrite: false,
    });
    const cityWinTex = createCityWindowTexture(maxAnisotropy);
    disposables.texs.push(cityWinTex);
    const towerMat = new THREE.MeshStandardMaterial({
      map: cityWinTex,
      emissiveMap: cityWinTex,
      emissive: new THREE.Color('#fde68a'),
      emissiveIntensity: 0.52,
      color: 0xffffff,
      roughness: 0.5,
      metalness: 0.35,
    });
    const litWinMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
    beaconMat = new THREE.MeshBasicMaterial({ color: 0xf87171 });
    const cableMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.8 });
    disposables.mats.push(steelMat, teakMat, glassMat, towerMat, litWinMat, beaconMat, cableMat);

    // Rooftop perimeter glass railing + stainless steel posts
    const glassSideGeo = new THREE.BoxGeometry(0.05, 1.05, 13.0);
    const glassEndGeo = new THREE.BoxGeometry(11.6, 1.05, 0.05);
    const topRailSideGeo = new THREE.BoxGeometry(0.1, 0.08, 13.0);
    const topRailEndGeo = new THREE.BoxGeometry(11.6, 0.08, 0.1);
    disposables.geos.push(glassSideGeo, glassEndGeo, topRailSideGeo, topRailEndGeo);

    for (const sx of [-5.8, 5.8]) {
      const g = new THREE.Mesh(glassSideGeo, glassMat);
      g.position.set(sx, 0.55, 0);
      group.add(g);
      const r = new THREE.Mesh(topRailSideGeo, steelMat);
      r.position.set(sx, 1.08, 0);
      group.add(r);
    }
    for (const sz of [-6.5, 6.5]) {
      const g = new THREE.Mesh(glassEndGeo, glassMat);
      g.position.set(0, 0.55, sz);
      group.add(g);
      const r = new THREE.Mesh(topRailEndGeo, steelMat);
      r.position.set(0, 1.08, sz);
      group.add(r);
    }

    // String light poles + catenary festoon cables + glowing warm twilight bulbs overhead
    const poleGeo = new THREE.CylinderGeometry(0.05, 0.06, 4.3, 10);
    const bulbGeo = new THREE.SphereGeometry(0.075, 8, 6);
    disposables.geos.push(poleGeo, bulbGeo);
    for (const px of [-5.5, 5.5]) {
      for (const pz of [-5.5, 0, 5.5]) {
        const pole = new THREE.Mesh(poleGeo, steelMat);
        pole.position.set(px, 2.15, pz);
        group.add(pole);
      }
    }
    for (let s = -2; s <= 2; s++) {
      const z = s * 2.4;
      const cablePts: THREE.Vector3[] = [];
      for (let b = -5; b <= 5; b++) {
        const x = b * 1.1;
        const sag = Math.cos((b / 5) * (Math.PI / 2)) * -0.42;
        cablePts.push(new THREE.Vector3(x, 4.24 + sag, z));
        if (Math.abs(b) <= 4) {
          const bulb = new THREE.Mesh(bulbGeo, litWinMat);
          bulb.position.set(x, 4.15 + sag, z);
          group.add(bulb);
        }
      }
      const cableGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cablePts), 16, 0.012, 5, false);
      disposables.geos.push(cableGeo);
      group.add(new THREE.Mesh(cableGeo, cableMat));
    }

    // Architectural Cedar Terrace Planter Boxes & Lush Boxwood Shrubs lining the glass perimeter
    const planterWoodMat = new THREE.MeshStandardMaterial({ color: 0x5c3822, roughness: 0.72 });
    const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.85 });
    const finGlowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    disposables.mats.push(planterWoodMat, hedgeMat, finGlowMat);
    const planterBoxGeo = new THREE.BoxGeometry(1.7, 0.54, 0.46);
    const hedgeGeo = new THREE.DodecahedronGeometry(0.38, 1);
    disposables.geos.push(planterBoxGeo, hedgeGeo);

    for (const px of [-4.2, -1.6, 1.6, 4.2]) {
      const box = new THREE.Mesh(planterBoxGeo, planterWoodMat);
      box.position.set(px, 0.27, -6.12);
      group.add(box);
      for (const ox of [-0.48, 0, 0.48]) {
        const shrub = new THREE.Mesh(hedgeGeo, hedgeMat);
        shrub.scale.set(1.05, 0.88, 0.78);
        shrub.position.set(px + ox, 0.68, -6.12);
        group.add(shrub);
      }
    }

    // Distant Illuminated Suspension Bridge framed cleanly through a central skyline bay vista
    const bridge = createSkylineBridgeGroup(disposables);
    bridge.position.set(-0.4, 0.95, -25.5);
    bridge.scale.setScalar(0.92);
    bridge.rotation.y = 0.08;
    group.add(bridge);

    // Illuminated Metropolitan Skyscraper Horizon with Art Deco setbacks, glowing fins, spires & beacons
    const towerGeo = new THREE.BoxGeometry(1, 1, 1);
    const spireGeo = new THREE.CylinderGeometry(0.05, 0.14, 2.8, 6);
    const beaconGeo = new THREE.SphereGeometry(0.18, 8, 6);
    const waterTankGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.85, 10);
    disposables.geos.push(towerGeo, spireGeo, beaconGeo, waterTankGeo);
    for (let i = 0; i < 36; i++) {
      const angle = (i / 36) * Math.PI * 2;
      const dist = 20 + prand(i * 13) * 15;
      const tx = Math.cos(angle) * dist;
      const tz = Math.sin(angle) * dist;
      // Preserve an open twilight bay corridor behind the court so the sunset sky & suspension bridge shine through
      if (tz < -8 && Math.abs(tx) < 7.8) continue;

      const w = 2.4 + prand(i * 17) * 3.8;
      const h = 11 + prand(i * 23) * 21;
      const d = 2.4 + prand(i * 29) * 3.4;
      const ty = h / 2 - 6.0;

      const tower = new THREE.Mesh(towerGeo, towerMat);
      tower.scale.set(w, h, d);
      tower.position.set(tx, ty, tz);
      group.add(tower);

      // Glowing penthouse parapet crown
      const band = new THREE.Mesh(towerGeo, litWinMat);
      band.scale.set(w * 0.92, 0.24, d * 0.92);
      band.position.set(tx, ty + h / 2 - 0.45, tz);
      group.add(band);

      if (i % 3 === 0) {
        // Tiered Art Deco upper setback crown + glowing spire
        const crownH = 3.2 + prand(i * 7) * 2.4;
        const crown = new THREE.Mesh(towerGeo, towerMat);
        crown.scale.set(w * 0.62, crownH, d * 0.62);
        crown.position.set(tx, ty + h / 2 + crownH / 2, tz);
        group.add(crown);

        const spire = new THREE.Mesh(spireGeo, steelMat);
        spire.position.set(tx, ty + h / 2 + crownH + 1.4, tz);
        group.add(spire);
        const beacon = new THREE.Mesh(beaconGeo, beaconMat);
        beacon.position.set(tx, ty + h / 2 + crownH + 2.85, tz);
        group.add(beacon);
      } else if (i % 3 === 1) {
        // Modern vertical luminous architectural edge fin
        const fin = new THREE.Mesh(towerGeo, i % 2 === 0 ? finGlowMat : litWinMat);
        fin.scale.set(0.18, h * 0.78, 0.18);
        fin.position.set(tx - w * 0.48, ty + h * 0.08, tz + d * 0.48);
        group.add(fin);
      } else {
        // Classic rooftop cedar water tower silhouette
        const tank = new THREE.Mesh(waterTankGeo, planterWoodMat);
        tank.position.set(tx + w * 0.2, ty + h / 2 + 0.55, tz);
        group.add(tank);
      }
    }

    // Rooftop lounge crowd seated cleanly on warm teak-and-steel benches (baseY = 0.21)
    for (let i = -7; i <= 7; i++) {
      for (const side of [-1, 1]) {
        const seed = 1100 + i + (side > 0 ? 50 : 0);
        if (prand(seed) > 0.2) {
          crowdMembers.push({
            baseX: side * 4.75 + (prand(seed + 1) - 0.5) * 0.14,
            baseY: 0.21,
            baseZ: i * 0.72,
            rotY: side > 0 ? -Math.PI / 2 : Math.PI / 2,
            scale: 0.94 + prand(seed + 2) * 0.14,
            phase: prand(seed + 3) * Math.PI * 2,
            excitability: 0.8 + prand(seed + 4) * 0.45,
          });
        }
      }
    }
    for (let c = -6; c <= 6; c++) {
      const seed = 1300 + c;
      crowdMembers.push({
        baseX: c * 0.76,
        baseY: 0.21,
        baseZ: -5.45,
        rotY: 0,
        scale: 0.95 + prand(seed) * 0.14,
        phase: prand(seed + 1) * Math.PI * 2,
        excitability: 0.85 + prand(seed + 2) * 0.45,
      });
    }

    const loungeBenchGeo = createBenchSeatGeometry();
    disposables.geos.push(loungeBenchGeo);
    const loungeBenches = buildInstancedAudienceSeating(
      crowdMembers,
      loungeBenchGeo,
      teakMat,
      ['#78350f', '#57534e', '#44403c'],
    );
    group.add(loungeBenches);

    scoreboard.boardGroup.position.set(0, 2.85, -6.2);
    scoreboard.boardGroup.scale.setScalar(0.8);
    group.add(scoreboard.boardGroup);
  } else if (skin.id === 'beach-pavilion') {
    // 4. COASTAL SURF PAVILION (Shader Ocean Waves + Curved 3D Palm Fronds + Resort Benches + Horizon Sun)
    const timberMat = new THREE.MeshStandardMaterial({ color: 0x8c6239, roughness: 0.76 });
    const whiteWashMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f4, roughness: 0.65 });
    const benchMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62 });
    const sandMat = new THREE.MeshStandardMaterial({ color: 0xe7c896, roughness: 0.92 });
    const { material: oceanMat, uTime: oceanTime } = createAnimatedOceanMaterial();
    oceanTimeUniform = oceanTime;
    const palmLeafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.62, side: THREE.DoubleSide });
    const sunDiscMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, fog: false });
    const surfboardMatA = new THREE.MeshPhysicalMaterial({ color: 0x0284c7, roughness: 0.26, clearcoat: 0.72 });
    const surfboardMatB = new THREE.MeshPhysicalMaterial({ color: 0xea580c, roughness: 0.26, clearcoat: 0.72 });
    disposables.mats.push(
      timberMat,
      whiteWashMat,
      benchMat,
      sandMat,
      oceanMat,
      palmLeafMat,
      sunDiscMat,
      surfboardMatA,
      surfboardMatB,
    );

    // Expansive animated shader ocean beyond the boardwalk deck
    const oceanGeo = new THREE.PlaneGeometry(130, 130, 1, 1);
    oceanGeo.rotateX(-Math.PI / 2);
    disposables.geos.push(oceanGeo);
    oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
    oceanMesh.position.set(0, -0.82, -22);
    group.add(oceanMesh);

    // Warm horizon sun disc reflecting across the sea
    const sunGeo = new THREE.CircleGeometry(3.4, 24);
    disposables.geos.push(sunGeo);
    const sunDisc = new THREE.Mesh(sunGeo, sunDiscMat);
    sunDisc.position.set(9.5, 9.5, -46);
    group.add(sunDisc);

    // Scenic Coastal Volcanic Headlands & Distant Tropical Islands framing the ocean vista
    const islandNearMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.88 });
    const islandFarMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.9 });
    const foamMat = new THREE.MeshBasicMaterial({ color: 0xf0f9ff, transparent: true, opacity: 0.65 });
    disposables.mats.push(islandNearMat, islandFarMat, foamMat);

    const headlandGeo = new THREE.ConeGeometry(1, 1, 9);
    disposables.geos.push(headlandGeo);
    const islands: [number, number, number, number, boolean][] = [
      [-21, -28, 12.5, 6.2, true],
      [-13, -32, 8.5, 4.4, true],
      [23, -30, 14.0, 6.8, true],
      [15, -35, 9.5, 4.2, false],
      [-1, -44, 15.0, 5.4, false],
    ];
    for (const [ix, iz, ir, ih, isNear] of islands) {
      const m = new THREE.Mesh(headlandGeo, isNear ? islandNearMat : islandFarMat);
      m.scale.set(ir, ih, ir * 0.72);
      m.position.set(ix, ih * 0.34 - 0.9, iz);
      group.add(m);
    }

    // Animated White Sailboats gliding gently across the shimmering turquoise bay
    const boatSpecs: [number, number, string, string, number][] = [
      [-8.5, -18.5, '#0284c7', '#ef4444', 0.28],
      [7.8, -22.5, '#f97316', '#0ea5e9', -0.22],
      [-1.2, -29.0, '#1e3a8a', '#facc15', 0.16],
    ];
    for (let b = 0; b < boatSpecs.length; b++) {
      const [bx, bz, hullCol, accentCol, speed] = boatSpecs[b];
      const boat = createSailboatGroup(hullCol, accentCol, disposables);
      boat.position.set(bx, -0.78, bz);
      boat.rotation.y = speed > 0 ? 0.15 : Math.PI - 0.15;
      group.add(boat);
      sailboats.push({ group: boat, baseX: bx, baseY: -0.78, baseZ: bz, phase: b * 2.1, speed });
    }

    // Shoreline white surf foam band + weathered timber pier pilings + beach cabana silhouette
    const foamGeo = new THREE.PlaneGeometry(58, 1.35);
    foamGeo.rotateX(-Math.PI / 2);
    const pilingGeo = new THREE.CylinderGeometry(0.14, 0.16, 1.7, 8);
    const cabanaBodyGeo = new THREE.BoxGeometry(2.6, 2.2, 2.2);
    const cabanaRoofGeo = new THREE.ConeGeometry(2.2, 1.15, 4);
    cabanaRoofGeo.rotateY(Math.PI / 4);
    const cabanaStripeMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.75 });
    disposables.geos.push(foamGeo, pilingGeo, cabanaBodyGeo, cabanaRoofGeo);
    disposables.mats.push(cabanaStripeMat);

    const foam = new THREE.Mesh(foamGeo, foamMat);
    foam.position.set(0, -0.4, -9.0);
    group.add(foam);

    for (const pz of [-9.4, -11.4, -13.4]) {
      for (const px of [9.8, 11.4]) {
        const piling = new THREE.Mesh(pilingGeo, timberMat);
        piling.position.set(px, -0.1, pz);
        group.add(piling);
      }
    }

    const cabana = new THREE.Group();
    cabana.position.set(-10.5, 0.68, -9.8);
    cabana.rotation.y = 0.32;
    const cBody = new THREE.Mesh(cabanaBodyGeo, whiteWashMat);
    const cRoof = new THREE.Mesh(cabanaRoofGeo, cabanaStripeMat);
    cRoof.position.y = 1.65;
    cabana.add(cBody, cRoof);
    group.add(cabana);

    // Coastal sand berm under deck
    const sandGeo = new THREE.PlaneGeometry(54, 26);
    sandGeo.rotateX(-Math.PI / 2);
    disposables.geos.push(sandGeo);
    const sand = new THREE.Mesh(sandGeo, sandMat);
    sand.position.set(0, -0.42, 4);
    group.add(sand);

    // Open-air timber pergola posts & overhead shade slats
    const postGeo = new THREE.CylinderGeometry(0.11, 0.13, 3.8, 12);
    const beamGeo = new THREE.BoxGeometry(10.6, 0.18, 0.2);
    const slatGeo = new THREE.BoxGeometry(10.2, 0.08, 0.12);
    disposables.geos.push(postGeo, beamGeo, slatGeo);

    for (const px of [-5.0, 5.0]) {
      for (const pz of [-5.4, -1.8, 1.8, 5.4]) {
        const post = new THREE.Mesh(postGeo, whiteWashMat);
        post.position.set(px, 1.9, pz);
        group.add(post);
      }
    }
    for (const pz of [-5.4, -1.8, 1.8, 5.4]) {
      const beam = new THREE.Mesh(beamGeo, timberMat);
      beam.position.set(0, 3.85, pz);
      group.add(beam);
    }
    for (let z = -5.0; z <= 5.0; z += 0.9) {
      const slat = new THREE.Mesh(slatGeo, timberMat);
      slat.position.set(0, 4.02, z);
      group.add(slat);
    }

    // Coastal wooden balustrade & sleek propped surfboards
    const railGeo = new THREE.BoxGeometry(10.2, 0.1, 0.12);
    const boardGeo = new THREE.CapsuleGeometry(0.24, 1.5, 6, 12);
    boardGeo.scale(0.68, 1.0, 0.11);
    disposables.geos.push(railGeo, boardGeo);
    const backRail = new THREE.Mesh(railGeo, whiteWashMat);
    backRail.position.set(0, 0.95, -5.4);
    group.add(backRail);

    const surfL = new THREE.Mesh(boardGeo, surfboardMatA);
    surfL.position.set(-4.72, 1.0, -5.16);
    surfL.rotation.set(-0.16, 0.28, 0.07);
    const surfR = new THREE.Mesh(boardGeo, surfboardMatB);
    surfR.position.set(4.72, 1.0, -5.16);
    surfR.rotation.set(-0.16, -0.28, -0.07);
    group.add(surfL, surfR);

    // Composite Palm Trees with continuous smoothly curved trunks + sculpted 3D arched fronds!
    const curvedTrunkRightGeo = createCurvedPalmTrunkGeometry(1);
    const curvedTrunkLeftGeo = createCurvedPalmTrunkGeometry(-1);
    const curvedFrondGeo = createCurvedPalmFrondGeometry();
    disposables.geos.push(curvedTrunkRightGeo, curvedTrunkLeftGeo, curvedFrondGeo);
    const palmCoords: [number, number][] = [
      [-7.2, -7.2],
      [7.4, -7.0],
      [-9.5, -2.5],
      [9.2, -3.0],
    ];
    for (let p = 0; p < palmCoords.length; p++) {
      const [px, pz] = palmCoords[p];
      const palm = new THREE.Group();
      palm.position.set(px, -0.45, pz);
      const leanDir = p % 2 === 0 ? 1 : -1;
      const trunkMesh = new THREE.Mesh(
        leanDir > 0 ? curvedTrunkRightGeo : curvedTrunkLeftGeo,
        timberMat,
      );
      palm.add(trunkMesh);

      const crownX = 0.72 * leanDir;
      for (let f = 0; f < 9; f++) {
        const ang = (f / 9) * Math.PI * 2 + p * 0.4;
        const frond = new THREE.Mesh(curvedFrondGeo, palmLeafMat);
        frond.position.set(crownX, 5.42, 0);
        frond.rotation.set(0.12, ang, -0.18);
        palm.add(frond);
      }
      group.add(palm);
    }

    // Summer boardwalk crowd seated cleanly on resort deck benches (baseY = 0.21)
    for (let i = -6; i <= 6; i++) {
      for (const side of [-1, 1]) {
        const seed = 1600 + i + (side > 0 ? 40 : 0);
        if (prand(seed) > 0.18) {
          crowdMembers.push({
            baseX: side * 4.25,
            baseY: 0.21,
            baseZ: i * 0.74,
            rotY: side > 0 ? -Math.PI / 2 : Math.PI / 2,
            scale: 0.93 + prand(seed + 1) * 0.15,
            phase: prand(seed + 2) * Math.PI * 2,
            excitability: 0.85 + prand(seed + 3) * 0.5,
          });
        }
      }
    }
    for (let c = -5; c <= 5; c++) {
      const seed = 1800 + c;
      crowdMembers.push({
        baseX: c * 0.82,
        baseY: 0.21,
        baseZ: -4.75,
        rotY: 0,
        scale: 0.94 + prand(seed) * 0.14,
        phase: prand(seed + 1) * Math.PI * 2,
        excitability: 0.9 + prand(seed + 2) * 0.4,
      });
    }

    const beachBenchGeo = createBenchSeatGeometry();
    disposables.geos.push(beachBenchGeo);
    const beachBenches = buildInstancedAudienceSeating(
      crowdMembers,
      beachBenchGeo,
      benchMat,
      ['#f5f5f4', '#e7e5e4', '#bae6fd'],
    );
    group.add(beachBenches);

    scoreboard.boardGroup.position.set(0, 2.95, -5.4);
    scoreboard.boardGroup.scale.setScalar(0.78);
    group.add(scoreboard.boardGroup);
  } else {
    // 5. BERLIN BRICK CLUB (Procedural Brick Masonry + Volumetric Pendant Cones + Steel Risers + Loft Windows)
    const brickMaps = createExposedBrickMaps(maxAnisotropy);
    disposables.texs.push(brickMaps.albedo, brickMaps.bump);
    const brickMat = new THREE.MeshStandardMaterial({
      map: brickMaps.albedo,
      bumpMap: brickMaps.bump,
      bumpScale: 0.045,
      color: 0xffffff,
      roughness: 0.86,
      metalness: 0.04,
    });
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.82, metalness: 0.12 });
    const ductMat = new THREE.MeshStandardMaterial({ color: 0x52525b, roughness: 0.34, metalness: 0.78 });
    const shadeMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.32, metalness: 0.78 });
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
    const neonBarMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
    const loftWinMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.48,
      roughness: 0.25,
    });
    const benchMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.68, metalness: 0.2 });
    const pendantBeamMat = createVolumetricBeamMaterial('#fef3c7', 0.13);
    disposables.mats.push(
      brickMat,
      concreteMat,
      ductMat,
      shadeMat,
      bulbMat,
      neonBarMat,
      loftWinMat,
      benchMat,
      pendantBeamMat,
    );

    // Enclosing textured brick walls, concrete pilasters, arched loft windows & overhead ventilation ducts
    const backWallGeo = new THREE.BoxGeometry(13.5, 5.4, 0.4);
    const sideWallGeo = new THREE.BoxGeometry(0.4, 5.4, 13.5);
    const pilasterGeo = new THREE.BoxGeometry(0.55, 5.4, 0.55);
    const loftWinGeo = new THREE.PlaneGeometry(1.5, 1.8);
    const ductGeo = new THREE.CylinderGeometry(0.24, 0.24, 12.6, 12);
    ductGeo.rotateZ(Math.PI / 2);
    disposables.geos.push(backWallGeo, sideWallGeo, pilasterGeo, loftWinGeo, ductGeo);

    const backWall = new THREE.Mesh(backWallGeo, brickMat);
    backWall.position.set(0, 2.7, -6.2);
    group.add(backWall);

    // Moody backlit industrial steel-mullion factory windows along far brick wall
    const winFrameVGeo = new THREE.BoxGeometry(0.055, 1.88, 0.08);
    const winFrameHGeo = new THREE.BoxGeometry(1.58, 0.055, 0.08);
    disposables.geos.push(winFrameVGeo, winFrameHGeo);
    for (const wx of [-4.1, 4.1]) {
      const win = new THREE.Mesh(loftWinGeo, loftWinMat);
      win.position.set(wx, 3.2, -5.96);
      group.add(win);
      for (const mx of [-0.75, -0.25, 0.25, 0.75]) {
        const mv = new THREE.Mesh(winFrameVGeo, shadeMat);
        mv.position.set(wx + mx, 3.2, -5.92);
        group.add(mv);
      }
      for (const my of [-0.9, -0.3, 0.3, 0.9]) {
        const mh = new THREE.Mesh(winFrameHGeo, shadeMat);
        mh.position.set(wx, 3.2 + my, -5.92);
        group.add(mh);
      }
    }

    // Full Exposed Industrial Loft Ceiling Deck + Steel I-Beam Rafters + Warm Timber Acoustic Slats
    const clubCeilingGeo = new THREE.PlaneGeometry(13.6, 13.6);
    clubCeilingGeo.rotateX(Math.PI / 2);
    const iBeamGeo = new THREE.BoxGeometry(12.4, 0.24, 0.16);
    const slatWoodMat = new THREE.MeshStandardMaterial({ color: 0x4a2f1d, roughness: 0.78 });
    const ceilingDarkMat = new THREE.MeshStandardMaterial({ color: 0x121216, roughness: 0.92 });
    const ceilingSlatGeo = new THREE.BoxGeometry(0.18, 0.06, 12.2);
    disposables.geos.push(clubCeilingGeo, iBeamGeo, ceilingSlatGeo);
    disposables.mats.push(slatWoodMat, ceilingDarkMat);

    const clubCeiling = new THREE.Mesh(clubCeilingGeo, ceilingDarkMat);
    clubCeiling.position.set(0, 5.28, 0);
    group.add(clubCeiling);

    for (const bz of [-4.8, -2.4, 0, 2.4, 4.8]) {
      const ib = new THREE.Mesh(iBeamGeo, shadeMat);
      ib.position.set(0, 5.1, bz);
      group.add(ib);
    }
    for (let sx = -4.8; sx <= 4.8; sx += 0.8) {
      const slat = new THREE.Mesh(ceilingSlatGeo, slatWoodMat);
      slat.position.set(sx, 5.22, 0);
      group.add(slat);
    }

    // Glowing Berlin Table Tennis Club Neon Marquee Sign + Vintage Side-Wall Posters
    const marqueeTex = createClubMarqueeTexture('BERLIN CLUB 40+', 'UNDERGROUND CHAMPIONSHIP', '#22d3ee');
    const marqueeMat = new THREE.MeshBasicMaterial({ map: marqueeTex });
    const marqueeGeo = new THREE.PlaneGeometry(3.4, 1.02);
    const posterTexA = createChampionshipBannerTexture('BERLIN', 'OPEN', '#ef4444');
    const posterTexB = createChampionshipBannerTexture('SPIN', 'NIGHTS', '#f59e0b');
    const posterMatA = new THREE.MeshStandardMaterial({ map: posterTexA, roughness: 0.65 });
    const posterMatB = new THREE.MeshStandardMaterial({ map: posterTexB, roughness: 0.65 });
    const posterGeo = new THREE.PlaneGeometry(0.95, 1.65);
    disposables.texs.push(marqueeTex, posterTexA, posterTexB);
    disposables.mats.push(marqueeMat, posterMatA, posterMatB);
    disposables.geos.push(marqueeGeo, posterGeo);

    const marquee = new THREE.Mesh(marqueeGeo, marqueeMat);
    marquee.position.set(0, 4.28, -5.94);
    group.add(marquee);

    for (const side of [-1, 1]) {
      const sw = new THREE.Mesh(sideWallGeo, brickMat);
      sw.position.set(side * 6.0, 2.7, 0);
      group.add(sw);
      for (const pz of [-4.2, 0, 4.2]) {
        const pil = new THREE.Mesh(pilasterGeo, concreteMat);
        pil.position.set(side * 6.0 * 0.95, 2.7, pz);
        group.add(pil);
      }
      // Framed vintage club posters between concrete pilasters
      const p1 = new THREE.Mesh(posterGeo, side < 0 ? posterMatA : posterMatB);
      p1.position.set(side * 5.76, 2.9, -2.1);
      p1.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      group.add(p1);
      const p2 = new THREE.Mesh(posterGeo, side < 0 ? posterMatB : posterMatA);
      p2.position.set(side * 5.76, 2.9, 2.1);
      p2.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      group.add(p2);
    }

    // Overhead galvanized HVAC ventilation duct
    const duct = new THREE.Mesh(ductGeo, ductMat);
    duct.position.set(0, 4.82, -4.4);
    group.add(duct);

    // Crisp club neon bar beneath marquee
    const neonGeo = new THREE.BoxGeometry(4.4, 0.06, 0.06);
    disposables.geos.push(neonGeo);
    const neonTube = new THREE.Mesh(neonGeo, neonBarMat);
    neonTube.position.set(0, 3.66, -5.92);
    group.add(neonTube);

    // Industrial hanging enamel pendant lamps + focused volumetric light cones onto table
    const cordGeo = new THREE.CylinderGeometry(0.012, 0.012, 1.8, 8);
    const shadeGeo = new THREE.ConeGeometry(0.32, 0.22, 18, 1, true);
    const bulbGeo = new THREE.SphereGeometry(0.075, 10, 8);
    const coneGeo = new THREE.ConeGeometry(1.55, 2.8, 20, 1, true);
    disposables.geos.push(cordGeo, shadeGeo, bulbGeo, coneGeo);

    for (const lx of [-1.05, 1.05]) {
      const cord = new THREE.Mesh(cordGeo, shadeMat);
      cord.position.set(lx, 4.38, -0.15);
      group.add(cord);

      const shade = new THREE.Mesh(shadeGeo, shadeMat);
      shade.position.set(lx, 3.45, -0.15);
      group.add(shade);

      const bulb = new THREE.Mesh(bulbGeo, bulbMat);
      bulb.position.set(lx, 3.36, -0.15);
      group.add(bulb);

      const cone = new THREE.Mesh(coneGeo, pendantBeamMat);
      cone.position.set(lx, 1.95, -0.15);
      group.add(cone);
    }

    // Raised concrete second-row riser steps along back, left & right so 2nd row stands solidly!
    const backRiserGeo = new THREE.BoxGeometry(10.8, 0.34, 0.95);
    const sideRiserGeo = new THREE.BoxGeometry(0.95, 0.34, 10.6);
    disposables.geos.push(backRiserGeo, sideRiserGeo);
    const backRiser = new THREE.Mesh(backRiserGeo, concreteMat);
    backRiser.position.set(0, 0.17, -5.12);
    group.add(backRiser);
    for (const side of [-1, 1]) {
      const sr = new THREE.Mesh(sideRiserGeo, concreteMat);
      sr.position.set(side * 4.52, 0.17, 0);
      group.add(sr);
    }

    // Tight ringside street-tournament spectators seated cleanly on industrial club benches (2 rows)
    for (let row = 0; row < 2; row++) {
      const rowY = row === 0 ? 0.21 : 0.55;
      for (let i = -7; i <= 7; i++) {
        for (const side of [-1, 1]) {
          const seed = 2100 + row * 80 + i + (side > 0 ? 40 : 0);
          crowdMembers.push({
            baseX: side * (3.78 + row * 0.72),
            baseY: rowY,
            baseZ: i * 0.62 + row * 0.18,
            rotY: side > 0 ? -Math.PI / 2 : Math.PI / 2,
            scale: 0.94 + prand(seed + 1) * 0.13,
            phase: prand(seed + 2) * Math.PI * 2,
            excitability: 0.9 + prand(seed + 3) * 0.5,
          });
        }
      }
      for (let c = -6; c <= 6; c++) {
        const seed = 2500 + row * 50 + c;
        crowdMembers.push({
          baseX: c * 0.68 + row * 0.16,
          baseY: rowY,
          baseZ: -(4.38 + row * 0.72),
          rotY: 0,
          scale: 0.94 + prand(seed) * 0.13,
          phase: prand(seed + 1) * Math.PI * 2,
          excitability: 0.95 + prand(seed + 2) * 0.45,
        });
      }
    }

    const clubBenchGeo = createBenchSeatGeometry();
    disposables.geos.push(clubBenchGeo);
    const clubBenches = buildInstancedAudienceSeating(
      crowdMembers,
      clubBenchGeo,
      benchMat,
      ['#27272a', '#3f3f46', '#451a14'],
    );
    group.add(clubBenches);

    scoreboard.boardGroup.position.set(0, 2.78, -5.88);
    scoreboard.boardGroup.scale.setScalar(0.84);
    group.add(scoreboard.boardGroup);
  }

  // Clean court-side sponsor fascia strip on non-stadium arenas so 50 Open Brands shine everywhere
  if (skin.id !== 'olympic-arena') {
    const fasciaGeo = new THREE.BoxGeometry(5.2, 0.44, 0.08);
    disposables.geos.push(fasciaGeo);
    const backFascia = new THREE.Mesh(fasciaGeo, sponsorBarrierMat);
    backFascia.position.set(0, 0.24, -4.05);
    group.add(backFascia);
  }

  const updateCrowd = buildRealisticCrowd(crowdMembers, skin.crowdPalette, group, disposables);

  const applyCustomFloorAndBranding = (nextStudio: CustomStudioState) => {
    const nextFloorTex = createCustomFloorTexture(skin, nextStudio.floor, maxAnisotropy);
    activeFloorTex.dispose();
    activeFloorTex = nextFloorTex;
    floorMat.map = activeFloorTex;
    floorMat.roughness =
      nextStudio.floor.materialPreset === 'arena-default' && !nextStudio.floor.useCustomColors
        ? skin.id === 'olympic-arena'
          ? 0.58
          : 0.72
        : nextStudio.floor.roughness;
    floorMat.metalness = nextStudio.floor.materialPreset === 'obsidian-carbon' ? 0.16 : 0.05;
    floorMat.needsUpdate = true;

    const nextSponsorTex = createSponsorBannerTexture(
      nextStudio.sponsorBarriersBrandId,
      nextStudio.sponsorBarriersText,
      skin.accentLightColor,
      maxAnisotropy,
    );
    activeSponsorTex.dispose();
    activeSponsorTex = nextSponsorTex;
    sponsorBarrierMat.map = activeSponsorTex;
    sponsorBarrierMat.needsUpdate = true;
  };

  const update = (elapsed: number, cheerEnergy: number, ballPos: THREE.Vector3) => {
    updateCrowd(elapsed, cheerEnergy, ballPos);
    if (oceanTimeUniform) {
      oceanTimeUniform.value = elapsed;
    }
    if (oceanMesh) {
      oceanMesh.position.y = -0.82 + Math.sin(elapsed * 1.1) * 0.04;
    }
    if (lanternGroup) {
      lanternGroup.children.forEach((child, idx) => {
        child.rotation.z = Math.sin(elapsed * 1.2 + idx) * 0.04;
      });
    }
    if (updateCameraFlashes) {
      updateCameraFlashes(elapsed, cheerEnergy);
    }
    if (updateMaplePetals) {
      updateMaplePetals(elapsed);
    }
    if (beaconMat) {
      const pulse = Math.sin(elapsed * 3.2) > 0.15 ? 1 : 0.25;
      beaconMat.color.setRGB(pulse * 0.98, pulse * 0.22, pulse * 0.22);
    }
    if (sailboats.length > 0) {
      for (const b of sailboats) {
        b.group.position.x = b.baseX + Math.sin(elapsed * 0.18 * b.speed + b.phase) * 3.2;
        b.group.position.y = b.baseY + Math.sin(elapsed * 1.4 + b.phase) * 0.08;
        b.group.rotation.z = Math.sin(elapsed * 1.1 + b.phase) * 0.045;
      }
    }
  };

  return {
    group,
    update,
    updateScoreboard: scoreboard.draw,
    applyCustomFloorAndBranding,
    dispose: () => {
      activeFloorTex.dispose();
      activeSponsorTex.dispose();
      disposables.geos.forEach((g) => g.dispose());
      disposables.mats.forEach((m) => m.dispose());
      disposables.texs.forEach((t) => t.dispose());
    },
  };
}
