import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { StyleSheet, View } from 'react-native';

import type { ScorePosition } from '@/ui/results';
import { colors } from '@/ui/theme';

/**
 * A small gym with its sides, the scored position filled in gold: the whole card for the gyms,
 * the half above, below or beside it for the Pokémon; a building for the Pokécentro.
 */
export function PositionIcon({ position, size = 30 }: { position: ScorePosition; size?: number }) {
  if (position === 'pokecentro')
    return <MaterialCommunityIcons name="hospital-building" size={size * 0.9} color={colors.poppy} />;
  const card = { width: size * 0.42, height: size * 0.62 };
  const halfV = { width: card.width, height: size * 0.17 };
  const halfH = { width: size * 0.17, height: card.height };
  const fill = (on: boolean) => (on ? styles.on : styles.off);
  return (
    <View style={[styles.box, { width: size, height: size }]}>
      <View style={[styles.part, halfV, fill(position === 'top')]} />
      <View style={styles.row}>
        <View style={[styles.part, halfH, fill(position === 'sides')]} />
        <View style={[styles.part, card, fill(position === 'gym')]} />
        <View style={[styles.part, halfH, fill(position === 'sides')]} />
      </View>
      <View style={[styles.part, halfV, fill(position === 'bottom')]} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center', gap: 1 },
  row: { flexDirection: 'row', gap: 1 },
  part: { borderRadius: 2, borderWidth: 1 },
  on: { backgroundColor: colors.primary, borderColor: colors.primary },
  off: { borderColor: 'rgba(191, 203, 174, 0.55)' },
});
