import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import type { Player, PlayerScore } from '@/scoring';
import { colors, font, radius, spacing } from '@/ui/theme';

interface Props {
  players: Player[];
  scores: PlayerScore[];
  selectedId?: string;
  onSelect: (playerId: string) => void;
}

/** Horizontal list of players with their current points. */
export function PlayerChips({ players, scores, selectedId, onSelect }: Props) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {players.map((p) => {
        const total = scores.find((s) => s.playerId === p.id)?.total ?? 0;
        const selected = p.id === selectedId;
        return (
          <Pressable
            key={p.id}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={`${p.name}, ${total} pontos`}
            onPress={() => onSelect(p.id)}
            style={[styles.chip, selected && styles.selected]}>
            <Text style={[styles.name, selected && styles.selectedText]} numberOfLines={1}>
              {p.name}
            </Text>
            <Text style={[styles.points, selected && styles.selectedText]}>{total}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: spacing.xs, alignItems: 'center' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.glass,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    maxWidth: 200,
  },
  selected: { backgroundColor: colors.primary, borderColor: colors.primary },
  name: { color: colors.text, fontSize: font.body, fontWeight: '700', flexShrink: 1 },
  points: { color: colors.primary, fontSize: font.body, fontWeight: '800' },
  selectedText: { color: colors.onPrimary },
});
