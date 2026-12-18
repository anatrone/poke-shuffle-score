import { Image } from 'expo-image';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useGameStore } from '@/store';
import { useSplash } from '@/store/splash';
import { SPLASH_BACKGROUND, splashLayout } from '@/ui/splash';

/** The opening screen stays at least this long, then fades out once saved games are loaded. */
export const SPLASH_MIN_MS = 1500;
export const SPLASH_FADE_MS = 450;
/** The system splash hides when the art is drawn, or after this long if it never loads. */
const NATIVE_HIDE_FALLBACK_MS = 1000;

const images = {
  background: require('../../assets/images/splash/background.jpg'),
  art: require('../../assets/images/splash/art.webp'),
  badge: require('../../assets/images/splash/badge.webp'),
};

export const SPLASH_NOTICE = 'Jogo homemade, feito por fãs. Sem fim lucrativo. Venda proibida!';

/** The cover art over the app while it starts; the system splash before it shows only a colour. */
export function SplashOverlay() {
  const done = useSplash((s) => s.done);
  return done ? null : <Cover />;
}

function Cover() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const hydrated = useGameStore((s) => s.hydrated);
  const finish = useSplash((s) => s.finish);
  const opacity = useRef(new Animated.Value(1)).current;
  const [minimumShown, setMinimumShown] = useState(false);
  const layout = splashLayout(width, height, insets.bottom);

  useEffect(() => {
    const shown = setTimeout(() => setMinimumShown(true), SPLASH_MIN_MS);
    const fallback = setTimeout(() => SplashScreen.hideAsync(), NATIVE_HIDE_FALLBACK_MS);
    return () => {
      clearTimeout(shown);
      clearTimeout(fallback);
    };
  }, []);

  useEffect(() => {
    if (!hydrated || !minimumShown) return;
    Animated.timing(opacity, { toValue: 0, duration: SPLASH_FADE_MS, useNativeDriver: true }).start(() => finish());
  }, [hydrated, minimumShown, opacity, finish]);

  return (
    <Animated.View testID="splash" style={[StyleSheet.absoluteFill, styles.cover, { opacity }]}>
      <Image source={images.background} style={StyleSheet.absoluteFill} contentFit="cover" />
      <Image
        source={images.art}
        style={[styles.layer, layout.art]}
        accessibilityLabel="Pokémon Shuffle"
        onLoad={() => SplashScreen.hideAsync()}
      />
      <Image source={images.badge} style={[styles.layer, layout.badge]} accessibilityLabel={SPLASH_NOTICE} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cover: { backgroundColor: SPLASH_BACKGROUND, zIndex: 10, elevation: 10 },
  layer: { position: 'absolute' },
});
