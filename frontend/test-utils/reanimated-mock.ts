// Minimal Reanimated mock for Jest. expo-router/testing-library mocks Reanimated with
// `react-native-reanimated/mock`, which does not load with this version; package.json maps it here.
import { View } from 'react-native';

export const useSharedValue = <T,>(value: T) => ({ value });
export const useAnimatedStyle = <T,>(style: () => T) => style();
export const withTiming = <T,>(value: T) => value;

// used by react-native-gesture-handler
export const isSharedValue = (value: unknown) => typeof value === 'object' && value !== null && 'value' in value;
export const useEvent = () => undefined;
export const useComposedEventHandler = () => undefined;
export const useHandler = () => ({ context: {}, doDependenciesDiffer: false, useWeb: false });
export const setGestureState = () => undefined;

export const createAnimatedComponent = <C,>(component: C) => component;

const Animated = { View, createAnimatedComponent };
export default Animated;
