import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TABLE_CONSTANTS,
  createInitialBallState,
  computeAerodynamicAcceleration,
  stepBallPhysics,
  launchServe,
  applyPaddleStrike,
  predictSideBounceAndIntercept,
  PaddleKinematicState,
} from './physics';

test('Magnus force makes topspin dip faster downward than backspin', () => {
  const vel = { x: 0, y: 0, z: -8.0 }; // Shot from player toward AI (-Z)
  const topspin = { x: -120, y: 0, z: 0 };
  const backspin = { x: 120, y: 0, z: 0 };

  const accTop = computeAerodynamicAcceleration(vel, topspin);
  const accBack = computeAerodynamicAcceleration(vel, backspin);

  assert.ok(accTop.y < -TABLE_CONSTANTS.GRAVITY, 'Topspin should accelerate downward beyond gravity');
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
  ball.spin = { x: -90, y: 0, z: 0 };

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

test('Player and AI serves bounce on server half, clear net, and land on receiver half across all spins', () => {
  for (const server of ['player', 'ai'] as const) {
    for (const spin of ['normal', 'topspin', 'slice'] as const) {
      const ball = createInitialBallState();
      launchServe(ball, server, server === 'player' ? -0.25 : 0.25, spin);

      let hitServerHalf = false;
      let hitReceiverHalf = false;
      let hitNetSolid = false;

      for (let i = 0; i < 140; i++) {
        const events = stepBallPhysics(ball, 0.016);
        for (const ev of events) {
          if (ev.type === 'net_hit') hitNetSolid = true;
          if (server === 'player') {
            if (ev.type === 'table_bounce_player') hitServerHalf = true;
            if (ev.type === 'table_bounce_ai') hitReceiverHalf = true;
          } else {
            if (ev.type === 'table_bounce_ai') hitServerHalf = true;
            if (ev.type === 'table_bounce_player') hitReceiverHalf = true;
          }
        }
        if (hitServerHalf && hitReceiverHalf) break;
      }

      assert.equal(hitNetSolid, false, `${server} ${spin} serve should not slam into net`);
      assert.equal(hitServerHalf, true, `${server} ${spin} serve must bounce on server half first`);
      assert.equal(hitReceiverHalf, true, `${server} ${spin} serve must clear net and land on receiver half`);
    }
  }
});

test('All player shot styles (block, drive, topspin loop, backspin slice) clear net and land on opponent half', () => {
  const cases: { name: string; boost: number; intent: 'normal' | 'topspin' | 'slice'; aimX: number; vz: number }[] = [
    { name: 'soft block', boost: 0, intent: 'normal', aimX: -0.2, vz: 0 },
    { name: 'crisp drive', boost: 1.18, intent: 'normal', aimX: 0.45, vz: -2.0 },
    { name: 'heavy topspin loop', boost: 1.38, intent: 'topspin', aimX: -0.55, vz: -3.2 },
    { name: 'low backspin chop', boost: 0.65, intent: 'slice', aimX: 0.35, vz: -0.8 },
  ];

  for (const c of cases) {
    const ball = createInitialBallState();
    ball.active = true;
    ball.pos = { x: 0.15, y: TABLE_CONSTANTS.HEIGHT + 0.17, z: 1.44 };
    ball.vel = { x: 0.1, y: -0.35, z: 4.4 };
    ball.lastHitBy = 'ai';
    ball.bouncesPlayerSide = 1;

    const paddle: PaddleKinematicState = {
      pos: { x: 0.15, y: TABLE_CONSTANTS.HEIGHT + 0.17, z: 1.48 },
      prevPos: { x: 0.15, y: TABLE_CONSTANTS.HEIGHT + 0.15, z: 1.54 },
      vel: { x: c.aimX * 1.1, y: c.intent === 'topspin' ? 1.8 : -0.6, z: c.vz },
      normal: { x: c.aimX * 0.25, y: 0.08, z: -0.96 },
      side: 'player',
      radius: TABLE_CONSTANTS.PADDLE_RADIUS,
      spinFactor: 1.0,
      speedFactor: 1.0,
    };

    const strikeEvt = applyPaddleStrike(ball, paddle, c.boost, c.aimX, c.intent);
    assert.equal(strikeEvt.type, 'paddle_hit_player');
    assert.ok(ball.vel.z < -3.0, `${c.name} must travel toward AI half (-Z)`);

    let landedOnAiHalf = false;
    let slammedNet = false;
    for (let i = 0; i < 120; i++) {
      const events = stepBallPhysics(ball, 0.016);
      if (events.some((e) => e.type === 'net_hit')) slammedNet = true;
      if (events.some((e) => e.type === 'table_bounce_ai' || e.type === 'table_edge')) {
        landedOnAiHalf = true;
        break;
      }
    }
    assert.equal(slammedNet, false, `${c.name} should clear the net cleanly`);
    assert.equal(landedOnAiHalf, true, `${c.name} should land cleanly on opponent table half`);
  }
});

test('Continuous swept paddle collision catches blazing fast incoming ball without tunneling', () => {
  const ball = createInitialBallState();
  ball.active = true;
  ball.pos = { x: 0.05, y: TABLE_CONSTANTS.HEIGHT + 0.22, z: 1.38 };
  ball.vel = { x: 0, y: 0.1, z: 11.5 }; // Blazing 41+ km/h smash
  ball.lastHitBy = 'ai';
  ball.bouncesPlayerSide = 1;

  const paddle: PaddleKinematicState = {
    prevPos: { x: 0.05, y: TABLE_CONSTANTS.HEIGHT + 0.22, z: 1.62 },
    pos: { x: 0.05, y: TABLE_CONSTANTS.HEIGHT + 0.22, z: 1.45 }, // Rapid counter-swing forward
    vel: { x: 0, y: 0.4, z: -6.5 },
    normal: { x: 0, y: 0.08, z: -0.99 },
    side: 'player',
    radius: TABLE_CONSTANTS.PADDLE_RADIUS,
    spinFactor: 1.0,
    speedFactor: 1.0,
  };

  const events = stepBallPhysics(ball, 0.032, paddle, null, 12);
  assert.ok(
    events.some((e) => e.type === 'paddle_hit_player'),
    'Swept collision must register hit even on fast opposing ball & paddle movement',
  );
  assert.ok(ball.vel.z < -3.0, 'Ball must reverse direction cleanly back across the net');
});

test('Sustained 12-shot continuous Player <-> AI back-and-forth rally runs cleanly without misses or faults', () => {
  const ball = createInitialBallState();
  launchServe(ball, 'player', 0.18, 'normal');

  const playerPaddle: PaddleKinematicState = {
    pos: { x: 0, y: TABLE_CONSTANTS.HEIGHT + 0.2, z: TABLE_CONSTANTS.HALF_LENGTH + 0.16 },
    prevPos: { x: 0, y: TABLE_CONSTANTS.HEIGHT + 0.2, z: TABLE_CONSTANTS.HALF_LENGTH + 0.16 },
    vel: { x: 0, y: 0.5, z: -1.8 },
    normal: { x: 0, y: 0.08, z: -0.99 },
    side: 'player',
    radius: TABLE_CONSTANTS.PADDLE_RADIUS,
    spinFactor: 1.0,
    speedFactor: 1.0,
  };
  const aiPaddle: PaddleKinematicState = {
    pos: { x: 0, y: TABLE_CONSTANTS.HEIGHT + 0.2, z: -(TABLE_CONSTANTS.HALF_LENGTH + 0.16) },
    prevPos: { x: 0, y: TABLE_CONSTANTS.HEIGHT + 0.2, z: -(TABLE_CONSTANTS.HALF_LENGTH + 0.16) },
    vel: { x: 0, y: 0.4, z: 1.8 },
    normal: { x: 0, y: 0.08, z: 0.99 },
    side: 'ai',
    radius: TABLE_CONSTANTS.PADDLE_RADIUS,
    spinFactor: 1.0,
    speedFactor: 1.0,
  };

  let rallyHits = 0;
  let faulted = false;
  const intents: ('normal' | 'topspin' | 'slice')[] = ['normal', 'topspin', 'slice', 'normal'];

  for (let frame = 0; frame < 900 && rallyHits < 12; frame++) {
    // Move receiving paddle smoothly to predicted intercept point
    if (ball.vel.z > 0.1 && ball.lastHitBy !== 'player') {
      const pred = predictSideBounceAndIntercept(ball, 'player');
      if (pred) {
        playerPaddle.prevPos = { ...playerPaddle.pos };
        playerPaddle.pos = { ...pred.contactPos };
      }
      if (ball.bouncesPlayerSide >= 1 && Math.hypot(ball.pos.x - playerPaddle.pos.x, ball.pos.y - playerPaddle.pos.y) < 0.25 && Math.abs(ball.pos.z - playerPaddle.pos.z) < 0.14) {
        applyPaddleStrike(ball, playerPaddle, 0.95, (rallyHits % 2 === 0 ? 0.35 : -0.35), intents[rallyHits % intents.length]);
        rallyHits++;
      }
    } else if (ball.vel.z < -0.1 && ball.lastHitBy !== 'ai') {
      const pred = predictSideBounceAndIntercept(ball, 'ai');
      if (pred) {
        aiPaddle.prevPos = { ...aiPaddle.pos };
        aiPaddle.pos = { ...pred.contactPos };
      }
      if (ball.bouncesAiSide >= 1 && Math.hypot(ball.pos.x - aiPaddle.pos.x, ball.pos.y - aiPaddle.pos.y) < 0.25 && Math.abs(ball.pos.z - aiPaddle.pos.z) < 0.14) {
        applyPaddleStrike(ball, aiPaddle, 0.75, (rallyHits % 2 === 0 ? -0.3 : 0.3), intents[(rallyHits + 1) % intents.length]);
        rallyHits++;
      }
    }

    const evs = stepBallPhysics(ball, 0.016, null, null, 12);
    if (evs.some((e) => e.type === 'floor_hit' || e.type === 'out_of_bounds')) {
      faulted = true;
      break;
    }
  }

  assert.equal(faulted, false, 'Automated 12-shot back-and-forth rally must complete without hitting floor or going out');
  assert.equal(rallyHits, 12, 'Must complete all 12 alternating shots cleanly');
});
