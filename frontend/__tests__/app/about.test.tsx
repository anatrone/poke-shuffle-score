import { fireEvent, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { Linking } from 'react-native';

import { useGameStore } from '@/store';
import { MANUAL_URL } from '@/ui/about';

jest.setTimeout(30_000);

beforeEach(() => {
  useGameStore.setState({ games: {}, disclaimerAccepted: true, hydrated: true });
});

describe('about', () => {
  it('shows the logo, the credits and the version at the end', async () => {
    await renderRouter('./src/app', { initialUrl: '/about' });
    expect(screen.getByLabelText('Pokémon Shuffle')).toBeTruthy();
    expect(screen.getByText('Anatrone')).toBeTruthy();
    expect(screen.getByText('TheAgeLord')).toBeTruthy();
    expect(screen.getByText('Programação')).toBeTruthy();
    expect(screen.getByText('Testes')).toBeTruthy();
    expect(screen.getByText(/não é afiliado/)).toBeTruthy();
    expect(screen.getByText(/^Versão /)).toBeTruthy();
  });

  it('opens the manual on Google Drive', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await renderRouter('./src/app', { initialUrl: '/about' });
    await fireEvent.press(screen.getByLabelText('Manual do jogo (PDF)'));
    expect(open).toHaveBeenCalledWith(MANUAL_URL);
  });

  it('goes back with its own button (no header)', async () => {
    await renderRouter('./src/app', { initialUrl: '/' });
    await fireEvent.press(screen.getByLabelText('Sobre'));
    expect(await screen.findByText('App de pontuação')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Voltar'));
    expect(await screen.findByLabelText('Nova contagem')).toBeTruthy();
  });
});

describe('legal notice', () => {
  it('is written out, with the reskin note and the legal text, and goes back', async () => {
    await renderRouter('./src/app', { initialUrl: '/about' });
    await fireEvent.press(screen.getByLabelText('Ver aviso legal'));
    expect(await screen.findByText('Aviso legal')).toBeTruthy();
    expect(screen.getByText('Daniel Sas')).toBeTruthy();
    expect(screen.getByText('@sas_')).toBeTruthy();
    expect(screen.getByText(/entre em contato para que as medidas necessárias/)).toBeTruthy();
    // titles in italics, as on the printed notice
    const italic = screen.getAllByText('Forest Shuffle').concat(screen.getAllByText('skin'));
    for (const run of italic) expect(run).toHaveStyle({ fontStyle: 'italic' });
    await fireEvent.press(screen.getByLabelText('Voltar'));
    expect(await screen.findByText('App de pontuação')).toBeTruthy();
  });
});

describe('support card', () => {
  it('shows the card as sections with its icons', async () => {
    await renderRouter('./src/app', { initialUrl: '/support' });
    for (const title of [
      'Tipos de Pokémon/Cartas',
      'Equivalentes em Forest Shuffle',
      'Cartas e Expansões',
      'Símbolos das cartas',
    ]) {
      expect(screen.getByText(title)).toBeTruthy();
    }
    expect(screen.getByLabelText('Tipo psíquico')).toBeTruthy();
    expect(screen.getByLabelText('Tipo fada')).toBeTruthy();
    expect(screen.getByText('Caverna')).toBeTruthy();
    expect(screen.getByText('Clareira de cartas')).toBeTruthy();
    expect(screen.getByText('2ª expansão de Forest Shuffle: Woodland Edge.')).toBeTruthy();
    expect(screen.getByLabelText('Custo em tipo de Pokébola para bônus')).toBeTruthy();
    expect(screen.getByText(/Ocorrências no deck/)).toBeTruthy();
  });
});
