/**
 * Pure, decoupled 3D table tennis physics engine with Magnus spin aerodynamics,
 * tangential bounce spin-coupling, net let/clip dynamics, and paddle strike kinematics.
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
  PADDLE_RADIUS: 0.088, // Slightly forgiving real-scale rubber head for crisp VR/mouse feel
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
  // Note: If ball travels toward -Z (vz < 0) with topspin (spin.x < 0):
  // (ω × v)_y = ω_z * v_x - ω_x * v_z = 0 - (neg)*(neg) = NEGATIVE (downward dip!)
  // If ball travels toward -Z (vz < 0) with backspin (spin.x > 0):
  // (ω × v)_y = -(pos)*(neg) = POSITIVE (upward float!)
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
 * Resolves a swept paddle strike on the ball and produces realistic outgoing velocity & spin.
 * Includes subtle, physically plausible table-targeting assist for ergonomic 1st-person desktop/VR play.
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

  // Base incoming speed + paddle stroke velocity
  const pvx = paddle.vel.x;
  const pvy = paddle.vel.y;
  const pvz = paddle.vel.z;

  // Forward drive energy from paddle movement + optional click/trigger swing boost
  const rawForwardSpeed = Math.max(0, pvz * forwardZ) + swingBoost * 2.2;
  const incomingSpeedZ = Math.abs(ball.vel.z);

  // Calibrated realistic table tennis shot speed (3.2 m/s gentle touch up to 11.5 m/s power loop)
  const targetForwardSpeed = Math.min(
    11.4,
    Math.max(3.35, 3.6 + rawForwardSpeed * 0.85 + incomingSpeedZ * 0.24) * paddle.speedFactor,
  );

  // Target landing depth on opponent half so normal returns clear the net cleanly and land realistically
  const powerNorm = Math.min(1, Math.max(0, (targetForwardSpeed - 3.35) / 7.5));
  const targetZ = isPlayer
    ? -(0.48 + powerNorm * 0.72) // Opponent table half (-0.48m to -1.20m)
    : 0.48 + powerNorm * 0.72; // Player table half (+0.48m to +1.20m)

  // Lateral aim driven by paddle face angle + horizontal sweep + cursor aim bias
  const lateralFromPaddle = pvx * 0.38 + paddle.normal.x * 2.8 + aimBiasX * 0.45;
  const clampedTargetX = Math.max(
    -TABLE_CONSTANTS.HALF_WIDTH * 0.92,
    Math.min(TABLE_CONSTANTS.HALF_WIDTH * 0.92, ball.pos.x * 0.42 + lateralFromPaddle * 0.46),
  );

  // Compute spin imparted by tangential brush (vertical sweep -> topspin/backspin, lateral -> sidespin)
  let topspinMag = 0; // positive = topspin along shot direction
  if (spinIntent === 'topspin') {
    topspinMag = 85 + powerNorm * 75;
  } else if (spinIntent === 'slice') {
    topspinMag = -(65 + powerNorm * 50);
  } else {
    // Natural brush from vertical paddle velocity
    topspinMag = Math.max(-95, Math.min(130, pvy * 28 + powerNorm * 38));
  }
  topspinMag *= paddle.spinFactor;

  const sidespinMag = Math.max(-90, Math.min(90, pvx * 22 * paddle.spinFactor));

  // Spin vector in world coordinates:
  // When shooting toward -Z (player), topspin corresponds to spin.x < 0
  // When shooting toward +Z (ai), topspin corresponds to spin.x > 0
  const spinX = isPlayer ? -topspinMag : topspinMag;
  const spinY = sidespinMag;
  const spinZ = 0;

  // Solve ballistic arc so ball clears net (y > 0.95m at z=0) and lands near targetZ, accounting for Magnus vertical lift/dip
  const distZ = Math.abs(targetZ - ball.pos.z);
  const flightTime = Math.max(0.18, distZ / targetForwardSpeed);

  // Effective gravity including Magnus vertical acceleration estimate
  const magnusAyEst = -spinX * (forwardZ * targetForwardSpeed) * TABLE_CONSTANTS.MAGNUS_COEFF;
  const effGravity = Math.max(3.5, TABLE_CONSTANTS.GRAVITY - magnusAyEst);

  // Required vertical velocity to hit table surface at targetZ after flightTime
  const deltaY = TABLE_CONSTANTS.HEIGHT + TABLE_CONSTANTS.BALL_RADIUS - ball.pos.y;
  let vy = (deltaY + 0.5 * effGravity * flightTime * flightTime) / flightTime;

  // Ensure clearance over net if ball is starting low
  const timeToNet = Math.abs(0 - ball.pos.z) / targetForwardSpeed;
  if (timeToNet > 0.02 && timeToNet < flightTime) {
    const yAtNet = ball.pos.y + vy * timeToNet - 0.5 * effGravity * timeToNet * timeToNet;
    const desiredNetClearance = TABLE_CONSTANTS.NET_TOP_Y + 0.055 + (spinIntent === 'slice' ? 0.04 : 0);
    if (yAtNet < desiredNetClearance) {
      vy += (desiredNetClearance - yAtNet) / timeToNet;
    }
  }

  // Subtle realistic error only on extreme awkward reach or huge swing
  const vx = (clampedTargetX - ball.pos.x) / flightTime;
  const vz = forwardZ * targetForwardSpeed;

  ball.vel.x = vx;
  ball.vel.y = Math.max(0.35, Math.min(5.6, vy));
  ball.vel.z = vz;
  ball.spin.x = spinX;
  ball.spin.y = spinY;
  ball.spin.z = spinZ;

  // Push ball slightly ahead of paddle face to avoid double-triggering
  ball.pos.z = paddle.pos.z + forwardZ * (TABLE_CONSTANTS.BALL_RADIUS + 0.028);

  ball.lastHitBy = paddle.side;
  ball.bouncesPlayerSide = 0;
  ball.bouncesAiSide = 0;
  ball.touchedNetThisShot = false;
  ball.isServeShot = false;
  ball.speedKmh = computeBallSpeedKmh(ball.vel);

  return {
    type: isPlayer ? 'paddle_hit_player' : 'paddle_hit_ai',
    pos: { ...ball.pos },
    intensity: Math.min(1, Math.max(0.25, targetForwardSpeed / 10.5)),
    speedKmh: ball.speedKmh,
    spinRpm: computeSpinRpm(ball.spin),
  };
}

/**
 * Creates a physically valid serve trajectory from either player or AI.
 * Bounces on server's own side first, clears the net, and lands on receiver's half.
 */
export function launchServe(
  ball: BallPhysicsState,
  server: HitSide,
  aimX = 0,
  spinType: 'normal' | 'topspin' | 'slice' = 'normal',
): PhysicsEvent {
  const isPlayer = server === 'player';
  const forwardZ = isPlayer ? -1 : 1;

  const startX = isPlayer ? 0.24 : -0.24;
  const startY = TABLE_CONSTANTS.HEIGHT + 0.24;
  const startZ = isPlayer ? TABLE_CONSTANTS.HALF_LENGTH + 0.14 : -(TABLE_CONSTANTS.HALF_LENGTH + 0.14);

  ball.pos.x = startX;
  ball.pos.y = startY;
  ball.pos.z = startZ;

  // Serve bounces around 0.72m from net on server's side, then travels across net
  const forwardSpeed = 4.15;
  const clampedAim = Math.max(-0.52, Math.min(0.52, aimX));
  const vx = (clampedAim - startX) * 1.15;
  const vy = -1.65; // Downward strike so it bounces on server's half first!
  const vz = forwardZ * forwardSpeed;

  ball.vel.x = vx;
  ball.vel.y = vy;
  ball.vel.z = vz;

  const spinMag = spinType === 'topspin' ? 62 : spinType === 'slice' ? -55 : 28;
  ball.spin.x = isPlayer ? -spinMag : spinMag;
  ball.spin.y = (clampedAim - startX) * 35;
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
 * Steps ball physics forward with sub-stepping for accurate fast-ball collision detection.
 */
export function stepBallPhysics(
  ball: BallPhysicsState,
  dt: number,
  playerPaddle?: PaddleKinematicState | null,
  aiPaddle?: PaddleKinematicState | null,
  substeps = 10,
): PhysicsEvent[] {
  const events: PhysicsEvent[] = [];
  if (!ball.active || dt <= 0) return events;

  const h = dt / substeps;
  const r = TABLE_CONSTANTS.BALL_RADIUS;
  let playerHitCooldown = 0;
  let aiHitCooldown = 0;

  for (let i = 0; i < substeps; i++) {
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
      const withinX = Math.abs(ball.pos.x) <= TABLE_CONSTANTS.HALF_WIDTH + r * 0.7;
      const withinZ = Math.abs(ball.pos.z) <= TABLE_CONSTANTS.HALF_LENGTH + r * 0.7;

      if (withinX && withinZ) {
        ball.pos.y = tableSurfaceY;
        const impactVy = Math.abs(ball.vel.y);
        ball.vel.y = impactVy * TABLE_CONSTANTS.TABLE_RESTITUTION;

        // Tangential spin-velocity coupling on bounce:
        // Topspin kicks the ball forward; backspin checks/slows it; sidespin kicks sideways.
        const mu = TABLE_CONSTANTS.TABLE_FRICTION;
        const kickZ = -ball.spin.x * r * mu * 1.4;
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
          ball.vel.z *= 0.56;
          ball.vel.x *= 0.72;
          ball.vel.y = Math.max(1.1, Math.abs(ball.vel.y) * 0.5 + 0.9);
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

    // 3. Player Paddle Swept Collision (only when ball is moving toward player and hasn't just been hit by player)
    if (
      playerPaddle &&
      playerHitCooldown <= 0 &&
      ball.lastHitBy !== 'player' &&
      ball.vel.z > 0.2
    ) {
      const dx = ball.pos.x - playerPaddle.pos.x;
      const dy = ball.pos.y - playerPaddle.pos.y;
      const dz = ball.pos.z - playerPaddle.pos.z;
      const radialDist = Math.hypot(dx, dy);
      const crossedPlane =
        (prevZ <= playerPaddle.pos.z + 0.06 && ball.pos.z >= playerPaddle.pos.z - 0.06) ||
        Math.abs(dz) <= 0.075;

      if (crossedPlane && radialDist <= playerPaddle.radius + r + 0.045) {
        const hitEvt = applyPaddleStrike(ball, playerPaddle);
        events.push(hitEvt);
        playerHitCooldown = 0.12;
      }
    }

    // 4. AI Paddle Collision (when ball is moving toward AI)
    if (
      aiPaddle &&
      aiHitCooldown <= 0 &&
      ball.lastHitBy !== 'ai' &&
      ball.vel.z < -0.2
    ) {
      const dx = ball.pos.x - aiPaddle.pos.x;
      const dy = ball.pos.y - aiPaddle.pos.y;
      const dz = ball.pos.z - aiPaddle.pos.z;
      const radialDist = Math.hypot(dx, dy);
      const crossedPlane =
        (prevZ >= aiPaddle.pos.z - 0.06 && ball.pos.z <= aiPaddle.pos.z + 0.06) ||
        Math.abs(dz) <= 0.075;

      if (crossedPlane && radialDist <= aiPaddle.radius + r + 0.03) {
        const hitEvt = applyPaddleStrike(ball, aiPaddle);
        events.push(hitEvt);
        aiHitCooldown = 0.12;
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
