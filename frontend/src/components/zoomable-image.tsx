import { Image } from 'expo-image';
import { StyleSheet, useWindowDimensions } from 'react-native';
import {
  GestureDetector,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
  useTapGesture,
} from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

interface Props {
  source: number;
  /** Width / height of the image. */
  aspectRatio: number;
  accessibilityLabel: string;
  /** Defaults to the window width. */
  width?: number;
  /** Rounded corners, for a card. */
  borderRadius?: number;
}

const MAX_SCALE = 5;

/** An image (full width unless given one) with pinch to zoom, drag to move once zoomed, and double tap to reset. */
export function ZoomableImage({ source, aspectRatio, accessibilityLabel, width: fixedWidth, borderRadius = 0 }: Props) {
  const window = useWindowDimensions();
  const width = fixedWidth ?? window.width;
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const savedX = useSharedValue(0);
  const savedY = useSharedValue(0);
  // dragging only moves a zoomed image: otherwise the page scrolls
  const zoomed = useSharedValue(false);

  const pinch = usePinchGesture({
    onUpdate: (e) => {
      'worklet';
      scale.value = Math.min(MAX_SCALE, Math.max(1, savedScale.value * e.scale));
    },
    onDeactivate: () => {
      'worklet';
      savedScale.value = scale.value;
      zoomed.value = scale.value > 1.01;
      if (!zoomed.value) {
        scale.value = withTiming(1);
        x.value = withTiming(0);
        y.value = withTiming(0);
        savedScale.value = 1;
        savedX.value = 0;
        savedY.value = 0;
      }
    },
  });
  const pan = usePanGesture({
    enabled: zoomed,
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
      zoomed.value = false;
    },
  });
  const gesture = useSimultaneousGestures(pinch, pan, reset);

  const animated = useAnimatedStyle(() => {
    // unzoomed, the image sits in place whatever a stray drag left behind
    const free = scale.value > 1;
    return {
      transform: [{ translateX: free ? x.value : 0 }, { translateY: free ? y.value : 0 }, { scale: scale.value }],
    };
  });

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={[styles.wrap, animated]}>
        <Image
          source={source}
          accessibilityLabel={accessibilityLabel}
          style={{ width, height: width / aspectRatio, borderRadius }}
          contentFit="contain"
        />
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({ wrap: { alignItems: 'center', justifyContent: 'center' } });
