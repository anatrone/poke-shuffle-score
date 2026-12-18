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
