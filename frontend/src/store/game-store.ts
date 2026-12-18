import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { Expansion } from '@/catalog';

import { addHost, createGame, type SavedGame } from './game-actions';

export interface GameStore {
  games: Record<string, SavedGame>;
  /** The legal notice was acknowledged on first launch. */
  disclaimerAccepted: boolean;
  /** Persisted state has been loaded from the device. */
  hydrated: boolean;
  /** Starts a game with these players and expansions (the base game is always included). */
  createGame: (playerNames: string[], expansions?: Expansion[]) => string;
  deleteGame: (gameId: string) => void;
  /** Applies a pure update from game-actions.ts to one game. */
  update: (gameId: string, change: (game: SavedGame) => SavedGame) => void;
  /** Adds a gym/arena (tree card id) or a Pokédex (null) and returns its host id. */
  addHost: (gameId: string, playerId: string, cardId: string | null) => string;
  acceptDisclaimer: () => void;
}

function requireGame(games: Record<string, SavedGame>, gameId: string): SavedGame {
  const game = games[gameId];
  if (!game) throw new Error(`unknown game ${gameId}`);
  return game;
}

export const useGameStore = create<GameStore>()(
  persist(
    (set, get) => ({
      games: {},
      disclaimerAccepted: false,
      hydrated: false,
      createGame: (playerNames, expansions) => {
        const game = createGame(playerNames, new Date(), expansions);
        set((s) => ({ games: { ...s.games, [game.id]: game } }));
        return game.id;
      },
      deleteGame: (gameId) =>
        set((s) => {
          const { [gameId]: _removed, ...games } = s.games;
          return { games };
        }),
      update: (gameId, change) =>
        set((s) => ({ games: { ...s.games, [gameId]: change(requireGame(s.games, gameId)) } })),
      addHost: (gameId, playerId, cardId) => {
        const [game, hostId] = addHost(requireGame(get().games, gameId), playerId, cardId);
        set((s) => ({ games: { ...s.games, [gameId]: game } }));
        return hostId;
      },
      acceptDisclaimer: () => set({ disclaimerAccepted: true }),
    }),
    {
      name: 'poke-shuffle-score',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ games: s.games, disclaimerAccepted: s.disclaimerAccepted }),
      onRehydrateStorage: () => () => useGameStore.setState({ hydrated: true }),
    },
  ),
);

/** Saved games, most recently changed first. */
export function sortedGames(games: Record<string, SavedGame>): SavedGame[] {
  return Object.values(games).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}
