import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createMatchState,
  awardPoint,
  computeCurrentServer,
  checkSetWinner,
  resolveFaultWinner,
  DIFFICULTY_LEVELS,
  DIFFICULTY_CONFIGS,
} from './rules';
import { createInitialBallState } from './physics';
import { TABLE_SKINS, BALL_SKINS, PADDLE_SKINS, ARENA_SKINS } from './skins';
import { OPEN_BRANDS, BRAND_CATEGORIES } from './brands';
import {
  FLOOR_MATERIAL_PRESETS,
  createDefaultCustomStudioState,
  applyBrandToAllSurfaces,
} from './customStudio';

test('Skin catalogs contain exact requested counts and unique IDs', () => {
  assert.equal(TABLE_SKINS.length, 10, 'Must have 10 table skins');
  assert.equal(BALL_SKINS.length, 10, 'Must have 10 ping pong ball skins');
  assert.equal(PADDLE_SKINS.length, 10, 'Must have 10 paddle skins');
  assert.equal(ARENA_SKINS.length, 5, 'Must have 5 location/map/crowd skins');

  assert.equal(new Set(TABLE_SKINS.map((s) => s.id)).size, 10);
  assert.equal(new Set(BALL_SKINS.map((s) => s.id)).size, 10);
  assert.equal(new Set(PADDLE_SKINS.map((s) => s.id)).size, 10);
  assert.equal(new Set(ARENA_SKINS.map((s) => s.id)).size, 5);
});

test('Open brand catalog contains 50 unique free-license brands across 5 categories', () => {
  assert.equal(OPEN_BRANDS.length, 50, 'Must have 50 open/free-license brands');
  assert.equal(new Set(OPEN_BRANDS.map((b) => b.id)).size, 50, 'All 50 brand IDs must be unique');
  for (const cat of BRAND_CATEGORIES) {
    const count = OPEN_BRANDS.filter((b) => b.category === cat).length;
    assert.equal(count, 10, `Category ${cat} should have 10 brands`);
  }
});

test('Custom studio applies brand across all 4 surfaces and provides custom floor presets', () => {
  assert.ok(FLOOR_MATERIAL_PRESETS.length >= 8);
  const base = createDefaultCustomStudioState();
  const branded = applyBrandToAllSurfaces(base, 'nasa', 'NASA', 'Space Exploration', '#1d4ed8');
  assert.equal(branded.table.enabled, true);
  assert.equal(branded.table.brandId, 'nasa');
  assert.equal(branded.ball.brandId, 'nasa');
  assert.equal(branded.paddle.brandId, 'nasa');
  assert.equal(branded.floor.brandId, 'nasa');
  assert.equal(branded.sponsorBarriersBrandId, 'nasa');
});

test('Difficulty levels 1-10 scale monotonically in skill', () => {
  assert.equal(DIFFICULTY_LEVELS.length, 10);
  for (let i = 1; i < DIFFICULTY_LEVELS.length; i++) {
    const prev = DIFFICULTY_CONFIGS[DIFFICULTY_LEVELS[i - 1]];
    const curr = DIFFICULTY_CONFIGS[DIFFICULTY_LEVELS[i]];
    assert.ok(curr.aiSpeed > prev.aiSpeed, `Lv ${curr.level} speed > Lv ${prev.level}`);
    assert.ok(curr.aiReactionDelay < prev.aiReactionDelay, `Lv ${curr.level} reaction faster`);
    assert.ok(curr.aiReturnPower > prev.aiReturnPower, `Lv ${curr.level} power > Lv ${prev.level}`);
    assert.ok(curr.aiErrorRate < prev.aiErrorRate, `Lv ${curr.level} error rate < Lv ${prev.level}`);
    assert.ok(curr.elo > prev.elo);
  }
});

test('Serve rotates every 2 points normally and every 1 point in deuce', () => {
  assert.equal(computeCurrentServer('player', 0, 0), 'player');
  assert.equal(computeCurrentServer('player', 1, 0), 'player');
  assert.equal(computeCurrentServer('player', 1, 1), 'ai');
  assert.equal(computeCurrentServer('player', 2, 1), 'ai');
  assert.equal(computeCurrentServer('player', 2, 2), 'player');

  assert.equal(computeCurrentServer('player', 10, 10), 'player');
  assert.equal(computeCurrentServer('player', 11, 10), 'ai');
  assert.equal(computeCurrentServer('player', 11, 11), 'player');
  assert.equal(computeCurrentServer('player', 12, 11), 'ai');
});

test('Set requires 11 points and a 2-point lead during deuce', () => {
  assert.equal(checkSetWinner(10, 9), null);
  assert.equal(checkSetWinner(11, 9), 'player');
  assert.equal(checkSetWinner(11, 10), null);
  assert.equal(checkSetWinner(12, 10), 'player');
  assert.equal(checkSetWinner(11, 13), 'ai');
});

test('Match progression awards sets and declares overall winner in best-of-3', () => {
  let state = createMatchState('match', 6, 2);

  for (let i = 0; i < 11; i++) {
    state = awardPoint(state, 'player', 'POINT!');
  }
  assert.equal(state.playerSets, 1);
  assert.equal(state.playerScore, 0);
  assert.equal(state.aiScore, 0);
  assert.equal(state.winner, null);
  assert.equal(state.initialSetServer, 'ai');

  for (let i = 0; i < 11; i++) {
    state = awardPoint(state, 'player', 'POINT!');
  }
  assert.equal(state.playerSets, 2);
  assert.equal(state.winner, 'player');
});

test('Fault resolution correctly awards points for aces, long shots, and double bounces', () => {
  const ball = createInitialBallState();
  ball.lastHitBy = 'player';
  ball.bouncesAiSide = 1;
  ball.isServeShot = true;
  assert.equal(resolveFaultWinner(ball, 'floor_or_oob').winner, 'player');

  ball.bouncesAiSide = 0;
  assert.equal(resolveFaultWinner(ball, 'floor_or_oob').winner, 'ai');

  assert.equal(resolveFaultWinner(ball, 'double_bounce_player').winner, 'ai');
  assert.equal(resolveFaultWinner(ball, 'double_bounce_ai').winner, 'player');
});
