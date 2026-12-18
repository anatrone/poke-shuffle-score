import { fireEvent, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';

import { createGame, sortedGames, useGameStore } from '@/store';

// The first render loads every route, which can take a few seconds on CI runners.
jest.setTimeout(30_000);

const initial = useGameStore.getState();

beforeEach(() => {
  useGameStore.setState({ ...initial, games: {}, disclaimerAccepted: true, hydrated: true }, true);
});

it('chooses the expansions when starting a game', async () => {
  await renderRouter('./src/app', { initialUrl: '/new' });
  // the base game is fixed
  expect(screen.getByLabelText('Liga Kanto').props.accessibilityState).toMatchObject({ checked: true, disabled: true });
  expect(screen.getByLabelText('Liga Hoenn').props.accessibilityState).toMatchObject({ checked: false });

  await fireEvent.press(screen.getByLabelText('Liga Hoenn'));
  await fireEvent.press(screen.getByLabelText('Cartas promocionais'));
  await fireEvent.press(screen.getByLabelText('Liga Johto'));
  await fireEvent.press(screen.getByLabelText('Liga Johto')); // unchecked again
  expect(screen.getByLabelText('Liga Hoenn').props.accessibilityState).toMatchObject({ checked: true });

  await fireEvent.changeText(screen.getByLabelText('Nome do jogador'), 'Ana');
  await fireEvent.press(screen.getByLabelText('Adicionar jogador'));
  await fireEvent.press(screen.getByLabelText('Começar'));

  const [game] = sortedGames(useGameStore.getState().games);
  expect(game.expansions).toEqual(['kanto', 'hoenn', 'promo']);
});

it('shows the expansion symbols in the history', async () => {
  const game = createGame(['Ana'], new Date(), ['sinnoh']);
  const { expansions: _dropped, ...old } = createGame(['Bia'], new Date(Date.now() - 1000));
  useGameStore.setState({ games: { [game.id]: game, [old.id]: old } });
  await renderRouter('./src/app', { initialUrl: '/' });

  expect(screen.getByLabelText('Expansões: Liga Kanto, Liga Sinnoh')).toBeTruthy();
  expect(
    screen.getByLabelText('Expansões: Liga Kanto, Liga Johto, Liga Hoenn, Liga Sinnoh, Cartas promocionais'),
  ).toBeTruthy();
  expect(screen.getAllByTestId('expansion-icon-kanto')).toHaveLength(2);
  expect(screen.getAllByTestId('expansion-icon-sinnoh')).toHaveLength(2);
  expect(screen.getAllByTestId('expansion-icon-promo')).toHaveLength(1);
});
