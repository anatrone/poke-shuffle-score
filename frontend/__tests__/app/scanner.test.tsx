import { act, fireEvent, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { Alert, Vibration } from 'react-native';

import { CatalogIndex } from '@/catalog';
import { AGREE, BALL_CLASSES, EMPTY, SPECIES_CLASSES, allowedClasses, halfAt } from '@/recognition/decide';
import { POSITIONS } from '@/recognition/inputs';
import type { Scanner } from '@/recognition/use-scanner';
import { addFrame, newVotes, type FrameScores, type Votes } from '@/recognition/votes';
import { addHost, createGame, useGameStore, type SavedGame } from '@/store';

jest.setTimeout(30_000);

// --- the native camera and models, replaced -----------------------------------------------------
const mockPermission = { hasPermission: true, requestPermission: jest.fn() };
jest.mock('react-native-vision-camera', () => {
  const { View } = jest.requireActual('react-native');
  return { Camera: (props: object) => <View testID="camera" {...props} />, useCameraPermission: () => mockPermission };
});

let mockScanner: Scanner;
jest.mock('@/recognition/use-scanner', () => ({ useScanner: () => mockScanner }));

const index = new CatalogIndex();
const allowed = allowedClasses(index);
const initial = useGameStore.getState();

function oneHot(classes: string[], name: string): number[] {
  return classes.map((c) => (c === name ? 1 : 0));
}

/** Votes after `frames` frames reading Viridian with Spearow on top (others empty). */
function votesAfter(frames: number): Votes {
  const scores = {} as FrameScores;
  for (const p of POSITIONS) {
    const cls = p === 'tree' ? 'tree:viridian' : p === 'top' ? 'top:spearow' : EMPTY;
    scores[p] = { species: oneHot(SPECIES_CLASSES, cls), balls: oneHot(BALL_CLASSES, 'heavy') };
  }
  let votes = newVotes();
  for (let i = 0; i < frames; i++) votes = addFrame(votes, scores, allowed);
  return votes;
}

function scanner(votes: Votes, status: Scanner['status'] = 'ready'): Scanner {
  return { status, frameOutput: {} as Scanner['frameOutput'], votes, frames: 0, reset: jest.fn() };
}

function seed(): SavedGame {
  const game = createGame(['Ana']);
  useGameStore.setState({ games: { [game.id]: game } });
  return game;
}

async function openScanner(game: SavedGame) {
  await renderRouter('./src/app', { initialUrl: `/game/${game.id}/scan?player=${game.players[0].id}` });
}

beforeEach(() => {
  useGameStore.setState({ ...initial, games: {}, disclaimerAccepted: true, hydrated: true }, true);
  mockPermission.hasPermission = true;
  mockScanner = scanner(newVotes());
});

it('opens from the field screen', async () => {
  const game = seed();
  await renderRouter('./src/app', { initialUrl: `/game/${game.id}` });
  await fireEvent.press(screen.getByLabelText('Escanear Ginásio'));
  expect(await screen.findByTestId('camera')).toBeTruthy();
});

it('asks for the camera', async () => {
  mockPermission.hasPermission = false;
  await openScanner(seed());
  expect(mockPermission.requestPermission).toHaveBeenCalled();
  await fireEvent.press(screen.getByLabelText('Permitir câmera'));
  expect(mockPermission.requestPermission).toHaveBeenCalledTimes(2);
  expect(screen.queryByTestId('camera')).toBeNull();
});

it('waits for the Gym before confirming', async () => {
  await openScanner(seed());
  expect(screen.getByLabelText('Ginásio: …')).toBeTruthy();
  expect(screen.getByLabelText('Confirmar').props.accessibilityState).toMatchObject({ disabled: true });
  expect(screen.getByText(/Encaixe o Ginásio/)).toBeTruthy();
});

it('shows each position as it is read', async () => {
  mockScanner = scanner(votesAfter(1));
  await openScanner(seed());
  expect(screen.getByLabelText('Ginásio: Viridian')).toBeTruthy();
  expect(screen.getByLabelText('Cima: Spearow · Heavy Ball')).toBeTruthy();
  expect(screen.getByLabelText('Esquerda: vazio')).toBeTruthy();
  expect(screen.getByLabelText('Confirmar').props.accessibilityState).toMatchObject({ disabled: false });
});

it('confirms into a new Gym with free copies and opens it', async () => {
  const game = seed();
  mockScanner = scanner(votesAfter(1));
  await openScanner(game);
  await fireEvent.press(screen.getByLabelText('Confirmar'));
  const [host] = useGameStore.getState().games[game.id].players[0].hosts;
  expect(halfAt(index, host.cardId!, 'tree')?.species).toBe('viridian');
  expect(host.slots.top.map((id) => halfAt(index, id, 'top')?.species)).toEqual(['spearow']);
  expect(host.slots.left).toEqual([]);
  expect(await screen.findByLabelText(/^Opções do Ginásio/)).toBeTruthy(); // the host editor
});

it('confirms by itself once every position is locked', async () => {
  const vibrate = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {});
  const game = seed();
  mockScanner = scanner(votesAfter(AGREE));
  await openScanner(game);
  expect(vibrate).toHaveBeenCalled();
  expect(useGameStore.getState().games[game.id].players[0].hosts).toHaveLength(1);
  expect(await screen.findByLabelText(/^Opções do Ginásio/)).toBeTruthy();
});

it('warns when every copy of a card is already placed', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  let game = createGame(['Ana']);
  const viridians = index.data.cards.filter((c) => halfAt(index, c.id, 'tree')?.species === 'viridian');
  for (const c of viridians) [game] = addHost(game, game.players[0].id, c.id);
  useGameStore.setState({ games: { [game.id]: game } });
  mockScanner = scanner(votesAfter(1));
  await openScanner(game);
  await fireEvent.press(screen.getByLabelText('Confirmar'));
  expect(alert).toHaveBeenCalledWith('Confira o Ginásio', expect.stringContaining('Ginásio'));
});

it('restarts the reading and reports errors', async () => {
  const game = seed();
  mockScanner = { ...scanner(newVotes(), 'error'), error: 'sem GPU' };
  await openScanner(game);
  expect(screen.getByText(/sem GPU/)).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Recomeçar'));
  await act(async () => {});
  expect(mockScanner.reset).toHaveBeenCalled();
});
