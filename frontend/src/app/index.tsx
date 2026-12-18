import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Stack, useRouter } from 'expo-router';
import { Alert, FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ForestBackground } from '@/components/forest-background';
import { HistoryPill } from '@/components/history-pill';
import { GlassButton, MossButton } from '@/components/round-buttons';
import { sortedGames, useGameStore, type SavedGame } from '@/store';
import { formatDateTime } from '@/ui/format';
import { MAX_CONTENT_WIDTH } from '@/ui/responsive';
import { colors, font, spacing } from '@/ui/theme';

export default function HomeScreen() {
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const games = useGameStore((s) => s.games);
  const deleteGame = useGameStore((s) => s.deleteGame);
  const list = sortedGames(games);
  const last = list[0];
  const circle = Math.min(width * 0.52, height * 0.26, 280);

  const open = (game: SavedGame) => router.push({ pathname: '/game/[gameId]', params: { gameId: game.id } });
  const confirmDelete = (game: SavedGame) =>
    Alert.alert('Apagar contagem?', `A contagem de ${formatDateTime(game.createdAt)} será apagada.`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Apagar', style: 'destructive', onPress: () => deleteGame(game.id) },
    ]);

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <ForestBackground />
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.topBar}>
          <GlassButton icon="book-open-page-variant-outline" label="Glossário de cartas" onPress={() => router.push('/glossary')} />
        </View>

        <View style={styles.hero}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Nova contagem"
            onPress={() => router.push('/new')}
            style={({ pressed }) => [
              styles.circle,
              { width: circle, height: circle, borderRadius: circle / 2 },
              pressed && styles.pressed,
            ]}>
            <MaterialCommunityIcons name="scan-helper" size={circle * 0.5} color={colors.textMuted} />
            <MaterialCommunityIcons name="plus" size={circle * 0.3} color={colors.textMuted} style={styles.plus} />
          </Pressable>
          <Text style={styles.heroText}>Nova contagem</Text>
        </View>

        <FlatList
          data={list}
          keyExtractor={(g) => g.id}
          style={styles.history}
          contentContainerStyle={styles.historyContent}
          ListEmptyComponent={<Text style={styles.empty}>Nenhuma contagem salva ainda.</Text>}
          renderItem={({ item }) => (
            <HistoryPill game={item} onOpen={() => open(item)} onDelete={() => confirmDelete(item)} />
          )}
        />

        <View style={styles.bottomBar}>
          <MossButton
            icon="restore"
            label="Voltar à última contagem"
            disabled={!last}
            onPress={() => last && open(last)}
          />
          <MossButton icon="copyright" label="Sobre" onPress={() => router.push('/about')} />
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  safe: { flex: 1 },
  topBar: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  hero: { alignItems: 'center', gap: spacing.md, paddingTop: spacing.lg, paddingBottom: spacing.xl },
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.glass,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 10,
  },
  plus: { position: 'absolute' },
  pressed: { opacity: 0.75, transform: [{ scale: 0.97 }] },
  heroText: {
    color: colors.text,
    fontSize: font.title,
    fontWeight: '700',
    textShadowColor: 'rgba(0,0,0,0.7)',
    textShadowRadius: 6,
  },
  history: { flex: 1 },
  historyContent: {
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
    paddingBottom: spacing.md,
  },
  empty: {
    color: colors.text,
    textAlign: 'center',
    marginTop: spacing.lg,
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowRadius: 6,
  },
  bottomBar: { flexDirection: 'row', justifyContent: 'center', gap: spacing.xxl, paddingVertical: spacing.md },
});
