import { CatalogIndex, EXPANSIONS } from '@/catalog';
import type { PlayerScore } from '@/scoring';
import { addHost, addToSlot, createGame } from '@/store';
import { CARD_RATIO, halfCrop } from '@/ui/card-geometry';
import { hostPoints, pokecentroOptions } from '@/ui/field-summary';
import { formatDateTime, pluralize } from '@/ui/format';
import { TYPE_LABELS } from '@/ui/glossary';
import { crossLayout } from '@/ui/host-layout';
import { pickerColumns, pickerExpansions, pickerOptions, pickerTypes, tileName, usedCards } from '@/ui/picker';
import { ranking } from '@/ui/ranking';

const index = new CatalogIndex();

describe('halfCrop', () => {
  const h = 100 * CARD_RATIO;
  it.each([
    ['tree', { width: 100, height: h, offsetX: 0, offsetY: 0 }],
    ['top', { width: 100, height: h / 2, offsetX: 0, offsetY: 0 }],
    ['bottom', { width: 100, height: h / 2, offsetX: 0, offsetY: -h / 2 }],
    ['left', { width: 50, height: h, offsetX: 0, offsetY: 0 }],
    ['right', { width: 50, height: h, offsetX: -50, offsetY: 0 }],
  ] as const)('%s', (position, expected) => {
    expect(halfCrop(position, 100)).toEqual({ ...expected, imageWidth: 100, imageHeight: h });
  });
});

it('crossLayout also fits the height: two card heights and two gaps', () => {
  const { cardWidth, gap } = crossLayout(358, 450);
  expect(cardWidth * CARD_RATIO * 2 + gap * 2).toBeLessThanOrEqual(450);
  expect(cardWidth).toBeLessThan(crossLayout(358).cardWidth);
});

it('crossLayout fits two card widths and two gaps', () => {
  const { cardWidth, gap } = crossLayout(358);
  expect(cardWidth * 2 + gap * 2).toBeLessThanOrEqual(358);
  expect(cardWidth).toBe(173);
});

describe('format', () => {
  it('formats local dates as dd/mm/yyyy hh:mm', () => {
    expect(formatDateTime(new Date(2026, 11, 6, 9, 5).toISOString())).toBe('06/12/2026 09:05');
  });
  it('pluralizes', () => {
    expect(pluralize(1, 'carta', 'cartas')).toBe('1 carta');
    expect(pluralize(0, 'carta', 'cartas')).toBe('0 cartas');
  });
});

describe('ranking', () => {
  const game = createGame(['Ana', 'Bia', 'Caio', 'Duda']);
  const [a, b, c, d] = game.players;
  const score = (playerId: string, total: number): PlayerScore => ({ playerId, total, cards: [], pokecentro: 0 });

  it('sorts by points and shares the position on ties', () => {
    const rows = ranking(game.players, [score(a.id, 10), score(b.id, 30), score(c.id, 10), score(d.id, 5)]);
    expect(rows.map((r) => [r.player.name, r.position])).toEqual([
      ['Bia', 1],
      ['Ana', 2],
      ['Caio', 2],
      ['Duda', 4],
    ]);
  });

  it('fails when a player has no score', () => {
    expect(() => ranking(game.players, [])).toThrow('no score for player');
  });
});

describe('picker', () => {
  let game = createGame(['Ana']);
  const ana = game.players[0].id;
  let hostId: string;
  [game, hostId] = addHost(game, ana, '001');
  game = addToSlot(game, ana, hostId, 'top', '114');
  game = addToSlot(game, ana, hostId, 'top', '114');

  it('counts placed cards', () => {
    expect(usedCards(game)).toEqual(
      new Map([
        ['001', 1],
        ['114', 2],
      ]),
    );
  });

  it('lists only cards with a half for the position', () => {
    const trees = pickerOptions(index, 'tree', '', game);
    expect(trees.every((o) => ['gym', 'arena'].includes(o.species.kind))).toBe(true);
    expect(pickerOptions(index, 'top', '', game).every((o) => index.card(o.cardId).kind === 'vertical')).toBe(true);
    expect(pickerOptions(index, 'left', '', game).every((o) => index.card(o.cardId).kind === 'horizontal')).toBe(true);
  });

  it('shows identical copies once and counts the free ones', () => {
    const empty = createGame(['Bia']);
    const diglett = pickerOptions(index, 'left', 'diglett', empty).filter((o) => o.speciesKey === 'diglett');
    const keys = diglett.map((o) => o.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(diglett.every((o) => o.key === `diglett@${o.ball}`)).toBe(true);
    // every copy is counted once, across Pokéball variants and both halves (left and right)
    const right = pickerOptions(index, 'right', 'diglett', empty).filter((o) => o.speciesKey === 'diglett');
    const total = [...diglett, ...right].reduce((n, o) => n + o.available, 0);
    expect(total).toBe(index.data.species.diglett.printed_count);
  });

  it('picks a free copy and hides a group once all its copies are placed', () => {
    const vermilion = pickerOptions(index, 'tree', 'vermilion', game)[0];
    expect(vermilion.cardId).not.toBe('001'); // 001 is already a gym in this game
    expect(vermilion.available).toBe(index.data.species.vermilion.printed_count - 1);
    let g = createGame(['Bia']);
    const bia = g.players[0].id;
    let hostId: string;
    [g, hostId] = addHost(g, bia, '001');
    g = addToSlot(g, bia, hostId, 'top', 'p012_v1');
    expect(pickerOptions(index, 'top', 'p012_v1', g)).toEqual([]);
    // the card being replaced counts as free
    expect(pickerOptions(index, 'top', 'p012_v1', g, 'p012_v1').map((o) => o.cardId)).toEqual(['p012_v1']);
  });

  it('searches by name without accents, by type and by code, sorted by name', () => {
    const names = pickerOptions(index, 'tree', 'ginasio de pew', game).map((o) => o.species.name);
    expect(new Set(names)).toEqual(new Set(['Ginásio de Pewter']));
    expect(pickerOptions(index, 'bottom', 'psiquico', game).every((o) => o.species.types?.includes('psiquico'))).toBe(true);
    expect(pickerOptions(index, 'top', 'p012_v1', createGame([])).map((o) => o.cardId)).toEqual(['p012_v1']);
    const all = pickerOptions(index, 'top', '', game).map((o) => o.species.name);
    expect(all).toEqual([...all].sort((x, y) => x.localeCompare(y, 'pt-BR')));
  });

  it('filters by Pokémon type and by expansion', () => {
    const bugs = pickerOptions(index, 'top', '', game, undefined, { types: new Set(['inseto']) });
    expect(bugs.length).toBeGreaterThan(0);
    expect(bugs.every((o) => o.species.types?.includes('inseto'))).toBe(true);
    const bugsOrGrass = pickerOptions(index, 'top', '', game, undefined, { types: new Set(['inseto', 'planta']) });
    expect(bugsOrGrass.length).toBeGreaterThan(bugs.length);
    const johto = pickerOptions(index, 'left', '', game, undefined, { expansions: new Set(['johto']) });
    expect(johto.length).toBeGreaterThan(0);
    expect(johto.every((o) => index.card(o.cardId).expansion === 'johto' && o.expansions.join() === 'johto')).toBe(true);
    // the filters add up with the search
    expect(pickerOptions(index, 'top', 'hoothoot', game, undefined, { types: new Set(['inseto']) })).toEqual([]);
    // empty sets filter nothing
    const none = { types: new Set<string>(), expansions: new Set<never>() };
    expect(pickerOptions(index, 'top', '', game, undefined, none)).toEqual(pickerOptions(index, 'top', '', game));
  });

  it('shortens gym and arena names under the tiles', () => {
    expect(tileName('Ginásio de Pewter')).toBe('Pewter');
    expect(tileName('Arena de batalha de Fogo')).toBe('Arena de Fogo');
    expect(tileName('Hoothoot')).toBe('Hoothoot');
  });

  it('offers type chips sorted by label, and league chips only when there is more than one', () => {
    const types = pickerTypes(pickerOptions(index, 'left', '', game));
    expect(types).toContain('fogo');
    // gyms have no Pokémon type; battle arenas stand for theirs
    expect(pickerTypes(pickerOptions(index, 'tree', '', game))).toEqual(['fogo', 'planta', 'venenoso']);
    const poison = pickerOptions(index, 'tree', '', game, undefined, { types: new Set(['venenoso']) });
    expect(new Set(poison.map((o) => o.speciesKey))).toEqual(new Set(['arena_veneno']));
    expect(pickerTypes(pickerOptions(index, 'tree', '', createGame(['Bia'], new Date(), [])))).toEqual([]);
    expect(new Set(types).size).toBe(types.length);
    expect(types).toEqual([...types].sort((a, b) => (TYPE_LABELS[a] ?? a).localeCompare(TYPE_LABELS[b] ?? b, 'pt-BR')));
    expect(pickerExpansions(pickerOptions(index, 'left', '', game))).toEqual(
      EXPANSIONS.filter((e) => pickerOptions(index, 'left', '', game, undefined, { expansions: new Set([e]) }).length > 0),
    );
    const kantoOnly = createGame(['Bia'], new Date(), []);
    expect(pickerExpansions(pickerOptions(index, 'left', '', kantoOnly))).toEqual([]);
  });
});

describe('field summary', () => {
  it('adds the host card and the Pokémon on it', () => {
    const score: PlayerScore = {
      playerId: 'p',
      total: 9,
      pokecentro: 0,
      cards: [
        { instanceId: 'h1', cardId: '001', speciesKey: 'x', name: 'x', points: 1 },
        { instanceId: 'h1:top:0', cardId: '114', speciesKey: 'y', name: 'y', points: 5 },
        { instanceId: 'h10', cardId: '002', speciesKey: 'x', name: 'x', points: 3 },
      ],
    };
    expect(hostPoints(score, 'h1')).toBe(6);
    expect(hostPoints(undefined, 'h1')).toBe(0);
  });

  it('offers the base Pokécentro and the five Sinnoh ones', () => {
    const options = pokecentroOptions(index);
    expect(options.map((o) => o.cardId)).toEqual(['pc01', 'pc06', 'pc07', 'pc08', 'pc09', 'pc10']);
    expect(options[0]).toEqual({ cardId: 'pc01', label: 'Pokécentro (base)', rule: '1 por carta' });
    expect(options.find((o) => o.cardId === 'pc07')?.rule).toBe('1 por carta, +3 por fogo');
    expect(options.find((o) => o.cardId === 'pc08')).toMatchObject({ label: 'Snowpoint', rule: '1 por carta, ou 5 se vazio' });
  });
});

describe('pickerColumns', () => {
  it('keeps the phone layout: 3 gyms, 2 top/bottom halves, 4 sides', () => {
    for (const w of [320, 360, 411]) {
      expect(pickerColumns('tree', w)).toBe(3);
      expect(pickerColumns('top', w)).toBe(2);
      expect(pickerColumns('left', w)).toBe(4);
    }
  });

  it('shows more across a tablet', () => {
    expect(pickerColumns('tree', 800)).toBe(6);
    expect(pickerColumns('bottom', 800)).toBe(4);
    expect(pickerColumns('right', 800)).toBe(8);
  });
});
