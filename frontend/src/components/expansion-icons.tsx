import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { playedExpansions, type Expansion } from '@/catalog';
import { EXPANSION_INFO } from '@/ui/expansions';
import { spacing } from '@/ui/theme';

/** The symbols of the expansions a game plays, base game first. */
export function ExpansionIcons({ expansions, size = 20 }: { expansions?: readonly Expansion[]; size?: number }) {
  const played = playedExpansions(expansions);
  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={`Expansões: ${played.map((e) => EXPANSION_INFO[e].name).join(', ')}`}>
      {played.map((e) => (
        <Image key={e} testID={`expansion-icon-${e}`} source={EXPANSION_INFO[e].icon} style={{ width: size, height: size }} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.xs },
});
