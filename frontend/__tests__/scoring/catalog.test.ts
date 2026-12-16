import { catalog, CatalogIndex } from '@/catalog';

describe('bundled catalog', () => {
  const index = new CatalogIndex();

  it('contains every card', () => {
    expect(catalog.cards.length + catalog.other_cards.length).toBe(273);
  });

  it('resolves tree and split halves', () => {
    expect(index.half('001', 'tree').species.name).toBe('Ginásio de Vermilion');
    const p012 = index.half('p012', 'bottom');
    expect(p012.speciesKey).toBe('sunflora');
    expect(p012.card.kind).toBe('vertical');
  });

  it('rejects unknown ids and positions', () => {
    expect(() => index.card('999')).toThrow('unknown card 999');
    expect(() => index.otherCard('001')).toThrow('unknown card 001');
    expect(() => index.species('missingno')).toThrow('unknown species missingno');
    expect(() => index.half('001', 'top')).toThrow('has no top half');
    expect(() => index.half('p012', 'tree')).toThrow('has no tree half');
    expect(() => index.half('p012', 'left')).toThrow('has no left half');
  });

  it('resolves Pokécentros', () => {
    expect(index.otherCard('pc06').scoring).toEqual({ per_card: 2 });
  });
});
