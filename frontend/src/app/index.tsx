import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Stack, useRouter } from 'expo-router';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { IconButton } from '@/components/buttons';
import { ExpansionIcons } from '@/components/expansion-icons';
import { scoreGame } from '@/scoring';
import { sortedGames, useGameStore, type SavedGame } from '@/store';
import { formatDateTime } from '@/ui/format';
import { ranking } from '@/ui/ranking';
import { colors, font, radius, spacing } from '@/ui/theme';

function GameRow({ game, onOpen, onDelete }: { game: SavedGame; onOpen: () => void; onDelete: () => void }) {
  const rows = ranking(game.players, scoreGame(game));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Abrir contagem de ${formatDateTime(game.createdAt)}`}
      onPress={onOpen}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={styles.rowBody}>
        <View style={styles.rowHeader}>
          <Text style={styles.date}>{formatDateTime(game.createdAt)}</Text>
          <ExpansionIcons expansions={game.expansions} />
        </View>
        <Text style={styles.players} numberOfLines={2}>
          {rows.map((r) => `${r.position}º ${r.player.name} (${r.score.total})`).join('  ·  ') || 'Sem jogadores'}
        </Text>
      </View>
      <IconButton icon="trash-can-outline" label="Apagar contagem" color={colors.textMuted} onPress={onDelete} />
    </Pressable>
  );
}

export default function HomeScreen() {
  const router = useRouter();
  const games = useGameStore((s) => s.games);
  const deleteGame = useGameStore((s) => s.deleteGame);
  const list = sortedGames(games);

  const confirmDelete = (game: SavedGame) =>
    Alert.alert('Apagar contagem?', `A contagem de ${formatDateTime(game.createdAt)} será apagada.`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Apagar', style: 'destructive', onPress: () => deleteGame(game.id) },
    ]);

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          headerRight: () => <IconButton icon="information-outline" label="Sobre" onPress={() => router.push('/about')} />,
        }}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Nova contagem"
        onPress={() => router.push('/new')}
        style={({ pressed }) => [styles.hero, pressed && styles.pressed]}>
        <MaterialCommunityIcons name="line-scan" size={72} color={colors.onPrimary} />
        <Text style={styles.heroText}>Nova contagem</Text>
      </Pressable>
      <Text style={styles.section}>Histórico</Text>
      <FlatList
        data={list}
        keyExtractor={(g) => g.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<Text style={styles.empty}>Nenhuma contagem salva ainda.</Text>}
        renderItem={({ item }) => (
          <GameRow
            game={item}
            onOpen={() => router.push({ pathname: '/game/[gameId]', params: { gameId: item.id } })}
            onDelete={() => confirmDelete(item)}
          />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  hero: {
    margin: spacing.lg,
    paddingVertical: spacing.xxl,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
    alignItems: 'center',
    gap: spacing.sm,
  },
  heroText: { color: colors.onPrimary, fontSize: font.title, fontWeight: '800' },
  pressed: { opacity: 0.7 },
  section: { color: colors.textMuted, fontSize: font.small, fontWeight: '700', textTransform: 'uppercase', marginHorizontal: spacing.lg },
  list: { padding: spacing.lg, gap: spacing.sm },
  empty: { color: colors.textMuted, textAlign: 'center', marginTop: spacing.xl },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rowBody: { flex: 1, gap: spacing.xs },
  rowHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  date: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  players: { color: colors.textMuted, fontSize: font.small },
});
