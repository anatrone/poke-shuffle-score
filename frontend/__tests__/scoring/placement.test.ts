import { CatalogIndex } from '@/catalog';
import { buildField, count, countDistinct, matches, placementProblems } from '@/scoring';

import { cardFor, host, player } from '../../test-utils/game-builder';

const index = new CatalogIndex();

describe('field selectors', () => {
  const field = buildField(
    player(
      'a',
      [
        host('cinnabar', { top: ['natu'], bottom: ['illumise'], left: ['diglett_alola'], right: ['sandshrew'] }),
        host('arena_fogo', { left: ['ponyta'] }),
        host(null, { top: ['hoothoot'] }),
      ],
      { cardId: 'pc01', cards: 2 },
    ),
    index,
  );
  const natu = field.cards.find((c) => c.speciesKey === 'natu')!;

  it('matches cards by kind, type, name, gym, league and slot', () => {
    expect(matches(field.cards[0], 'gyms')).toBe(true);
    expect(matches(field.cards[1], 'arena')).toBe(true);
    expect(matches(natu, 'pokemon')).toBe(true);
    expect(matches(natu, 'type:voador')).toBe(true);
    expect(matches(field.cards[0], 'type:voador')).toBe(false);
    expect(matches(natu, 'slot:top')).toBe(true);
    expect(matches(field.cards[0], 'gym:cinnabar')).toBe(true);
    expect(matches(natu, 'expansion:johto')).toBe(true);
    expect(matches(natu, `ball:${natu.ball}`)).toBe(true);
    expect(matches(natu, 'ball:same_as_self')).toBe(false); // no self given
    expect(() => matches(natu, 'pokedex')).toThrow('does not apply to a single card');
  });

  it('counts plain selectors and adds several together', () => {
    expect(count(field, ['gyms'])).toBe(1);
    expect(count(field, ['pokedex'])).toBe(1);
    expect(count(field, ['full_gym'])).toBe(1);
    expect(count(field, ['cave_card'])).toBe(2);
    expect(count(field, ['type:voador', 'gyms'])).toBe(3);
  });

  it('counts_as joins the other name for counting and for distinct species', () => {
    expect(count(field, ['name:Diglett'])).toBe(1);
    expect(count(field, ['name:Volbeat'])).toBe(1);
    expect(countDistinct(field, ['type:voador'])).toBe(2);
    expect(countDistinct(field, ['gyms', 'arena'])).toBe(2);
  });
});

describe('placementProblems', () => {
  it('accepts a normal field', () => {
    expect(placementProblems(player('a', [host('cinnabar', { top: ['natu'], left: ['ponyta'] }), host(null)]))).toEqual([]);
  });

  it('rejects split cards as hosts and halves in the wrong slot', () => {
    const bad = host('cinnabar', {}, 'x');
    bad.cardId = cardFor('natu', 'top');
    bad.slots.left.push(cardFor('natu', 'top'));
    expect(placementProblems(player('a', [bad]))).toEqual([
      { hostId: 'x', message: `${bad.cardId} is not a gym or arena card` },
      { hostId: 'x', slot: 'left', message: `${bad.slots.left[0]} has no left half` },
    ]);
    const tree = host('cinnabar', {}, 'y');
    tree.slots.top.push(cardFor('cinnabar', 'tree'));
    expect(placementProblems(player('a', [tree]))[0].message).toContain('has no top half');
  });

  it('allows only one card per slot by default', () => {
    expect(placementProblems(player('a', [host('cinnabar', { right: ['sandshrew', 'sandshrew'] }, 'z')]))).toEqual([
      { hostId: 'z', slot: 'right', message: 'Sandshrew cannot be stacked here' },
    ]);
  });

  it('Diglett: any number of Digletts, including Alola forms', () => {
    expect(placementProblems(player('a', [host('cinnabar', { left: ['diglett', 'diglett_alola', 'diglett'] })]))).toEqual([]);
    expect(placementProblems(player('a', [host('cinnabar', { left: ['diglett', 'ditto'] })]))).toHaveLength(1);
  });

  it('Staryu: up to two per slot', () => {
    expect(placementProblems(player('a', [host('cinnabar', { bottom: ['staryu', 'staryu'] })]))).toEqual([]);
    expect(placementProblems(player('a', [host('cinnabar', { bottom: ['staryu', 'staryu', 'staryu'] })]))).toHaveLength(1);
  });

  it('Togepi stacks on a voador', () => {
    expect(placementProblems(player('a', [host('cinnabar', { top: ['natu', 'togepi'] })]))).toEqual([]);
    expect(placementProblems(player('a', [host('cinnabar', { top: ['sewaddle', 'togepi'] })]))).toHaveLength(1);
  });

  it('Roselia lets any number of venenoso share a slot on its gym', () => {
    const moths = ['butterfree', 'dustox', 'beautifly'];
    expect(placementProblems(player('a', [host('cinnabar', { top: moths, bottom: ['roselia'] })]))).toEqual([]);
    expect(placementProblems(player('a', [host('cinnabar', { top: moths })]))).toHaveLength(2);
  });
});
