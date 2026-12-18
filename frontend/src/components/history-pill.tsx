import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { scoreGame } from '@/scoring';
import type { SavedGame } from '@/store';
import { formatDateParts, formatDateTime } from '@/ui/format';
import { ranking } from '@/ui/ranking';
import { colors, font, radius, spacing } from '@/ui/theme';

import { IconButton } from './buttons';
import { ExpansionIcons } from './expansion-icons';

/** Players shown in a pill, by rank; the rest are counted. */
const SHOWN_PLAYERS = 3;

/** A saved game in the home history: date, expansions, players by rank, and its score. */
export function HistoryPill({ game, onOpen, onDelete }: { game: SavedGame; onOpen: () => void; onDelete: () => void }) {
  const rows = ranking(game.players, scoreGame(game));
  const date = formatDateParts(game.createdAt);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Abrir contagem de ${formatDateTime(game.createdAt)}`}
      onPress={onOpen}
      style={({ pressed }) => [styles.pill, pressed && styles.pressed]}>
      <View style={styles.date}>
        <Text style={styles.day}>{date.day}</Text>
        <Text style={styles.rest}>{date.rest}</Text>
        <ExpansionIcons expansions={game.expansions} size={14} />
      </View>
      <View style={styles.players}>
        {rows.length === 0 && <Text style={styles.rest}>Sem jogadores</Text>}
        {rows.slice(0, SHOWN_PLAYERS).map((r) => (
          <View key={r.player.id} style={styles.player}>
            <Text style={[styles.name, r.position === 1 && styles.winner]} numberOfLines={1}>
              {r.position === 1 ? '★ ' : ''}
              {r.player.name}
            </Text>
            <Text style={[styles.score, r.position === 1 && styles.winner]}>{r.score.total}</Text>
          </View>
        ))}
        {rows.length > SHOWN_PLAYERS && (
          <Text style={styles.more} accessibilityLabel={`e mais ${rows.length - SHOWN_PLAYERS}`}>
            +{rows.length - SHOWN_PLAYERS}
          </Text>
        )}
      </View>
      <IconButton icon="trash-can-outline" label="Apagar contagem" size={20} color={colors.textMuted} onPress={onDelete} />
      <MaterialCommunityIcons name="chevron-right" size={26} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    paddingLeft: spacing.lg,
    paddingRight: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.glass,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  pressed: { opacity: 0.7 },
  date: { alignItems: 'center', gap: 2, minWidth: 64 },
  day: { color: colors.text, fontSize: font.title, fontWeight: '800' },
  rest: { color: colors.textMuted, fontSize: 11 },
  // the players wrap onto more lines on narrow screens instead of scrolling out of sight
  players: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: spacing.md,
    rowGap: spacing.xs,
    paddingHorizontal: spacing.xs,
  },
  player: { alignItems: 'center', minWidth: 52, maxWidth: 96 },
  name: { color: colors.textMuted, fontSize: font.small, fontWeight: '600' },
  score: { color: colors.text, fontSize: font.title, fontWeight: '800' },
  winner: { color: colors.primary },
  more: { color: colors.textMuted, fontSize: font.body, fontWeight: '800' },
});
