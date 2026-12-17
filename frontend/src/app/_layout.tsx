import { DarkTheme, ThemeProvider } from 'expo-router';
import { Stack } from 'expo-router/stack';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { DisclaimerGate } from '@/components/disclaimer-gate';
import { useGameStore } from '@/store';
import { colors } from '@/ui/theme';

SplashScreen.preventAutoHideAsync();

/**
 * Keeps Home at the bottom of the stack even when the app opens straight on another
 * screen (a deep link, or Android restoring the last route), so every screen has a
 * way back to it.
 */
export const unstable_settings = { anchor: 'index' };

const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: colors.background, card: colors.surface, primary: colors.primary, text: colors.text, border: colors.border },
};

export default function RootLayout() {
  const hydrated = useGameStore((s) => s.hydrated);
  useEffect(() => {
    if (hydrated) SplashScreen.hideAsync();
  }, [hydrated]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider value={theme}>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerStyle: { backgroundColor: colors.surface }, headerTintColor: colors.text }}>
          <Stack.Screen name="index" options={{ title: 'Poke Shuffle Score' }} />
          <Stack.Screen name="new" options={{ title: 'Nova contagem' }} />
          <Stack.Screen name="game/[gameId]/index" options={{ title: 'Campo' }} />
          <Stack.Screen name="game/[gameId]/host/[hostId]" options={{ title: 'Ginásio' }} />
          <Stack.Screen name="game/[gameId]/pick" options={{ title: 'Escolher carta', presentation: 'modal' }} />
          <Stack.Screen name="game/[gameId]/results" options={{ title: 'Resultado' }} />
          <Stack.Screen name="about" options={{ title: 'Sobre' }} />
          <Stack.Screen name="support" options={{ title: 'Carta de suporte', presentation: 'modal' }} />
          <Stack.Screen name="disclaimer" options={{ title: 'Aviso legal', presentation: 'modal' }} />
        </Stack>
        <DisclaimerGate />
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
