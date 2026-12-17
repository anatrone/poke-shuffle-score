import type { Player, PlayerScore } from '@/scoring';

export interface RankedPlayer {
  player: Player;
  score: PlayerScore;
  /** 1-based; tied players share a position (the victory is shared). */
  position: number;
}

export function ranking(players: Player[], scores: PlayerScore[]): RankedPlayer[] {
  const rows = players.map((player) => {
    const score = scores.find((s) => s.playerId === player.id);
    if (!score) throw new Error(`no score for player ${player.id}`);
    return { player, score, position: 0 };
  });
  rows.sort((a, b) => b.score.total - a.score.total);
  rows.forEach((row, i) => {
    row.position = i > 0 && row.score.total === rows[i - 1].score.total ? rows[i - 1].position : i + 1;
  });
  return rows;
}
