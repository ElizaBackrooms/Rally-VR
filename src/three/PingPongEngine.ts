import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PingPongSoundEngine } from '../audio/soundEngine';
import { CustomStudioState } from '../game/customStudio';
import {
  applyPaddleStrike,
  BallPhysicsState,
  createInitialBallState,
  launchServe,
  PaddleKinematicState,
  predictBallAtZ,
  stepBallPhysics,
  TABLE_CONSTANTS,
} from '../game/physics';
import {
  awardPoint,
  createMatchState,
  DifficultyLevel,
  GameMode,
  getDifficultyConfig,
  MatchState,
  resolveFaultWinner,
} from '../game/rules';
import {
  getArenaSkin,
  getBallSkin,
  getPaddleSkin,
  getTableSkin,
  SkinSelection,
} from '../game/skins';
import { ArenaBuildResult, buildArenaEnvironment } from './arenas';
import { buildRealisticOpponentRig, RealisticOpponentRig } from './humans';
import {
  BallRig,
  buildBallRig,
  buildPaddleRig,
  buildPingPongTable,
  PaddleRig,
  TableRig,
} from './models';

export type AppPhase = 'title' | 'playing' | 'paused' | 'gameover';
export type LockerFocus = 'none' | 'table' | 'ball' | 'paddle' | 'arena' | 'floor';

export interface HudSnapshot {
  phase: AppPhase;
  match: MatchState;
  rallyPhase: 'serve_wait' | 'rally' | 'point_pause';
  lastShotSpeedKmh: number;
  lastShotSpinRpm: number;
  spinLabel: string;
  vrSupported: boolean;
  vrActive: boolean;
  leftHanded: boolean;
  vrComfortFov: boolean;
  calloutText: string;
  calloutSeq: number;
}

interface ParticleSlot {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class PingPongEngine {
  private container: HTMLElement;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private cameraRig: THREE.Group;
  private maxAnisotropy: number;

  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private accentPointLight: THREE.PointLight;

  private tableRig: TableRig;
  private ballRig: BallRig;
  private playerPaddleRig: PaddleRig;
  private opponentRig: RealisticOpponentRig;
  private arenaBuild: ArenaBuildResult;

  private sound = new PingPongSoundEngine();
  private skins: SkinSelection;
  private customStudio: CustomStudioState;
  private phase: AppPhase = 'title';
  private lockerFocus: LockerFocus = 'none';

  private match: MatchState = createMatchState('match', 5, 2);
  private ball: BallPhysicsState = createInitialBallState();
  private rallyPhase: 'serve_wait' | 'rally' | 'point_pause' = 'serve_wait';
  private phaseTimer = 0;

  // First-person player state & controls
  private pointerNdc = { x: 0.16, y: -0.08 };
  private keysPressed = new Set<string>();
  private playerFootX = 0;
  private playerFootZ = 0;
  private leftHanded = false;
  private vrComfortFov = false;

  // Swing animation & kinematics
  private swingTimer = 0;
  private swingIntent: 'normal' | 'topspin' | 'slice' = 'normal';
  private playerPaddleKin: PaddleKinematicState;
  private aiPaddleKin: PaddleKinematicState;
  private aiTargetPos = new THREE.Vector3(0, TABLE_CONSTANTS.HEIGHT + 0.16, -(TABLE_CONSTANTS.HALF_LENGTH + 0.25));
  private aiSwingTimer = 0;
  private aiReactionTimer = 0;
  private aiErrorOffsetX = 0;

  // Juice: hitstop, camera trauma, crowd cheer, pooled impact particles
  private hitstopTimer = 0;
  private cameraTrauma = 0;
  private cheerEnergy = 0;
  private lastShotSpeedKmh = 0;
  private lastShotSpinRpm = 0;
  private spinLabel = 'FLAT';
  private calloutText = 'YOUR SERVE';
  private calloutSeq = 0;

  private particleMesh: THREE.InstancedMesh;
  private particles: ParticleSlot[] = [];
  private readonly PARTICLE_COUNT = 36;

  // WebXR state
  private vrSupported = false;
  private vrActive = false;
  private xrController: THREE.Group | null = null;

  // Frame loop management
  private disposed = false;
  private frameId = 0;
  private lastTimestamp = 0;
  private elapsed = 0;
  private hudEmitAccum = 0;
  private onHudUpdate: (snap: HudSnapshot) => void;

  // Pre-allocated scratch math objects (zero GC in tick loop)
  private readonly _v1 = new THREE.Vector3();
  private readonly _v2 = new THREE.Vector3();
  private readonly _camTargetPos = new THREE.Vector3();
  private readonly _camTargetLook = new THREE.Vector3();
  private readonly _currentLook = new THREE.Vector3(0, 0.85, -0.2);
  private readonly _dummy = new THREE.Object3D();

  // Bound event listeners
  private resizeObserver: ResizeObserver;
  private handlePointerMoveBound: (e: PointerEvent) => void;
  private handlePointerDownBound: (e: PointerEvent) => void;
  private handleContextMenuBound: (e: MouseEvent) => void;
  private handleKeyDownBound: (e: KeyboardEvent) => void;
  private handleKeyUpBound: (e: KeyboardEvent) => void;
  private handleBlurBound: () => void;
  private handleContextLostBound: (e: Event) => void;

  constructor(
    container: HTMLElement,
    initialSkins: SkinSelection,
    initialCustomStudio: CustomStudioState,
    onHudUpdate: (snap: HudSnapshot) => void,
  ) {
    this.container = container;
    this.skins = { ...initialSkins };
    this.customStudio = initialCustomStudio;
    this.onHudUpdate = onHudUpdate;
    this.isSoftwareGl = detectSoftwareGl();

    // Renderer setup (Three.js r160+ PBR & Software WebGL Guard)
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.xr.enabled = true;

    const width = Math.max(320, container.clientWidth || window.innerWidth);
    const height = Math.max(240, container.clientHeight || window.innerHeight);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'ping-pong-canvas');
    container.appendChild(this.renderer.domElement);

    this.maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();

    // Scene & Studio PMREM Environment Map (mandatory for metallic/clearcoat realism)
    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // First-person Camera + VR Rig
    this.cameraRig = new THREE.Group();
    this.camera = new THREE.PerspectiveCamera(56, width / height, 0.04, 120);
    this.cameraRig.add(this.camera);
    this.scene.add(this.cameraRig);

    // 3-Point Warm/Cool Studio Lighting Rig (1 shadow caster with tight frustum)
    const arenaSkin = getArenaSkin(this.skins.arenaId);
    this.scene.fog = new THREE.FogExp2(arenaSkin.fogColor, arenaSkin.fogDensity);
    this.scene.background = new THREE.Color(arenaSkin.fogColor);

    this.hemiLight = new THREE.HemisphereLight(
      arenaSkin.hemiSkyColor,
      arenaSkin.hemiGroundColor,
      arenaSkin.hemiIntensity,
    );
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(arenaSkin.keyLightColor, arenaSkin.keyLightIntensity);
    this.keyLight.position.set(2.4, 6.2, 2.2);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 18;
    const d = 3.4;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(arenaSkin.rimLightColor, arenaSkin.rimLightIntensity);
    this.rimLight.position.set(-3.2, 4.0, -4.5);
    this.scene.add(this.rimLight);

    this.accentPointLight = new THREE.PointLight(arenaSkin.accentLightColor, 1.4, 12, 1.8);
    this.accentPointLight.position.set(0, 3.2, 0);
    this.scene.add(this.accentPointLight);

    // Build Arena, Table, Ball, Player Paddle, and VR Opponent with custom studio branding
    this.arenaBuild = buildArenaEnvironment(arenaSkin, this.maxAnisotropy, this.customStudio);
    this.scene.add(this.arenaBuild.group);

    this.tableRig = buildPingPongTable(
      getTableSkin(this.skins.tableId),
      this.maxAnisotropy,
      this.isSoftwareGl,
      this.customStudio.table,
    );
    this.scene.add(this.tableRig.group);

    this.ballRig = buildBallRig(
      getBallSkin(this.skins.ballId),
      this.maxAnisotropy,
      this.isSoftwareGl,
      this.customStudio.ball,
    );
    this.scene.add(this.ballRig.mesh, this.ballRig.shadowDisc, this.ballRig.trailMesh);

    const paddleSkin = getPaddleSkin(this.skins.paddleId);
    this.playerPaddleRig = buildPaddleRig(paddleSkin, this.maxAnisotropy, this.customStudio.paddle);
    this.scene.add(this.playerPaddleRig.group);

    this.opponentRig = buildRealisticOpponentRig(getPaddleSkin('carbon-pro'));
    this.opponentRig.group.position.set(0, 0, -(TABLE_CONSTANTS.HALF_LENGTH + 0.62));
    this.scene.add(this.opponentRig.group, this.opponentRig.paddleAnchor);

    // Pooled Impact Particles (zero GC)
    const pGeo = new THREE.SphereGeometry(0.012, 6, 5);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.85 });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, this.PARTICLE_COUNT);
    this.particleMesh.frustumCulled = false;
    this.scene.add(this.particleMesh);
    for (let i = 0; i < this.PARTICLE_COUNT; i++) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(0, -10, 0),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.3,
      });
      this._dummy.position.set(0, -10, 0);
      this._dummy.scale.setScalar(0);
      this._dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;

    // Initial paddle kinematic states
    this.playerPaddleKin = {
      pos: { x: 0.28, y: TABLE_CONSTANTS.HEIGHT + 0.2, z: TABLE_CONSTANTS.HALF_LENGTH + 0.24 },
      prevPos: { x: 0.28, y: TABLE_CONSTANTS.HEIGHT + 0.2, z: TABLE_CONSTANTS.HALF_LENGTH + 0.24 },
      vel: { x: 0, y: 0, z: 0 },
      normal: { x: 0, y: 0.1, z: -0.99 },
      side: 'player',
      radius: TABLE_CONSTANTS.PADDLE_RADIUS,
      spinFactor: paddleSkin.spinBoost,
      speedFactor: paddleSkin.speedBoost,
    };
    this.aiPaddleKin = {
      pos: { x: 0, y: TABLE_CONSTANTS.HEIGHT + 0.18, z: -(TABLE_CONSTANTS.HALF_LENGTH + 0.25) },
      prevPos: { x: 0, y: TABLE_CONSTANTS.HEIGHT + 0.18, z: -(TABLE_CONSTANTS.HALF_LENGTH + 0.25) },
      vel: { x: 0, y: 0, z: 0 },
      normal: { x: 0, y: 0.1, z: 0.99 },
      side: 'ai',
      radius: TABLE_CONSTANTS.PADDLE_RADIUS,
      spinFactor: 1.0,
      speedFactor: 1.0,
    };

    // Place initial showcase camera
    this.camera.position.set(2.4, 1.95, 2.55);
    this._currentLook.set(0, 0.82, 0);
    this.camera.lookAt(this._currentLook);

    // Pre-warm shaders on GPU
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Check WebXR VR support
    if (typeof navigator !== 'undefined' && 'xr' in navigator && navigator.xr) {
      navigator.xr
        .isSessionSupported('immersive-vr')
        .then((supported) => {
          this.vrSupported = supported;
          this.emitHud();
        })
        .catch(() => {});
    }

    // Event bindings
    this.handlePointerMoveBound = this.onPointerMove.bind(this);
    this.handlePointerDownBound = this.onPointerDown.bind(this);
    this.handleContextMenuBound = (e: MouseEvent) => {
      if (this.phase === 'playing') e.preventDefault();
    };
    this.handleKeyDownBound = this.onKeyDown.bind(this);
    this.handleKeyUpBound = this.onKeyUp.bind(this);
    this.handleBlurBound = () => {
      this.keysPressed.clear();
    };
    this.handleContextLostBound = (e: Event) => {
      e.preventDefault();
    };

    window.addEventListener('pointermove', this.handlePointerMoveBound);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDownBound);
    this.renderer.domElement.addEventListener('contextmenu', this.handleContextMenuBound);
    window.addEventListener('keydown', this.handleKeyDownBound);
    window.addEventListener('keyup', this.handleKeyUpBound);
    window.addEventListener('blur', this.handleBlurBound);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLostBound);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    // Start ambient demo ball on title screen
    this.setupServeReady();
    this.emitHud();
    this.startLoop();
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(320, this.container.clientWidth || window.innerWidth);
    const height = Math.max(240, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private onPointerMove(e: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    this.pointerNdc.x = Math.max(-1, Math.min(1, nx));
    this.pointerNdc.y = Math.max(-1, Math.min(1, ny));
  }

  private onPointerDown(e: PointerEvent): void {
    if (this.phase !== 'playing') return;
    if (e.button === 2) {
      this.triggerPlayerAction('slice');
    } else if (e.shiftKey) {
      this.triggerPlayerAction('topspin');
    } else {
      this.triggerPlayerAction('normal');
    }
  }

  private onKeyDown(e: KeyboardEvent): void {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    const code = e.code;
    this.keysPressed.add(code);

    if (this.phase === 'playing') {
      if (code === 'Space') {
        e.preventDefault();
        this.triggerPlayerAction(e.shiftKey ? 'topspin' : 'normal');
      } else if (code === 'KeyE') {
        this.triggerPlayerAction('slice');
      } else if (code === 'KeyQ') {
        this.triggerPlayerAction('topspin');
      }
    }
  }

  private onKeyUp(e: KeyboardEvent): void {
    this.keysPressed.delete(e.code);
  }

  /**
   * Public trigger for player serve or crisp drive swing.
   */
  public triggerPlayerAction(intent: 'normal' | 'topspin' | 'slice' = 'normal'): void {
    if (this.phase !== 'playing') return;

    if (this.rallyPhase === 'serve_wait' && this.match.server === 'player') {
      const aimX = this.pointerNdc.x * 0.45;
      const evt = launchServe(this.ball, 'player', aimX, intent);
      this.rallyPhase = 'rally';
      this.swingTimer = 0.24;
      this.swingIntent = intent;
      this.lastShotSpeedKmh = evt.speedKmh;
      this.lastShotSpinRpm = evt.spinRpm;
      this.spinLabel = intent === 'topspin' ? 'TOPSPIN' : intent === 'slice' ? 'SLICE' : 'SERVE';
      this.sound.playPaddleSwoosh(intent);
      this.sound.playPaddleHit(evt.intensity, evt.spinRpm, evt.speedKmh);
      this.spawnImpactParticles(evt.pos, 8);
      this.emitHud();
      return;
    }

    // Active rally swing boost: empowers paddle stroke & snaps into nearby incoming ball
    this.swingTimer = 0.22;
    this.swingIntent = intent;
    this.sound.playPaddleSwoosh(intent);

    if (
      this.rallyPhase === 'rally' &&
      this.ball.active &&
      this.ball.lastHitBy !== 'player' &&
      this.ball.vel.z > 0.1
    ) {
      const dx = this.ball.pos.x - this.playerPaddleKin.pos.x;
      const dy = this.ball.pos.y - this.playerPaddleKin.pos.y;
      const dz = this.ball.pos.z - this.playerPaddleKin.pos.z;
      const dist = Math.hypot(dx, dy, dz);
      // Generous ergonomic sweet-spot window when actively timing a click/Space swing
      if (dist <= 0.46 && this.ball.pos.z > 0.35 && this.ball.pos.z < 2.2) {
        const hitEvt = applyPaddleStrike(
          this.ball,
          this.playerPaddleKin,
          1.25,
          this.pointerNdc.x,
          intent,
        );
        this.onBallHitByPlayer(hitEvt, intent);
      }
    }
  }

  public startMatch(mode: GameMode, difficulty: DifficultyLevel): void {
    this.match = createMatchState(mode, difficulty, 2);
    this.phase = 'playing';
    this.lockerFocus = 'none';
    this.keysPressed.clear();
    this.playerFootX = 0;
    this.playerFootZ = 0;
    this.cheerEnergy = 0.25;
    document.body.dataset.state = 'playing';
    this.setupServeReady();
    this.arenaBuild.updateScoreboard(0, 0, 0, 0);
    this.sound.playMatchStart();
    this.emitHud();
  }

  public playUiClick(): void {
    this.sound.playUiClick();
  }

  public setPhase(nextPhase: AppPhase): void {
    this.phase = nextPhase;
    document.body.dataset.state = nextPhase;
    if (nextPhase !== 'playing') {
      this.keysPressed.clear();
    }
    this.emitHud();
  }

  public setLockerFocus(focus: LockerFocus): void {
    this.lockerFocus = focus;
  }

  public setMuted(muted: boolean): void {
    this.sound.setMuted(muted);
  }

  public toggleLeftHanded(): void {
    this.leftHanded = !this.leftHanded;
    this.emitHud();
  }

  public toggleVrComfortFov(): void {
    this.vrComfortFov = !this.vrComfortFov;
    this.camera.fov = this.vrComfortFov ? 68 : 56;
    this.camera.updateProjectionMatrix();
    this.emitHud();
  }

  public async enterVR(): Promise<boolean> {
    if (!this.vrSupported || !navigator.xr) return false;
    try {
      const session = await navigator.xr.requestSession('immersive-vr', {
        optionalFeatures: ['local-floor', 'bounded-floor'],
      });
      await this.renderer.xr.setSession(session);
      this.vrActive = true;

      // Position VR standing origin behind player baseline
      this.cameraRig.position.set(0, 0, TABLE_CONSTANTS.HALF_LENGTH + 0.65);

      const controller = this.renderer.xr.getController(0);
      controller.addEventListener('selectstart', () => {
        this.triggerPlayerAction('topspin');
      });
      this.cameraRig.add(controller);
      this.xrController = controller;

      session.addEventListener('end', () => {
        this.vrActive = false;
        this.cameraRig.position.set(0, 0, 0);
        if (this.xrController) {
          this.cameraRig.remove(this.xrController);
          this.xrController = null;
        }
        this.renderer.setAnimationLoop(null);
        this.startLoop();
        this.emitHud();
      });

      this.stopLoop();
      this.renderer.setAnimationLoop((time) => {
        this.tickFrame(time);
      });
      this.emitHud();
      return true;
    } catch {
      return false;
    }
  }

  public applySkins(next: SkinSelection): void {
    const prev = this.skins;
    this.skins = { ...next };

    if (prev.tableId !== next.tableId) {
      this.tableRig.applySkin(getTableSkin(next.tableId), this.maxAnisotropy, this.customStudio.table);
    }
    if (prev.ballId !== next.ballId) {
      this.ballRig.applySkin(getBallSkin(next.ballId), this.maxAnisotropy, this.customStudio.ball);
    }
    if (prev.paddleId !== next.paddleId) {
      const pSkin = getPaddleSkin(next.paddleId);
      this.playerPaddleRig.applySkin(pSkin, this.maxAnisotropy, this.customStudio.paddle);
      this.playerPaddleKin.spinFactor = pSkin.spinBoost;
      this.playerPaddleKin.speedFactor = pSkin.speedBoost;
    }
    if (prev.arenaId !== next.arenaId) {
      const arenaSkin = getArenaSkin(next.arenaId);
      this.scene.remove(this.arenaBuild.group);
      this.arenaBuild.dispose();
      this.arenaBuild = buildArenaEnvironment(arenaSkin, this.maxAnisotropy, this.customStudio);
      this.scene.add(this.arenaBuild.group);
      this.arenaBuild.updateScoreboard(
        this.match.playerScore,
        this.match.aiScore,
        this.match.playerSets,
        this.match.aiSets,
      );

      this.scene.fog = new THREE.FogExp2(arenaSkin.fogColor, arenaSkin.fogDensity);
      this.scene.background = new THREE.Color(arenaSkin.fogColor);
      this.hemiLight.color.set(arenaSkin.hemiSkyColor);
      this.hemiLight.groundColor.set(arenaSkin.hemiGroundColor);
      this.hemiLight.intensity = arenaSkin.hemiIntensity;
      this.keyLight.color.set(arenaSkin.keyLightColor);
      this.keyLight.intensity = arenaSkin.keyLightIntensity;
      this.rimLight.color.set(arenaSkin.rimLightColor);
      this.rimLight.intensity = arenaSkin.rimLightIntensity;
      this.accentPointLight.color.set(arenaSkin.accentLightColor);
    }
  }

  public applyCustomStudio(next: CustomStudioState): void {
    const prev = this.customStudio;
    this.customStudio = next;

    if (prev.table !== next.table) {
      this.tableRig.applySkin(getTableSkin(this.skins.tableId), this.maxAnisotropy, next.table);
    }
    if (prev.ball !== next.ball) {
      this.ballRig.applySkin(getBallSkin(this.skins.ballId), this.maxAnisotropy, next.ball);
    }
    if (prev.paddle !== next.paddle) {
      this.playerPaddleRig.applySkin(
        getPaddleSkin(this.skins.paddleId),
        this.maxAnisotropy,
        next.paddle,
      );
    }
    if (
      prev.floor !== next.floor ||
      prev.sponsorBarriersBrandId !== next.sponsorBarriersBrandId ||
      prev.sponsorBarriersText !== next.sponsorBarriersText
    ) {
      this.arenaBuild.applyCustomFloorAndBranding(next);
    }
  }

  private setupServeReady(): void {
    this.ball = createInitialBallState();
    this.ballRig.resetTrail();
    this.rallyPhase = 'serve_wait';
    this.phaseTimer = this.match.server === 'ai' ? 0.95 : 0;

    if (this.match.server === 'player') {
      this.ball.pos = {
        x: this.leftHanded ? -0.22 : 0.22,
        y: TABLE_CONSTANTS.HEIGHT + 0.24,
        z: TABLE_CONSTANTS.HALF_LENGTH + 0.16,
      };
      this.pushCallout(this.match.mode === 'practice' ? 'CLICK OR SPACE TO SERVE' : 'YOUR SERVE');
    } else {
      this.ball.pos = {
        x: -0.22,
        y: TABLE_CONSTANTS.HEIGHT + 0.24,
        z: -(TABLE_CONSTANTS.HALF_LENGTH + 0.16),
      };
      this.pushCallout('OPPONENT SERVING');
    }
  }

  private pushCallout(text: string): void {
    this.calloutText = text;
    this.calloutSeq += 1;
  }

  private spawnImpactParticles(pos: { x: number; y: number; z: number }, count: number): void {
    let spawned = 0;
    for (let i = 0; i < this.PARTICLE_COUNT && spawned < count; i++) {
      const slot = this.particles[i];
      if (!slot.active) {
        slot.active = true;
        slot.pos.set(pos.x, pos.y, pos.z);
        slot.vel.set(
          (Math.random() - 0.5) * 2.4,
          0.6 + Math.random() * 1.8,
          (Math.random() - 0.5) * 2.4,
        );
        slot.maxLife = 0.22 + Math.random() * 0.18;
        slot.life = slot.maxLife;
        spawned++;
      }
    }
  }

  private updateParticles(dt: number): void {
    let dirty = false;
    for (let i = 0; i < this.PARTICLE_COUNT; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      dirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this._dummy.position.set(0, -10, 0);
        this._dummy.scale.setScalar(0);
      } else {
        p.vel.y -= 6.5 * dt;
        p.pos.addScaledVector(p.vel, dt);
        const s = (p.life / p.maxLife) * 0.9;
        this._dummy.position.copy(p.pos);
        this._dummy.scale.setScalar(s);
      }
      this._dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this._dummy.matrix);
    }
    if (dirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private onBallHitByPlayer(
    evt: { pos: { x: number; y: number; z: number }; intensity: number; speedKmh: number; spinRpm: number },
    intent: 'normal' | 'topspin' | 'slice',
  ): void {
    this.match.rallyCount += 1;
    this.match.peakSpeedKmh = Math.max(this.match.peakSpeedKmh, Math.round(evt.speedKmh));
    this.lastShotSpeedKmh = evt.speedKmh;
    this.lastShotSpinRpm = evt.spinRpm;
    this.spinLabel =
      intent === 'topspin' || this.ball.spin.x < -45
        ? 'TOPSPIN'
        : intent === 'slice' || this.ball.spin.x > 35
          ? 'BACKSPIN'
          : Math.abs(this.ball.spin.y) > 35
            ? 'SIDESPIN'
            : 'DRIVE';

    this.sound.playPaddleHit(evt.intensity, evt.spinRpm, evt.speedKmh);
    this.spawnImpactParticles(evt.pos, evt.speedKmh > 52 ? 12 : 5);

    if (evt.speedKmh > 54) {
      this.hitstopTimer = 0.032;
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.35);
      this.cheerEnergy = Math.min(1, this.cheerEnergy + 0.25);
      this.sound.playCrowdGasp();
    } else if (this.match.rallyCount >= 6 && this.match.rallyCount % 4 === 0) {
      this.sound.playCrowdGasp();
    }

    // Prepare AI reaction & slight human error variance
    const cfg = getDifficultyConfig(this.match.difficulty);
    this.aiReactionTimer = cfg.aiReactionDelay;
    const isHardShot = evt.speedKmh > 48 || Math.abs(evt.pos.x) > 0.52;
    this.aiErrorOffsetX =
      Math.random() < (isHardShot ? cfg.aiErrorRate * 1.8 : cfg.aiErrorRate)
        ? (Math.random() > 0.5 ? 1 : -1) * 0.32
        : 0;

    this.emitHud();
  }

  private finishPoint(winner: 'player' | 'ai', reason: string): void {
    if (this.rallyPhase === 'point_pause') return;
    this.rallyPhase = 'point_pause';
    this.phaseTimer = 1.25;
    this.ball.active = false;

    this.match = awardPoint(this.match, winner, reason);
    this.pushCallout(reason);
    this.arenaBuild.updateScoreboard(
      this.match.playerScore,
      this.match.aiScore,
      this.match.playerSets,
      this.match.aiSets,
    );

    const isMatchEnd = this.match.winner !== null;
    this.cheerEnergy = winner === 'player' ? 1.0 : 0.45;
    this.sound.playPointChime(winner === 'player', isMatchEnd);
    if (winner === 'player' || isMatchEnd) {
      this.sound.playCrowdCheer(isMatchEnd || this.match.rallyCount >= 6);
    }

    if (isMatchEnd) {
      this.phaseTimer = 0.65; // Brief dramatic beat before showing Match Over modal
    }
    this.emitHud();
  }

  private updatePlayerAndPaddle(dt: number): void {
    // Keyboard footwork strafing (WASD / Arrow keys)
    const moveSpeed = 1.85;
    const left = this.keysPressed.has('KeyA') || this.keysPressed.has('ArrowLeft');
    const right = this.keysPressed.has('KeyD') || this.keysPressed.has('ArrowRight');
    const fwd = this.keysPressed.has('KeyW') || this.keysPressed.has('ArrowUp');
    const back = this.keysPressed.has('KeyS') || this.keysPressed.has('ArrowDown');

    if (left) {
      this.playerFootX -= moveSpeed * dt;
      if (this.phase === 'playing') this.sound.playCourtSqueak(0.45);
    }
    if (right) {
      this.playerFootX += moveSpeed * dt;
      if (this.phase === 'playing') this.sound.playCourtSqueak(0.45);
    }
    if (fwd) this.playerFootZ -= moveSpeed * 0.7 * dt;
    if (back) this.playerFootZ += moveSpeed * 0.7 * dt;

    this.playerFootX = THREE.MathUtils.clamp(this.playerFootX, -0.78, 0.78);
    this.playerFootZ = THREE.MathUtils.clamp(this.playerFootZ, -0.25, 0.45);

    this.playerPaddleKin.prevPos.x = this.playerPaddleKin.pos.x;
    this.playerPaddleKin.prevPos.y = this.playerPaddleKin.pos.y;
    this.playerPaddleKin.prevPos.z = this.playerPaddleKin.pos.z;

    if (this.vrActive && this.xrController) {
      this.xrController.getWorldPosition(this._v1);
      this.playerPaddleKin.pos.x = this._v1.x;
      this.playerPaddleKin.pos.y = this._v1.y;
      this.playerPaddleKin.pos.z = this._v1.z;
      this.playerPaddleRig.group.position.copy(this._v1);
      this.playerPaddleRig.group.quaternion.copy(this.xrController.quaternion);
    } else if (this.phase === 'playing') {
      // Smooth 1:1 VR-hand mouse tracking mapped ergonomically across the player's reach
      const targetX = this.playerFootX + this.pointerNdc.x * 0.92;
      const targetY = TABLE_CONSTANTS.HEIGHT + 0.28 + this.pointerNdc.y * 0.38;

      // Subtle forward lunge when swinging or when ball is approaching player's hitting zone
      const swingForward = this.swingTimer > 0 ? Math.sin((this.swingTimer / 0.22) * Math.PI) * 0.24 : 0;
      const baseZ = TABLE_CONSTANTS.HALF_LENGTH + 0.18 + this.playerFootZ;
      const targetZ = baseZ - swingForward - Math.max(0, this.pointerNdc.y) * 0.14;

      const dampK = 1 - Math.exp(-26 * dt);
      this.playerPaddleKin.pos.x = THREE.MathUtils.lerp(this.playerPaddleKin.pos.x, targetX, dampK);
      this.playerPaddleKin.pos.y = THREE.MathUtils.lerp(
        this.playerPaddleKin.pos.y,
        Math.max(TABLE_CONSTANTS.HEIGHT + 0.06, targetY),
        dampK,
      );
      this.playerPaddleKin.pos.z = THREE.MathUtils.lerp(this.playerPaddleKin.pos.z, targetZ, dampK);

      // Compute smooth paddle velocity
      const invDt = dt > 0.0001 ? 1 / dt : 60;
      this.playerPaddleKin.vel.x = (this.playerPaddleKin.pos.x - this.playerPaddleKin.prevPos.x) * invDt;
      this.playerPaddleKin.vel.y = (this.playerPaddleKin.pos.y - this.playerPaddleKin.prevPos.y) * invDt;
      this.playerPaddleKin.vel.z = (this.playerPaddleKin.pos.z - this.playerPaddleKin.prevPos.z) * invDt;

      // Ergonomic forehand <-> backhand wrist rotation based on side of body
      const handSign = this.leftHanded ? -1 : 1;
      const relX = (this.playerPaddleKin.pos.x - this.playerFootX) * handSign;
      const backhandBlend = THREE.MathUtils.smoothstep(-relX, -0.15, 0.28);

      const yaw = THREE.MathUtils.lerp(-0.22 * handSign, 0.28 * handSign, backhandBlend) - this.pointerNdc.x * 0.16;
      const swingPitch =
        this.swingTimer > 0
          ? (this.swingIntent === 'slice' ? 0.48 : -0.34) * Math.sin((this.swingTimer / 0.22) * Math.PI)
          : -0.1;
      const roll = THREE.MathUtils.lerp(-0.55 * handSign, 0.65 * handSign, backhandBlend);

      this.playerPaddleRig.group.position.set(
        this.playerPaddleKin.pos.x,
        this.playerPaddleKin.pos.y,
        this.playerPaddleKin.pos.z,
      );
      this.playerPaddleRig.group.rotation.set(swingPitch, yaw, roll);
      this.playerPaddleRig.setSwingGlow(this.swingTimer > 0 ? this.swingTimer / 0.22 : 0);

      // Forward face normal
      this.playerPaddleKin.normal.x = Math.sin(yaw) * 0.45;
      this.playerPaddleKin.normal.y = 0.08;
      this.playerPaddleKin.normal.z = -0.96;
    } else if (this.lockerFocus === 'paddle') {
      // Dedicated upright close-up studio inspection pose showing custom paddle rubber & logo clearly
      const idleBob = Math.sin(this.elapsed * 2.0) * 0.008;
      const slowTurn = Math.sin(this.elapsed * 0.85) * 0.42;
      this.playerPaddleRig.group.position.set(
        0.18,
        TABLE_CONSTANTS.HEIGHT + 0.34 + idleBob,
        TABLE_CONSTANTS.HALF_LENGTH - 0.16,
      );
      this.playerPaddleRig.group.rotation.set(-0.08, slowTurn, -0.14);
      this.playerPaddleRig.setSwingGlow(0);
    } else {
      // Showcase / Title pose: rest paddle crisply in foreground right corner of table
      const idleBob = Math.sin(this.elapsed * 2.1) * 0.015;
      this.playerPaddleRig.group.position.set(0.56, TABLE_CONSTANTS.HEIGHT + 0.15 + idleBob, TABLE_CONSTANTS.HALF_LENGTH - 0.12);
      this.playerPaddleRig.group.rotation.set(-0.35, -0.45, -0.62);
      this.playerPaddleRig.setSwingGlow(0);
    }

    if (this.swingTimer > 0) {
      this.swingTimer = Math.max(0, this.swingTimer - dt);
    }
  }

  private updateAiOpponent(dt: number): void {
    const cfg = getDifficultyConfig(this.match.difficulty);
    this.aiPaddleKin.prevPos.x = this.aiPaddleKin.pos.x;
    this.aiPaddleKin.prevPos.y = this.aiPaddleKin.pos.y;
    this.aiPaddleKin.prevPos.z = this.aiPaddleKin.pos.z;

    if (this.rallyPhase === 'rally' && this.ball.active && this.ball.vel.z < -0.1) {
      if (this.aiReactionTimer > 0) {
        this.aiReactionTimer -= dt;
      } else {
        const hitPlaneZ = -(TABLE_CONSTANTS.HALF_LENGTH + 0.22);
        const predicted = predictBallAtZ(this.ball, hitPlaneZ, 1.3);
        if (predicted) {
          this.aiTargetPos.set(
            THREE.MathUtils.clamp(predicted.x + this.aiErrorOffsetX, -1.18, 1.18),
            THREE.MathUtils.clamp(predicted.y, TABLE_CONSTANTS.HEIGHT + 0.08, TABLE_CONSTANTS.HEIGHT + 0.72),
            hitPlaneZ,
          );
        }
      }
    } else {
      // Return to balanced ready stance behind AI baseline
      this.aiTargetPos.set(
        Math.sin(this.elapsed * 1.4) * 0.12,
        TABLE_CONSTANTS.HEIGHT + 0.2,
        -(TABLE_CONSTANTS.HALF_LENGTH + 0.28),
      );
    }

    const maxStep = cfg.aiSpeed * dt;
    const dx = this.aiTargetPos.x - this.aiPaddleKin.pos.x;
    const dy = this.aiTargetPos.y - this.aiPaddleKin.pos.y;
    const dz = this.aiTargetPos.z - this.aiPaddleKin.pos.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist > 0.001) {
      const move = Math.min(dist, maxStep);
      this.aiPaddleKin.pos.x += (dx / dist) * move;
      this.aiPaddleKin.pos.y += (dy / dist) * move;
      this.aiPaddleKin.pos.z += (dz / dist) * move;
    }

    const invDt = dt > 0.0001 ? 1 / dt : 60;
    this.aiPaddleKin.vel.x = (this.aiPaddleKin.pos.x - this.aiPaddleKin.prevPos.x) * invDt;
    this.aiPaddleKin.vel.y = (this.aiPaddleKin.pos.y - this.aiPaddleKin.prevPos.y) * invDt;
    this.aiPaddleKin.vel.z = (this.aiPaddleKin.pos.z - this.aiPaddleKin.prevPos.z) * invDt;

    // Position opponent paddle mesh
    const swingPhase = this.aiSwingTimer > 0 ? Math.sin((this.aiSwingTimer / 0.24) * Math.PI) : 0;
    const swingKick = swingPhase * 0.18;
    this.opponentRig.paddleAnchor.position.set(
      this.aiPaddleKin.pos.x,
      this.aiPaddleKin.pos.y,
      this.aiPaddleKin.pos.z + swingKick,
    );
    this.opponentRig.paddleAnchor.rotation.set(
      swingKick * 1.4,
      -this.aiPaddleKin.pos.x * 0.3,
      this.aiPaddleKin.pos.x > 0 ? -0.45 : 0.45,
    );

    // Trigger subtle athletic court shoe squeak on rapid AI lateral lunges
    if (this.phase === 'playing' && Math.abs(this.aiPaddleKin.vel.x) > 3.1) {
      this.sound.playCourtSqueak(Math.min(1, Math.abs(this.aiPaddleKin.vel.x) / 6));
    }

    // Solve realistic full-body + 2-bone IK playing arm holding the paddle!
    this._v1.set(this.ball.pos.x, this.ball.pos.y, this.ball.pos.z);
    this.opponentRig.updatePose(
      this.opponentRig.paddleAnchor.position,
      this._v1,
      swingPhase,
      this.elapsed,
      dt,
    );

    if (this.aiSwingTimer > 0) {
      this.aiSwingTimer = Math.max(0, this.aiSwingTimer - dt);
    }

    // Active AI ball strike when ball enters AI hitting zone after bouncing on AI half
    if (
      this.phase === 'playing' &&
      this.rallyPhase === 'rally' &&
      this.ball.active &&
      this.ball.lastHitBy === 'player' &&
      this.ball.vel.z < -0.1 &&
      this.ball.bouncesAiSide >= 1 &&
      this.ball.pos.z <= -(TABLE_CONSTANTS.HALF_LENGTH - 0.08) &&
      this.ball.pos.z >= -(TABLE_CONSTANTS.HALF_LENGTH + 0.65)
    ) {
      const reachDist = Math.hypot(
        this.ball.pos.x - this.aiPaddleKin.pos.x,
        this.ball.pos.y - this.aiPaddleKin.pos.y,
      );
      if (reachDist <= 0.26) {
        const aimSide = (Math.random() - 0.5) * 2 * cfg.aiAngleSpread;
        const spinChoice: 'normal' | 'topspin' | 'slice' =
          Math.random() < cfg.aiSpinVariety
            ? Math.random() > 0.35
              ? 'topspin'
              : 'slice'
            : 'normal';

        this.aiPaddleKin.vel.z = 1.6 + cfg.aiReturnPower * 2.4;
        const evt = applyPaddleStrike(
          this.ball,
          this.aiPaddleKin,
          cfg.aiReturnPower * 1.1,
          aimSide,
          spinChoice,
        );
        this.aiSwingTimer = 0.24;
        this.match.rallyCount += 1;
        this.lastShotSpeedKmh = evt.speedKmh;
        this.lastShotSpinRpm = evt.spinRpm;
        this.sound.playPaddleSwoosh(spinChoice);
        this.sound.playPaddleHit(evt.intensity, evt.spinRpm, evt.speedKmh);
        this.spawnImpactParticles(evt.pos, 6);
        this.emitHud();
      }
    }
  }

  private updateCamera(dt: number): void {
    if (this.vrActive) return;

    const damp = 1 - Math.exp(-5.5 * dt);

    if (this.lockerFocus !== 'none') {
      // Focused live 3D studio inspection framing shifted cleanly into the open left stage beside the right drawer!
      if (this.lockerFocus === 'paddle') {
        this._camTargetPos.set(0.32, TABLE_CONSTANTS.HEIGHT + 0.36, TABLE_CONSTANTS.HALF_LENGTH + 0.38);
        this._camTargetLook.set(0.30, TABLE_CONSTANTS.HEIGHT + 0.34, TABLE_CONSTANTS.HALF_LENGTH - 0.16);
      } else if (this.lockerFocus === 'ball') {
        this._camTargetPos.set(0.06, TABLE_CONSTANTS.HEIGHT + 0.28, TABLE_CONSTANTS.HALF_LENGTH - 0.06);
        this._camTargetLook.set(0.055, TABLE_CONSTANTS.HEIGHT + 0.24, TABLE_CONSTANTS.HALF_LENGTH - 0.34);
      } else if (this.lockerFocus === 'table') {
        this._camTargetPos.set(1.65, 1.98, 2.38);
        this._camTargetLook.set(0.42, TABLE_CONSTANTS.HEIGHT, -0.05);
      } else if (this.lockerFocus === 'floor') {
        // High angled overview clearly showcasing custom flooring material, court lines & floor logos
        this._camTargetPos.set(2.55, 3.45, 3.65);
        this._camTargetLook.set(0.62, 0.12, 0.12);
      } else {
        // Wide Arena & Crowd panorama
        const ang = Math.sin(this.elapsed * 0.22) * 0.45;
        this._camTargetPos.set(Math.sin(ang) * 3.2, 2.35, 3.65);
        this._camTargetLook.set(0.65, 1.38, -2.5);
      }
      this.camera.position.lerp(this._camTargetPos, damp);
      this._currentLook.lerp(this._camTargetLook, damp);
      this.camera.lookAt(this._currentLook);
      return;
    }

    if (this.phase === 'title') {
      // Smooth live world camera tour around the table & animated crowd
      const orbitAngle = Math.sin(this.elapsed * 0.22) * 0.58 + 0.35;
      const radius = 3.25;
      this._camTargetPos.set(
        Math.sin(orbitAngle) * radius,
        1.78 + Math.sin(this.elapsed * 0.45) * 0.12,
        Math.cos(orbitAngle) * radius * 0.88,
      );
      this._camTargetLook.set(0, 0.86, -0.18);
      this.camera.position.lerp(this._camTargetPos, damp);
      this._currentLook.lerp(this._camTargetLook, damp);
      this.camera.lookAt(this._currentLook);
      return;
    }

    // Active First-Person VR Camera rig behind player's baseline (framed so paddle + table + opponent + scoreboard are all visible)
    const headX = this.playerFootX * 0.88 + this.pointerNdc.x * 0.16;
    const headY = 1.62 + this.pointerNdc.y * 0.04;
    const headZ = TABLE_CONSTANTS.HALF_LENGTH + 0.94 + this.playerFootZ;

    // Subtle decaying trauma shake on blistering power smashes
    let shakeX = 0;
    let shakeY = 0;
    if (this.cameraTrauma > 0.001) {
      const mag = this.cameraTrauma * this.cameraTrauma * 0.03;
      shakeX = (Math.random() - 0.5) * mag;
      shakeY = (Math.random() - 0.5) * mag;
      this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 2.4);
    }

    const fpDamp = 1 - Math.exp(-10 * dt);
    this._camTargetPos.set(headX + shakeX, headY + shakeY, headZ);
    this.camera.position.lerp(this._camTargetPos, fpDamp);

    // Natural eye gaze follows the ball across the net without causing motion sickness
    const gazeX = this.ball.active ? THREE.MathUtils.clamp(this.ball.pos.x * 0.22, -0.32, 0.32) : 0;
    const gazeY = this.ball.active
      ? THREE.MathUtils.clamp(0.84 + (this.ball.pos.y - 0.9) * 0.12, 0.78, 1.04)
      : 0.86;
    this._camTargetLook.set(gazeX, gazeY, -0.22);
    this._currentLook.lerp(this._camTargetLook, fpDamp);
    this.camera.lookAt(this._currentLook);
  }

  private stepSimulation(dt: number): void {
    // Hitstop freeze on massive smashes keeps visuals crisp while simulation pauses momentarily
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    this.updatePlayerAndPaddle(dt);
    this.updateAiOpponent(dt);

    if (this.lockerFocus === 'ball') {
      // Hold ball steady & rotating gently up close so custom ball stamps are razor-sharp to inspect
      this.ball.pos.x = 0.0;
      this.ball.pos.y = TABLE_CONSTANTS.HEIGHT + 0.24 + Math.sin(this.elapsed * 2.2) * 0.005;
      this.ball.pos.z = TABLE_CONSTANTS.HALF_LENGTH - 0.34;
      this.ballRig.mesh.rotation.set(0.12, -Math.PI * 0.5 + Math.sin(this.elapsed * 0.9) * 0.85, 0);
      this.syncBallVisuals(dt, false);
      return;
    }

    if (this.phase === 'title') {
      // Gentle showcase ball hover above table center on Title screen
      const t = this.elapsed;
      this.ball.pos.x = Math.sin(t * 1.6) * 0.18;
      this.ball.pos.y = TABLE_CONSTANTS.HEIGHT + 0.18 + Math.abs(Math.sin(t * 3.2)) * 0.18;
      this.ball.pos.z = TABLE_CONSTANTS.HALF_LENGTH - 0.42;
      this.ballRig.mesh.rotation.x += dt * 4.5;
      this.ballRig.mesh.rotation.y += dt * 2.5;
      this.syncBallVisuals(dt, false);
      return;
    }

    if (this.phase !== 'playing') {
      return;
    }

    if (this.rallyPhase === 'point_pause') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        if (this.match.winner) {
          this.setPhase('gameover');
        } else {
          this.setupServeReady();
          this.emitHud();
        }
      }
      this.syncBallVisuals(dt, false);
      return;
    }

    if (this.rallyPhase === 'serve_wait') {
      if (this.match.server === 'player') {
        // Ball hovers crisply over player's serving side clearly visible inside 1st-person view
        const handSign = this.leftHanded ? -1 : 1;
        this.ball.pos.x = this.playerFootX - 0.16 * handSign + this.pointerNdc.x * 0.22;
        this.ball.pos.y = TABLE_CONSTANTS.HEIGHT + 0.26 + Math.sin(this.elapsed * 4) * 0.015;
        this.ball.pos.z = TABLE_CONSTANTS.HALF_LENGTH - 0.04 + this.playerFootZ * 0.3;
      } else {
        // AI serve countdown
        this.ball.pos.x = -0.22;
        this.ball.pos.y = TABLE_CONSTANTS.HEIGHT + 0.22 + Math.sin(this.elapsed * 5) * 0.02;
        this.ball.pos.z = -(TABLE_CONSTANTS.HALF_LENGTH + 0.14);
        this.phaseTimer -= dt;
        if (this.phaseTimer <= 0) {
          const aimX = (Math.random() - 0.5) * 0.72;
          const evt = launchServe(this.ball, 'ai', aimX, 'normal');
          this.rallyPhase = 'rally';
          this.aiSwingTimer = 0.24;
          this.sound.playPaddleHit(evt.intensity, evt.spinRpm);
          this.emitHud();
        }
      }
      this.syncBallVisuals(dt, false);
      return;
    }

    // Active Rally Physics Sub-step
    const events = stepBallPhysics(
      this.ball,
      dt,
      this.playerPaddleKin,
      null, // AI strikes cleanly through dedicated AI decision window
      10,
    );

    for (const ev of events) {
      if (ev.type === 'table_bounce_player' || ev.type === 'table_bounce_ai' || ev.type === 'table_edge') {
        this.sound.playTableBounce(ev.intensity, ev.type === 'table_edge');
        if (ev.type === 'table_edge') {
          this.spawnImpactParticles(ev.pos, 6);
        }
        // Check double bounce fault
        if (this.ball.bouncesPlayerSide >= 2 && !(this.ball.isServeShot && this.ball.lastHitBy === 'player')) {
          const res = resolveFaultWinner(this.ball, 'double_bounce_player');
          this.finishPoint(res.winner, res.reason);
          break;
        }
        if (this.ball.bouncesAiSide >= 2 && !(this.ball.isServeShot && this.ball.lastHitBy === 'ai')) {
          const res = resolveFaultWinner(this.ball, 'double_bounce_ai');
          this.finishPoint(res.winner, res.reason);
          break;
        }
      } else if (ev.type === 'net_clip') {
        this.sound.playNetHit(true);
        this.spawnImpactParticles(ev.pos, 5);
      } else if (ev.type === 'net_hit') {
        this.sound.playNetHit(false);
        this.spawnImpactParticles(ev.pos, 4);
      } else if (ev.type === 'paddle_hit_player') {
        this.onBallHitByPlayer(ev, this.swingIntent);
      } else if (ev.type === 'floor_hit' || ev.type === 'out_of_bounds') {
        if (ev.type === 'floor_hit') {
          this.sound.playFloorBounce(ev.intensity);
        }
        const res = resolveFaultWinner(this.ball, 'floor_or_oob');
        this.finishPoint(res.winner, res.reason);
        break;
      }
    }

    // Spin ball visual mesh by angular velocity
    this.ballRig.mesh.rotation.x += this.ball.spin.x * dt * 0.55;
    this.ballRig.mesh.rotation.y += this.ball.spin.y * dt * 0.55;
    this.syncBallVisuals(dt, this.ball.active);
  }

  private syncBallVisuals(dt: number, trailActive: boolean): void {
    this._v2.set(this.ball.pos.x, this.ball.pos.y, this.ball.pos.z);
    this.ballRig.mesh.position.copy(this._v2);

    // Update contact shadow disc directly onto table surface or floor
    const overTable =
      Math.abs(this.ball.pos.x) <= TABLE_CONSTANTS.HALF_WIDTH + 0.05 &&
      Math.abs(this.ball.pos.z) <= TABLE_CONSTANTS.HALF_LENGTH + 0.05;
    const shadowY = overTable ? TABLE_CONSTANTS.HEIGHT + 0.004 : 0.015;
    const heightAbove = Math.max(0, this.ball.pos.y - shadowY);
    this.ballRig.shadowDisc.position.set(this.ball.pos.x, shadowY, this.ball.pos.z);
    const scale = Math.max(0.45, 1.15 - heightAbove * 0.55);
    this.ballRig.shadowDisc.scale.setScalar(scale);
    (this.ballRig.shadowDisc.material as THREE.MeshBasicMaterial).opacity = Math.max(
      0.12,
      0.58 - heightAbove * 0.45,
    );

    this.ballRig.updateTrail(this._v2, trailActive, dt);
  }

  private emitHud(): void {
    this.onHudUpdate({
      phase: this.phase,
      match: { ...this.match },
      rallyPhase: this.rallyPhase,
      lastShotSpeedKmh: Math.round(this.lastShotSpeedKmh),
      lastShotSpinRpm: Math.round(this.lastShotSpinRpm),
      spinLabel: this.spinLabel,
      vrSupported: this.vrSupported,
      vrActive: this.vrActive,
      leftHanded: this.leftHanded,
      vrComfortFov: this.vrComfortFov,
      calloutText: this.calloutText,
      calloutSeq: this.calloutSeq,
    });
  }

  private tickFrame(now: number): void {
    if (this.disposed) return;

    const rawDt = this.lastTimestamp > 0 ? (now - this.lastTimestamp) / 1000 : 0.016;
    this.lastTimestamp = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05); // Clamped dt <= 0.05s
    this.elapsed += dt;

    if (this.phase !== 'paused') {
      this.stepSimulation(dt);
      this.updateParticles(dt);
      this.cheerEnergy = Math.max(0, this.cheerEnergy - dt * 0.42);
      this._v1.set(this.ball.pos.x, this.ball.pos.y, this.ball.pos.z);
      this.arenaBuild.update(this.elapsed, this.cheerEnergy, this._v1);
    }

    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);

    // Throttled HUD update (<= 4Hz during active play for smooth UI without React overhead)
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.25 && this.phase === 'playing') {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private startLoop(): void {
    const loop = () => {
      if (this.disposed || this.vrActive) return;
      this.tickFrame(performance.now());
      if (this.isSoftwareGl) {
        this.afterDraw(loop);
      } else {
        this.frameId = requestAnimationFrame(loop);
      }
    };
    this.frameId = requestAnimationFrame(loop);
  }

  private stopLoop(): void {
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
  }

  public dispose(): void {
    this.disposed = true;
    this.stopLoop();
    this.renderer.setAnimationLoop(null);

    window.removeEventListener('pointermove', this.handlePointerMoveBound);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDownBound);
    this.renderer.domElement.removeEventListener('contextmenu', this.handleContextMenuBound);
    window.removeEventListener('keydown', this.handleKeyDownBound);
    window.removeEventListener('keyup', this.handleKeyUpBound);
    window.removeEventListener('blur', this.handleBlurBound);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLostBound);
    this.resizeObserver.disconnect();

    this.tableRig.dispose();
    this.ballRig.dispose();
    this.playerPaddleRig.dispose();
    this.opponentRig.dispose();
    this.arenaBuild.dispose();
    this.particleMesh.geometry.dispose();
    (this.particleMesh.material as THREE.Material).dispose();
    this.sound.dispose();

    if (this.scene.environment) {
      this.scene.environment.dispose();
    }
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
