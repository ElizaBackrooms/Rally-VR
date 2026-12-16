import { BallPhysicsState, HitSide } from './physics';

export type DifficultyLevel = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
export type GameMode = 'match' | 'practice';

export interface DifficultyConfig {
  level: DifficultyLevel;
  label: string;
  tierName: string;
  subtitle: string;
  elo: number;
  aiSpeed: number; // Max lateral footwork m/s
  aiReactionDelay: number; // Seconds before tracking new ball trajectory
  aiReturnPower: number; // 0.25 - 0.96
  aiErrorRate: number; // Unforced miss probability on fast wide shots
  aiSpinVariety: number; // 0..1 chance to apply topspin loop or chop
  aiAngleSpread: number; // Lateral targeting width multiplier
}

export const DIFFICULTY_LEVELS: DifficultyLevel[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

export const DIFFICULTY_CONFIGS: Record<DifficultyLevel, DifficultyConfig> = {
  1: {
    level: 1,
    label: 'Level 1 · Beginner',
    tierName: 'Beginner',
    subtitle: 'Gentle rallies · Wide timing window',
    elo: 800,
    aiSpeed: 2.1,
    aiReactionDelay: 0.24,
    aiReturnPower: 0.24,
    aiErrorRate: 0.25,
    aiSpinVariety: 0.05,
    aiAngleSpread: 0.35,
  },
  2: {
    level: 2,
    label: 'Level 2 · Casual',
    tierName: 'Casual',
    subtitle: 'Relaxed pace · Predictable returns',
    elo: 1000,
    aiSpeed: 2.55,
    aiReactionDelay: 0.2,
    aiReturnPower: 0.31,
    aiErrorRate: 0.2,
    aiSpinVariety: 0.12,
    aiAngleSpread: 0.42,
  },
  3: {
    level: 3,
    label: 'Level 3 · Rec League',
    tierName: 'Rec League',
    subtitle: 'Steady volleys · Occasional spin',
    elo: 1200,
    aiSpeed: 3.0,
    aiReactionDelay: 0.16,
    aiReturnPower: 0.39,
    aiErrorRate: 0.15,
    aiSpinVariety: 0.2,
    aiAngleSpread: 0.5,
  },
  4: {
    level: 4,
    label: 'Level 4 · Club Player',
    tierName: 'Club Player',
    subtitle: 'Consistent rallies · Cross-court placement',
    elo: 1450,
    aiSpeed: 3.5,
    aiReactionDelay: 0.13,
    aiReturnPower: 0.47,
    aiErrorRate: 0.11,
    aiSpinVariety: 0.32,
    aiAngleSpread: 0.58,
  },
  5: {
    level: 5,
    label: 'Level 5 · Regional',
    tierName: 'Regional',
    subtitle: 'Active topspin · Balanced pressure',
    elo: 1700,
    aiSpeed: 4.05,
    aiReactionDelay: 0.1,
    aiReturnPower: 0.56,
    aiErrorRate: 0.08,
    aiSpinVariety: 0.46,
    aiAngleSpread: 0.66,
  },
  6: {
    level: 6,
    label: 'Level 6 · Challenger',
    tierName: 'Challenger',
    subtitle: 'Fast loops · Defensive chops',
    elo: 1950,
    aiSpeed: 4.6,
    aiReactionDelay: 0.075,
    aiReturnPower: 0.65,
    aiErrorRate: 0.055,
    aiSpinVariety: 0.6,
    aiAngleSpread: 0.74,
  },
  7: {
    level: 7,
    label: 'Level 7 · National',
    tierName: 'National',
    subtitle: 'Sharp corners · Quick counter-hits',
    elo: 2200,
    aiSpeed: 5.15,
    aiReactionDelay: 0.055,
    aiReturnPower: 0.74,
    aiErrorRate: 0.038,
    aiSpinVariety: 0.72,
    aiAngleSpread: 0.82,
  },
  8: {
    level: 8,
    label: 'Level 8 · Pro Tour',
    tierName: 'Pro Tour',
    subtitle: 'Heavy spin variation · Tight angles',
    elo: 2450,
    aiSpeed: 5.75,
    aiReactionDelay: 0.038,
    aiReturnPower: 0.82,
    aiErrorRate: 0.025,
    aiSpinVariety: 0.82,
    aiAngleSpread: 0.88,
  },
  9: {
    level: 9,
    label: 'Level 9 · Grandmaster',
    tierName: 'Grandmaster',
    subtitle: 'Relentless footwork · Blistering drives',
    elo: 2700,
    aiSpeed: 6.3,
    aiReactionDelay: 0.024,
    aiReturnPower: 0.9,
    aiErrorRate: 0.015,
    aiSpinVariety: 0.9,
    aiAngleSpread: 0.94,
  },
  10: {
    level: 10,
    label: 'Level 10 · World Legend',
    tierName: 'World Legend',
    subtitle: 'Peak pro reflexes · Maximum spin mastery',
    elo: 3000,
    aiSpeed: 6.9,
    aiReactionDelay: 0.012,
    aiReturnPower: 0.96,
    aiErrorRate: 0.008,
    aiSpinVariety: 0.96,
    aiAngleSpread: 1.0,
  },
};

export function getDifficultyConfig(level: DifficultyLevel): DifficultyConfig {
  return DIFFICULTY_CONFIGS[level] ?? DIFFICULTY_CONFIGS[5];
}

export interface MatchState {
  mode: GameMode;
  difficulty: DifficultyLevel;
  playerScore: number;
  aiScore: number;
  playerSets: number;
  aiSets: number;
  setsToWin: number;
  pointsPerSet: number;
  server: HitSide;
  initialSetServer: HitSide;
  rallyCount: number;
  longestRally: number;
  peakSpeedKmh: number;
  winner: HitSide | null;
  lastCallout: string;
  isDeuce: boolean;
  isMatchPoint: HitSide | null;
}

export function createMatchState(
  mode: GameMode = 'match',
  difficulty: DifficultyLevel = 5,
  setsToWin = 2, // Best of 3 sets
): MatchState {
  return {
    mode,
    difficulty,
    playerScore: 0,
    aiScore: 0,
    playerSets: 0,
    aiSets: 0,
    setsToWin,
    pointsPerSet: 11,
    server: 'player',
    initialSetServer: 'player',
    rallyCount: 0,
    longestRally: 0,
    peakSpeedKmh: 0,
    winner: null,
    lastCallout: mode === 'practice' ? 'PRACTICE RALLY' : 'YOUR SERVE',
    isDeuce: false,
    isMatchPoint: null,
  };
}

/**
 * Determines whose serve it is under official ITTF rules:
 * Alternates every 2 points, or every 1 point once both players reach 10 (deuce).
 */
export function computeCurrentServer(
  initialSetServer: HitSide,
  playerScore: number,
  aiScore: number,
  pointsPerSet = 11,
): HitSide {
  const totalPoints = playerScore + aiScore;
  const deuceThreshold = pointsPerSet - 1;

  if (playerScore >= deuceThreshold && aiScore >= deuceThreshold) {
    const flips = totalPoints - deuceThreshold * 2;
    const isEven = flips % 2 === 0;
    return isEven ? initialSetServer : initialSetServer === 'player' ? 'ai' : 'player';
  }

  const block = Math.floor(totalPoints / 2);
  return block % 2 === 0 ? initialSetServer : initialSetServer === 'player' ? 'ai' : 'player';
}

/**
 * Checks if a set has been won (11 points, win by at least 2).
 */
export function checkSetWinner(
  playerScore: number,
  aiScore: number,
  pointsPerSet = 11,
): HitSide | null {
  if (playerScore >= pointsPerSet && playerScore - aiScore >= 2) return 'player';
  if (aiScore >= pointsPerSet && aiScore - playerScore >= 2) return 'ai';
  return null;
}

/**
 * Awards a point and advances sets, serve order, deuce, and match point flags.
 */
export function awardPoint(
  state: MatchState,
  pointWinner: HitSide,
  reasonLabel: string,
): MatchState {
  if (state.winner) return state;

  const next: MatchState = {
    ...state,
    rallyCount: 0,
    longestRally: Math.max(state.longestRally, state.rallyCount),
  };

  if (state.mode === 'practice') {
    next.lastCallout = reasonLabel;
    next.server = 'player';
    return next;
  }

  if (pointWinner === 'player') {
    next.playerScore += 1;
  } else {
    next.aiScore += 1;
  }

  const setWinner = checkSetWinner(next.playerScore, next.aiScore, next.pointsPerSet);

  if (setWinner) {
    if (setWinner === 'player') {
      next.playerSets += 1;
      next.lastCallout = next.playerSets >= next.setsToWin ? 'MATCH VICTORY' : 'SET WON';
    } else {
      next.aiSets += 1;
      next.lastCallout = next.aiSets >= next.setsToWin ? 'MATCH DEFEAT' : 'SET LOST';
    }

    if (next.playerSets >= next.setsToWin) {
      next.winner = 'player';
      next.isMatchPoint = null;
      return next;
    }
    if (next.aiSets >= next.setsToWin) {
      next.winner = 'ai';
      next.isMatchPoint = null;
      return next;
    }

    // Start next set with alternated initial server
    next.playerScore = 0;
    next.aiScore = 0;
    next.initialSetServer = state.initialSetServer === 'player' ? 'ai' : 'player';
    next.server = next.initialSetServer;
    next.isDeuce = false;
    next.isMatchPoint = null;
    return next;
  }

  next.server = computeCurrentServer(
    next.initialSetServer,
    next.playerScore,
    next.aiScore,
    next.pointsPerSet,
  );
  next.isDeuce = next.playerScore >= next.pointsPerSet - 1 && next.aiScore >= next.pointsPerSet - 1;

  const pNeed = next.playerScore >= next.pointsPerSet - 1 && next.playerScore > next.aiScore;
  const aNeed = next.aiScore >= next.pointsPerSet - 1 && next.aiScore > next.playerScore;
  next.isMatchPoint = pNeed ? 'player' : aNeed ? 'ai' : null;
  next.lastCallout = reasonLabel;

  return next;
}

/**
 * Evaluates who wins the point when a rally terminates (floor bounce, double bounce, or out of bounds).
 */
export function resolveFaultWinner(
  ball: BallPhysicsState,
  faultType: 'double_bounce_player' | 'double_bounce_ai' | 'floor_or_oob',
): { winner: HitSide; reason: string } {
  if (faultType === 'double_bounce_player') {
    return { winner: 'ai', reason: 'DOUBLE BOUNCE' };
  }
  if (faultType === 'double_bounce_ai') {
    return { winner: 'player', reason: 'WINNER!' };
  }

  if (ball.lastHitBy === 'player') {
    if (ball.bouncesAiSide >= 1) {
      return { winner: 'player', reason: ball.isServeShot ? 'ACE SERVE!' : 'POINT!' };
    }
    return { winner: 'ai', reason: ball.touchedNetThisShot ? 'INTO NET' : 'LONG / OUT' };
  }

  if (ball.lastHitBy === 'ai') {
    if (ball.bouncesPlayerSide >= 1) {
      return { winner: 'ai', reason: 'OPPONENT POINT' };
    }
    return { winner: 'player', reason: ball.touchedNetThisShot ? 'AI NET FAULT' : 'AI OUT · POINT!' };
  }

  return { winner: 'ai', reason: 'FAULT' };
}
