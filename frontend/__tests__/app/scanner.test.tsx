import { act, fireEvent, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { Alert, Vibration } from 'react-native';

import { CatalogIndex } from '@/catalog';
import { AGREE, BALL_CLASSES, EMPTY, SPECIES_CLASSES, allowedClasses, halfAt } from '@/recognition/decide';
import { POSITIONS } from '@/recognition/inputs';
import type { Scanner } from '@/recognition/use-scanner';
import { CAPTURE_FRAMES, CAPTURE_TIMEOUT_MS, addFrame, newVotes, type FrameScores, type Votes } from '@/recognition/votes';
import { addHost, createGame, useGameStore, type SavedGame } from '@/store';

jest.setTimeout(30_000);

// --- the native camera and models, replaced -----------------------------------------------------
const mockPermission = { hasPermission: true, requestPermission: jest.fn() };
jest.mock('react-native-vision-camera', () => {
  const { View } = jest.requireActual('react-native');
  return { Camera: (props: object) => <View testID="camera" {...props} />, useCameraPermission: () => mockPermission };
});

let mockScanner: Scanner;
/** Whether the screen asked the models to run, and a way to hand it new votes. */
let mockActive = false;
let mockRefresh: () => void = () => {};
jest.mock('@/recognition/use-scanner', () => ({
  useScanner: (_index: unknown, _expansions: unknown, active: boolean) => {
    const [, force] = jest.requireActual('react').useState(0);
    mockRefresh = () => force((n: number) => n + 1);
    mockActive = active;
    return mockScanner;
  },
}));

const index = new CatalogIndex();
const allowed = allowedClasses(index);
const initial = useGameStore.getState();

function oneHot(classes: string[], name: string): number[] {
  return classes.map((c) => (c === name ? 1 : 0));
}

/** Votes after `frames` frames reading Viridian (or the given Gym class) with Spearow on top (others empty). */
function votesAfter(frames: number, tree = 'tree:viridian'): Votes {
  const scores = {} as FrameScores;
  for (const p of POSITIONS) {
    const cls = p === 'tree' ? tree : p === 'top' ? 'top:spearow' : EMPTY;
    scores[p] = { species: oneHot(SPECIES_CLASSES, cls), balls: oneHot(BALL_CLASSES, 'heavy') };
  }
  let votes = newVotes();
  for (let i = 0; i < frames; i++) votes = addFrame(votes, scores, allowed);
  return votes;
}

function scanner(votes: Votes, frames = 0, status: Scanner['status'] = 'ready'): Scanner {
  return { status, frameOutput: {} as Scanner['frameOutput'], votes, frames, reset: jest.fn() };
}

/** Presses the capture button, then lets the models deliver these votes. */
async function capture(votes: Votes, frames: number) {
  await fireEvent.press(screen.getByLabelText('Capturar Ginásio'));
  expect(mockActive).toBe(true);
  expect(mockScanner.reset).toHaveBeenCalled();
  mockScanner = scanner(votes, frames);
  await act(async () => mockRefresh());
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
  mockActive = false;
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

it('shows the guide, the player and their points, and reads nothing until the capture', async () => {
  await openScanner(seed());
  for (const p of ['Ginásio', 'Cima', 'Baixo', 'Esquerda', 'Direita']) expect(screen.getByLabelText(`Quadro: ${p}`)).toBeTruthy();
  expect(screen.getByLabelText('Jogador: Ana. Trocar jogador')).toBeTruthy();
  expect(screen.getByLabelText('Resultado: Ana tem 0 pontos')).toBeTruthy();
  expect(screen.getByText(/Encaixe o Ginásio/)).toBeTruthy();
  expect(mockActive).toBe(false);
  expect(screen.queryByLabelText('Carta de suporte')).toBeNull();
});

it('waits for the models before capturing', async () => {
  mockScanner = scanner(newVotes(), 0, 'loading');
  await openScanner(seed());
  expect(screen.getByText(/Carregando/)).toBeTruthy();
  expect(screen.getByLabelText('Capturar Ginásio')).toBeDisabled();
});

it('captures into a new Gym with free copies and opens it', async () => {
  const vibrate = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {});
  const game = seed();
  await openScanner(game);
  await capture(votesAfter(1), 1);
  // one frame is not enough: still analysing
  expect(screen.getByText(/Analisando/)).toBeTruthy();
  expect(useGameStore.getState().games[game.id].players[0].hosts).toHaveLength(0);
  mockScanner = scanner(votesAfter(2), CAPTURE_FRAMES);
  await act(async () => mockRefresh());
  const [host] = useGameStore.getState().games[game.id].players[0].hosts;
  expect(halfAt(index, host.cardId!, 'tree')?.species).toBe('viridian');
  expect(host.slots.top.map((id) => halfAt(index, id, 'top')?.species)).toEqual(['spearow']);
  expect(host.slots.left).toEqual([]);
  expect(vibrate).toHaveBeenCalled();
  expect(await screen.findByLabelText(/^Opções do Ginásio/)).toBeTruthy(); // the host editor
});

it('ends the capture early once every position is locked', async () => {
  const game = seed();
  await openScanner(game);
  await capture(votesAfter(AGREE), AGREE);
  expect(useGameStore.getState().games[game.id].players[0].hosts).toHaveLength(1);
  expect(await screen.findByLabelText(/^Opções do Ginásio/)).toBeTruthy();
});

it('ends the capture after a while on a slow phone', async () => {
  jest.useFakeTimers();
  try {
    const game = seed();
    await openScanner(game);
    await capture(votesAfter(2), 2);
    expect(useGameStore.getState().games[game.id].players[0].hosts).toHaveLength(0);
    await act(async () => jest.advanceTimersByTime(CAPTURE_TIMEOUT_MS));
    expect(useGameStore.getState().games[game.id].players[0].hosts).toHaveLength(1);
  } finally {
    jest.useRealTimers();
  }
});

it('asks to frame again when no Gym was read', async () => {
  jest.useFakeTimers();
  try {
    const game = seed();
    await openScanner(game);
    // no frame reached the models before the time ran out
    await capture(newVotes(), 0);
    await act(async () => jest.advanceTimersByTime(CAPTURE_TIMEOUT_MS));
    expect(screen.getByText(/Não encontrei o Ginásio/)).toBeTruthy();
    expect(useGameStore.getState().games[game.id].players[0].hosts).toHaveLength(0);
    expect(mockActive).toBe(false);
    expect(screen.getByLabelText('Capturar Ginásio')).not.toBeDisabled();
  } finally {
    jest.useRealTimers();
  }
});

it('switches player, and opens the results and the field', async () => {
  let game = createGame(['Ana', 'Bia']);
  useGameStore.setState({ games: { [game.id]: game } });
  await renderRouter('./src/app', { initialUrl: `/game/${game.id}` });
  await fireEvent.press(screen.getByLabelText('Escanear Ginásio'));
  await fireEvent.press(await screen.findByLabelText('Jogador: Ana. Trocar jogador'));
  await fireEvent.press(screen.getByLabelText('Bia'));
  expect(await screen.findByLabelText('Jogador: Bia. Trocar jogador')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Campo de Bia'));
  expect(screen).toHavePathname(`/game/${game.id}`);
  await fireEvent.press(screen.getByLabelText('Escanear Ginásio'));
  await fireEvent.press(await screen.findByLabelText(/^Resultado: /));
  expect(screen).toHavePathname(`/game/${game.id}/results`);
  game = useGameStore.getState().games[game.id];
  expect(game.players.every((p) => p.hosts.length === 0)).toBe(true);
});

it('warns when every copy of a card is already placed', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  let game = createGame(['Ana']);
  const viridians = index.data.cards.filter((c) => halfAt(index, c.id, 'tree')?.species === 'viridian');
  for (const c of viridians) [game] = addHost(game, game.players[0].id, c.id);
  useGameStore.setState({ games: { [game.id]: game } });
  await openScanner(game);
  await capture(votesAfter(CAPTURE_FRAMES), CAPTURE_FRAMES);
  expect(alert).toHaveBeenCalledWith('Confira o Ginásio', expect.stringContaining('Ginásio'));
});

it('reports errors from the models', async () => {
  mockScanner = { ...scanner(newVotes(), 0, 'error'), error: 'sem GPU' };
  await openScanner(seed());
  expect(screen.getByText(/sem GPU/)).toBeTruthy();
  expect(screen.getByLabelText('Capturar Ginásio')).toBeDisabled();
});
