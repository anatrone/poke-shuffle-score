import AsyncStorage from '@react-native-async-storage/async-storage';

import { cardImages, manualImages } from '@/catalog/images';
import { catalog } from '@/catalog';
import { addToSlot, sortedGames, useGameStore, type SavedGame } from '@/store';

const initial = useGameStore.getState();

beforeEach(async () => {
  useGameStore.setState({ ...initial, games: {}, disclaimerAccepted: false }, true);
  await AsyncStorage.clear();
});

describe('game store', () => {
  it('creates, updates and deletes games', () => {
    const store = useGameStore.getState();
    const id = store.createGame(['Ana', 'Bia']);
    const ana = useGameStore.getState().games[id].players[0].id;
    const hostId = store.addHost(id, ana, '043');
    store.update(id, (g) => addToSlot(g, ana, hostId, 'top', '114'));
    expect(useGameStore.getState().games[id].players[0].hosts[0].slots.top).toEqual(['114']);
    store.deleteGame(id);
    expect(useGameStore.getState().games).toEqual({});
  });

  it('rejects unknown games', () => {
    const store = useGameStore.getState();
    expect(() => store.update('nope', (g) => g)).toThrow('unknown game nope');
    expect(() => store.addHost('nope', 'p', null)).toThrow('unknown game nope');
  });

  it('persists games and the disclaimer flag, but not the hydration flag', async () => {
    const store = useGameStore.getState();
    store.createGame(['Ana']);
    store.acceptDisclaimer();
    await new Promise((r) => setTimeout(r, 0));
    const saved = JSON.parse((await AsyncStorage.getItem('poke-shuffle-score')) ?? '{}');
    expect(saved.version).toBe(1);
    expect(Object.keys(saved.state)).toEqual(['games', 'disclaimerAccepted']);
    expect(saved.state.disclaimerAccepted).toBe(true);
  });

  it('marks itself hydrated after loading from storage', async () => {
    await useGameStore.persist.rehydrate();
    expect(useGameStore.getState().hydrated).toBe(true);
  });

  it('sorts games by last change', () => {
    const game = (id: string, updatedAt: string) => ({ id, updatedAt }) as SavedGame;
    expect(sortedGames({ a: game('a', '2026-01-01'), b: game('b', '2026-02-01') }).map((g) => g.id)).toEqual(['b', 'a']);
  });
});

it('bundles an image for every card and the manual pages', () => {
  const ids = [...catalog.cards, ...catalog.other_cards].map((c) => c.id).sort();
  expect(Object.keys(cardImages).sort()).toEqual(ids);
  expect(manualImages.disclaimer).toBeDefined();
  expect(manualImages.support).toBeDefined();
});
