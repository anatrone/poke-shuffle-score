import { CatalogIndex, type Rule, type Selector } from '@/catalog';

import { buildField, count, countDistinct, matches, type Field, type FieldCard, type FieldHost } from './field';
import type { CardScore, Game, PlayerScore } from './types';

interface Context {
  field: Field;
  others: Field[];
  game: Game;
  /** Sets already scored in this field (set_table / distinct_set_table score once per player). */
  scoredSets: Set<string>;
}

function table(values: number[], n: number): number {
  if (n <= 0 || values.length === 0) return 0;
  return values[Math.min(n, values.length) - 1];
}

function hostMatches(host: FieldHost, selector: Selector): boolean {
  if (selector === 'pokedex') return host.isPokedex;
  return host.card !== null && matches(host.card, selector);
}

function otherPokemonOnHost(card: FieldCard): FieldCard[] {
  return card.host.pokemon.filter((p) => p !== card);
}

interface SetRule {
  type: 'set_table' | 'distinct_set_table';
  of: Selector[];
  table: number[];
}

/**
 * Cards sharing a set rule (same type and selectors) score the set once per player, with the longest
 * table among them (e.g. Volcarona extends the venenoso set to 8). Returns null when already scored.
 */
function setTable(ctx: Context, rule: SetRule): number[] | null {
  const key = `${rule.type}:${JSON.stringify(rule.of)}`;
  if (ctx.scoredSets.has(key)) return null;
  ctx.scoredSets.add(key);
  return ctx.field.cards
    .map((c) => c.species.scoring)
    .filter((r): r is SetRule => r !== null && r.type === rule.type && JSON.stringify(r.of) === JSON.stringify(rule.of))
    .reduce((longest, r) => (r.table.length > longest.length ? r.table : longest), rule.table);
}

export function scoreRule(rule: Rule, card: FieldCard, ctx: Context): number {
  const { field } = ctx;
  switch (rule.type) {
    case 'fixed':
      return rule.points;
    case 'per':
      return rule.points * count(field, rule.of, card);
    case 'per_distinct':
      return rule.points * countDistinct(field, rule.of, card);
    case 'per_card_on_host':
      return rule.points * otherPokemonOnHost(card).length;
    case 'count_at_least':
      return count(field, rule.of, card) >= rule.n ? rule.points : 0;
    case 'count_at_most':
      return count(field, rule.of, card) <= rule.n ? rule.points : 0;
    case 'distinct_at_least':
      return countDistinct(field, rule.of, card) >= rule.n ? rule.points : rule.base;
    case 'majority': {
      const mine = count(field, rule.of, card);
      const beaten = ctx.others.some((other) => count(other, rule.of) > mine);
      return beaten ? rule.base : rule.points;
    }
    case 'on_host':
      return rule.of.some((s) => hostMatches(card.host, s)) ? rule.points : 0;
    case 'host_has':
      return otherPokemonOnHost(card).some((p) => rule.of.some((s) => matches(p, s, card))) ? rule.points : 0;
    case 'host_lacks':
      return otherPokemonOnHost(card).some((p) => rule.of.some((s) => matches(p, s, card))) ? 0 : rule.points;
    case 'alone_on_host':
      return otherPokemonOnHost(card).length === 0 ? rule.points : 0;
    case 'pair_in_slot': {
      if (card.position === 'tree') return 0;
      const same = card.host.pokemon.filter((p) => p.position === card.position && p.speciesKey === card.speciesKey);
      const i = same.indexOf(card);
      return i % 2 === 0 && i + 1 < same.length ? rule.points : 0;
    }
    case 'set_table': {
      const values = setTable(ctx, { ...rule, type: 'set_table' });
      return values ? table(values, count(field, rule.of, card)) : 0;
    }
    case 'distinct_set_table': {
      const values = setTable(ctx, { ...rule, type: 'distinct_set_table' });
      return values ? table(values, countDistinct(field, rule.of, card)) : 0;
    }
    case 'count_table':
      return table(rule.table, count(field, rule.of, card));
    case 'distinct_table':
      return table(rule.table, countDistinct(field, rule.of, card));
    case 'range_table': {
      const n = count(field, rule.of, card);
      return rule.ranges.find((r) => n >= r.min && (r.max === null || n <= r.max))?.points ?? 0;
    }
    case 'manual':
      return ctx.game.manualPoints?.[card.instanceId] ?? 0;
  }
}

function scoreCard(card: FieldCard, ctx: Context): number {
  if (card.position === 'tree' && card.host.scoresZero) return 0;
  return card.species.scoring ? scoreRule(card.species.scoring, card, ctx) : 0;
}

function scorePokecentro(field: Field, index: CatalogIndex): number {
  const { cardId, cards } = field.player.pokecentro;
  const scoring = index.otherCard(cardId).scoring;
  if (!scoring) throw new Error(`card ${cardId} is not a Pokécentro`);
  if (cards === 0 && scoring.if_empty !== undefined) return scoring.if_empty;
  const plus = scoring.plus ? scoring.plus.points * count(field, scoring.plus.of) : 0;
  return scoring.per_card * cards + plus;
}

/** Scores every player of a game. Rules that compare trainers (majority) need the whole game. */
export function scoreGame(game: Game, index: CatalogIndex = new CatalogIndex()): PlayerScore[] {
  const fields = game.players.map((p) => buildField(p, index));
  return fields.map((field) => {
    const ctx: Context = { field, others: fields.filter((f) => f !== field), game, scoredSets: new Set() };
    const cards: CardScore[] = field.cards.map((card) => ({
      instanceId: card.instanceId,
      cardId: card.cardId,
      speciesKey: card.speciesKey,
      name: card.species.name,
      points: scoreCard(card, ctx),
    }));
    const pokecentro = scorePokecentro(field, index);
    const total = cards.reduce((sum, c) => sum + c.points, pokecentro);
    return { playerId: field.player.id, total, cards, pokecentro };
  });
}
