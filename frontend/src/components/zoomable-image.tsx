import { Image } from 'expo-image';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { GestureDetector, usePanGesture, usePinchGesture, useSimultaneousGestures, useTapGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

interface Props {
  source: number;
  /** Width / height of the image. */
  aspectRatio: number;
  accessibilityLabel: string;
}

const MAX_SCALE = 5;

/** Full-width image with pinch to zoom, drag to move and double tap to reset. */
export function ZoomableImage({ source, aspectRatio, accessibilityLabel }: Props) {
  const { width } = useWindowDimensions();
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const savedX = useSharedValue(0);
  const savedY = useSharedValue(0);

  const pinch = usePinchGesture({
    onUpdate: (e) => {
      'worklet';
      scale.value = Math.min(MAX_SCALE, Math.max(1, savedScale.value * e.scale));
    },
    onDeactivate: () => {
      'worklet';
      savedScale.value = scale.value;
    },
  });
  const pan = usePanGesture({
    onUpdate: (e) => {
      'worklet';
      x.value = savedX.value + e.translationX;
      y.value = savedY.value + e.translationY;
    },
    onDeactivate: () => {
      'worklet';
      savedX.value = x.value;
      savedY.value = y.value;
    },
  });
  const reset = useTapGesture({
    numberOfTaps: 2,
    onDeactivate: () => {
      'worklet';
      scale.value = withTiming(1);
      x.value = withTiming(0);
      y.value = withTiming(0);
      savedScale.value = 1;
      savedX.value = 0;
      savedY.value = 0;
    },
  });
  const gesture = useSimultaneousGestures(pinch, pan, reset);

  const animated = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }, { scale: scale.value }],
  }));

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={[styles.wrap, animated]}>
        <Image
          source={source}
          accessibilityLabel={accessibilityLabel}
          style={{ width, height: width / aspectRatio }}
          contentFit="contain"
        />
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({ wrap: { alignItems: 'center', justifyContent: 'center' } });
