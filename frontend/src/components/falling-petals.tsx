import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';

import { colors } from '@/ui/theme';

const PETAL_COLORS = [colors.poppy, '#F08A5D', colors.daisy, '#F5D25B', '#F2A7A0', colors.poppy];
export const PETAL_COUNT = 14;

/** A small deterministic generator: the same petals on every launch, no jumps on re-render. */
function random(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

interface Petal {
  x: number;
  size: number;
  color: string;
  duration: number;
  delay: number;
  sway: number;
  spin: number;
}

export function petals(count = PETAL_COUNT, seed = 7): Petal[] {
  const next = random(seed);
  return Array.from({ length: count }, (_, i) => ({
    x: next(),
    size: 8 + next() * 8,
    color: PETAL_COLORS[i % PETAL_COLORS.length],
    duration: 9000 + next() * 8000,
    delay: next() * 9000,
    sway: 18 + next() * 34,
    spin: next() < 0.5 ? -1 : 1,
  }));
}

/** Petals drifting down over the screen. Off when the system asks to reduce motion. */
export function FallingPetals() {
  const [reduceMotion, setReduceMotion] = useState(true);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().then((on) => alive && setReduceMotion(on));
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  const list = useMemo(() => petals(), []);
  if (reduceMotion) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} testID="falling-petals">
      {list.map((petal, i) => (
        <FallingPetal key={i} petal={petal} />
      ))}
    </View>
  );
}

function FallingPetal({ petal }: { petal: Petal }) {
  const { width, height } = useWindowDimensions();
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const fall = Animated.loop(
      Animated.timing(progress, { toValue: 1, duration: petal.duration, easing: Easing.linear, useNativeDriver: true }),
    );
    const start = setTimeout(() => fall.start(), petal.delay);
    return () => {
      clearTimeout(start);
      fall.stop();
    };
  }, [progress, petal]);

  const x = petal.x * width;
  const style = {
    left: x,
    width: petal.size,
    height: petal.size * 1.4,
    backgroundColor: petal.color,
    transform: [
      { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [-40, height + 40] }) },
      {
        translateX: progress.interpolate({
          inputRange: [0, 0.25, 0.5, 0.75, 1],
          outputRange: [0, petal.sway, 0, -petal.sway, 0],
        }),
      },
      { rotate: progress.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${petal.spin * 540}deg`] }) },
      { rotateX: progress.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['0deg', '70deg', '0deg'] }) },
    ],
  };
  return <Animated.View style={[styles.petal, style]} />;
}

const styles = StyleSheet.create({
  petal: {
    position: 'absolute',
    top: 0,
    opacity: 0.85,
    borderTopLeftRadius: 999,
    borderBottomRightRadius: 999,
    borderTopRightRadius: 3,
    borderBottomLeftRadius: 3,
  },
});
