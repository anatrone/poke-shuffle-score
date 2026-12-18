// What the About screen says: credits, the game, and where the manual is.

/** The rulebook, shared on Google Drive (it needs a connection; the rest of the app does not). */
export const MANUAL_URL = 'https://drive.google.com/file/d/1FRtO0IvpZQXfZBr9w_v2N7mQDgiJJUZn/view?usp=sharing';

export const GAME_CREATOR = 'Daniel Sas (@sas_)';

export const CREDITS: { role: string; names: string }[] = [
  { role: 'Programação', names: 'Anatrone' },
  { role: 'Arte', names: GAME_CREATOR },
  { role: 'Testes', names: 'TheAgeLord' },
];

export const ABOUT_PARAGRAPHS = [
  `O Pokémon Shuffle é uma versão feita por fãs, com tema Pokémon, do jogo de tabuleiro Forest Shuffle, criada por ${GAME_CREATOR}.`,
  'Este app conta os pontos das partidas, reconhecendo as cartas pela câmera ou à mão, e funciona sem internet.',
  'Projeto pessoal, sem fins lucrativos. Pokémon e todos os nomes relacionados pertencem à The Pokémon Company, Nintendo, Game Freak e Creatures Inc. Este app não é afiliado a essas empresas nem à editora do Forest Shuffle.',
];
