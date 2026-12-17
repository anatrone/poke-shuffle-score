import { useMemo } from 'react';

import { scoreGame, type PlayerScore } from '@/scoring';

import type { SavedGame } from './game-actions';
import { useGameStore } from './game-store';

export function useGame(gameId: string | undefined): SavedGame | undefined {
  return useGameStore((s) => (gameId ? s.games[gameId] : undefined));
}

/** Scores of every player, recomputed when the game changes. */
export function useScores(game: SavedGame | undefined): PlayerScore[] {
  return useMemo(() => (game ? scoreGame(game) : []), [game]);
}
