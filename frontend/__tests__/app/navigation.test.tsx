import { act, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';

import { useGameStore } from '@/store';

// The first render loads every route, which can take a few seconds on CI runners.
jest.setTimeout(30_000);

beforeEach(() => {
  useGameStore.setState({ games: {}, disclaimerAccepted: true, hydrated: true });
});

describe('navigation', () => {
  it.each(['/about', '/new', '/support', '/disclaimer'])('goes back to Home from %s opened directly', async (url) => {
    await renderRouter('./src/app', { initialUrl: url });
    expect(screen).toHavePathname(url);
    expect(router.canGoBack()).toBe(true);

    await act(async () => router.back());
    expect(screen).toHavePathname('/');
    expect(await screen.findByText('Nova contagem')).toBeTruthy();
  });

  it('has nowhere to go back to from Home', async () => {
    await renderRouter('./src/app', { initialUrl: '/' });
    expect(router.canGoBack()).toBe(false);
  });
});
