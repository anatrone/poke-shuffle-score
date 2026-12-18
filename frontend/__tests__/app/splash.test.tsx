import { act, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import * as SplashScreen from 'expo-splash-screen';

import { SPLASH_FADE_MS, SPLASH_MIN_MS, SPLASH_NOTICE } from '@/components/splash-overlay';
import { useGameStore } from '@/store';
import { useSplash } from '@/store/splash';

jest.mock('expo-splash-screen', () => ({ preventAutoHideAsync: jest.fn(), hideAsync: jest.fn() }));
jest.setTimeout(30_000);

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  useSplash.setState({ done: false });
  useGameStore.setState({ games: {}, disclaimerAccepted: false, hydrated: false });
});

afterEach(() => {
  jest.useRealTimers();
});

/** Moves the clock in small steps, so effects started by one timer see the next ones. */
async function advance(ms: number) {
  for (let t = 0; t < ms; t += 50) {
    await act(async () => {
      jest.advanceTimersByTime(Math.min(50, ms - t));
    });
  }
}

it('shows the cover over the app, then fades it out once games are loaded', async () => {
  await renderRouter('./src/app', { initialUrl: '/' });
  expect(screen.getByTestId('splash')).toBeTruthy();
  expect(screen.getByLabelText(SPLASH_NOTICE)).toBeTruthy();

  // saved games still loading: it stays past its minimum time
  await advance(SPLASH_MIN_MS + SPLASH_FADE_MS + 100);
  expect(screen.queryByTestId('splash')).toBeTruthy();

  await act(async () => useGameStore.setState({ hydrated: true }));
  await advance(SPLASH_FADE_MS + 100);
  expect(screen.queryByTestId('splash')).toBeNull();
  expect(useSplash.getState().done).toBe(true);
});

it('stays its minimum time even when games load at once', async () => {
  useGameStore.setState({ hydrated: true });
  await renderRouter('./src/app', { initialUrl: '/' });
  await advance(SPLASH_MIN_MS - 200);
  expect(screen.queryByTestId('splash')).toBeTruthy();
  await advance(200 + SPLASH_FADE_MS + 100);
  expect(screen.queryByTestId('splash')).toBeNull();
});

it('hides the system splash even if the art never loads', async () => {
  await renderRouter('./src/app', { initialUrl: '/' });
  expect(SplashScreen.hideAsync).not.toHaveBeenCalled();
  await advance(1000);
  expect(SplashScreen.hideAsync).toHaveBeenCalled();
});

it('shows the legal notice on first launch only after the cover is gone', async () => {
  useGameStore.setState({ hydrated: true });
  await renderRouter('./src/app', { initialUrl: '/' });
  expect(screen.queryByLabelText('Entendi')).toBeNull();
  await advance(SPLASH_MIN_MS + SPLASH_FADE_MS + 100);
  expect(screen.getByLabelText('Entendi')).toBeTruthy();
});
