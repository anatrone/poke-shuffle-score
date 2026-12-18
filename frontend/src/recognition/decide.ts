// Turns the models' scores into cards: which answers are possible at each position (given the
// expansions played), the vote over consecutive frames, and which physical copy to place.
import { playedExpansions, type CatalogIndex, type Expansion, type HalfRef } from '@/catalog';
import type { Game, Host } from '@/scoring';
import { usedCards } from '@/ui/picker';

import type { Position } from './inputs';
import info from './model-info.json';

export const SPECIES_CLASSES: string[] = info.species.classes;
export const BALL_CLASSES: string[] = info.balls.classes;
export const EMPTY = info.empty;
export const POKEDEX = info.pokedex;
export const NO_BALL = info.noBall;

/** What the scanner reads at a position. species is EMPTY for an empty slot, POKEDEX for a face-down Gym. */
export interface Reading {
  species: string;
  ball: string;
  confidence: number;
}

/** The half shown at a position by a card, if it has one there. */
export function halfAt(index: CatalogIndex, cardId: string, position: Position): HalfRef | undefined {
  const card = index.card(cardId);
  if (card.kind === 'tree') return position === 'tree' ? card.tree : undefined;
  return position === 'tree' ? undefined : card.halves[position];
}

/**
 * Masks of the classes each position may answer: 1 allowed, 0 not. A species is allowed where some
 * card of a played expansion shows it; balls are listed per species.
 */
export interface Allowed {
  species: Record<Position, Float32Array>;
  /** Balls printed with a species at a position, keyed `${position}:${species}`. */
  balls: Map<string, string[]>;
}

export function allowedClasses(index: CatalogIndex, expansions?: readonly Expansion[]): Allowed {
  const played = new Set(playedExpansions(expansions));
  const balls = new Map<string, Set<string>>();
  for (const card of index.data.cards) {
    if (!played.has(card.expansion)) continue;
    const halves: [Position, HalfRef | undefined][] =
      card.kind === 'tree' ? [['tree', card.tree]] : (Object.entries(card.halves) as [Position, HalfRef][]);
    for (const [position, half] of halves) {
      if (!half) continue;
      const key = `${position}:${half.species}`;
      const set = balls.get(key) ?? new Set<string>();
      set.add(half.ball ?? NO_BALL);
      balls.set(key, set);
    }
  }
  const species = {} as Record<Position, Float32Array>;
  for (const position of ['tree', 'top', 'bottom', 'left', 'right'] as Position[]) {
    species[position] = Float32Array.from(SPECIES_CLASSES, (c) => {
      // the Gym region may also be empty: then nothing was framed, and nothing is added
      if (position === 'tree') return c === EMPTY || c === `tree:${POKEDEX}` || (c.startsWith('tree:') && balls.has(c)) ? 1 : 0;
      return c === EMPTY || (c.startsWith(`${position}:`) && balls.has(c)) ? 1 : 0;
    });
  }
  return { species, balls: new Map([...balls].map(([k, v]) => [k, [...v].sort()])) };
}

/** Best allowed class: its index and its share of the allowed scores. */
export function bestAllowed(scores: ArrayLike<number>, mask: ArrayLike<number>): [number, number] {
  'worklet';
  let best = -1;
  let total = 0;
  for (let i = 0; i < scores.length; i++) {
    if (!mask[i]) continue;
    total += scores[i];
    if (best < 0 || scores[i] > scores[best]) best = i;
  }
  return [best, total > 0 && best >= 0 ? scores[best] / total : 0];
}

/** The species key of a species class ("top:pikachu" → "pikachu"). */
export function speciesOf(className: string): string {
  return className === EMPTY ? EMPTY : className.slice(className.indexOf(':') + 1);
}

/**
 * Below this score (out of 1, before leaving out the classes a position cannot show) a position reads
 * as empty: the model is not seeing a card that can be there, and a guess would add a card that is not.
 * On real photos the right answer always scored 0.72 or more; misframed Gyms scored 0.33 or less.
 */
export const MIN_SCORE = 0.5;

/**
 * A reading from both models' scores at a position. The ball model is only asked when the species
 * comes in more than one ball.
 */
export function read(
  allowed: Allowed,
  position: Position,
  speciesScores: ArrayLike<number>,
  ballScores: ArrayLike<number> | null,
): Reading {
  const [s, speciesConfidence] = bestAllowed(speciesScores, allowed.species[position]);
  if (s < 0 || speciesScores[s] < MIN_SCORE)
    return { species: EMPTY, ball: NO_BALL, confidence: 1 - (s < 0 ? 0 : speciesScores[s]) };
  const species = speciesOf(SPECIES_CLASSES[s]);
  if (species === EMPTY || species === POKEDEX) return { species, ball: NO_BALL, confidence: speciesConfidence };
  const balls = allowed.balls.get(`${position}:${species}`) ?? [NO_BALL];
  if (balls.length === 1 || !ballScores) return { species, ball: balls[0], confidence: speciesConfidence };
  const mask = BALL_CLASSES.map((b) => (balls.includes(b) ? 1 : 0));
  const [b, ballConfidence] = bestAllowed(ballScores, mask);
  return { species, ball: BALL_CLASSES[b], confidence: Math.min(speciesConfidence, ballConfidence) };
}

// --- vote over frames ----------------------------------------------------------------------------

/** Frames remembered per position. */
export const WINDOW = 8;
/** A position locks when this many of the remembered frames agree with confidence ≥ CONFIDENT. */
export const AGREE = 4;
export const CONFIDENT = 0.85;

export type SlotState =
  | { status: 'analyzing' }
  | { status: 'uncertain'; best: Reading }
  | { status: 'locked'; reading: Reading };

export interface Vote {
  history: Reading[];
  state: SlotState;
}

export const NEW_VOTE: Vote = { history: [], state: { status: 'analyzing' } };

function same(a: Reading, b: Reading): boolean {
  return a.species === b.species && a.ball === b.ball;
}

/** Adds a frame's reading. A locked position stays locked until reset. */
export function vote(previous: Vote, reading: Reading): Vote {
  if (previous.state.status === 'locked') return previous;
  const history = [...previous.history, reading].slice(-WINDOW);
  const confident = history.filter((r) => r.confidence >= CONFIDENT && same(r, reading));
  if (confident.length >= AGREE) {
    const confidence = confident.reduce((sum, r) => sum + r.confidence, 0) / confident.length;
    return { history, state: { status: 'locked', reading: { ...reading, confidence } } };
  }
  // the most frequent answer so far, to show while undecided
  let best = reading;
  let bestCount = 0;
  for (const r of history) {
    const count = history.filter((o) => same(o, r)).length;
    if (count > bestCount) {
      best = r;
      bestCount = count;
    }
  }
  return { history, state: { status: 'uncertain', best } };
}

// --- cards ---------------------------------------------------------------------------------------

/**
 * A free physical card showing this reading at the position, from a played expansion. null when
 * every copy is already placed (or the reading is an empty slot or a face-down Gym).
 */
export function cardFor(
  index: CatalogIndex,
  position: Position,
  reading: Pick<Reading, 'species' | 'ball'>,
  used: Map<string, number>,
  expansions?: readonly Expansion[],
): string | null {
  if (reading.species === EMPTY || reading.species === POKEDEX) return null;
  const played = new Set(playedExpansions(expansions));
  for (const card of index.data.cards) {
    if (!played.has(card.expansion) || used.has(card.id)) continue;
    const half = halfAt(index, card.id, position);
    if (half && half.species === reading.species && (half.ball ?? NO_BALL) === reading.ball) return card.id;
  }
  return null;
}

export interface ScannedHost {
  host: Omit<Host, 'id'>;
  /** Positions whose reading had no free copy left. */
  missing: Position[];
}

/** The Gym and slots read by the scanner as a host, with copies not already in the game. */
export function hostFromReadings(
  index: CatalogIndex,
  readings: Partial<Record<Position, Reading>>,
  game: Game,
  expansions?: readonly Expansion[],
): ScannedHost {
  const used = usedCards(game);
  const missing: Position[] = [];
  const take = (position: Position): string | null => {
    const reading = readings[position];
    if (!reading) return null;
    const id = cardFor(index, position, reading, used, expansions);
    if (id) used.set(id, 1);
    else if (reading.species !== EMPTY && reading.species !== POKEDEX) missing.push(position);
    return id;
  };
  const cardId = take('tree');
  const slots = { top: [] as string[], bottom: [] as string[], left: [] as string[], right: [] as string[] };
  for (const position of ['top', 'bottom', 'left', 'right'] as const) {
    const id = take(position);
    if (id) slots[position].push(id);
  }
  return { host: { cardId, slots }, missing };
}
