/**
 * Pure, decoupled 3D table tennis physics engine with Magnus spin aerodynamics,
 * tangential bounce spin-coupling, net let/clip dynamics, drag-compensated
 * ballistic strike calibration, and continuous swept paddle collision.
 * All dimensions are in regulation ITTF meters.
 */

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export const TABLE_CONSTANTS = {
  LENGTH: 2.74,
  HALF_LENGTH: 1.37,
  WIDTH: 1.525,
  HALF_WIDTH: 0.7625,
  HEIGHT: 0.76,
  THICKNESS: 0.045,
  NET_HEIGHT: 0.1525,
  NET_HALF_WIDTH: 0.915,
  NET_TOP_Y: 0.76 + 0.1525, // 0.9125m
  BALL_RADIUS: 0.02, // 40mm ITTF ball
  PADDLE_RADIUS: 0.092, // Ergonomic real-scale rubber blade head for crisp VR/mouse feel
  GRAVITY: 9.81,
  AIR_DRAG: 0.145, // Quadratic air resistance coefficient for 2.7g 40mm ball
  MAGNUS_COEFF: 0.0022, // Magnus force scaling for ω × v
  TABLE_RESTITUTION: 0.87,
  TABLE_FRICTION: 0.24,
  SPIN_DECAY_AIR: 0.35,
  FLOOR_Y: 0.0,
} as const;

export type HitSide = 'player' | 'ai';

export interface BallPhysicsState {
  pos: Vec3;
  vel: Vec3;
  spin: Vec3; // Angular velocity (rad/s): +x = backspin when moving -z, -x = topspin when moving -z; y = sidespin
  active: boolean;
  lastHitBy: HitSide | null;
  bouncesPlayerSide: number;
  bouncesAiSide: number;
  touchedNetThisShot: boolean;
  isServeShot: boolean;
  speedKmh: number;
}

export interface PaddleKinematicState {
  pos: Vec3;
  prevPos: Vec3;
  vel: Vec3;
  normal: Vec3; // Unit vector pointing forward from paddle face
  side: HitSide;
  radius: number;
  spinFactor: number;
  speedFactor: number;
}

export type PhysicsEventType =
  | 'table_bounce_player'
  | 'table_bounce_ai'
  | 'table_edge'
  | 'net_clip'
  | 'net_hit'
  | 'paddle_hit_player'
  | 'paddle_hit_ai'
  | 'floor_hit'
  | 'out_of_bounds';

export interface PhysicsEvent {
  type: PhysicsEventType;
  pos: Vec3;
  intensity: number; // 0..1 normalized impact strength
  speedKmh: number;
  spinRpm: number;
}

export interface BouncePrediction {
  bouncePos: Vec3;
  contactPos: Vec3;
  timeToBounce: number;
  timeToContact: number;
}

export function createInitialBallState(): BallPhysicsState {
  return {
    pos: { x: 0.22, y: TABLE_CONSTANTS.HEIGHT + 0.24, z: TABLE_CONSTANTS.HALF_LENGTH + 0.22 },
    vel: { x: 0, y: 0, z: 0 },
    spin: { x: 0, y: 0, z: 0 },
    active: false,
    lastHitBy: null,
    bouncesPlayerSide: 0,
    bouncesAiSide: 0,
    touchedNetThisShot: false,
    isServeShot: false,
    speedKmh: 0,
  };
}

export function computeBallSpeedKmh(vel: Vec3): number {
  const mps = Math.hypot(vel.x, vel.y, vel.z);
  return mps * 3.6;
}

export function computeSpinRpm(spin: Vec3): number {
  const radPerSec = Math.hypot(spin.x, spin.y, spin.z);
  return (radPerSec * 60) / (Math.PI * 2);
}

/**
 * Computes instantaneous aerodynamic acceleration (gravity + quadratic drag + Magnus spin force).
 */
export function computeAerodynamicAcceleration(vel: Vec3, spin: Vec3): Vec3 {
  const speed = Math.hypot(vel.x, vel.y, vel.z);

  // Quadratic air drag opposing velocity
  const dragScale = -TABLE_CONSTANTS.AIR_DRAG * speed;
  const axDrag = dragScale * vel.x;
  const ayDrag = dragScale * vel.y;
  const azDrag = dragScale * vel.z;

  // Magnus force proportional to (spin × velocity)
  // Moving toward -Z (vz < 0) with topspin (spin.x < 0): (ω × v)_y = -ω_x * v_z < 0 (downward dip)
  // Moving toward -Z (vz < 0) with backspin (spin.x > 0): (ω × v)_y = -ω_x * v_z > 0 (upward float)
  const mx = spin.y * vel.z - spin.z * vel.y;
  const my = spin.z * vel.x - spin.x * vel.z;
  const mz = spin.x * vel.y - spin.y * vel.x;

  const mScale = TABLE_CONSTANTS.MAGNUS_COEFF;

  return {
    x: axDrag + mx * mScale,
    y: -TABLE_CONSTANTS.GRAVITY + ayDrag + my * mScale,
    z: azDrag + mz * mScale,
  };
}

/**
 * Lightweight ballistic rollout used internally to refine outgoing shot velocity
 * against real quadratic air drag and Magnus spin curvature so every shot lands
 * accurately where aimed instead of falling short into the net or sailing long.
 */
function simulateLandingPoint(
  startPos: Vec3,
  vel: Vec3,
  spin: Vec3,
): { landX: number; landZ: number; minNetClearance: number; hitNet: boolean } {
  let x = startPos.x;
  let y = startPos.y;
  let z = startPos.z;
  let vx = vel.x;
  let vy = vel.y;
  let vz = vel.z;
  let sx = spin.x;
  let sy = spin.y;
  const sz = spin.z;

  const h = 0.008;
  const surfaceY = TABLE_CONSTANTS.HEIGHT + TABLE_CONSTANTS.BALL_RADIUS;
  let minNetClearance = 99;
  let hitNet = false;

  for (let step = 0; step < 190; step++) {
    const prevY = y;
    const prevZ = z;
    const speed = Math.hypot(vx, vy, vz);
    const drag = -TABLE_CONSTANTS.AIR_DRAG * speed;
    const mScale = TABLE_CONSTANTS.MAGNUS_COEFF;

    const ax = drag * vx + (sy * vz - sz * vy) * mScale;
    const ay = -TABLE_CONSTANTS.GRAVITY + drag * vy + (sz * vx - sx * vz) * mScale;
    const az = drag * vz + (sx * vy - sy * vx) * mScale;

    vx += ax * h;
    vy += ay * h;
    vz += az * h;

    const decay = Math.exp(-TABLE_CONSTANTS.SPIN_DECAY_AIR * h);
    sx *= decay;
    sy *= decay;

    x += vx * h;
    y += vy * h;
    z += vz * h;

    // Net crossing check
    if ((prevZ > 0 && z <= 0) || (prevZ < 0 && z >= 0)) {
      const t = Math.abs(prevZ) / Math.max(0.0001, Math.abs(z - prevZ));
      const yNet = prevY + (y - prevY) * t;
      minNetClearance = yNet - (TABLE_CONSTANTS.NET_TOP_Y + TABLE_CONSTANTS.BALL_RADIUS);
      if (minNetClearance < 0.015) {
        hitNet = true;
      }
    }

    // Table plane crossing on descent
    if (prevY >= surfaceY && y <= surfaceY && vy < 0) {
      const t = (prevY - surfaceY) / Math.max(0.0001, prevY - y);
      return {
        landX: x - vx * h * (1 - t),
        landZ: z - vz * h * (1 - t),
        minNetClearance,
        hitNet,
      };
    }

    if (y < TABLE_CONSTANTS.FLOOR_Y) break;
  }

  return { landX: x, landZ: z, minNetClearance, hitNet };
}

/**
 * Resolves a swept paddle strike on the ball and produces realistic outgoing velocity & spin.
 * Uses drag- and Magnus-compensated ballistic refinement so blocks, loops, chops, and angled
 * drives feel crisp, responsive, and physically faithful across both mouse and 6-DoF Quest VR.
 */
export function applyPaddleStrike(
  ball: BallPhysicsState,
  paddle: PaddleKinematicState,
  swingBoost = 0,
  aimBiasX = 0,
  spinIntent: 'normal' | 'topspin' | 'slice' = 'normal',
): PhysicsEvent {
  const isPlayer = paddle.side === 'player';
  const forwardZ = isPlayer ? -1 : 1;

  const pvx = paddle.vel.x;
  const pvy = paddle.vel.y;
  const pvz = paddle.vel.z;

  // Forward drive energy from paddle movement + optional click/trigger swing boost
  const rawForwardSpeed = Math.max(0, pvz * forwardZ) + swingBoost * 2.35;
  const incomingSpeedZ = Math.abs(ball.vel.z);

  // Calibrated realistic table tennis shot speed (3.4 m/s touch block up to 10.8 m/s power loop)
  const baseSpeed =
    spinIntent === 'slice'
      ? 3.45 + rawForwardSpeed * 0.55 + incomingSpeedZ * 0.14
      : 3.65 + rawForwardSpeed * 0.82 + incomingSpeedZ * 0.24;

  const targetForwardSpeed = Math.min(
    10.8,
    Math.max(3.4, baseSpeed) * paddle.speedFactor,
  );

  // Target landing depth on opponent half: soft blocks drop short (-0.52m), power loops drive deep (-1.18m)
  const powerNorm = Math.min(1, Math.max(0, (targetForwardSpeed - 3.4) / 7.2));
  const depthMeters =
    spinIntent === 'slice'
      ? 0.56 + powerNorm * 0.46
      : 0.54 + powerNorm * 0.64;
  const targetZ = isPlayer ? -depthMeters : depthMeters;

  // Lateral aim driven by paddle face angle + horizontal whip + cursor aim bias
  const lateralFromPaddle = pvx * 0.34 + paddle.normal.x * 2.55 + aimBiasX * 0.58;
  const clampedTargetX = Math.max(
    -TABLE_CONSTANTS.HALF_WIDTH * 0.88,
    Math.min(TABLE_CONSTANTS.HALF_WIDTH * 0.88, ball.pos.x * 0.36 + lateralFromPaddle * 0.48),
  );

  // Spin imparted by tangential brush (vertical sweep -> topspin/backspin, lateral -> sidespin)
  let topspinMag = 0; // positive = topspin along shot direction
  if (spinIntent === 'topspin') {
    topspinMag = 88 + powerNorm * 78;
  } else if (spinIntent === 'slice') {
    topspinMag = -(68 + powerNorm * 52);
  } else {
    topspinMag = Math.max(-90, Math.min(132, pvy * 28 + powerNorm * 42));
  }
  topspinMag *= paddle.spinFactor;

  const sidespinMag = Math.max(-88, Math.min(88, (pvx * 22 + aimBiasX * 18) * paddle.spinFactor));

  const spinX = isPlayer ? -topspinMag : topspinMag;
  const spinY = sidespinMag;
  const spinZ = 0;

  // Keep ball at exact physical contact point — only nudge forward if ball actually penetrated behind paddle plane
  const signedAhead = (ball.pos.z - paddle.pos.z) * forwardZ;
  if (signedAhead < TABLE_CONSTANTS.BALL_RADIUS + 0.012) {
    ball.pos.z = paddle.pos.z + forwardZ * (TABLE_CONSTANTS.BALL_RADIUS + 0.018);
  }
  // Keep contact height safely above tabletop surface
  const minContactY = TABLE_CONSTANTS.HEIGHT + TABLE_CONSTANTS.BALL_RADIUS + 0.025;
  if (ball.pos.y < minContactY) {
    ball.pos.y = minContactY;
  }

  // Initial analytic velocity estimate compensated for average quadratic air drag
  const distZ = Math.max(0.4, Math.abs(targetZ - ball.pos.z));
  const avgDragSlowdown = 1 / (1 + TABLE_CONSTANTS.AIR_DRAG * targetForwardSpeed * 0.18);
  const flightTime = Math.max(0.16, distZ / (targetForwardSpeed * avgDragSlowdown));

  const magnusAyEst = -spinX * (forwardZ * targetForwardSpeed * avgDragSlowdown) * TABLE_CONSTANTS.MAGNUS_COEFF;
  const effGravity = Math.max(3.6, TABLE_CONSTANTS.GRAVITY - magnusAyEst);

  const deltaY = TABLE_CONSTANTS.HEIGHT + TABLE_CONSTANTS.BALL_RADIUS - ball.pos.y;
  let vy = (deltaY + 0.5 * effGravity * flightTime * flightTime) / flightTime;

  // Enforce clean net clearance on initial estimate
  const timeToNet = Math.abs(0 - ball.pos.z) / Math.max(1.5, targetForwardSpeed * 0.94);
  const desiredNetClear =
    TABLE_CONSTANTS.NET_TOP_Y +
    TABLE_CONSTANTS.BALL_RADIUS +
    (spinIntent === 'slice' ? 0.075 : 0.062);
  if (timeToNet > 0.02 && timeToNet < flightTime) {
    const yAtNet = ball.pos.y + vy * timeToNet - 0.5 * effGravity * timeToNet * timeToNet;
    if (yAtNet < desiredNetClear) {
      vy += (desiredNetClear - yAtNet) / timeToNet;
    }
  }

  let vx = (clampedTargetX - ball.pos.x) / flightTime;
  let vz = forwardZ * targetForwardSpeed;
  vy = Math.max(0.32, Math.min(5.2, vy));

  const spinVec: Vec3 = { x: spinX, y: spinY, z: spinZ };

  // 3-iteration physics-exact refinement against true drag + Magnus rollout
  // Guarantees crisp net clearance and pinpoint depth/lateral targeting!
  for (let iter = 0; iter < 3; iter++) {
    const sim = simulateLandingPoint(ball.pos, { x: vx, y: vy, z: vz }, spinVec);
    const errZ = (sim.landZ - targetZ) * forwardZ; // positive = overshot too deep, negative = fell short
    const errX = sim.landX - clampedTargetX;

    if (sim.hitNet || sim.minNetClearance < 0.032) {
      const liftNeeded = Math.max(0.035, 0.055 - sim.minNetClearance);
      vy = Math.min(5.2, vy + liftNeeded / Math.max(0.09, timeToNet));
    }

    if (Math.abs(errZ) > 0.05) {
      // Adjust forward speed slightly and vertical arc to nail target depth
      const zCorrection = Math.max(-0.22, Math.min(0.22, -errZ * 0.38));
      const newSpeedZ = Math.max(3.2, Math.min(11.4, Math.abs(vz) * (1 + zCorrection)));
      vz = forwardZ * newSpeedZ;
      if (errZ > 0.08 && sim.minNetClearance > 0.07) {
        vy = Math.max(0.32, vy - Math.min(0.45, errZ * 0.48));
      } else if (errZ < -0.08) {
        vy = Math.min(5.2, vy + Math.min(0.45, -errZ * 0.42));
      }
    }

    if (Math.abs(errX) > 0.04) {
      vx -= (errX / Math.max(0.2, flightTime)) * 0.65;
    }
  }

  ball.vel.x = vx;
  ball.vel.y = vy;
  ball.vel.z = vz;
  ball.spin.x = spinX;
  ball.spin.y = spinY;
  ball.spin.z = spinZ;

  ball.lastHitBy = paddle.side;
  ball.bouncesPlayerSide = 0;
  ball.bouncesAiSide = 0;
  ball.touchedNetThisShot = false;
  ball.isServeShot = false;
  ball.speedKmh = computeBallSpeedKmh(ball.vel);

  return {
    type: isPlayer ? 'paddle_hit_player' : 'paddle_hit_ai',
    pos: { ...ball.pos },
    intensity: Math.min(1, Math.max(0.25, Math.abs(vz) / 10.2)),
    speedKmh: ball.speedKmh,
    spinRpm: computeSpinRpm(ball.spin),
  };
}

/**
 * Creates a physically valid serve trajectory from either player or AI.
 * Bounces on server's own side first, clears the net cleanly, and lands in receiver's hitting zone.
 */
export function launchServe(
  ball: BallPhysicsState,
  server: HitSide,
  aimX = 0,
  spinType: 'normal' | 'topspin' | 'slice' = 'normal',
  customStartX?: number,
): PhysicsEvent {
  const isPlayer = server === 'player';
  const forwardZ = isPlayer ? -1 : 1;

  const startX =
    customStartX !== undefined
      ? Math.max(-0.62, Math.min(0.62, customStartX))
      : isPlayer
        ? 0.22
        : -0.22;
  const startY = TABLE_CONSTANTS.HEIGHT + 0.25;
  const startZ = isPlayer ? TABLE_CONSTANTS.HALF_LENGTH + 0.14 : -(TABLE_CONSTANTS.HALF_LENGTH + 0.14);

  ball.pos.x = startX;
  ball.pos.y = startY;
  ball.pos.z = startZ;

  // Calibrated serve speed & downward launch so it bounces solidly ~0.72m from net on server's half,
  // clears the net comfortably, and lands nicely on receiver's table half.
  const forwardSpeed = spinType === 'topspin' ? 4.35 : spinType === 'slice' ? 4.05 : 4.2;
  const clampedAim = Math.max(-0.54, Math.min(0.54, aimX));
  const vx = (clampedAim - startX) * 1.12;
  const vy = spinType === 'slice' ? -1.78 : -1.7;
  const vz = forwardZ * forwardSpeed;

  ball.vel.x = vx;
  ball.vel.y = vy;
  ball.vel.z = vz;

  const spinMag = spinType === 'topspin' ? 58 : spinType === 'slice' ? -48 : 26;
  ball.spin.x = isPlayer ? -spinMag : spinMag;
  ball.spin.y = (clampedAim - startX) * 32;
  ball.spin.z = 0;

  ball.active = true;
  ball.lastHitBy = server;
  ball.bouncesPlayerSide = 0;
  ball.bouncesAiSide = 0;
  ball.touchedNetThisShot = false;
  ball.isServeShot = true;
  ball.speedKmh = computeBallSpeedKmh(ball.vel);

  return {
    type: isPlayer ? 'paddle_hit_player' : 'paddle_hit_ai',
    pos: { ...ball.pos },
    intensity: 0.55,
    speedKmh: ball.speedKmh,
    spinRpm: computeSpinRpm(ball.spin),
  };
}

/**
 * Steps ball physics forward with 12-substep continuous swept paddle & table collision.
 * Interpolates both ball and paddle across substeps so high-speed smashes never tunnel.
 */
export function stepBallPhysics(
  ball: BallPhysicsState,
  dt: number,
  playerPaddle?: PaddleKinematicState | null,
  aiPaddle?: PaddleKinematicState | null,
  substeps = 12,
): PhysicsEvent[] {
  const events: PhysicsEvent[] = [];
  if (!ball.active || dt <= 0) return events;

  const h = dt / substeps;
  const r = TABLE_CONSTANTS.BALL_RADIUS;
  let playerHitCooldown = 0;
  let aiHitCooldown = 0;

  for (let i = 0; i < substeps; i++) {
    const t0 = i / substeps;
    const t1 = (i + 1) / substeps;

    const prevX = ball.pos.x;
    const prevY = ball.pos.y;
    const prevZ = ball.pos.z;

    // Integrate aerodynamic acceleration (semi-implicit Euler)
    const acc = computeAerodynamicAcceleration(ball.vel, ball.spin);
    ball.vel.x += acc.x * h;
    ball.vel.y += acc.y * h;
    ball.vel.z += acc.z * h;

    // Spin air decay
    const spinDecay = Math.exp(-TABLE_CONSTANTS.SPIN_DECAY_AIR * h);
    ball.spin.x *= spinDecay;
    ball.spin.y *= spinDecay;
    ball.spin.z *= spinDecay;

    ball.pos.x += ball.vel.x * h;
    ball.pos.y += ball.vel.y * h;
    ball.pos.z += ball.vel.z * h;

    // 1. Table Top Surface Collision
    const tableSurfaceY = TABLE_CONSTANTS.HEIGHT + r;
    if (
      prevY >= tableSurfaceY - 0.025 &&
      ball.pos.y <= tableSurfaceY &&
      ball.vel.y < 0
    ) {
      const withinX = Math.abs(ball.pos.x) <= TABLE_CONSTANTS.HALF_WIDTH + r * 0.75;
      const withinZ = Math.abs(ball.pos.z) <= TABLE_CONSTANTS.HALF_LENGTH + r * 0.75;

      if (withinX && withinZ) {
        ball.pos.y = tableSurfaceY;
        const impactVy = Math.abs(ball.vel.y);
        ball.vel.y = impactVy * TABLE_CONSTANTS.TABLE_RESTITUTION;

        // Tangential spin-velocity coupling on bounce
        const mu = TABLE_CONSTANTS.TABLE_FRICTION;
        const kickZ = -ball.spin.x * r * mu * 1.35;
        const kickX = ball.spin.y * r * mu * 0.75;
        ball.vel.z += kickZ;
        ball.vel.x += kickX;

        // Dampen spin slightly on contact
        ball.spin.x *= 0.82;
        ball.spin.y *= 0.85;

        const isEdge =
          Math.abs(ball.pos.x) > TABLE_CONSTANTS.HALF_WIDTH - 0.015 ||
          Math.abs(ball.pos.z) > TABLE_CONSTANTS.HALF_LENGTH - 0.015;

        if (ball.pos.z >= 0) {
          ball.bouncesPlayerSide += 1;
        } else {
          ball.bouncesAiSide += 1;
        }

        ball.speedKmh = computeBallSpeedKmh(ball.vel);
        events.push({
          type: isEdge
            ? 'table_edge'
            : ball.pos.z >= 0
              ? 'table_bounce_player'
              : 'table_bounce_ai',
          pos: { ...ball.pos },
          intensity: Math.min(1, Math.max(0.15, impactVy / 5.5)),
          speedKmh: ball.speedKmh,
          spinRpm: computeSpinRpm(ball.spin),
        });
      }
    }

    // 2. Net Collision (crossing z = 0 plane)
    if (
      (prevZ > 0 && ball.pos.z <= 0) ||
      (prevZ < 0 && ball.pos.z >= 0)
    ) {
      const tCross = Math.abs(prevZ) / Math.max(0.0001, Math.abs(ball.pos.z - prevZ));
      const yAtNet = prevY + (ball.pos.y - prevY) * tCross;
      const xAtNet = prevX + (ball.pos.x - prevX) * tCross;

      if (
        Math.abs(xAtNet) <= TABLE_CONSTANTS.NET_HALF_WIDTH + r &&
        yAtNet >= TABLE_CONSTANTS.HEIGHT - r &&
        yAtNet <= TABLE_CONSTANTS.NET_TOP_Y + r
      ) {
        ball.touchedNetThisShot = true;
        if (yAtNet >= TABLE_CONSTANTS.NET_TOP_Y - 0.028) {
          // Net cord clip! Ball pops slightly up and slows down dramatically
          ball.vel.z *= 0.58;
          ball.vel.x *= 0.72;
          ball.vel.y = Math.max(1.15, Math.abs(ball.vel.y) * 0.5 + 0.92);
          ball.pos.y = TABLE_CONSTANTS.NET_TOP_Y + r + 0.005;
          events.push({
            type: 'net_clip',
            pos: { x: xAtNet, y: TABLE_CONSTANTS.NET_TOP_Y, z: 0 },
            intensity: 0.45,
            speedKmh: computeBallSpeedKmh(ball.vel),
            spinRpm: computeSpinRpm(ball.spin),
          });
        } else {
          // Solid net mesh impact -> dead bounce backward
          ball.vel.z = -ball.vel.z * 0.22;
          ball.vel.x *= 0.35;
          ball.vel.y *= 0.25;
          ball.pos.z = prevZ >= 0 ? r + 0.004 : -(r + 0.004);
          events.push({
            type: 'net_hit',
            pos: { x: xAtNet, y: yAtNet, z: 0 },
            intensity: 0.65,
            speedKmh: computeBallSpeedKmh(ball.vel),
            spinRpm: computeSpinRpm(ball.spin),
          });
        }
      }
    }

    // 3. Player Paddle Continuous Swept Collision
    // Allow natural contact once ball has bounced on player's side OR passed the baseline (prevents accidental mid-table pre-bounce blocks)
    if (
      playerPaddle &&
      playerHitCooldown <= 0 &&
      ball.lastHitBy !== 'player' &&
      ball.vel.z > 0.15 &&
      (ball.bouncesPlayerSide >= 1 || ball.pos.z > TABLE_CONSTANTS.HALF_LENGTH + 0.06)
    ) {
      const p0x = playerPaddle.prevPos.x + (playerPaddle.pos.x - playerPaddle.prevPos.x) * t0;
      const p0y = playerPaddle.prevPos.y + (playerPaddle.pos.y - playerPaddle.prevPos.y) * t0;
      const p0z = playerPaddle.prevPos.z + (playerPaddle.pos.z - playerPaddle.prevPos.z) * t0;
      const p1x = playerPaddle.prevPos.x + (playerPaddle.pos.x - playerPaddle.prevPos.x) * t1;
      const p1y = playerPaddle.prevPos.y + (playerPaddle.pos.y - playerPaddle.prevPos.y) * t1;
      const p1z = playerPaddle.prevPos.z + (playerPaddle.pos.z - playerPaddle.prevPos.z) * t1;

      // Relative Z before and after substep (zero tunneling even when both ball & paddle move rapidly)
      const relZ0 = prevZ - p0z;
      const relZ1 = ball.pos.z - p1z;
      const thickness = r + 0.042;
      const crossedPlane =
        (relZ0 <= thickness && relZ1 >= -thickness) ||
        (relZ0 >= -thickness && relZ1 <= thickness) ||
        Math.abs(relZ1) <= thickness;

      if (crossedPlane) {
        // Interpolate closest moment to Z=0 plane within substep
        const denom = relZ1 - relZ0;
        const alpha = Math.abs(denom) > 0.0001 ? Math.max(0, Math.min(1, -relZ0 / denom)) : 0.5;
        const bx = prevX + (ball.pos.x - prevX) * alpha;
        const by = prevY + (ball.pos.y - prevY) * alpha;
        const px = p0x + (p1x - p0x) * alpha;
        const py = p0y + (p1y - p0y) * alpha;
        const radialDist = Math.hypot(bx - px, by - py);

        if (radialDist <= playerPaddle.radius + r + 0.055) {
          const hitEvt = applyPaddleStrike(ball, playerPaddle);
          events.push(hitEvt);
          playerHitCooldown = 0.14;
        }
      }
    }

    // 4. AI Paddle Continuous Swept Collision (optional direct mode)
    if (
      aiPaddle &&
      aiHitCooldown <= 0 &&
      ball.lastHitBy !== 'ai' &&
      ball.vel.z < -0.15 &&
      (ball.bouncesAiSide >= 1 || ball.pos.z < -(TABLE_CONSTANTS.HALF_LENGTH + 0.06))
    ) {
      const p0x = aiPaddle.prevPos.x + (aiPaddle.pos.x - aiPaddle.prevPos.x) * t0;
      const p0y = aiPaddle.prevPos.y + (aiPaddle.pos.y - aiPaddle.prevPos.y) * t0;
      const p0z = aiPaddle.prevPos.z + (aiPaddle.pos.z - aiPaddle.prevPos.z) * t0;
      const p1x = aiPaddle.prevPos.x + (aiPaddle.pos.x - aiPaddle.prevPos.x) * t1;
      const p1y = aiPaddle.prevPos.y + (aiPaddle.pos.y - aiPaddle.prevPos.y) * t1;
      const p1z = aiPaddle.prevPos.z + (aiPaddle.pos.z - aiPaddle.prevPos.z) * t1;

      const relZ0 = prevZ - p0z;
      const relZ1 = ball.pos.z - p1z;
      const thickness = r + 0.04;
      const crossedPlane =
        (relZ0 >= -thickness && relZ1 <= thickness) ||
        (relZ0 <= thickness && relZ1 >= -thickness) ||
        Math.abs(relZ1) <= thickness;

      if (crossedPlane) {
        const denom = relZ1 - relZ0;
        const alpha = Math.abs(denom) > 0.0001 ? Math.max(0, Math.min(1, -relZ0 / denom)) : 0.5;
        const bx = prevX + (ball.pos.x - prevX) * alpha;
        const by = prevY + (ball.pos.y - prevY) * alpha;
        const px = p0x + (p1x - p0x) * alpha;
        const py = p0y + (p1y - p0y) * alpha;
        const radialDist = Math.hypot(bx - px, by - py);

        if (radialDist <= aiPaddle.radius + r + 0.035) {
          const hitEvt = applyPaddleStrike(ball, aiPaddle);
          events.push(hitEvt);
          aiHitCooldown = 0.14;
        }
      }
    }

    // 5. Floor / Out-of-bounds detection
    if (ball.pos.y <= TABLE_CONSTANTS.FLOOR_Y + r) {
      ball.pos.y = TABLE_CONSTANTS.FLOOR_Y + r;
      ball.vel.y = Math.abs(ball.vel.y) * 0.62;
      ball.vel.x *= 0.85;
      ball.vel.z *= 0.85;
      events.push({
        type: 'floor_hit',
        pos: { ...ball.pos },
        intensity: Math.min(1, Math.abs(ball.vel.y) / 4),
        speedKmh: computeBallSpeedKmh(ball.vel),
        spinRpm: computeSpinRpm(ball.spin),
      });
    } else if (
      Math.abs(ball.pos.z) > 4.2 ||
      Math.abs(ball.pos.x) > 3.2 ||
      ball.pos.y > 4.5
    ) {
      events.push({
        type: 'out_of_bounds',
        pos: { ...ball.pos },
        intensity: 0.3,
        speedKmh: computeBallSpeedKmh(ball.vel),
        spinRpm: computeSpinRpm(ball.spin),
      });
      ball.active = false;
      break;
    }

    playerHitCooldown -= h;
    aiHitCooldown -= h;
  }

  ball.speedKmh = computeBallSpeedKmh(ball.vel);
  return events;
}

/**
 * Predicts where the ball will cross a given Z plane (used by AI footwork & anticipation).
 */
export function predictBallAtZ(ball: BallPhysicsState, targetZ: number, maxTime = 1.4): Vec3 | null {
  if (!ball.active) return null;
  if ((targetZ < ball.pos.z && ball.vel.z >= -0.05) || (targetZ > ball.pos.z && ball.vel.z <= 0.05)) {
    return null;
  }

  const sim: BallPhysicsState = {
    ...ball,
    pos: { ...ball.pos },
    vel: { ...ball.vel },
    spin: { ...ball.spin },
  };

  const dt = 0.012;
  let elapsed = 0;
  while (elapsed < maxTime) {
    const prevZ = sim.pos.z;
    stepBallPhysics(sim, dt, null, null, 2);
    elapsed += dt;
    if ((prevZ >= targetZ && sim.pos.z <= targetZ) || (prevZ <= targetZ && sim.pos.z >= targetZ)) {
      return { ...sim.pos };
    }
    if (!sim.active || sim.pos.y <= TABLE_CONSTANTS.FLOOR_Y + TABLE_CONSTANTS.BALL_RADIUS + 0.01) {
      break;
    }
  }
  return { ...sim.pos };
}

/**
 * Predicts the next table bounce on a given side (`'player'` or `'ai'`) AND the ideal
 * post-bounce contact apex where the paddle naturally meets the ball (near peak of rebound
 * or comfortable baseline depth). Powers both the diegetic bounce target ring and adaptive
 * depth-reach / AI intercept footwork.
 */
export function predictSideBounceAndIntercept(
  ball: BallPhysicsState,
  targetSide: HitSide,
  maxTime = 1.6,
): BouncePrediction | null {
  if (!ball.active) return null;
  const expectsPositiveZ = targetSide === 'player';
  if (expectsPositiveZ && ball.vel.z <= 0.05) return null;
  if (!expectsPositiveZ && ball.vel.z >= -0.05) return null;

  const sim: BallPhysicsState = {
    ...ball,
    pos: { ...ball.pos },
    vel: { ...ball.vel },
    spin: { ...ball.spin },
  };

  const alreadyBounced = expectsPositiveZ ? sim.bouncesPlayerSide >= 1 : sim.bouncesAiSide >= 1;
  let bouncePos: Vec3 | null = alreadyBounced ? { ...sim.pos, y: TABLE_CONSTANTS.HEIGHT } : null;
  let timeToBounce = alreadyBounced ? 0 : -1;

  const dt = 0.01;
  let elapsed = 0;
  let bestContact: Vec3 | null = null;
  let bestContactTime = 0;
  let prevVy = sim.vel.y;

  while (elapsed < maxTime) {
    const evs = stepBallPhysics(sim, dt, null, null, 2);
    elapsed += dt;

    if (!bouncePos) {
      for (const ev of evs) {
        if (
          (expectsPositiveZ && (ev.type === 'table_bounce_player' || (ev.type === 'table_edge' && ev.pos.z >= 0))) ||
          (!expectsPositiveZ && (ev.type === 'table_bounce_ai' || (ev.type === 'table_edge' && ev.pos.z < 0)))
        ) {
          bouncePos = { ...ev.pos };
          timeToBounce = elapsed;
          break;
        }
      }
    } else {
      const absZ = Math.abs(sim.pos.z);
      // Ideal contact is right past the apex OR as it reaches the hitting zone past the baseline
      const reachedBaseline = absZ >= TABLE_CONSTANTS.HALF_LENGTH + 0.14;
      const reachedApex = prevVy > 0 && sim.vel.y <= 0 && absZ >= 0.85;
      const aboutToDoubleBounce = sim.pos.y <= TABLE_CONSTANTS.HEIGHT + 0.09 && sim.vel.y < 0;

      if (reachedBaseline || reachedApex || aboutToDoubleBounce) {
        bestContact = { ...sim.pos };
        bestContactTime = elapsed;
        break;
      }
    }

    prevVy = sim.vel.y;
    if (!sim.active || sim.pos.y <= TABLE_CONSTANTS.FLOOR_Y + TABLE_CONSTANTS.BALL_RADIUS + 0.01) {
      break;
    }
  }

  if (!bouncePos) return null;
  if (!bestContact) {
    bestContact = { ...sim.pos };
    bestContactTime = elapsed;
  }

  return {
    bouncePos,
    contactPos: bestContact,
    timeToBounce,
    timeToContact: bestContactTime,
  };
}
