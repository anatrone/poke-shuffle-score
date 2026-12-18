import { CatalogIndex } from '@/catalog';
import {
  AGREE,
  BALL_CLASSES,
  CONFIDENT,
  EMPTY,
  MIN_SCORE,
  NEW_VOTE,
  NO_BALL,
  POKEDEX,
  SPECIES_CLASSES,
  WINDOW,
  allowedClasses,
  bestAllowed,
  cardFor,
  halfAt,
  hostFromReadings,
  read,
  vote,
  type Reading,
  type Vote,
} from '@/recognition/decide';
import { addHost, addToSlot, createGame } from '@/store';

const index = new CatalogIndex();
const all = allowedClasses(index);

/** Scores that put `weight` on one class and spread the rest. */
function scores(classes: string[], best: string, weight = 0.9, also?: [string, number]): Float32Array {
  const out = new Float32Array(classes.length).fill((1 - weight) / classes.length);
  out[classes.indexOf(best)] = weight;
  if (also) out[classes.indexOf(also[0])] = also[1];
  return out;
}

/** A card showing a species at a position, and its ball. */
function cardWith(position: 'tree' | 'top' | 'left', species: string) {
  const card = index.data.cards.find((c) => halfAt(index, c.id, position)?.species === species)!;
  return { card, ball: halfAt(index, card.id, position)!.ball ?? NO_BALL };
}

describe('allowed classes', () => {
  it('lets each position answer only its own species or empty and, for the Gym, the Pokédex', () => {
    const allowedAt = (p: 'tree' | 'top') => SPECIES_CLASSES.filter((_, i) => all.species[p][i]);
    expect(allowedAt('tree').every((c) => c === EMPTY || c.startsWith('tree:'))).toBe(true);
    expect(allowedAt('tree')).toContain(`tree:${POKEDEX}`);
    expect(allowedAt('tree')).toContain(EMPTY);
    expect(allowedAt('top').every((c) => c === EMPTY || c.startsWith('top:'))).toBe(true);
    expect(allowedAt('top')).toContain(EMPTY);
  });

  it('leaves out species of expansions not played', () => {
    const base = allowedClasses(index, []);
    const johto = cardWith('tree', 'azalea');
    expect(johto.card.expansion).toBe('johto');
    const i = SPECIES_CLASSES.indexOf('tree:azalea');
    expect(all.species.tree[i]).toBe(1);
    expect(base.species.tree[i]).toBe(0);
    expect(allowedClasses(index, ['johto']).species.tree[i]).toBe(1);
  });

  it('lists the balls each species is printed with', () => {
    const { card, ball } = cardWith('tree', 'viridian');
    expect(all.balls.get('tree:viridian')).toContain(ball);
    expect(card.kind).toBe('tree');
  });
});

describe('reading a position', () => {
  it('picks the best allowed class and renormalizes its confidence', () => {
    expect(bestAllowed([0.5, 0.3, 0.2], [0, 1, 1])).toEqual([1, 0.6]);
    expect(bestAllowed([0.5], [0])).toEqual([-1, 0]);
  });

  it('ignores answers that cannot be at this position', () => {
    // the model answers a "top" species for the Gym region: only tree classes count
    const top = SPECIES_CLASSES.find((c) => c.startsWith('top:'))!;
    const s = scores(SPECIES_CLASSES, top, 0.3, ['tree:viridian', 0.6]);
    expect(read(all, 'tree', s, scores(BALL_CLASSES, 'heavy')).species).toBe('viridian');
  });

  it('reads nothing instead of guessing when no card that fits is seen', () => {
    // a table: the model says empty, even for the Gym
    expect(read(all, 'tree', scores(SPECIES_CLASSES, EMPTY), null)).toMatchObject({ species: EMPTY, ball: NO_BALL });
    // the Gym region shows the half of another card: the best Gym is only a weak second
    const top = SPECIES_CLASSES.find((c) => c.startsWith('top:'))!;
    const weak = read(all, 'tree', scores(SPECIES_CLASSES, top, 0.6, ['tree:viridian', MIN_SCORE - 0.1]), null);
    expect(weak.species).toBe(EMPTY);
    expect(weak.confidence).toBeGreaterThan(0.5);
    // the same for a slot
    const left = read(all, 'left', scores(SPECIES_CLASSES, 'tree:viridian', 0.7, ['left:caterpie', 0.2]), null);
    expect(left.species).toBe(EMPTY);
    // a clear answer still counts
    expect(read(all, 'tree', scores(SPECIES_CLASSES, 'tree:viridian', MIN_SCORE + 0.1), null).species).toBe('viridian');
  });

  it('asks the ball model only among the balls the species has', () => {
    // Gyms come in one ball each; Hoenn arenas in four
    expect(all.balls.get('tree:viridian')).toEqual(['heavy']);
    const balls = all.balls.get('tree:arena_planta')!;
    expect(balls.length).toBeGreaterThan(1);
    const notPrinted = BALL_CLASSES.find((b) => !balls.includes(b) && b !== NO_BALL)!;
    const ballScores = scores(BALL_CLASSES, notPrinted, 0.7, [balls[1], 0.2]);
    const reading = read(all, 'tree', scores(SPECIES_CLASSES, 'tree:arena_planta'), ballScores);
    expect(reading).toMatchObject({ species: 'arena_planta', ball: balls[1] });
    // a single ball needs no ball model
    expect(read(all, 'tree', scores(SPECIES_CLASSES, 'tree:viridian'), null).ball).toBe('heavy');
  });

  it('reads empty slots and face-down Gyms without a ball', () => {
    expect(read(all, 'left', scores(SPECIES_CLASSES, EMPTY), null)).toMatchObject({ species: EMPTY, ball: NO_BALL });
    expect(read(all, 'tree', scores(SPECIES_CLASSES, `tree:${POKEDEX}`), null)).toMatchObject({ species: POKEDEX });
  });
});

describe('vote over frames', () => {
  const pikachu: Reading = { species: 'pikachu', ball: 'safari', confidence: 0.95 };
  const raichu: Reading = { species: 'raichu', ball: 'friend', confidence: 0.95 };
  const feed = (readings: Reading[], from: Vote = NEW_VOTE) => readings.reduce(vote, from);

  it('locks after enough confident frames agree', () => {
    let v = feed(Array(AGREE - 1).fill(pikachu));
    expect(v.state).toEqual({ status: 'uncertain', best: pikachu });
    v = vote(v, pikachu);
    expect(v.state).toMatchObject({ status: 'locked', reading: { species: 'pikachu', confidence: 0.95 } });
    expect(vote(v, raichu)).toBe(v); // stays locked
  });

  it('does not lock on unsure or disagreeing frames', () => {
    const unsure = { ...pikachu, confidence: CONFIDENT - 0.1 };
    expect(feed(Array(WINDOW).fill(unsure)).state.status).toBe('uncertain');
    const flicker = feed(Array.from({ length: WINDOW }, (_, i) => (i % 2 ? pikachu : raichu)).slice(0, 2 * AGREE - 2));
    expect(flicker.state.status).toBe('uncertain');
  });

  it('forgets frames older than the window', () => {
    const v = feed([...Array(AGREE - 1).fill(pikachu), ...Array(WINDOW).fill({ ...raichu, confidence: 0.5 }), pikachu]);
    expect(v.history).toHaveLength(WINDOW);
    expect(v.state.status).toBe('uncertain');
  });
});

describe('cards for the readings', () => {
  it('takes a free copy of a played expansion and reports the ones it cannot place', () => {
    const viridian = cardWith('tree', 'viridian');
    const top = cardWith('top', 'geodude');
    const game = createGame(['Ana']);
    const { host, missing } = hostFromReadings(
      index,
      {
        tree: { species: 'viridian', ball: viridian.ball, confidence: 1 },
        top: { species: halfAt(index, top.card.id, 'top')!.species, ball: top.ball, confidence: 1 },
        left: { species: EMPTY, ball: NO_BALL, confidence: 1 },
        right: { species: 'not-a-species', ball: NO_BALL, confidence: 1 },
      },
      game,
    );
    expect(halfAt(index, host.cardId!, 'tree')).toMatchObject({ species: 'viridian' });
    expect(host.slots.top).toHaveLength(1);
    expect(host.slots.left).toEqual([]);
    expect(missing).toEqual(['right']);
  });

  it('skips copies already in the game', () => {
    const { card, ball } = cardWith('tree', 'viridian');
    let game = createGame(['Ana']);
    const reading = { species: 'viridian', ball };
    const copies = index.data.cards.filter((c) => {
      const h = halfAt(index, c.id, 'tree');
      return h?.species === 'viridian' && (h.ball ?? NO_BALL) === ball;
    });
    for (const copy of copies) [game] = addHost(game, game.players[0].id, copy.id);
    expect(cardFor(index, 'tree', reading, new Map())).toBe(card.id);
    const used = new Map(copies.map((c) => [c.id, 1]));
    expect(cardFor(index, 'tree', reading, used)).toBeNull();
    expect(hostFromReadings(index, { tree: { ...reading, confidence: 1 } }, game).missing).toEqual(['tree']);
  });

  it('does not place cards of expansions not played', () => {
    const azalea = cardWith('tree', 'azalea');
    expect(cardFor(index, 'tree', { species: 'azalea', ball: azalea.ball }, new Map(), [])).toBeNull();
    expect(cardFor(index, 'tree', { species: 'azalea', ball: azalea.ball }, new Map(), ['johto'])).not.toBeNull();
  });

  it('places a face-down Gym as a Pokédex', () => {
    let game = createGame(['Ana']);
    [game] = addHost(game, game.players[0].id, '043');
    game = addToSlot(game, game.players[0].id, game.players[0].hosts[0].id, 'top', '114');
    const { host, missing } = hostFromReadings(index, { tree: { species: POKEDEX, ball: NO_BALL, confidence: 1 } }, game);
    expect(host.cardId).toBeNull();
    expect(missing).toEqual([]);
  });
});
