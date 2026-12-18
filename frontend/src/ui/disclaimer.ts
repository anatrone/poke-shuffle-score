// The legal notice of Pokémon Shuffle (docs/manual/disclaimer.png), as text.

/** A run of text; italic for titles and foreign words, as on the printed notice. */
export interface Run {
  text: string;
  italic?: boolean;
}

/** The highlighted note: how the reskin maps Pokémon to Forest Shuffle's species. */
export const SKIN_NOTE: Run[] = [
  {
    text: 'Foram tomadas algumas liberdades quanto às classes originais dos Pokémon usados, adaptando muitos deles para os tipos de animais e plantas presentes no jogo original ',
  },
  { text: 'Forest Shuffle', italic: true },
  {
    text: '. Os tipos corretos de cada Pokémon estão ao lado de seu nome. No mais, todos os dados e balanceamento continuam idênticos ao jogo original, tratando-se apenas de uma ',
  },
  { text: 'skin', italic: true },
  { text: ' para este.' },
];

export const LEGAL_PARAGRAPHS = [
  'Esta versão personalizada do jogo Forest Shuffle, com temática inspirada no universo Pokémon, é uma criação de fã, feita exclusivamente para uso pessoal, recreativo e sem fins lucrativos.',
  'Todos os personagens, nomes e elementos relacionados ao universo Pokémon são propriedades da The Pokémon Company, Nintendo, Game Freak e Creatures Inc. Este projeto não é afiliado, endossado ou licenciado por nenhuma dessas empresas.',
  'Ele foi criado com o intuito de homenagear o universo Pokémon e proporcionar entretenimento entre fãs, tanto do universo de Pokémon quanto aos apreciadores de Forest Shuffle.',
  'Reforço que a reprodução, distribuição ou uso comercial desta versão viola os direitos autorais e propriedades intelectuais dos detentores legais. Se você é o detentor dos direitos e acredita que esta criação infringe seus direitos, entre em contato para que as medidas necessárias sejam tomadas.',
];
