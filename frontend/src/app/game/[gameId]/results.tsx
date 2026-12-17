import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useGame, useScores } from '@/store';
import { ranking } from '@/ui/ranking';
import { colors, font, radius, spacing } from '@/ui/theme';

const MEDALS = [colors.primary, '#C0C6CC', '#C98A4B'];

export default function ResultsScreen() {
  const { gameId } = useLocalSearchParams<{ gameId: string }>();
  const game = useGame(gameId);
  const scores = useScores(game);
  const [open, setOpen] = useState<string | null>(null);
  if (!game) return <Text style={styles.missing}>Contagem não encontrada.</Text>;
  const rows = ranking(game.players, scores);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {rows.map(({ player, score, position }) => {
        const expanded = open === player.id;
        const scored = score.cards.filter((c) => c.points !== 0);
        return (
          <View key={player.id} style={styles.card}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${position}º lugar, ${player.name}, ${score.total} pontos`}
              accessibilityState={{ expanded }}
              onPress={() => setOpen(expanded ? null : player.id)}
              style={styles.header}>
              <MaterialCommunityIcons
                name={position === 1 ? 'trophy' : 'medal'}
                size={28}
                color={MEDALS[position - 1] ?? colors.textMuted}
              />
              <Text style={styles.position}>{position}º</Text>
              <Text style={styles.name} numberOfLines={1}>
                {player.name}
              </Text>
              <Text style={styles.total}>{score.total}</Text>
              <MaterialCommunityIcons name={expanded ? 'chevron-up' : 'chevron-down'} size={22} color={colors.textMuted} />
            </Pressable>
            {expanded && (
              <View style={styles.details}>
                {scored.map((c) => (
                  <View key={c.instanceId} style={styles.line}>
                    <Text style={styles.lineName}>{c.name}</Text>
                    <Text style={styles.linePoints}>{c.points}</Text>
                  </View>
                ))}
                <View style={styles.line}>
                  <Text style={styles.lineName}>Pokécentro ({player.pokecentro.cards} cartas)</Text>
                  <Text style={styles.linePoints}>{score.pokecentro}</Text>
                </View>
                <Text style={styles.hint}>
                  {score.cards.length - scored.length} carta(s) sem pontos não aparecem na lista.
                </Text>
              </View>
            )}
          </View>
        );
      })}
      {rows.length === 0 && <Text style={styles.missing}>Nenhum jogador.</Text>}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md },
  missing: { color: colors.textMuted, textAlign: 'center', margin: spacing.xl },
  card: { borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  position: { color: colors.textMuted, fontSize: font.title, fontWeight: '800', width: 36 },
  name: { color: colors.text, fontSize: font.title, fontWeight: '700', flex: 1 },
  total: { color: colors.primary, fontSize: font.hero, fontWeight: '800' },
  details: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md, gap: spacing.xs },
  line: { flexDirection: 'row', justifyContent: 'space-between' },
  lineName: { color: colors.text, fontSize: font.body, flex: 1 },
  linePoints: { color: colors.primary, fontSize: font.body, fontWeight: '700' },
  hint: { color: colors.textMuted, fontSize: font.small, marginTop: spacing.sm },
});
