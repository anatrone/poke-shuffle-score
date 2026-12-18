import { DarkTheme, ThemeProvider } from 'expo-router';
import { Stack } from 'expo-router/stack';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { DisclaimerGate } from '@/components/disclaimer-gate';
import { SplashOverlay } from '@/components/splash-overlay';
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
  colors: {
    ...DarkTheme.colors,
    background: colors.background,
    card: colors.surface,
    primary: colors.primary,
    text: colors.text,
    border: colors.border,
  },
};

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider value={theme}>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerStyle: { backgroundColor: colors.surface }, headerTintColor: colors.text }}>
          <Stack.Screen name="index" options={{ title: 'Poke Shuffle Score', headerShown: false }} />
          <Stack.Screen name="new" options={{ title: 'Nova contagem', headerShown: false }} />
          <Stack.Screen name="game/[gameId]/index" options={{ title: 'Campo', headerShown: false }} />
          <Stack.Screen name="game/[gameId]/host/[hostId]" options={{ title: 'Ginásio', headerShown: false }} />
          <Stack.Screen name="game/[gameId]/pick" options={{ title: 'Escolher carta', headerShown: false }} />
          <Stack.Screen name="game/[gameId]/results" options={{ title: 'Resultado', headerShown: false }} />
          <Stack.Screen name="game/[gameId]/scan" options={{ title: 'Escanear', headerShown: false }} />
          <Stack.Screen name="about" options={{ title: 'Sobre' }} />
          <Stack.Screen name="glossary" options={{ title: 'Glossário', headerShown: false }} />
          <Stack.Screen name="card/[cardId]" options={{ title: 'Carta', headerShown: false }} />
          <Stack.Screen name="support" options={{ title: 'Carta de suporte' }} />
          <Stack.Screen name="disclaimer" options={{ title: 'Aviso legal' }} />
        </Stack>
        <DisclaimerGate />
        <SplashOverlay />
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
