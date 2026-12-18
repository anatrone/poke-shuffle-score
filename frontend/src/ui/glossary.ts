// The card glossary: every physical card of the game, filtered by expansion, card kind,
// Pokémon type and name.
import { EXPANSIONS, type CatalogIndex, type Expansion } from '@/catalog';

export type CardKindFilter = 'gym' | 'vertical' | 'horizontal' | 'other';

export const KIND_LABELS: Record<CardKindFilter, string> = {
  gym: 'Ginásios',
  vertical: 'Cima e baixo',
  horizontal: 'Esquerda e direita',
  other: 'Outras',
};

/** What the kind buttons say under their drawing. */
export const KIND_SHORT_LABELS: Record<CardKindFilter, string> = {
  gym: 'Inteiras',
  vertical: 'Cima/baixo',
  horizontal: 'Lados',
  other: 'Outras',
};

export const TYPE_LABELS: Record<string, string> = {
  agua: 'Água',
  dragao: 'Dragão',
  eletrico: 'Elétrico',
  fantasma: 'Fantasma',
  fogo: 'Fogo',
  inseto: 'Inseto',
  normal: 'Normal',
  planta: 'Planta',
  psiquico: 'Psíquico',
  sombrio: 'Sombrio',
  terrestre: 'Terrestre',
  venenoso: 'Venenoso',
  voador: 'Voador',
};

/** One card of the game; identical copies (same Pokémon and Pokéballs) are one entry. */
export interface GlossaryEntry {
  /** The first copy: its image stands for all. */
  id: string;
  /** Every copy's card id. */
  copies: string[];
  kind: CardKindFilter;
  expansion: Expansion;
  /** Names on the card: its gym or its two Pokémon (or Rocket / Pokécentro). */
  names: string[];
  types: string[];
}

export interface GlossaryFilter {
  expansions?: ReadonlySet<Expansion>;
  kinds?: ReadonlySet<CardKindFilter>;
  types?: ReadonlySet<string>;
  query?: string;
}

function normalize(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/** Every distinct card in catalog order: expansions in their order, then card ids. */
export function glossaryEntries(index: CatalogIndex): GlossaryEntry[] {
  const groups = new Map<string, GlossaryEntry>();
  const add = (key: string, entry: Omit<GlossaryEntry, 'copies'>) => {
    const group = groups.get(key);
    if (group) group.copies.push(entry.id);
    else groups.set(key, { ...entry, copies: [entry.id] });
  };
  for (const card of index.data.cards) {
    const halves = card.kind === 'tree' ? { tree: card.tree } : card.halves;
    const present = Object.values(halves).filter((h) => h != null);
    const species = present.map((h) => index.species(h.species));
    const key = [
      card.kind,
      card.expansion,
      ...Object.entries(halves)
        .map(([p, h]) => `${p}:${h!.species}@${h!.ball}`)
        .sort(),
    ].join('|');
    add(key, {
      id: card.id,
      kind: card.kind === 'tree' ? 'gym' : card.kind,
      expansion: card.expansion,
      names: species.map((s) => s.name),
      types: [...new Set(species.flatMap((s) => s.types ?? []))],
    });
  }
  for (const card of index.data.other_cards) {
    add([card.kind, card.expansion, card.name ?? ''].join('|'), {
      id: card.id,
      kind: 'other',
      expansion: card.expansion,
      names: [card.name ?? (card.kind === 'rocket' ? 'Equipe Rocket' : 'Pokécentro')],
      types: [],
    });
  }
  const order = (e: Expansion) => EXPANSIONS.indexOf(e);
  return [...groups.values()].sort((a, b) => order(a.expansion) - order(b.expansion) || a.id.localeCompare(b.id));
}

/** Pokémon types present in the entries, sorted by their label. */
export function typesIn(entries: GlossaryEntry[]): string[] {
  const types = new Set(entries.flatMap((e) => e.types));
  return [...types].sort((a, b) => (TYPE_LABELS[a] ?? a).localeCompare(TYPE_LABELS[b] ?? b, 'pt-BR'));
}

/** Entries matching every filter given; an empty set filters nothing. */
export function filterGlossary(entries: GlossaryEntry[], filter: GlossaryFilter): GlossaryEntry[] {
  const q = normalize(filter.query ?? '');
  return entries.filter((e) => {
    if (filter.expansions?.size && !filter.expansions.has(e.expansion)) return false;
    if (filter.kinds?.size && !filter.kinds.has(e.kind)) return false;
    if (filter.types?.size && !e.types.some((t) => filter.types!.has(t))) return false;
    if (q && !normalize([...e.names, ...e.copies].join(' ')).includes(q)) return false;
    return true;
  });
}

/** Physical cards in the entries (copies included). */
export function copiesIn(entries: GlossaryEntry[]): number {
  return entries.reduce((n, e) => n + e.copies.length, 0);
}

/** "12 cartas (30 com as cópias)". */
export function countLabel(distinct: number, copies: number): string {
  const cards = distinct === 1 ? '1 carta' : `${distinct} cartas`;
  return copies > distinct ? `${cards} (${copies} com as cópias)` : cards;
}

/** Adds the value to the set, or removes it if present: the chips' on/off. */
export function toggle<T>(set: ReadonlySet<T>, value: T): Set<T> {
  const next = new Set(set);
  if (next.has(value)) next.delete(value);
  else next.add(value);
  return next;
}
