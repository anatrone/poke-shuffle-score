// Pure, immutable updates of a saved game. The zustand store (game-store.ts) wraps them.
import { EXPANSIONS, playedExpansions, type Expansion, type Slot } from '@/catalog';
import { SLOTS, type Game, type Host, type Player } from '@/scoring';

export interface SavedGame extends Game {
  id: string;
  /** ISO dates. */
  createdAt: string;
  updatedAt: string;
  /** Expansions played besides the base game; missing in games saved before they could be chosen. */
  expansions?: Expansion[];
}

export const DEFAULT_POKECENTRO = 'pc01';

let counter = 0;

/** Unique enough for local ids: time + counter + random. */
export function makeId(prefix: string): string {
  counter = (counter + 1) % 1e6;
  return `${prefix}_${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function emptySlots(): Record<Slot, string[]> {
  return { top: [], bottom: [], left: [], right: [] };
}

export function createGame(playerNames: string[], now = new Date(), expansions: readonly Expansion[] = EXPANSIONS): SavedGame {
  const date = now.toISOString();
  return {
    id: makeId('game'),
    createdAt: date,
    updatedAt: date,
    expansions: playedExpansions(expansions),
    players: playerNames.map(createPlayer),
    manualPoints: {},
  };
}

export function createPlayer(name: string): Player {
  return { id: makeId('player'), name: name.trim(), hosts: [], pokecentro: { cardId: DEFAULT_POKECENTRO, cards: 0 } };
}

function touch(game: SavedGame, patch: Partial<SavedGame>, now = new Date()): SavedGame {
  return { ...game, ...patch, updatedAt: now.toISOString() };
}

function updatePlayer(game: SavedGame, playerId: string, update: (p: Player) => Player): SavedGame {
  if (!game.players.some((p) => p.id === playerId)) throw new Error(`unknown player ${playerId}`);
  return touch(game, { players: game.players.map((p) => (p.id === playerId ? update(p) : p)) });
}

function updateHost(game: SavedGame, playerId: string, hostId: string, update: (h: Host) => Host): SavedGame {
  return updatePlayer(game, playerId, (p) => {
    if (!p.hosts.some((h) => h.id === hostId)) throw new Error(`unknown host ${hostId}`);
    return { ...p, hosts: p.hosts.map((h) => (h.id === hostId ? update(h) : h)) };
  });
}

/** Manual points belong to card instances `<hostId>:...`; drop the ones of removed or moved cards. */
function dropManualPoints(game: SavedGame, keep: (instanceId: string) => boolean): SavedGame {
  const entries = Object.entries(game.manualPoints ?? {}).filter(([id]) => keep(id));
  return { ...game, manualPoints: Object.fromEntries(entries) };
}

export function addPlayer(game: SavedGame, name: string): SavedGame {
  return touch(game, { players: [...game.players, createPlayer(name)] });
}

export function renamePlayer(game: SavedGame, playerId: string, name: string): SavedGame {
  return updatePlayer(game, playerId, (p) => ({ ...p, name: name.trim() }));
}

export function removePlayer(game: SavedGame, playerId: string): SavedGame {
  const player = game.players.find((p) => p.id === playerId);
  if (!player) throw new Error(`unknown player ${playerId}`);
  const hostIds = new Set(player.hosts.map((h) => h.id));
  const next = touch(game, { players: game.players.filter((p) => p.id !== playerId) });
  return dropManualPoints(next, (id) => !hostIds.has(id.split(':')[0]));
}

/** Adds a gym/arena (tree card id) or a Pokédex (null). Returns the game and the new host id. */
export function addHost(game: SavedGame, playerId: string, cardId: string | null): [SavedGame, string] {
  const host: Host = { id: makeId('host'), cardId, slots: emptySlots() };
  return [updatePlayer(game, playerId, (p) => ({ ...p, hosts: [...p.hosts, host] })), host.id];
}

export function setHostCard(game: SavedGame, playerId: string, hostId: string, cardId: string | null): SavedGame {
  const next = updateHost(game, playerId, hostId, (h) => ({ ...h, cardId }));
  return dropManualPoints(next, (id) => id !== hostId);
}

export function removeHost(game: SavedGame, playerId: string, hostId: string): SavedGame {
  const next = updatePlayer(game, playerId, (p) => {
    if (!p.hosts.some((h) => h.id === hostId)) throw new Error(`unknown host ${hostId}`);
    return { ...p, hosts: p.hosts.filter((h) => h.id !== hostId) };
  });
  return dropManualPoints(next, (id) => id.split(':')[0] !== hostId);
}

function setSlot(game: SavedGame, playerId: string, hostId: string, slot: Slot, cards: string[]): SavedGame {
  const next = updateHost(game, playerId, hostId, (h) => ({ ...h, slots: { ...h.slots, [slot]: cards } }));
  // indexes inside the slot shift, so manual points of this slot no longer point at the same card
  return dropManualPoints(next, (id) => !id.startsWith(`${hostId}:${slot}:`));
}

function slotCards(game: SavedGame, playerId: string, hostId: string, slot: Slot): string[] {
  const host = game.players.find((p) => p.id === playerId)?.hosts.find((h) => h.id === hostId);
  if (!host) throw new Error(`unknown host ${hostId}`);
  return host.slots[slot];
}

/** Puts a card on top of the slot's stack. */
export function addToSlot(game: SavedGame, playerId: string, hostId: string, slot: Slot, cardId: string): SavedGame {
  return setSlot(game, playerId, hostId, slot, [...slotCards(game, playerId, hostId, slot), cardId]);
}

export function replaceInSlot(
  game: SavedGame,
  playerId: string,
  hostId: string,
  slot: Slot,
  index: number,
  cardId: string,
): SavedGame {
  const cards = slotCards(game, playerId, hostId, slot);
  if (index < 0 || index >= cards.length) throw new Error(`no card ${index} in ${slot}`);
  return setSlot(
    game,
    playerId,
    hostId,
    slot,
    cards.map((c, i) => (i === index ? cardId : c)),
  );
}

export function removeFromSlot(game: SavedGame, playerId: string, hostId: string, slot: Slot, index: number): SavedGame {
  const cards = slotCards(game, playerId, hostId, slot);
  if (index < 0 || index >= cards.length) throw new Error(`no card ${index} in ${slot}`);
  return setSlot(
    game,
    playerId,
    hostId,
    slot,
    cards.filter((_, i) => i !== index),
  );
}

/** Replaces a whole host (e.g. from the editor or the scanner), keeping its id. */
export function saveHost(game: SavedGame, playerId: string, host: Host): SavedGame {
  const next = updateHost(game, playerId, host.id, () => ({
    ...host,
    slots: Object.fromEntries(SLOTS.map((s) => [s, [...host.slots[s]]])) as Record<Slot, string[]>,
  }));
  return dropManualPoints(next, (id) => id.split(':')[0] !== host.id);
}

export function setPokecentro(game: SavedGame, playerId: string, patch: Partial<Player['pokecentro']>): SavedGame {
  if (patch.cards !== undefined && (!Number.isInteger(patch.cards) || patch.cards < 0)) {
    throw new Error('Pokécentro cards must be a non-negative integer');
  }
  return updatePlayer(game, playerId, (p) => ({ ...p, pokecentro: { ...p.pokecentro, ...patch } }));
}

export function setManualPoints(game: SavedGame, instanceId: string, points: number | null): SavedGame {
  const manualPoints = { ...game.manualPoints };
  if (points === null) delete manualPoints[instanceId];
  else manualPoints[instanceId] = points;
  return touch(game, { manualPoints });
}
