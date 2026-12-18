import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { colors } from '@/ui/theme';

import { FallingPetals } from './falling-petals';

const PAINTING = require('../../assets/images/home-background.jpg');
/** Where the painting stays in view on narrow screens (pipeline.export_home_background FOCUS_X). */
const FOCUS_X = '58%';
/** One slow breath of the painting: a gentle zoom in and out, as if the leaves moved. */
const BREATH_MS = 14000;

/** The forest painting behind the home screen, slowly breathing, with petals falling. */
export function ForestBackground() {
  const breath = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breath, { toValue: 1, duration: BREATH_MS, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(breath, { toValue: 0, duration: BREATH_MS, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [breath]);
  const transform = [
    { scale: breath.interpolate({ inputRange: [0, 1], outputRange: [1.02, 1.08] }) },
    { translateX: breath.interpolate({ inputRange: [0, 1], outputRange: [0, -8] }) },
  ];
  return (
    <View style={[StyleSheet.absoluteFill, styles.base]} pointerEvents="none">
      <Animated.View style={[StyleSheet.absoluteFill, { transform }]}>
        <Image source={PAINTING} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={{ left: FOCUS_X }} />
      </Animated.View>
      <FallingPetals />
    </View>
  );
}

const styles = StyleSheet.create({
  base: { backgroundColor: colors.background, overflow: 'hidden' },
});
