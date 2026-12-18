import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { Alert, type AlertButton, Dimensions, StyleSheet } from 'react-native';

import { catalog, type Expansion } from '@/catalog';
import { addHost, addToSlot, createGame, useGameStore, type SavedGame } from '@/store';
import { cellWidth, MAX_CONTENT_WIDTH } from '@/ui/responsive';

// The first render loads every route, which can take a few seconds on CI runners.
jest.setTimeout(30_000);

const initial = useGameStore.getState();

/** Makes Alert.alert press the button with this text. */
function answerAlert(text: string) {
  return jest.spyOn(Alert, 'alert').mockImplementationOnce((_title, _message, buttons?: AlertButton[]) => {
    buttons?.find((b) => b.text === text)?.onPress?.();
  });
}

function seed(game: SavedGame) {
  useGameStore.setState({ games: { [game.id]: game } });
  return game;
}

/** A game with Ana (Pewter + Geodude on top) and Bia (no cards). */
function sampleGame() {
  let game = createGame(['Ana', 'Bia']);
  const ana = game.players[0].id;
  let hostId: string;
  [game, hostId] = addHost(game, ana, '010'); // Pewter
  game = addToSlot(game, ana, hostId, 'top', geodudeCard());
  return { game: seed(game), ana, hostId };
}

function geodudeCard(): string {
  return catalog.cards.find((c) => c.kind !== 'tree' && c.halves.top?.species === 'geodude')!.id;
}

beforeEach(() => {
  useGameStore.setState({ ...initial, games: {}, disclaimerAccepted: true, hydrated: true }, true);
});

describe('first launch', () => {
  it('shows the disclaimer once, until accepted', async () => {
    useGameStore.setState({ disclaimerAccepted: false });
    await renderRouter('./src/app', { initialUrl: '/' });
    expect(screen.getByText('Aviso legal')).toBeTruthy();
    expect(screen.getByText(/liberdades quanto às classes/)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Entendi'));
    expect(useGameStore.getState().disclaimerAccepted).toBe(true);
    expect(screen.queryByText('Aviso legal')).toBeNull();
  });

  it('waits for saved data before deciding', async () => {
    useGameStore.setState({ disclaimerAccepted: false, hydrated: false });
    await renderRouter('./src/app', { initialUrl: '/' });
    expect(screen.queryByText('Aviso legal')).toBeNull();
  });
});

describe('new game', () => {
  it('adds players, removes one and starts', async () => {
    await renderRouter('./src/app', { initialUrl: '/new' });
    const start = screen.getByLabelText('Começar');
    expect(start.props.accessibilityState.disabled).toBe(true);
    await fireEvent.changeText(screen.getByLabelText('Nome do jogador'), '  Ana ');
    await fireEvent.press(screen.getByLabelText('Adicionar jogador'));
    await fireEvent.press(screen.getByLabelText('Adicionar jogador')); // empty name gets a default
    await fireEvent.changeText(screen.getByLabelText('Nome do jogador'), 'Caio');
    await fireEvent(screen.getByLabelText('Nome do jogador'), 'submitEditing');
    await fireEvent.press(screen.getByLabelText('Remover Jogador 2'));
    await fireEvent.press(screen.getByLabelText('Começar'));
    const games = Object.values(useGameStore.getState().games);
    expect(games).toHaveLength(1);
    expect(games[0].players.map((p) => p.name)).toEqual(['Ana', 'Caio']);
    expect(await screen.findByLabelText('Ana, 0 pontos')).toBeTruthy();
    expect(screen).toHavePathname(`/game/${games[0].id}`);
  });

  it('accepts at most five players', async () => {
    await renderRouter('./src/app', { initialUrl: '/new' });
    expect(screen.getByText('Adicione pelo menos um jogador para começar')).toBeTruthy();
    for (let i = 0; i < 5; i++) await fireEvent.press(screen.getByLabelText('Adicionar jogador'));
    expect(screen.getByText('5/5 jogadores')).toBeTruthy();
    expect(screen.getByText('Jogador 5')).toBeTruthy();
    // the table is full: no more names to type
    expect(screen.queryByLabelText('Adicionar jogador')).toBeNull();
    expect(screen.getByText(/Mesa cheia/)).toBeTruthy();
    expect(screen.queryByText('Adicione pelo menos um jogador para começar')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Remover Jogador 2'));
    expect(screen.getByText('4/5 jogadores')).toBeTruthy();
    expect(screen.getByLabelText('Adicionar jogador')).toBeTruthy();
  });
});

describe('field and gym editor', () => {
  it('adds a gym from the picker, then a Pokémon in a slot', async () => {
    const game = seed(createGame(['Ana']));
    await renderRouter('./src/app', { initialUrl: `/game/${game.id}` });
    await fireEvent.press(screen.getByLabelText('Adicionar Ginásio'));
    expect(await screen.findByText('Escolher Ginásio')).toBeTruthy();
    expect(screen.getByText('Carta do centro')).toBeTruthy();
    await fireEvent.changeText(await screen.findByLabelText('Buscar carta'), 'cerulean');
    expect(screen.getByText(/^\d+ cartas? disponíve/)).toBeTruthy();
    await fireEvent.press(screen.getAllByLabelText(/^Ginásio de Cerulean/)[0]);
    expect(await screen.findByLabelText('Opções do Ginásio Ginásio de Cerulean')).toBeTruthy();
    const host = useGameStore.getState().games[game.id].players[0].hosts[0];
    expect(screen).toHavePathname(`/game/${game.id}/host/${host.id}`);
    expect(screen.getByText('Ginásio de Cerulean')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Adicionar carta em Cima'));
    expect(await screen.findByText('Escolher carta')).toBeTruthy();
    expect(screen.getByText('Lado: Cima')).toBeTruthy();
    await fireEvent.changeText(await screen.findByLabelText('Buscar carta'), 'hoothoot');
    await fireEvent.press(screen.getByLabelText('Limpar busca'));
    expect(screen.queryByLabelText('Limpar busca')).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Buscar carta'), 'hoothoot');
    await fireEvent.press(screen.getAllByLabelText(/^Hoothoot/)[0]);
    expect(await screen.findByLabelText('Cima: Hoothoot')).toBeTruthy();
    expect(useGameStore.getState().games[game.id].players[0].hosts[0].slots.top).toHaveLength(1);
    expect(screen.getByText('Hoothoot')).toBeTruthy();
  });

  /** Opens the top slot picker of a Pewter gym in a game with these expansions. */
  async function openTop(expansions?: Expansion[]) {
    const created = createGame(['Ana'], new Date(), expansions);
    const [game, hostId] = addHost(created, created.players[0].id, '010');
    seed(game);
    await renderRouter('./src/app', { initialUrl: `/game/${game.id}/host/${hostId}?player=${game.players[0].id}` });
    await fireEvent.press(await screen.findByLabelText('Adicionar carta em Cima'));
    expect(await screen.findByText('Tipos')).toBeTruthy();
  }

  it('hides the league filter when the game plays only the base game', async () => {
    await openTop([]);
    expect(screen.queryByText('Ligas')).toBeNull();
  });

  it('filters the picker by type and by league', async () => {
    await openTop();
    expect(screen.getByText('Ligas')).toBeTruthy();
    const count = () => Number(/\d+/.exec(String(screen.getByText(/cartas? disponíve/).props.children))![0]);
    const before = count();
    expect(screen.getAllByLabelText(/^Hoothoot/).length).toBeGreaterThan(0);
    expect(screen.queryByLabelText('Limpar filtros')).toBeNull();

    await fireEvent.press(screen.getByRole('checkbox', { name: 'Inseto' }));
    expect(screen.getByRole('checkbox', { name: 'Inseto' })).toBeChecked();
    expect(screen.queryAllByLabelText(/^Hoothoot/)).toHaveLength(0);
    expect(count()).toBeLessThan(before);

    await fireEvent.press(screen.getByLabelText('Limpar filtros'));
    expect(count()).toBe(before);
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Liga Johto' }));
    expect(count()).toBeLessThan(before);
  });

  it('adds a Pokédex', async () => {
    const game = seed(createGame(['Ana']));
    await renderRouter('./src/app', { initialUrl: `/game/${game.id}` });
    await fireEvent.press(screen.getByLabelText('Adicionar Ginásio'));
    await fireEvent.press(await screen.findByLabelText('Pokédex (carta virada para baixo)'));
    expect(await screen.findByText('Toque no + de um lado para encaixar uma carta.')).toBeTruthy();
    expect(screen.getByTestId('card-back')).toBeTruthy();
    expect(useGameStore.getState().games[game.id].players[0].hosts[0].cardId).toBeNull();
  });

  it('shows points per gym and lets the player change the Pokécentro', async () => {
    const { game } = sampleGame();
    await renderRouter('./src/app', { initialUrl: `/game/${game.id}` });
    expect(screen.getByLabelText('Ginásio de Pewter, 1 carta')).toBeTruthy();
    expect(screen.queryByText(/pts ·/)).toBeNull();
    // three gyms across: the tiles share the row's width
    const { width } = Dimensions.get('window');
    const row = Math.min(width, MAX_CONTENT_WIDTH + 32);
    const tile = StyleSheet.flatten(screen.getByLabelText('Adicionar Ginásio').props.style);
    expect(tile.width).toBeCloseTo(cellWidth(row, 3, 16, 8));
    await fireEvent.press(screen.getByLabelText('Aumentar no Pokécentro'));
    await fireEvent.press(screen.getByLabelText('Aumentar no Pokécentro'));
    await fireEvent.press(screen.getByLabelText('Diminuir no Pokécentro'));
    expect(screen.getByLabelText('no Pokécentro: 1')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Pokécentro: Pokécentro (base)'));
    await fireEvent.press(screen.getByLabelText('Oreburgh'));
    expect(useGameStore.getState().games[game.id].players[0].pokecentro).toEqual({ cardId: 'pc06', cards: 1 });
    expect(screen.getByLabelText('Ana, 7 pontos')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Bia, 0 pontos'));
    expect(screen.getByLabelText('Opções de Bia')).toBeTruthy();
    expect(screen.getByText('0 Ginásios no campo')).toBeTruthy();
  });

  it('adds, renames and removes players', async () => {
    const { game } = sampleGame();
    await renderRouter('./src/app', { initialUrl: `/game/${game.id}` });
    await fireEvent.press(screen.getByLabelText('Adicionar jogador'));
    await fireEvent.changeText(screen.getByLabelText('Nome do jogador'), 'Caio');
    await fireEvent.press(screen.getByLabelText('Salvar'));
    expect(screen.getByLabelText('Caio, 0 pontos')).toBeTruthy();

    answerAlert('Renomear');
    await fireEvent.press(screen.getByLabelText('Opções de Ana'));
    await fireEvent.changeText(screen.getByLabelText('Renomear jogador'), 'Aninha');
    await fireEvent.press(screen.getByLabelText('Salvar'));
    expect(screen.getByLabelText('Aninha, 5 pontos')).toBeTruthy();

    answerAlert('Remover');
    await fireEvent.press(screen.getByLabelText('Opções de Aninha'));
    expect(useGameStore.getState().games[game.id].players.map((p) => p.name)).toEqual(['Bia', 'Caio']);
  });

  it('replaces, stacks and removes cards from the slot menu', async () => {
    const { game, ana, hostId } = sampleGame();
    await renderRouter('./src/app', { initialUrl: `/game/${game.id}/host/${hostId}?player=${ana}` });
    // no points here: the cards in the gym, counted
    expect(screen.getByText('1 carta')).toBeTruthy();
    expect(screen.queryByText('Pontos')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Cima: Geodude'));
    await fireEvent.press(screen.getByLabelText('Trocar'));
    expect(await screen.findByText('Trocar carta')).toBeTruthy();
    await fireEvent.changeText(await screen.findByLabelText('Buscar carta'), 'natu');
    await fireEvent.press(screen.getAllByLabelText(/^Natu/)[0]);
    expect(await screen.findByLabelText('Cima: Natu')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Cima: Natu'));
    await fireEvent.press(screen.getByLabelText('Empilhar outra'));
    await fireEvent.changeText(await screen.findByLabelText('Buscar carta'), 'togepi');
    await fireEvent.press(screen.getAllByLabelText(/^Togepi/)[0]);
    expect(await screen.findByLabelText('Cima: Natu, Togepi')).toBeTruthy();
    expect(screen.getByText('×2')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Cima: Natu, Togepi'));
    await fireEvent.press(screen.getByLabelText('Remover'));
    expect(screen.getByLabelText('Cima: Natu')).toBeTruthy();

    // tapped by mistake: Cancelar leaves the slot as it was
    await fireEvent.press(screen.getByLabelText('Cima: Natu'));
    expect(screen.getByText('Cima de Ginásio de Pewter')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Cancelar'));
    expect(screen.queryByText('Cima de Ginásio de Pewter')).toBeNull();
    expect(useGameStore.getState().games[game.id].players[0].hosts[0].slots.top).toHaveLength(1);
    expect(screen).toHavePathname(`/game/${game.id}/host/${hostId}`);
  });

  it('warns about invalid stacks', async () => {
    let { game, ana, hostId } = sampleGame();
    game = seed(addToSlot(game, ana, hostId, 'top', geodudeCard()));
    await renderRouter('./src/app', { initialUrl: `/game/${game.id}/host/${hostId}?player=${ana}` });
    expect(screen.getByText(/Geodude não pode ser empilhado aqui/)).toBeTruthy();
  });

  it('changes the gym card and removes the gym', async () => {
    const { game, ana, hostId } = sampleGame();
    await renderRouter('./src/app', { initialUrl: `/game/${game.id}/host/${hostId}?player=${ana}` });
    // tapped by mistake: Cancelar keeps the gym
    await fireEvent.press(screen.getByLabelText('Opções do Ginásio Ginásio de Pewter'));
    await fireEvent.press(screen.getByLabelText('Cancelar'));
    expect(screen).toHavePathname(`/game/${game.id}/host/${hostId}`);

    await fireEvent.press(screen.getByLabelText('Opções do Ginásio Ginásio de Pewter'));
    await fireEvent.press(screen.getByLabelText('Trocar Ginásio'));
    await fireEvent.changeText(await screen.findByLabelText('Buscar carta'), 'cinnabar');
    await fireEvent.press(screen.getAllByLabelText(/^Ginásio de Cinnabar/)[0]);
    expect(await screen.findByLabelText('Opções do Ginásio Ginásio de Cinnabar')).toBeTruthy();

    answerAlert('Remover');
    await fireEvent.press(screen.getByLabelText('Remover Ginásio'));
    expect(useGameStore.getState().games[game.id].players[0].hosts).toEqual([]);
  });

  it('takes typed points for Mewtwo', async () => {
    let game = createGame(['Ana']);
    const ana = game.players[0].id;
    let hostId: string;
    [game, hostId] = addHost(game, ana, '043');
    game = seed(addToSlot(game, ana, hostId, 'right', 'es01'));
    await renderRouter('./src/app', { initialUrl: `/game/${game.id}/host/${hostId}?player=${ana}` });
    await fireEvent.changeText(screen.getByLabelText('Pontos de Mewtwo'), '12');
    expect(useGameStore.getState().games[game.id].manualPoints).toEqual({ [`${hostId}:right:0`]: 12 });
    await fireEvent.changeText(screen.getByLabelText('Pontos de Mewtwo'), '');
    expect(useGameStore.getState().games[game.id].manualPoints).toEqual({});
  });

  it('lists each card once in the picker and hides cards already placed', async () => {
    let game = createGame(['Ana']);
    const ana = game.players[0].id;
    let hostId: string;
    [game, hostId] = addHost(game, ana, '001');
    game = seed(addToSlot(game, ana, hostId, 'top', 'p012_v1')); // the only copy of this Celebi
    await renderRouter('./src/app', { initialUrl: `/game/${game.id}/pick?player=${ana}&host=${hostId}&slot=top` });
    await fireEvent.changeText(screen.getByLabelText('Buscar carta'), 'celebi');
    expect(screen.getAllByLabelText(/^Celebi, /)).toHaveLength(1); // only the p012 one is left
    expect(screen.getByLabelText('Celebi, 1 disponível')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Buscar carta'), 'zzzz');
    expect(screen.getByText('Nenhuma carta encontrada.')).toBeTruthy();
  });

  it('frees the replaced card in the picker', async () => {
    let game = createGame(['Ana']);
    const ana = game.players[0].id;
    let hostId: string;
    [game, hostId] = addHost(game, ana, '001');
    game = seed(addToSlot(game, ana, hostId, 'top', 'p012_v1'));
    await renderRouter('./src/app', { initialUrl: `/game/${game.id}/pick?player=${ana}&host=${hostId}&slot=top&index=0` });
    await fireEvent.changeText(screen.getByLabelText('Buscar carta'), 'celebi');
    expect(screen.getAllByLabelText(/^Celebi, /)).toHaveLength(2);
  });

  it('shows a message for unknown games', async () => {
    await renderRouter('./src/app', { initialUrl: '/game/nope' });
    expect(screen.getByText('Contagem não encontrada.')).toBeTruthy();
  });
});

describe('results and history', () => {
  it('ranks players and expands the breakdown', async () => {
    const { game } = sampleGame();
    await renderRouter('./src/app', { initialUrl: `/game/${game.id}/results` });
    const first = screen.getByLabelText('1º lugar, Ana, 5 pontos');
    expect(screen.getByLabelText('2º lugar, Bia, 0 pontos')).toBeTruthy();
    await fireEvent.press(first);
    expect(screen.getByText('Geodude')).toBeTruthy();
    // the Pokécentro line: where, then how many cards are in it
    expect(screen.getByText('Pokécentro')).toBeTruthy();
    expect(screen.getByText('0 cartas')).toBeTruthy();

    // the official score sheet's view: points by position, one column per player
    await fireEvent.press(screen.getByLabelText('Por posição'));
    expect(screen.getByLabelText('Por posição')).toBeSelected();
    for (const label of ['Ginásios', 'Cima', 'Laterais', 'Baixo', 'Pokécentro']) expect(screen.getByText(label)).toBeTruthy();
    expect(screen.getByLabelText(/^Cima: Ana \d+, Bia 0$/)).toBeTruthy();
    expect(screen.getByLabelText('Pokécentro: Ana 0, Bia 0')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Ranking'));
    expect(screen.getByLabelText('1º lugar, Ana, 5 pontos')).toBeTruthy();
  });

  it('lists saved games, opens and deletes them', async () => {
    const { game } = sampleGame();
    await renderRouter('./src/app', { initialUrl: '/' });
    const row = screen.getByLabelText(/^Abrir contagem de/);
    expect(within(row).getByText('★ Ana')).toBeTruthy();
    expect(within(row).getByText('5')).toBeTruthy();
    expect(within(row).getByText('Bia')).toBeTruthy();
    answerAlert('Apagar');
    await fireEvent.press(screen.getByLabelText('Apagar contagem'));
    expect(useGameStore.getState().games).toEqual({});
    expect(screen.getByText('Nenhuma contagem salva ainda.')).toBeTruthy();
    await act(async () => {
      seed(game);
    });
    await fireEvent.press(screen.getByLabelText(/^Abrir contagem de/));
    expect(await screen.findByLabelText('Ana, 5 pontos')).toBeTruthy();
  });
});

describe('about, disclaimer and support', () => {
  it('opens the disclaimer and the support card from About', async () => {
    await renderRouter('./src/app', { initialUrl: '/' });
    await fireEvent.press(screen.getByLabelText('Sobre'));
    expect((await screen.findAllByText(/Daniel Sas/)).length).toBeGreaterThan(0);
    expect(screen.queryByText(/liberdades quanto às classes/)).toBeNull();
    await fireEvent.press(screen.getByLabelText('Ver aviso legal'));
    expect(await screen.findByText(/liberdades quanto às classes/)).toBeTruthy();
    expect(screen.getByText(/não é afiliado, endossado ou licenciado/)).toBeTruthy();
  });

  it('shows the support card', async () => {
    await renderRouter('./src/app', { initialUrl: '/about' });
    await fireEvent.press(screen.getByLabelText('Ver carta de suporte'));
    expect(await screen.findByText('Equivalentes em Forest Shuffle')).toBeTruthy();
  });
});
