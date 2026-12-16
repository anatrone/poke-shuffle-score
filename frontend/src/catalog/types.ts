// Mirrors backend/catalog/cards.yaml (exported as catalog.json). Vocabulary: docs/rules.md.

export type Expansion = 'kanto' | 'johto' | 'hoenn' | 'sinnoh' | 'promo';
export type Slot = 'top' | 'bottom' | 'left' | 'right';
export type HalfPosition = Slot | 'tree';
export type Ball = string;

/** e.g. "gyms", "type:fogo", "name:Diglett", "ball:same_as_self". See docs/rules.md section 4. */
export type Selector = string;

export type Rule =
  | { type: 'fixed'; points: number }
  | { type: 'per' | 'per_distinct'; of: Selector[]; points: number }
  | { type: 'per_card_on_host' | 'alone_on_host' | 'pair_in_slot'; points: number }
  | { type: 'count_at_least' | 'count_at_most'; of: Selector[]; n: number; points: number }
  | { type: 'distinct_at_least'; of: Selector[]; n: number; base: number; points: number }
  | { type: 'majority'; of: Selector[]; base: number; points: number }
  | { type: 'on_host' | 'host_has' | 'host_lacks'; of: Selector[]; points: number }
  | {
      type: 'set_table' | 'count_table' | 'distinct_set_table' | 'distinct_table';
      of: Selector[];
      table: number[];
    }
  | { type: 'range_table'; of: Selector[]; ranges: { min: number; max: number | null; points: number }[] }
  | { type: 'manual' };

export type RuleType = Rule['type'];

export interface Species {
  name: string;
  kind: 'pokemon' | 'gym' | 'arena';
  expansion: Expansion;
  cost: number;
  printed_count: number;
  types?: string[];
  gym?: string;
  arena?: string;
  text?: string;
  scoring: Rule | null;
  counts_as?: string;
  allows_stack?: Selector;
  stack?: number;
  stacks_on?: Selector;
  host_gym_counts_double?: boolean;
  gym_counts_as_pokedex?: boolean;
  host_gym_scores_zero?: boolean;
  extra_prints?: number;
  family_count?: number;
}

export interface HalfRef {
  species: string;
  ball: Ball | null;
}

export interface TreeCard {
  id: string;
  kind: 'tree';
  expansion: Expansion;
  image: string;
  tree: HalfRef;
}

export interface SplitCard {
  id: string;
  kind: 'vertical' | 'horizontal';
  expansion: Expansion;
  image: string;
  halves: Partial<Record<Slot, HalfRef>>;
}

export type Card = TreeCard | SplitCard;

export interface PokecentroScoring {
  per_card: number;
  plus?: { type: 'per'; of: Selector[]; points: number };
  if_empty?: number;
}

export interface OtherCard {
  id: string;
  kind: 'rocket' | 'pokecentro';
  expansion: Expansion;
  image: string;
  name?: string;
  scoring?: PokecentroScoring;
}

export interface Catalog {
  version: number;
  species: Record<string, Species>;
  cards: Card[];
  other_cards: OtherCard[];
}
