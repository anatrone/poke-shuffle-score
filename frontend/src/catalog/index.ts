import data from './catalog.json';
import type { Card, Catalog, HalfPosition, HalfRef, OtherCard, Species } from './types';

export type * from './types';
export { BASE_EXPANSION, EXPANSIONS, playedExpansions } from './expansions';

/** The bundled card catalog, generated from backend/catalog/cards.yaml by pipeline.export_catalog. */
export const catalog = data as unknown as Catalog;

export interface ResolvedHalf {
  card: Card;
  half: HalfRef;
  speciesKey: string;
  species: Species;
}

export class CatalogIndex {
  private readonly cards: Map<string, Card>;
  private readonly others: Map<string, OtherCard>;

  constructor(readonly data: Catalog = catalog) {
    this.cards = new Map(data.cards.map((c) => [c.id, c]));
    this.others = new Map(data.other_cards.map((c) => [c.id, c]));
  }

  card(id: string): Card {
    const card = this.cards.get(id);
    if (!card) throw new Error(`unknown card ${id}`);
    return card;
  }

  otherCard(id: string): OtherCard {
    const card = this.others.get(id);
    if (!card) throw new Error(`unknown card ${id}`);
    return card;
  }

  species(key: string): Species {
    const species = this.data.species[key];
    if (!species) throw new Error(`unknown species ${key}`);
    return species;
  }

  /** The half of a card shown at a position: "tree" for tree cards, a slot for split cards. */
  half(cardId: string, position: HalfPosition): ResolvedHalf {
    const card = this.card(cardId);
    let half: HalfRef | undefined;
    if (card.kind === 'tree') half = position === 'tree' ? card.tree : undefined;
    else half = position === 'tree' ? undefined : card.halves[position];
    if (!half) throw new Error(`card ${cardId} (${card.kind}) has no ${position} half`);
    return { card, half, speciesKey: half.species, species: this.species(half.species) };
  }
}
