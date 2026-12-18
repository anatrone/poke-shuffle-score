import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { StyleSheet, View } from 'react-native';

import type { CardKindFilter } from '@/ui/glossary';

/** A small drawing of a card's shape: whole, split top and bottom, split left and right; a star for the rest. */
export function CardKindIcon({ kind, color, size = 22 }: { kind: CardKindFilter; color: string; size?: number }) {
  const w = size * 0.72;
  const gap = Math.max(2, size * 0.1);
  if (kind === 'other') return <MaterialCommunityIcons name="star-four-points" size={size} color={color} />;
  const part = { backgroundColor: color, borderRadius: 2 };
  return (
    <View
      style={{
        width: w,
        height: size,
        gap,
        flexDirection: kind === 'horizontal' ? 'row' : 'column',
      }}>
      <View style={[part, styles.fill]} />
      {kind !== 'gym' && <View style={[part, styles.fill]} />}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
