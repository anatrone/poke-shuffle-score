import { CatalogIndex, EXPANSIONS, playedExpansions } from '@/catalog';
import { createGame, useGameStore, type SavedGame } from '@/store';
import { pokecentroOptions } from '@/ui/field-summary';
import { EXPANSION_INFO } from '@/ui/expansions';
import { pickerOptions } from '@/ui/picker';

const index = new CatalogIndex();

function expansionsOffered(game: SavedGame, position: 'tree' | 'top' | 'left') {
  return new Set(pickerOptions(index, position, '', game).map((o) => index.card(o.cardId).expansion));
}

describe('playedExpansions', () => {
  it('always includes the base game and keeps catalog order', () => {
    expect(playedExpansions([])).toEqual(['kanto']);
    expect(playedExpansions(['promo', 'johto'])).toEqual(['kanto', 'johto', 'promo']);
    expect(playedExpansions(['kanto', 'sinnoh'])).toEqual(['kanto', 'sinnoh']);
  });

  it('treats games saved before the choice existed as playing everything', () => {
    expect(playedExpansions(undefined)).toEqual(['kanto', 'johto', 'hoenn', 'sinnoh', 'promo']);
  });

  it('has a name and a symbol for every expansion', () => {
    for (const e of EXPANSIONS) {
      expect(EXPANSION_INFO[e].name).toBeTruthy();
      expect(EXPANSION_INFO[e].icon).toBeDefined();
    }
  });
});

describe('games and expansions', () => {
  it('stores the chosen expansions with the base game', () => {
    const at = new Date('2026-12-17T12:00:00Z');
    expect(createGame(['Ana'], at, ['hoenn']).expansions).toEqual(['kanto', 'hoenn']);
    expect(createGame(['Ana'], at, []).expansions).toEqual(['kanto']);
    expect(createGame(['Ana'], at).expansions).toEqual([...EXPANSIONS]);
  });

  it('passes the expansions through the store', () => {
    const id = useGameStore.getState().createGame(['Ana'], ['sinnoh']);
    expect(useGameStore.getState().games[id].expansions).toEqual(['kanto', 'sinnoh']);
  });

  it('offers only cards of the played expansions', () => {
    const baseOnly = createGame(['Ana'], new Date(), []);
    for (const position of ['tree', 'top', 'left'] as const) {
      expect([...expansionsOffered(baseOnly, position)]).toEqual(['kanto']);
    }
    const withJohto = createGame(['Ana'], new Date(), ['johto']);
    expect(expansionsOffered(withJohto, 'tree')).toEqual(new Set(['kanto', 'johto']));
  });

  it('offers every card in games saved without expansions', () => {
    const { expansions: _dropped, ...old } = createGame(['Ana']);
    expect(expansionsOffered(old, 'tree')).toEqual(new Set(EXPANSIONS));
  });

  it('offers the Sinnoh Pokécentros only when Sinnoh is played', () => {
    expect(pokecentroOptions(index, ['kanto']).map((o) => o.cardId)).toEqual(['pc01']);
    expect(pokecentroOptions(index, ['kanto', 'sinnoh'])).toHaveLength(6);
    expect(pokecentroOptions(index)).toHaveLength(6);
  });
});
