import { scoreGame, type Game, type Player, type PlayerScore } from '@/scoring';

import { host, player } from '../../test-utils/game-builder';

function score(p: Player, others: Player[] = [], game: Partial<Game> = {}): PlayerScore {
  return scoreGame({ players: [p, ...others], ...game })[0];
}

/** Points of the first card with this species key. */
function pointsOf(result: PlayerScore, speciesKey: string): number {
  const card = result.cards.find((c) => c.speciesKey === speciesKey);
  if (!card) throw new Error(`${speciesKey} not in field`);
  return card.points;
}

function sumOf(result: PlayerScore, speciesKey: string): number {
  return result.cards.filter((c) => c.speciesKey === speciesKey).reduce((s, c) => s + c.points, 0);
}

const EIGHT_GYMS = ['vermilion', 'pewter', 'viridian', 'cinnabar', 'fuchsia', 'celadon', 'cerulean', 'saffron'];

describe('scoreGame', () => {
  it('adds every visible card and the Pokécentro', () => {
    const result = score(
      player('ana', [host('cerulean', { top: ['hoothoot'], bottom: ['squirtle'] }), host(null, { top: ['natu'] })], {
        cardId: 'pc01',
        cards: 4,
      }),
    );
    expect(result.cards.map((c) => [c.name, c.points])).toEqual([
      ['Ginásio de Cerulean', 5],
      ['Hoothoot', 5],
      ['Squirtle', 5],
      ['Natu', 5],
    ]);
    expect(result.pokecentro).toBe(4);
    expect(result.total).toBe(24);
    expect(result.playerId).toBe('ana');
  });

  it('scores cards without a rule as 0', () => {
    expect(score(player('a', [host('arena_fogo', { bottom: ['abra'] })])).total).toBe(0);
  });

  it('fixed', () => {
    expect(pointsOf(score(player('a', [host('cinnabar', { top: ['starly'] })])), 'starly')).toBe(7);
  });

  it('per: counts itself and adds several selectors together', () => {
    const spearow = score(player('a', [host('cinnabar', { top: ['spearow'] }), host('cinnabar', { top: ['hoothoot'] })]));
    expect(pointsOf(spearow, 'spearow')).toBe(6);
    // Electabuzz: 1 x gym + 1 x planta
    const electabuzz = score(player('a', [host('cinnabar', { left: ['electabuzz'], bottom: ['bulbasaur'] }), host('cinnabar')]));
    expect(pointsOf(electabuzz, 'electabuzz')).toBe(3);
  });

  it('per: Pokéball and league selectors', () => {
    // Mareep: 3 x cards with its own Pokéball (counting itself)
    const mareep = score(player('a', [host('cerulean', { right: ['mareep'] })]));
    expect(pointsOf(mareep, 'mareep')).toBe(3);
    const zigzagoon = score(player('a', [host('arena_fogo', { right: ['zigzagoon'], left: ['torchic'] })]));
    expect(pointsOf(zigzagoon, 'zigzagoon')).toBe(3);
    const mew = score(player('a', [host('cinnabar', { left: ['mew'], top: ['natu'] })]));
    expect(pointsOf(mew, 'mew')).toBe(2);
  });

  it('per_distinct', () => {
    const result = score(
      player('a', [
        host('cinnabar', { bottom: ['jumpluff'], top: ['natu'] }),
        host('cinnabar', { top: ['natu'] }),
        host('cinnabar', { top: ['starly'] }),
      ]),
    );
    expect(pointsOf(result, 'jumpluff')).toBe(4);
  });

  it('per_card_on_host', () => {
    const result = score(player('a', [host('viridian', { top: ['natu'], bottom: ['squirtle'], left: ['ditto'] })]));
    expect(pointsOf(result, 'viridian')).toBe(6);
  });

  it('count_at_least and count_at_most', () => {
    expect(pointsOf(score(player('a', [host('cinnabar', { left: ['rhyhorn'], right: ['voltorb'] })])), 'rhyhorn')).toBe(10);
    expect(pointsOf(score(player('a', [host('cinnabar', { left: ['rhyhorn'] })])), 'rhyhorn')).toBe(0);
    const gyms = (n: number) => Array.from({ length: n - 1 }, () => host('cinnabar'));
    expect(pointsOf(score(player('a', [host('cinnabar', { top: ['zubat'] }), ...gyms(6)])), 'zubat')).toBe(1);
    expect(pointsOf(score(player('a', [host('cinnabar', { top: ['zubat'] }), ...gyms(7)])), 'zubat')).toBe(0);
  });

  it('distinct_at_least: different gym types, otherwise base', () => {
    const eight = score(
      player(
        'a',
        EIGHT_GYMS.map((g) => host(g)),
      ),
    );
    expect(pointsOf(eight, 'pewter')).toBe(10);
    const seven = score(
      player(
        'a',
        [...EIGHT_GYMS.slice(0, 7), 'cinnabar'].map((g) => host(g)),
      ),
    );
    expect(pointsOf(seven, 'pewter')).toBe(0);
    const mankey = (plants: string[]) =>
      pointsOf(score(player('a', [host('cinnabar', { top: ['mankey'], bottom: plants })])), 'mankey');
    expect(mankey([])).toBe(5);
    const three = score(
      player('a', [
        host('cinnabar', { top: ['mankey'], bottom: ['bulbasaur'] }),
        host('cinnabar', { bottom: ['oddish'] }),
        host('cinnabar', { bottom: ['chikorita'] }),
      ]),
    );
    expect(pointsOf(three, 'mankey')).toBe(15);
  });

  it('majority compares against the other trainers, ties keep the majority', () => {
    const two = player('a', [host('vermilion'), host('vermilion')]);
    expect(pointsOf(score(two, [player('b', [host('vermilion')])]), 'vermilion')).toBe(3);
    expect(pointsOf(score(two, [player('b', [host('vermilion'), host('vermilion')])]), 'vermilion')).toBe(3);
    expect(pointsOf(score(two, [player('b', [host('vermilion'), host('vermilion'), host('vermilion')])]), 'vermilion')).toBe(1);
    expect(pointsOf(score(player('a', [host('cinnabar', { top: ['pikipek'] })])), 'pikipek')).toBe(10);
  });

  it('on_host', () => {
    expect(pointsOf(score(player('a', [host('pewter', { top: ['geodude'] })])), 'geodude')).toBe(5);
    expect(pointsOf(score(player('a', [host('cinnabar', { top: ['geodude'] })])), 'geodude')).toBe(0);
    expect(pointsOf(score(player('a', [host('arena_planta', { top: ['swablu'] })])), 'swablu')).toBe(5);
    expect(pointsOf(score(player('a', [host(null, { top: ['swablu'] })])), 'swablu')).toBe(0);
  });

  it('host_has, host_lacks and alone_on_host look at the other Pokémon on the same host', () => {
    expect(pointsOf(score(player('a', [host('cinnabar', { left: ['rattata'], right: ['ponyta'] })])), 'rattata')).toBe(15);
    expect(
      pointsOf(score(player('a', [host('cinnabar', { left: ['rattata'] }), host('cinnabar', { right: ['ponyta'] })])), 'rattata'),
    ).toBe(0);
    expect(pointsOf(score(player('a', [host('cinnabar', { left: ['charizard'], top: ['natu'] })])), 'charizard')).toBe(7);
    expect(pointsOf(score(player('a', [host('cinnabar', { left: ['charizard'], right: ['ponyta'] })])), 'charizard')).toBe(0);
    expect(pointsOf(score(player('a', [host('cinnabar', { left: ['mudkip'] })])), 'mudkip')).toBe(10);
    expect(pointsOf(score(player('a', [host('cinnabar', { left: ['mudkip'], top: ['natu'] })])), 'mudkip')).toBe(0);
  });

  it('pair_in_slot scores once per pair', () => {
    const staryu = (n: number) => sumOf(score(player('a', [host('cinnabar', { bottom: Array(n).fill('staryu') })])), 'staryu');
    expect(staryu(1)).toBe(0);
    expect(staryu(2)).toBe(5);
    expect(staryu(3)).toBe(5);
    expect(staryu(4)).toBe(10);
  });

  it('set_table scores the whole set once', () => {
    const saffron = score(player('a', [host('saffron'), host('saffron'), host('saffron')]));
    expect(sumOf(saffron, 'saffron')).toBe(9);
    // Gigantamax Lapras counts as Lapras
    const lapras = score(
      player('a', [host('cinnabar', { bottom: ['lapras'] }), host('cinnabar', { bottom: ['gigantamax_lapras'] })]),
    );
    expect(sumOf(lapras, 'lapras') + sumOf(lapras, 'gigantamax_lapras')).toBe(15);
    const many = score(
      player(
        'a',
        Array.from({ length: 9 }, () => host('saffron')),
      ),
    );
    expect(sumOf(many, 'saffron')).toBe(49);
  });

  it('distinct_set_table: one venenoso set, using the longest table', () => {
    const moths = ['butterfree', 'dustox', 'beautifly', 'venomoth', 'mothim', 'ledyba', 'masquerain'];
    const set = (species: string[]) => {
      const result = score(
        player(
          'a',
          species.map((s) => host('cinnabar', { top: [s] })),
        ),
      );
      return result.total - species.length; // minus 1 point per Cinnabar
    };
    expect(set(['butterfree'])).toBe(0);
    expect(set(['butterfree', 'butterfree'])).toBe(0);
    expect(set(['butterfree', 'dustox', 'beautifly'])).toBe(6);
    expect(set(moths)).toBe(55);
    expect(set([...moths, 'volcarona'])).toBe(80);
  });

  it('count_table, distinct_table and range_table', () => {
    const charmander = score(
      player('a', [host('cinnabar', { right: ['charmander_promo'], left: ['diglett', 'diglett', 'diglett'] })]),
    );
    expect(pointsOf(charmander, 'charmander_promo')).toBe(6);
    const treecko = score(player('a', [host('cinnabar', { bottom: ['treecko'] }), host('cinnabar', { bottom: ['oddish'] })]));
    expect(pointsOf(treecko, 'treecko')).toBe(3);
    const scovillain = (gyms: number) =>
      pointsOf(
        score(
          player('a', [
            host('cinnabar', { bottom: ['scovillain'] }),
            ...Array.from({ length: gyms - 1 }, () => host('cinnabar')),
          ]),
        ),
        'scovillain',
      );
    expect(scovillain(5)).toBe(15);
    expect(scovillain(6)).toBe(7);
    expect(scovillain(11)).toBe(3);
  });

  it('manual points come from the game, keyed by card instance', () => {
    const p = player('a', [host('cinnabar', { right: ['mewtwo'] }, 'g1')]);
    expect(pointsOf(score(p), 'mewtwo')).toBe(0);
    expect(pointsOf(score(p, [], { manualPoints: { 'g1:right:0': 12 } }), 'mewtwo')).toBe(12);
  });

  it('per selectors: slot, full gyms, Pokédex and cave cards', () => {
    const durant = score(player('a', [host('cinnabar', { bottom: ['durant'] }), host('cinnabar', { bottom: ['squirtle'] })]));
    expect(pointsOf(durant, 'durant')).toBe(4);
    const full = host('cinnabar', { top: ['natu'], bottom: ['squirtle'], left: ['cubone'], right: ['sandshrew'] });
    expect(pointsOf(score(player('a', [full, host('cinnabar', { top: ['natu'] })])), 'cubone')).toBe(5);
    const zeraora = score(player('a', [host(null, { left: ['zeraora'] }), host(null)]));
    expect(pointsOf(zeraora, 'zeraora')).toBe(6); // 2 x (2 Pokédex + its own Friend Ball)
    const machamp = score(player('a', [host('cinnabar', { bottom: ['machamp'] })], { cardId: 'pc01', cards: 3 }));
    expect(pointsOf(machamp, 'machamp')).toBe(3);
  });
});

describe('cards that change their host', () => {
  it('Caterpie makes its gym count twice for its type and for gyms', () => {
    const result = score(
      player('a', [host('celadon', { right: ['caterpie'] }), host('saffron', { right: ['caterpie'] }), host('saffron')]),
    );
    expect(pointsOf(result, 'celadon')).toBe(5); // 3 gyms + 2 Caterpie copies
    expect(sumOf(result, 'saffron')).toBe(9); // 3 Saffron
    expect(pointsOf(result, 'caterpie')).toBe(0);
  });

  it('Caterpie does nothing on a Pokédex and adds no different gym type', () => {
    const result = score(
      player('a', [host(null, { left: ['caterpie'], right: ['jigglypuff'] }), host('cinnabar', { right: ['caterpie'] })]),
    );
    expect(pointsOf(result, 'jigglypuff')).toBe(2);
    const pewter = score(player('a', [host('pewter', { right: ['caterpie'] }), ...EIGHT_GYMS.slice(1, 7).map((g) => host(g))]));
    expect(pointsOf(pewter, 'pewter')).toBe(0);
  });

  it('Celebi (p012) turns its gym into a Pokédex', () => {
    const result = score(player('a', [host('cerulean', { top: ['celebi'], left: ['zeraora'] })]));
    expect(result.cards.map((c) => c.speciesKey)).toEqual(['celebi', 'zeraora']);
    expect(pointsOf(result, 'zeraora')).toBe(4); // 2 x (1 Pokédex + its own Friend Ball); Cerulean is face down
  });

  it('Celebi (p012_v1) makes its gym score 0', () => {
    const result = score(player('a', [host('cerulean', { top: ['celebi_promo'] })]));
    expect(pointsOf(result, 'cerulean')).toBe(0);
    expect(pointsOf(result, 'celebi_promo')).toBe(1); // 1 x planta: itself
  });
});

describe('Pokécentros', () => {
  const field = (cardId: string, cards: number) =>
    score(player('a', [host('cinnabar', { left: ['ponyta'] })], { cardId, cards })).pokecentro;

  it('base and Sinnoh variants', () => {
    expect(field('pc01', 5)).toBe(5);
    expect(field('pc06', 5)).toBe(10);
    expect(field('pc07', 2)).toBe(5); // 2 cards + 3 x 1 fogo
    expect(field('pc08', 0)).toBe(5);
    expect(field('pc08', 2)).toBe(2);
  });

  it('rejects a card that is not a Pokécentro', () => {
    expect(() => field('067', 0)).toThrow('is not a Pokécentro');
  });
});

it('rejects a card placed in a slot it has no half for', () => {
  const bad = host('cinnabar');
  bad.slots.left.push('p012');
  expect(() => score(player('a', [bad]))).toThrow('has no left half');
});

it('scores a full two-player game (hand-checked)', () => {
  const ana = player(
    'ana',
    [
      host('cinnabar', { top: ['natu'], bottom: ['squirtle'], left: ['ponyta'], right: ['sandshrew'] }),
      host('vermilion', { left: ['charmander'], right: ['vulpix'] }),
    ],
    { cardId: 'pc01', cards: 3 },
  );
  const bia = player(
    'bia',
    [
      host('pewter', { top: ['geodude'], bottom: ['lapras'] }),
      host('cinnabar', { bottom: ['lapras'] }),
      host(null, { top: ['spearow'] }),
    ],
    { cardId: 'pc06', cards: 2 },
  );
  const [a, b] = scoreGame({ players: [ana, bia] });
  // Ana: Cinnabar 1, Natu 5, Squirtle 5, 3 different fogo 3 x 5, Sandshrew 2, Vermilion majority 3, cave 3
  expect(a.total).toBe(1 + 5 + 5 + 15 + 2 + 3 + 3);
  // Bia: Pewter 0 (2 gym types), Geodude on Pewter 5, Lapras set of 2 = 15, Cinnabar 1, Spearow 3, pc06 2 x 2
  expect(b.total).toBe(0 + 5 + 15 + 1 + 3 + 4);
});
