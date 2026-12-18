import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { IconName } from '@/components/buttons';
import { ForestBackground } from '@/components/forest-background';
import { PositionIcon } from '@/components/position-icon';
import { GlassButton } from '@/components/round-buttons';
import { useGame, useScores } from '@/store';
import { SLOT_LABELS } from '@/ui/picker';
import { ranking, type RankedPlayer } from '@/ui/ranking';
import { MAX_CONTENT_WIDTH } from '@/ui/responsive';
import { best, byPosition, POSITION_LABELS, POSITIONS, positionOf } from '@/ui/results';
import { colors, font, radius, spacing } from '@/ui/theme';

const MEDALS = [colors.primary, '#C0C6CC', '#C98A4B'];
/** Positions table: the label column, and the narrowest a player's column gets. */
const ROW_HEAD = 118;
const MIN_CELL = 64;
const CARD_POSITION_LABELS = { gym: 'Ginásio', top: SLOT_LABELS.top, bottom: SLOT_LABELS.bottom, sides: 'Lateral' } as const;
type View_ = 'ranking' | 'positions';

function Tab({ icon, label, on, onPress }: { icon: IconName; label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={({ pressed }) => [styles.tab, on && styles.tabOn, pressed && styles.pressed]}>
      <MaterialCommunityIcons name={icon} size={20} color={on ? colors.onPrimary : colors.text} />
      <Text style={[styles.tabText, on && styles.tabTextOn]}>{label}</Text>
    </Pressable>
  );
}

function RankingCard({ row, expanded, onToggle }: { row: RankedPlayer; expanded: boolean; onToggle: () => void }) {
  const { player, score, position } = row;
  const scored = score.cards.filter((c) => c.points !== 0);
  const medal = MEDALS[position - 1] ?? colors.textMuted;
  return (
    <View style={[styles.panel, position === 1 && styles.winner]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${position}º lugar, ${player.name}, ${score.total} pontos`}
        accessibilityState={{ expanded }}
        onPress={onToggle}
        style={({ pressed }) => [styles.rankHeader, pressed && styles.pressed]}>
        <View style={[styles.medal, { borderColor: medal }]}>
          <MaterialCommunityIcons name={position === 1 ? 'trophy' : 'medal'} size={22} color={medal} />
        </View>
        <View style={styles.rankName}>
          <Text style={styles.position}>{position}º lugar</Text>
          <Text style={styles.name} numberOfLines={1}>
            {player.name}
          </Text>
        </View>
        <Text style={styles.total}>{score.total}</Text>
        <MaterialCommunityIcons name={expanded ? 'chevron-up' : 'chevron-down'} size={24} color={colors.textMuted} />
      </Pressable>
      {expanded && (
        <View style={styles.details}>
          {scored.map((c) => (
            <View key={c.instanceId} style={styles.line}>
              <Text style={styles.lineWhere}>{CARD_POSITION_LABELS[positionOf(c)]}</Text>
              <Text style={styles.lineName}>{c.name}</Text>
              <Text style={styles.linePoints}>{c.points}</Text>
            </View>
          ))}
          <View style={styles.line}>
            <Text style={styles.lineWhere}>Pokécentro</Text>
            <Text style={styles.lineName}>{player.pokecentro.cards === 1 ? '1 carta' : `${player.pokecentro.cards} cartas`}</Text>
            <Text style={styles.linePoints}>{score.pokecentro}</Text>
          </View>
          {score.cards.length > scored.length && (
            <Text style={styles.hint}>
              {score.cards.length - scored.length === 1
                ? '1 carta sem pontos não aparece na lista.'
                : `${score.cards.length - scored.length} cartas sem pontos não aparecem na lista.`}
            </Text>
          )}
        </View>
      )}
    </View>
  );
}

/** Points by position for every player, as the official game's score sheet: one column per player. */
function PositionsTable({ rows }: { rows: RankedPlayer[] }) {
  const { width } = useWindowDimensions();
  const lines = rows.map((r) => byPosition(r.score, r.player.pokecentro.cards));
  // the players share the panel's width; with many of them the table scrolls sideways
  const inner = Math.min(width, MAX_CONTENT_WIDTH + 2 * spacing.lg) - 2 * spacing.lg - 2 * spacing.sm - 2;
  const cellWidth = Math.max(MIN_CELL, (inner - ROW_HEAD) / rows.length);
  const cell = (key: string, children: ReactNode) => (
    <View key={key} style={[styles.cell, { width: cellWidth }]}>
      {children}
    </View>
  );
  return (
    <View style={styles.panel}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tableScroll}>
        <View>
          <View style={styles.tableRow}>
            <View style={styles.rowHead} />
            {rows.map((r) =>
              cell(
                r.player.id,
                <>
                  <Text style={styles.colName} numberOfLines={1}>
                    {r.player.name}
                  </Text>
                  <Text style={[styles.colTotal, r.position === 1 && styles.gold]}>{r.score.total}</Text>
                </>,
              ),
            )}
          </View>
          {POSITIONS.map((p) => {
            const top = best(lines.map((l) => l[p].points));
            return (
              <View
                key={p}
                style={[styles.tableRow, styles.tableLine]}
                accessible
                accessibilityLabel={`${POSITION_LABELS[p]}: ${rows.map((r, i) => `${r.player.name} ${lines[i][p].points}`).join(', ')}`}>
                <View style={styles.rowHead}>
                  <PositionIcon position={p} />
                  <Text style={styles.rowLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                    {POSITION_LABELS[p]}
                  </Text>
                </View>
                {rows.map((r, i) =>
                  cell(
                    r.player.id,
                    <>
                      <Text
                        style={[
                          styles.points,
                          lines[i][p].points === 0 && styles.zero,
                          lines[i][p].points === top && styles.gold,
                        ]}>
                        {lines[i][p].points}
                      </Text>
                      <Text style={styles.cards}>
                        {lines[i][p].cards} {lines[i][p].cards === 1 ? 'carta' : 'cartas'}
                      </Text>
                    </>,
                  ),
                )}
              </View>
            );
          })}
        </View>
      </ScrollView>
      <Text style={styles.hint}>Em dourado, quem fez mais pontos em cada posição.</Text>
    </View>
  );
}

export default function ResultsScreen() {
  const router = useRouter();
  const { gameId } = useLocalSearchParams<{ gameId: string }>();
  const game = useGame(gameId);
  const scores = useScores(game);
  const [open, setOpen] = useState<string | null>(null);
  const [view, setView] = useState<View_>('ranking');
  const rows = game ? ranking(game.players, scores) : [];

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <ForestBackground />
      <View style={styles.dim} pointerEvents="none" />
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.column}>
          <View style={styles.header}>
            <GlassButton icon="arrow-left" label="Voltar" onPress={() => router.back()} />
            <Text style={styles.title} accessibilityRole="header">
              Resultado
            </Text>
          </View>
          {!game ? (
            <Text style={styles.missing}>Contagem não encontrada.</Text>
          ) : rows.length === 0 ? (
            <Text style={styles.missing}>Nenhum jogador.</Text>
          ) : (
            <>
              <View style={styles.tabs} accessibilityRole="tablist">
                <Tab icon="podium" label="Ranking" on={view === 'ranking'} onPress={() => setView('ranking')} />
                <Tab icon="table-large" label="Por posição" on={view === 'positions'} onPress={() => setView('positions')} />
              </View>
              <ScrollView contentContainerStyle={styles.content}>
                {view === 'ranking' ? (
                  rows.map((row) => (
                    <RankingCard
                      key={row.player.id}
                      row={row}
                      expanded={open === row.player.id}
                      onToggle={() => setOpen(open === row.player.id ? null : row.player.id)}
                    />
                  ))
                ) : (
                  <PositionsTable rows={rows} />
                )}
              </ScrollView>
            </>
          )}
        </View>
      </SafeAreaView>
    </View>
  );
}

const shadow = { textShadowColor: 'rgba(0, 0, 0, 0.8)', textShadowRadius: 6 } as const;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  dim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(8, 20, 12, 0.6)' },
  safe: { flex: 1 },
  column: { flex: 1, width: '100%', maxWidth: MAX_CONTENT_WIDTH + 2 * spacing.lg, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  title: { flex: 1, color: colors.text, fontSize: font.hero, fontWeight: '800', ...shadow },
  missing: { color: colors.text, textAlign: 'center', margin: spacing.xl, ...shadow },
  tabs: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginHorizontal: spacing.lg,
    marginTop: spacing.md,
    padding: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.glass,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: 42,
    borderRadius: radius.pill,
  },
  tabOn: { backgroundColor: colors.primary },
  tabText: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  tabTextOn: { color: colors.onPrimary },
  content: { padding: spacing.lg, gap: spacing.md },
  panel: {
    borderRadius: radius.lg,
    backgroundColor: colors.glass,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    overflow: 'hidden',
  },
  winner: { borderColor: colors.primary, borderWidth: 1.5 },
  rankHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  medal: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(8, 20, 12, 0.5)',
  },
  rankName: { flex: 1 },
  position: { color: colors.textMuted, fontSize: 12, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1 },
  name: { color: colors.text, fontSize: font.title, fontWeight: '800' },
  total: { color: colors.primary, fontSize: 32, fontWeight: '900' },
  details: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    paddingTop: spacing.xs,
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.glassBorder,
  },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingTop: spacing.xs },
  lineWhere: {
    width: 78,
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  lineName: { color: colors.text, fontSize: font.body, flex: 1 },
  linePoints: { color: colors.primary, fontSize: font.body, fontWeight: '800' },
  hint: { color: colors.textMuted, fontSize: font.small, margin: spacing.md, marginTop: spacing.xs },
  tableScroll: { padding: spacing.sm },
  tableRow: { flexDirection: 'row', alignItems: 'center' },
  tableLine: { borderTopWidth: 1, borderTopColor: 'rgba(191, 203, 174, 0.15)', paddingVertical: spacing.sm },
  rowHead: { width: ROW_HEAD, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rowLabel: { color: colors.text, fontSize: 12, fontWeight: '700', flexShrink: 1 },
  cell: { alignItems: 'center', paddingVertical: spacing.xs },
  colName: { color: colors.textMuted, fontSize: font.small, fontWeight: '700', maxWidth: '92%' },
  colTotal: { color: colors.text, fontSize: font.title, fontWeight: '900' },
  points: { color: colors.text, fontSize: font.title, fontWeight: '800' },
  zero: { color: 'rgba(191, 203, 174, 0.45)' },
  gold: { color: colors.primary },
  cards: { color: colors.textMuted, fontSize: 10 },
  pressed: { opacity: 0.7 },
});
