import { act, fireEvent, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';

import { CatalogIndex } from '@/catalog';
import { createGame, useGameStore, type SavedGame } from '@/store';
import { copiesIn, countLabel, filterGlossary, glossaryEntries } from '@/ui/glossary';

const ENTRIES = glossaryEntries(new CatalogIndex());
const label = (shown: typeof ENTRIES) => countLabel(shown.length, copiesIn(shown));

jest.setTimeout(30_000);

const initial = useGameStore.getState();

beforeEach(() => {
  useGameStore.setState({ ...initial, games: {}, disclaimerAccepted: true, hydrated: true }, true);
});

function seed(...games: SavedGame[]) {
  useGameStore.setState({ games: Object.fromEntries(games.map((g) => [g.id, g])) });
}

describe('home', () => {
  it('has no header: the painting fills the screen', async () => {
    await renderRouter('./src/app', { initialUrl: '/' });
    expect(screen.queryByText('Poke Shuffle Score')).toBeNull();
    expect(screen.getByLabelText('Nova contagem')).toBeTruthy();
  });

  it('goes back to the game used last', async () => {
    const older = { ...createGame(['Ana']), updatedAt: '2026-01-01T00:00:00.000Z' };
    const newer = { ...createGame(['Bia']), updatedAt: '2026-02-01T00:00:00.000Z' };
    seed(older, newer);
    await renderRouter('./src/app', { initialUrl: '/' });
    await fireEvent.press(screen.getByLabelText('Voltar à última contagem'));
    expect(await screen.findByLabelText('Bia, 0 pontos')).toBeTruthy();
  });

  it('shows three players in a history pill and counts the rest', async () => {
    seed(createGame(['Ana', 'Bia', 'Caio', 'Duda', 'Edu']));
    await renderRouter('./src/app', { initialUrl: '/' });
    expect(screen.getByText('+2')).toBeTruthy();
    expect(screen.getByLabelText('e mais 2')).toBeTruthy();
    expect(screen.queryByText(/Duda/)).toBeNull();
  });

  it('cannot go back to a game when there is none', async () => {
    await renderRouter('./src/app', { initialUrl: '/' });
    expect(screen.getByLabelText('Voltar à última contagem')).toBeDisabled();
  });

  it('opens About from the copyright button', async () => {
    await renderRouter('./src/app', { initialUrl: '/' });
    await fireEvent.press(screen.getByLabelText('Sobre'));
    expect(await screen.findByText('App de pontuação')).toBeTruthy();
  });
});

describe('glossary', () => {
  it('lists the cards and filters them', async () => {
    await renderRouter('./src/app', { initialUrl: '/' });
    await fireEvent.press(screen.getByLabelText('Glossário de cartas'));
    expect(await screen.findByText(label(ENTRIES))).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Liga Sinnoh'));
    await fireEvent.press(screen.getByLabelText('Ginásios'));
    const sinnohGyms = filterGlossary(ENTRIES, { expansions: new Set(['sinnoh']), kinds: new Set(['gym']) });
    expect(copiesIn(sinnohGyms)).toBe(4);
    expect(screen.getByText(label(sinnohGyms))).toBeTruthy();
    expect(screen.getByLabelText('Liga Sinnoh')).toBeChecked();

    await fireEvent.press(screen.getByLabelText('Liga Sinnoh'));
    await fireEvent.press(screen.getByLabelText('Ginásios'));
    await act(async () => {
      fireEvent.changeText(screen.getByLabelText('Buscar carta'), 'zzz');
    });
    expect(screen.getByText('Nenhuma carta com esses filtros.')).toBeTruthy();
  });

  it('shows the details of a card: types and its code', async () => {
    await renderRouter('./src/app', { initialUrl: '/card/es01' });
    expect(screen.getByText('Mew / Mewtwo')).toBeTruthy();
    expect(screen.getByText('Cartas promocionais')).toBeTruthy();
    expect(screen.getByText('Esquerda e direita')).toBeTruthy();
    expect(screen.getByText('Dragão')).toBeTruthy();
    expect(screen.getByText('Código')).toBeTruthy();
    expect(screen.getByText('ES01')).toBeTruthy();
  });

  it('says so when the card does not exist', async () => {
    await renderRouter('./src/app', { initialUrl: '/card/nope' });
    expect(screen.getByText('Carta não encontrada.')).toBeTruthy();
  });

  it('filters by type and clears every filter at once', async () => {
    await renderRouter('./src/app', { initialUrl: '/glossary' });
    expect(screen.queryByLabelText('Limpar filtros')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Dragão'));
    expect(screen.getByText('1 carta')).toBeTruthy();
    expect(screen.getByLabelText('Mew e Mewtwo (es01)')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Esquerda e direita'));
    expect(screen.getByLabelText('Esquerda e direita')).toBeChecked();
    await fireEvent.press(screen.getByLabelText('Limpar filtros'));
    expect(screen.getByText(label(ENTRIES))).toBeTruthy();
    expect(screen.getByLabelText('Dragão')).not.toBeChecked();
    expect(screen.getByLabelText('Esquerda e direita')).not.toBeChecked();
  });

  it('opens a card full screen', async () => {
    await renderRouter('./src/app', { initialUrl: '/glossary' });
    await act(async () => {
      fireEvent.changeText(screen.getByLabelText('Buscar carta'), 'equipe rocket');
    });
    expect(screen.getByText('1 carta (3 com as cópias)')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Equipe Rocket (067)'));
    expect(await screen.findByLabelText('Carta Equipe Rocket')).toBeTruthy();
    expect(screen.getByText('Liga Kanto')).toBeTruthy();
    expect(screen.getByText('Outras')).toBeTruthy();
    expect(screen.getByText('3 cópias')).toBeTruthy();
    for (const code of ['067', '068', '069']) expect(screen.getByText(code)).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Voltar'));
    expect(await screen.findByLabelText('Buscar carta')).toBeTruthy();
  });
});
