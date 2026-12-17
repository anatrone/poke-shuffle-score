import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';

import { CatalogIndex, type HalfPosition, type Slot } from '@/catalog';
import { IconButton } from '@/components/buttons';
import { CardBack, CardImage } from '@/components/card-image';
import { placementProblems, type CardScore, type Host } from '@/scoring';
import { removeFromSlot, removeHost, setManualPoints, useGame, useGameStore, useScores } from '@/store';
import { halfCrop } from '@/ui/card-geometry';
import { hostPoints } from '@/ui/field-summary';
import { crossLayout } from '@/ui/host-layout';
import { SLOT_LABELS } from '@/ui/picker';
import { colors, font, radius, spacing } from '@/ui/theme';

const index = new CatalogIndex();

interface SlotProps {
  host: Host;
  slot: Slot;
  cardWidth: number;
  onAdd: () => void;
  onCard: (i: number) => void;
}

/** One edge of the gym: its stack of cards (last played on top) or a "+" when empty. */
function SlotView({ host, slot, cardWidth, onAdd, onCard }: SlotProps) {
  const crop = halfCrop(slot, cardWidth);
  const cards = host.slots[slot];
  if (cards.length === 0) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Adicionar carta em ${SLOT_LABELS[slot]}`}
        onPress={onAdd}
        style={[styles.empty, { width: crop.width, height: crop.height }]}>
        <MaterialCommunityIcons name="plus" size={32} color={colors.textMuted} />
      </Pressable>
    );
  }
  const top = cards.length - 1;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${SLOT_LABELS[slot]}: ${cards.map((c) => index.half(c, slot).species.name).join(', ')}`}
      onPress={() => onCard(top)}>
      <CardImage cardId={cards[top]} position={slot} cardWidth={cardWidth} />
      {cards.length > 1 && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>×{cards.length}</Text>
        </View>
      )}
    </Pressable>
  );
}

export default function HostEditorScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { gameId, hostId, player: playerId } = useLocalSearchParams<{ gameId: string; hostId: string; player: string }>();
  const game = useGame(gameId);
  const update = useGameStore((s) => s.update);
  const scores = useScores(game);
  const player = game?.players.find((p) => p.id === playerId);
  const host = player?.hosts.find((h) => h.id === hostId);
  if (!game || !player || !host) return <Text style={styles.missing}>Ginásio não encontrado.</Text>;

  const score = scores.find((s) => s.playerId === player.id);
  const cardScores = (score?.cards ?? []).filter((c) => c.instanceId === host.id || c.instanceId.startsWith(`${host.id}:`));
  const problems = placementProblems({ ...player, hosts: [host] }, index);
  const { cardWidth, gap } = crossLayout(Math.min(width, 520) - spacing.lg * 2);

  const pick = (slot: HalfPosition, i?: number) =>
    router.push({
      pathname: '/game/[gameId]/pick',
      params: { gameId: game.id, player: player.id, host: host.id, slot, ...(i !== undefined && { index: String(i) }) },
    });
  const cardMenu = (slot: Slot, i: number) => {
    const name = index.half(host.slots[slot][i], slot).species.name;
    Alert.alert(name, SLOT_LABELS[slot], [
      { text: 'Trocar', onPress: () => pick(slot, i) },
      { text: 'Empilhar outra', onPress: () => pick(slot) },
      { text: 'Remover', style: 'destructive', onPress: () => update(game.id, (g) => removeFromSlot(g, player.id, host.id, slot, i)) },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  };
  const deleteHost = () =>
    Alert.alert('Remover este Ginásio?', 'As cartas encaixadas nele também saem do campo.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Remover',
        style: 'destructive',
        onPress: () => {
          router.back();
          update(game.id, (g) => removeHost(g, player.id, host.id));
        },
      },
    ]);
  const slotProps = (slot: Slot) => ({ host, slot, cardWidth, onAdd: () => pick(slot), onCard: (i: number) => cardMenu(slot, i) });
  const manual = cardScores.filter((c) => index.species(c.speciesKey).scoring?.type === 'manual');

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Stack.Screen
        options={{
          title: `${player.name} · ${hostPoints(score, host.id)} pts`,
          headerRight: () => (
            <View style={styles.headerActions}>
              <IconButton icon="help-circle-outline" label="Carta de suporte" onPress={() => router.push('/support')} />
              <IconButton icon="trash-can-outline" label="Remover Ginásio" onPress={deleteHost} />
            </View>
          ),
        }}
      />
      <View style={[styles.cross, { gap }]}>
        <SlotView {...slotProps('top')} />
        <View style={[styles.middle, { gap }]}>
          <SlotView {...slotProps('left')} />
          <Pressable accessibilityRole="button" accessibilityLabel="Trocar Ginásio" onPress={() => pick('tree')}>
            {host.cardId ? (
              <CardImage cardId={host.cardId} position="tree" cardWidth={cardWidth} />
            ) : (
              <CardBack cardWidth={cardWidth} />
            )}
          </Pressable>
          <SlotView {...slotProps('right')} />
        </View>
        <SlotView {...slotProps('bottom')} />
      </View>

      {problems.map((p, i) => (
        <View key={i} style={styles.problem}>
          <MaterialCommunityIcons name="alert" size={18} color={colors.warning} />
          <Text style={styles.problemText}>
            {p.slot ? `${SLOT_LABELS[p.slot]}: ` : ''}
            {p.message.replace('cannot be stacked here', 'não pode ser empilhado aqui')}
          </Text>
        </View>
      ))}

      {manual.map((c) => (
        <ManualPoints key={c.instanceId} card={c} value={game.manualPoints?.[c.instanceId]} onChange={(v) => update(game.id, (g) => setManualPoints(g, c.instanceId, v))} />
      ))}

      <Text style={styles.section}>Pontos</Text>
      {cardScores.map((c) => (
        <View key={c.instanceId} style={styles.scoreRow}>
          <Text style={styles.scoreName}>{c.name}</Text>
          <Text style={styles.scorePoints}>{c.points}</Text>
        </View>
      ))}
      {cardScores.length === 0 && <Text style={styles.hint}>Uma Pokédex não pontua sozinha.</Text>}
    </ScrollView>
  );
}

function ManualPoints({ card, value, onChange }: { card: CardScore; value?: number; onChange: (v: number | null) => void }) {
  return (
    <View style={styles.manual}>
      <Text style={styles.manualLabel}>Pontos de {card.name} (digitados)</Text>
      <TextInput
        keyboardType="number-pad"
        accessibilityLabel={`Pontos de ${card.name}`}
        value={value === undefined ? '' : String(value)}
        onChangeText={(t) => onChange(t === '' ? null : Number.parseInt(t, 10) || 0)}
        placeholder="0"
        placeholderTextColor={colors.textMuted}
        style={styles.manualInput}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.sm },
  missing: { color: colors.textMuted, textAlign: 'center', margin: spacing.xl },
  headerActions: { flexDirection: 'row' },
  cross: { alignItems: 'center' },
  middle: { flexDirection: 'row', alignItems: 'center' },
  empty: {
    borderRadius: radius.sm,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: spacing.xs,
    left: spacing.xs,
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
  },
  badgeText: { color: colors.onPrimary, fontWeight: '800', fontSize: font.small },
  problem: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center', padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.surface },
  problemText: { color: colors.warning, flex: 1 },
  section: { color: colors.textMuted, fontSize: font.small, fontWeight: '700', textTransform: 'uppercase', marginTop: spacing.lg },
  scoreRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: spacing.xs },
  scoreName: { color: colors.text, fontSize: font.body },
  scorePoints: { color: colors.primary, fontSize: font.body, fontWeight: '800' },
  hint: { color: colors.textMuted },
  manual: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surface },
  manualLabel: { color: colors.text, flex: 1 },
  manualInput: { color: colors.text, fontSize: font.title, minWidth: 60, textAlign: 'right', borderBottomWidth: 2, borderBottomColor: colors.primary },
});
