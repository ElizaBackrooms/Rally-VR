import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TABLE_CONSTANTS,
  createInitialBallState,
  computeAerodynamicAcceleration,
  stepBallPhysics,
  launchServe,
  applyPaddleStrike,
  PaddleKinematicState,
} from './physics';

test('Magnus force makes topspin dip faster downward than backspin', () => {
  const vel = { x: 0, y: 0, z: -8.0 }; // Shot from player toward AI (-Z)
  const topspin = { x: -120, y: 0, z: 0 };
  const backspin = { x: 120, y: 0, z: 0 };

  const accTop = computeAerodynamicAcceleration(vel, topspin);
  const accBack = computeAerodynamicAcceleration(vel, backspin);

  // Topspin adds downward acceleration (more negative Y)
  assert.ok(accTop.y < -TABLE_CONSTANTS.GRAVITY, 'Topspin should accelerate downward beyond gravity');
  // Backspin adds upward lift (less negative Y than gravity)
  assert.ok(accBack.y > -TABLE_CONSTANTS.GRAVITY, 'Backspin should generate upward lift');
  assert.ok(accTop.y < accBack.y);
});

test('Sidespin curves ball laterally along X', () => {
  const vel = { x: 0, y: 0, z: -7.5 };
  const rightSideSpin = { x: 0, y: 100, z: 0 };
  const leftSideSpin = { x: 0, y: -100, z: 0 };

  const accRight = computeAerodynamicAcceleration(vel, rightSideSpin);
  const accLeft = computeAerodynamicAcceleration(vel, leftSideSpin);

  assert.notEqual(Math.sign(accRight.x), Math.sign(accLeft.x));
  assert.ok(Math.abs(accRight.x) > 0.5);
});

test('Ball bounces realistically on table surface with spin coupling', () => {
  const ball = createInitialBallState();
  ball.active = true;
  ball.pos = { x: 0, y: TABLE_CONSTANTS.HEIGHT + 0.08, z: -0.6 };
  ball.vel = { x: 0, y: -3.0, z: -4.0 };
  ball.spin = { x: -90, y: 0, z: 0 }; // Topspin traveling -Z

  let bounced = false;
  for (let step = 0; step < 30; step++) {
    const events = stepBallPhysics(ball, 0.016);
    if (events.some((e) => e.type === 'table_bounce_ai')) {
      bounced = true;
      break;
    }
  }

  assert.equal(bounced, true, 'Ball should bounce on AI half of table');
  assert.equal(ball.bouncesAiSide, 1);
  assert.ok(ball.vel.y > 0, 'Ball should rebound upward after table bounce');
});

test('Player serve bounces on player half and crosses net to AI half', () => {
  const ball = createInitialBallState();
  launchServe(ball, 'player', 0.1, 'topspin');

  let hitPlayerHalf = false;
  let hitAiHalf = false;

  for (let i = 0; i < 120; i++) {
    const events = stepBallPhysics(ball, 0.016);
    for (const ev of events) {
      if (ev.type === 'table_bounce_player') hitPlayerHalf = true;
      if (ev.type === 'table_bounce_ai') hitAiHalf = true;
    }
    if (hitPlayerHalf && hitAiHalf) break;
  }

  assert.equal(hitPlayerHalf, true, 'Serve must bounce on server half first');
  assert.equal(hitAiHalf, true, 'Serve must clear net and land on opponent half');
});

test('Player paddle strike clears net and targets opponent table half', () => {
  const ball = createInitialBallState();
  ball.active = true;
  ball.pos = { x: 0.1, y: TABLE_CONSTANTS.HEIGHT + 0.18, z: 1.45 };
  ball.vel = { x: 0, y: -0.4, z: 4.2 };
  ball.lastHitBy = 'ai';
  ball.bouncesPlayerSide = 1;

  const paddle: PaddleKinematicState = {
    pos: { x: 0.1, y: TABLE_CONSTANTS.HEIGHT + 0.18, z: 1.48 },
    prevPos: { x: 0.1, y: TABLE_CONSTANTS.HEIGHT + 0.16, z: 1.54 },
    vel: { x: 0.2, y: 1.1, z: -2.4 },
    normal: { x: 0, y: 0.1, z: -0.99 },
    side: 'player',
    radius: TABLE_CONSTANTS.PADDLE_RADIUS,
    spinFactor: 1.0,
    speedFactor: 1.0,
  };

  const strikeEvt = applyPaddleStrike(ball, paddle, 1.0, 0, 'topspin');
  assert.equal(strikeEvt.type, 'paddle_hit_player');
  assert.ok(ball.vel.z < -3.0, 'Shot must travel toward AI half (-Z)');

  let landedOnAiHalf = false;
  for (let i = 0; i < 100; i++) {
    const events = stepBallPhysics(ball, 0.016);
    if (events.some((e) => e.type === 'table_bounce_ai')) {
      landedOnAiHalf = true;
      break;
    }
  }
  assert.equal(landedOnAiHalf, true, 'Returned shot should clear net and land on opponent table');
});
