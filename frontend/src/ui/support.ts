// The support card (docs/manual/card-of-support.png) as data: the app shows it as text, with
// the icons pipeline.export_support_icons cuts from the picture.
/* eslint-disable @typescript-eslint/no-require-imports */
import type { Expansion } from '@/catalog';

export interface SupportType {
  key: string;
  label: string;
  icon: number;
}

export const SUPPORT_TYPES: SupportType[] = [
  { key: 'terrestre', label: 'terrestre', icon: require('../../assets/images/support/type-terrestre.png') },
  { key: 'agua', label: 'água', icon: require('../../assets/images/support/type-agua.png') },
  { key: 'venenoso', label: 'venenoso', icon: require('../../assets/images/support/type-venenoso.png') },
  { key: 'normal', label: 'normal', icon: require('../../assets/images/support/type-normal.png') },
  { key: 'fogo', label: 'fogo', icon: require('../../assets/images/support/type-fogo.png') },
  { key: 'planta', label: 'planta', icon: require('../../assets/images/support/type-planta.png') },
  { key: 'voador', label: 'voador', icon: require('../../assets/images/support/type-voador.png') },
  { key: 'inseto', label: 'inseto', icon: require('../../assets/images/support/type-inseto.png') },
  { key: 'psiquico', label: 'psíquico', icon: require('../../assets/images/support/type-psiquico.png') },
  { key: 'eletrico', label: 'elétrico', icon: require('../../assets/images/support/type-eletrico.png') },
  { key: 'sombrio', label: 'sombrio', icon: require('../../assets/images/support/type-sombrio.png') },
  { key: 'fantasma', label: 'fantasma', icon: require('../../assets/images/support/type-fantasma.png') },
  { key: 'metal', label: 'metal', icon: require('../../assets/images/support/type-metal.png') },
  { key: 'fada', label: 'fada', icon: require('../../assets/images/support/type-fada.png') },
];

/** Every type badge by catalog key: the support card's fourteen, and the dragon from Mew's card. */
export const TYPE_ICONS: Record<string, number> = {
  ...Object.fromEntries(SUPPORT_TYPES.map((t) => [t.key, t.icon])),
  dragao: require('../../assets/images/support/type-dragao.png'),
};

export interface Equivalent {
  pokemon: string;
  forest: string;
  icon?: number;
}

/** What each Pokémon Shuffle term stands for in Forest Shuffle. */
export const EQUIVALENTS: Equivalent[] = [
  { pokemon: 'Pokécentro', forest: 'Caverna', icon: require('../../assets/images/support/equivalent-pokecentro.png') },
  { pokemon: 'Ginásio', forest: 'Árvore', icon: require('../../assets/images/support/equivalent-ginasio.png') },
  { pokemon: 'Pokédex', forest: 'Broto', icon: require('../../assets/images/support/equivalent-pokedex.png') },
  { pokemon: 'Equipe Rocket', forest: 'Inverno', icon: require('../../assets/images/support/equivalent-rocket.png') },
  { pokemon: 'Arena', forest: 'Arbusto', icon: require('../../assets/images/support/equivalent-arena.png') },
  { pokemon: 'Clareira', forest: 'Clareira de cartas', icon: require('../../assets/images/support/equivalent-clareira.png') },
  { pokemon: 'Treinador', forest: 'Jogador' },
  { pokemon: 'Campo', forest: 'Floresta' },
];

/** The card sets, as the support card describes them. */
export const SUPPORT_EXPANSIONS: { expansion: Expansion; title: string; text: string }[] = [
  { expansion: 'kanto', title: 'Cartas da Liga Kanto', text: 'Jogo base de Forest Shuffle.' },
  { expansion: 'johto', title: 'Cartas da Liga Johto', text: '1ª expansão de Forest Shuffle: Alpine.' },
  { expansion: 'hoenn', title: 'Cartas da Liga Hoenn', text: '2ª expansão de Forest Shuffle: Woodland Edge.' },
  { expansion: 'sinnoh', title: 'Cartas da Liga Sinnoh', text: '3ª expansão de Forest Shuffle: Exploration.' },
  {
    expansion: 'promo',
    title: 'Cartas promocionais',
    text: 'Cartas baseadas em diversas cartas promocionais da editora original.',
  },
];

export interface CardSymbol {
  label: string;
  icon: number;
}

/** The symbols printed on the cards. */
export const CARD_SYMBOLS: CardSymbol[] = [
  { label: 'Pontos', icon: require('../../assets/images/support/symbol-pontos.png') },
  {
    label: 'Custo em tipo de Pokébola para bônus',
    icon: require('../../assets/images/support/symbol-custo-pokebola.png'),
  },
  { label: 'Custo em cartas', icon: require('../../assets/images/support/symbol-custo-cartas.png') },
  { label: 'Ganhe carta', icon: require('../../assets/images/support/symbol-ganhe-carta.png') },
  { label: 'Nova jogada', icon: require('../../assets/images/support/symbol-nova-jogada.png') },
  { label: 'Baixar grátis', icon: require('../../assets/images/support/symbol-baixar-gratis.png') },
];

/** The name banner of a card: original type on the left, copies in the deck on the right. */
export const NAME_BAR = require('../../assets/images/support/symbol-nome-pokemon.png');
export const NAME_BAR_RATIO = 4.64;
