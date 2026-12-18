import { CatalogIndex, catalog } from '@/catalog';
import { copiesIn, countLabel, filterGlossary, glossaryEntries, toggle, typesIn, TYPE_LABELS } from '@/ui/glossary';
import { TYPE_ICONS } from '@/ui/support';

const index = new CatalogIndex();
const entries = glossaryEntries(index);

describe('glossary', () => {
  it('lists every physical card once, identical copies together', () => {
    const ids = entries.flatMap((e) => e.copies);
    expect(ids).toHaveLength(catalog.cards.length + catalog.other_cards.length);
    expect(new Set(ids).size).toBe(ids.length);
    expect(copiesIn(entries)).toBe(ids.length);
    expect(entries.length).toBeLessThan(ids.length);
  });

  it('groups copies with the same Pokémon and Pokéballs, not different ones', () => {
    const vermilion = entries.find((e) => e.copies.includes('001'))!;
    expect(vermilion.copies.length).toBeGreaterThan(1);
    expect(vermilion.id).toBe(vermilion.copies[0]);
    const rocket = entries.find((e) => e.copies.includes('067'))!;
    expect(rocket.copies).toEqual(['067', '068', '069']);
    // the five generic Pokécentros are alike; the city ones are each their own card
    expect(entries.find((e) => e.copies.includes('pc01'))!.copies).toHaveLength(5);
    expect(entries.find((e) => e.copies.includes('pc06'))!.copies).toEqual(['pc06']);
    for (const entry of entries) {
      const cards = entry.copies.map((id) => catalog.cards.find((c) => c.id === id)).filter((c) => c != null);
      const halves = new Set(cards.map((c) => JSON.stringify(c.kind === 'tree' ? c.tree : c.halves)));
      expect(halves.size).toBeLessThanOrEqual(1);
    }
  });

  it('starts with the base game and ends with the promo cards', () => {
    expect(entries[0].expansion).toBe('kanto');
    expect(entries[entries.length - 1].expansion).toBe('promo');
  });

  it('names both Pokémon of a split card and the gym of a tree card', () => {
    const split = entries.find((e) => e.kind === 'vertical')!;
    expect(split.names).toHaveLength(2);
    const gym = entries.find((e) => e.kind === 'gym')!;
    expect(gym.names).toHaveLength(1);
    expect(entries.find((e) => e.copies.includes('067'))!.names).toEqual(['Equipe Rocket']);
    expect(entries.find((e) => e.id === 'pc06')!.names[0]).toMatch(/Oreburgh/);
  });

  it('filters by expansion, kind, type and name together', () => {
    const hoennGyms = filterGlossary(entries, { expansions: new Set(['hoenn']), kinds: new Set(['gym']) });
    expect(hoennGyms.length).toBeGreaterThan(0);
    expect(hoennGyms.every((e) => e.expansion === 'hoenn' && e.kind === 'gym')).toBe(true);

    const fire = filterGlossary(entries, { types: new Set(['fogo']) });
    expect(fire.length).toBeGreaterThan(0);
    expect(fire.every((e) => e.types.includes('fogo'))).toBe(true);

    const pikachu = filterGlossary(entries, { query: 'pikachu' });
    expect(pikachu.length).toBeGreaterThan(0);
    expect(pikachu.every((e) => e.names.some((n) => n.toLowerCase().includes('pikachu')))).toBe(true);
  });

  it('ignores accents and case in the search', () => {
    expect(copiesIn(filterGlossary(entries, { query: 'POKECENTRO' }))).toBe(10);
  });

  it('filters nothing with empty filters', () => {
    expect(filterGlossary(entries, { expansions: new Set(), kinds: new Set(), types: new Set(), query: ' ' })).toHaveLength(
      entries.length,
    );
  });

  it('has a label for every Pokémon type in the catalog', () => {
    for (const type of typesIn(entries)) expect(TYPE_LABELS[type]).toBeDefined();
  });

  it('toggles chips on and off', () => {
    const on = toggle(new Set<string>(), 'fogo');
    expect([...on]).toEqual(['fogo']);
    expect([...toggle(on, 'fogo')]).toEqual([]);
  });

  it('counts distinct cards and copies', () => {
    expect(countLabel(1, 1)).toBe('1 carta');
    expect(countLabel(4, 4)).toBe('4 cartas');
    expect(countLabel(12, 30)).toBe('12 cartas (30 com as cópias)');
  });
});

describe('type icons', () => {
  it('has a badge for every type in the catalog', () => {
    const types = typesIn(glossaryEntries(new CatalogIndex()));
    expect(types.filter((t) => TYPE_ICONS[t] == null)).toEqual([]);
  });
});
