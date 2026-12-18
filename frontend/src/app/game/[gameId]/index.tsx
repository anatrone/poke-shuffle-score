import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CatalogIndex } from '@/catalog';
import { Button, IconButton } from '@/components/buttons';
import { CardBack, CardImage } from '@/components/card-image';
import { NameModal } from '@/components/name-modal';
import { PlayerChips } from '@/components/player-chips';
import { Stepper } from '@/components/stepper';
import { placementProblems, SLOTS, type Host } from '@/scoring';
import { addPlayer, removePlayer, renamePlayer, setPokecentro, useGame, useGameStore, useScores } from '@/store';
import { hostPoints, pokecentroOptions } from '@/ui/field-summary';
import { pluralize } from '@/ui/format';
import { colors, font, radius, spacing } from '@/ui/theme';

const index = new CatalogIndex();
const TILE_CARD_WIDTH = 96;

function HostTile({ host, points, warning, onPress }: { host: Host; points: number; warning: boolean; onPress: () => void }) {
  const pokemon = SLOTS.reduce((n, s) => n + host.slots[s].length, 0);
  const name = host.cardId ? index.half(host.cardId, 'tree').species.name : 'Pokédex';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${points} pontos`}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, pressed && styles.pressed]}>
      {host.cardId ? (
        <CardImage cardId={host.cardId} position="tree" cardWidth={TILE_CARD_WIDTH} />
      ) : (
        <CardBack cardWidth={TILE_CARD_WIDTH} />
      )}
      <Text style={styles.tileName} numberOfLines={1}>
        {name.replace('Ginásio de ', '')}
      </Text>
      <Text style={styles.tileInfo}>
        {points} pts · {pluralize(pokemon, 'carta', 'cartas')}
      </Text>
      {warning && <MaterialCommunityIcons name="alert" size={18} color={colors.warning} style={styles.warning} />}
    </Pressable>
  );
}

export default function FieldScreen() {
  const router = useRouter();
  const { gameId } = useLocalSearchParams<{ gameId: string }>();
  const game = useGame(gameId);
  const update = useGameStore((s) => s.update);
  const scores = useScores(game);
  const [selected, setSelected] = useState<string>();
  const [naming, setNaming] = useState<'add' | 'rename' | null>(null);
  const [choosingPokecentro, setChoosingPokecentro] = useState(false);
  const centers = useMemo(() => pokecentroOptions(index, game?.expansions), [game?.expansions]);

  if (!game) return <Text style={styles.missing}>Contagem não encontrada.</Text>;
  const player = game.players.find((p) => p.id === selected) ?? game.players[0];
  const score = scores.find((s) => s.playerId === player?.id);
  const center = player && (centers.find((c) => c.cardId === player.pokecentro.cardId) ?? centers[0]);

  const openHost = (hostId: string) =>
    router.push({ pathname: '/game/[gameId]/host/[hostId]', params: { gameId: game.id, hostId, player: player!.id } });
  const addHost = () =>
    router.push({ pathname: '/game/[gameId]/pick', params: { gameId: game.id, player: player!.id, host: 'new', slot: 'tree' } });
  const playerMenu = (playerId: string) => {
    const p = game.players.find((x) => x.id === playerId)!;
    setSelected(playerId);
    Alert.alert(p.name, undefined, [
      { text: 'Renomear', onPress: () => setNaming('rename') },
      {
        text: 'Remover',
        style: 'destructive',
        onPress: () => update(game.id, (g) => removePlayer(g, playerId)),
      },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  };

  return (
    <SafeAreaView edges={['bottom']} style={styles.screen}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <View style={styles.headerActions}>
              <IconButton icon="help-circle-outline" label="Carta de suporte" onPress={() => router.push('/support')} />
              <IconButton
                icon="trophy-outline"
                label="Resultado"
                onPress={() => router.push({ pathname: '/game/[gameId]/results', params: { gameId: game.id } })}
              />
            </View>
          ),
        }}
      />
      <View style={styles.chipsRow}>
        <View style={styles.chips}>
          <PlayerChips players={game.players} scores={scores} selectedId={player?.id} onSelect={setSelected} />
        </View>
        <IconButton icon="account-plus" label="Adicionar jogador" onPress={() => setNaming('add')} color={colors.primary} />
      </View>
      {player ? (
        <>
          <View style={styles.playerHeader}>
            <Pressable accessibilityRole="button" accessibilityLabel={`Opções de ${player.name}`} onPress={() => playerMenu(player.id)}>
              <Text style={styles.playerName}>
                {player.name} <MaterialCommunityIcons name="pencil" size={16} color={colors.textMuted} />
              </Text>
            </Pressable>
            <Text style={styles.total}>{score?.total ?? 0} pts</Text>
          </View>
          <ScrollView contentContainerStyle={styles.grid}>
            {player.hosts.map((h) => {
              const solo = { ...player, hosts: [h] };
              return (
                <HostTile
                  key={h.id}
                  host={h}
                  points={hostPoints(score, h.id)}
                  warning={placementProblems(solo, index).length > 0}
                  onPress={() => openHost(h.id)}
                />
              );
            })}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Adicionar Ginásio"
              onPress={addHost}
              style={({ pressed }) => [styles.tile, styles.addTile, pressed && styles.pressed]}>
              <MaterialCommunityIcons name="plus" size={40} color={colors.primary} />
              <Text style={styles.tileName}>Ginásio</Text>
            </Pressable>
          </ScrollView>
          <Button
            label="Escanear Ginásio"
            icon="line-scan"
            onPress={() => router.push({ pathname: '/game/[gameId]/scan', params: { gameId: game.id, player: player.id } })}
            style={styles.scan}
          />
          <View style={styles.bar}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Pokécentro: ${center!.label}`}
              onPress={() => setChoosingPokecentro(true)}
              style={styles.center}>
              <MaterialCommunityIcons name="hospital-building" size={22} color={colors.danger} />
              <Text style={styles.centerName} numberOfLines={1}>
                {center!.label}
              </Text>
              <Text style={styles.centerPoints}>{score?.pokecentro ?? 0} pts</Text>
            </Pressable>
            <Stepper
              label="no Pokécentro"
              value={player.pokecentro.cards}
              onChange={(cards) => update(game.id, (g) => setPokecentro(g, player.id, { cards }))}
            />
          </View>
        </>
      ) : (
        <Text style={styles.missing}>Adicione um jogador para começar.</Text>
      )}
      <NameModal
        visible={naming !== null}
        title={naming === 'rename' ? 'Renomear jogador' : 'Nome do jogador'}
        initial={naming === 'rename' ? player?.name : ''}
        onCancel={() => setNaming(null)}
        onSave={(name) => {
          if (naming === 'rename' && player) update(game.id, (g) => renamePlayer(g, player.id, name));
          else update(game.id, (g) => addPlayer(g, name));
          setNaming(null);
        }}
      />
      <Modal visible={choosingPokecentro} transparent animationType="fade" onRequestClose={() => setChoosingPokecentro(false)}>
        <Pressable style={styles.backdrop} onPress={() => setChoosingPokecentro(false)}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Pokécentro</Text>
            {centers.map((c) => (
              <Pressable
                key={c.cardId}
                accessibilityRole="button"
                accessibilityLabel={c.label}
                onPress={() => {
                  update(game.id, (g) => setPokecentro(g, player!.id, { cardId: c.cardId }));
                  setChoosingPokecentro(false);
                }}
                style={[styles.option, c.cardId === center?.cardId && styles.optionSelected]}>
                <Text style={styles.optionLabel}>{c.label}</Text>
                <Text style={styles.optionRule}>{c.rule}</Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  missing: { color: colors.textMuted, textAlign: 'center', margin: spacing.xl },
  headerActions: { flexDirection: 'row' },
  chipsRow: { flexDirection: 'row', alignItems: 'center', paddingRight: spacing.sm },
  chips: { flex: 1 },
  playerHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingHorizontal: spacing.lg },
  playerName: { color: colors.text, fontSize: font.title, fontWeight: '800' },
  total: { color: colors.primary, fontSize: font.title, fontWeight: '800' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, padding: spacing.lg },
  tile: {
    width: TILE_CARD_WIDTH + spacing.md * 2,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    gap: spacing.xs,
  },
  addTile: { justifyContent: 'center', borderStyle: 'dashed', minHeight: 200 },
  pressed: { opacity: 0.7 },
  tileName: { color: colors.text, fontSize: font.small, fontWeight: '700' },
  tileInfo: { color: colors.textMuted, fontSize: font.small },
  warning: { position: 'absolute', top: spacing.xs, right: spacing.xs },
  scan: { marginHorizontal: spacing.lg, marginBottom: spacing.md },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  center: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flex: 1 },
  centerName: { color: colors.text, fontSize: font.body, fontWeight: '600', flexShrink: 1 },
  centerPoints: { color: colors.primary, fontSize: font.body, fontWeight: '800' },
  backdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.surface, padding: spacing.lg, gap: spacing.sm, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
  sheetTitle: { color: colors.text, fontSize: font.title, fontWeight: '800' },
  option: { padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surfaceAlt },
  optionSelected: { borderWidth: 2, borderColor: colors.primary },
  optionLabel: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  optionRule: { color: colors.textMuted, fontSize: font.small },
});
