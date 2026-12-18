import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CatalogIndex, type HalfPosition, type Slot } from '@/catalog';
import { ActionSheet, type SheetAction } from '@/components/action-sheet';
import { CardBack, CardImage } from '@/components/card-image';
import { ForestBackground } from '@/components/forest-background';
import { GlassButton } from '@/components/round-buttons';
import { placementProblems, SLOTS, type CardScore, type Host } from '@/scoring';
import { removeFromSlot, removeHost, setManualPoints, useGame, useGameStore, useScores } from '@/store';
import { halfCrop } from '@/ui/card-geometry';
import { pluralize } from '@/ui/format';
import { crossLayout } from '@/ui/host-layout';
import { SLOT_LABELS } from '@/ui/picker';
import { MAX_CONTENT_WIDTH } from '@/ui/responsive';
import { colors, font, radius, spacing } from '@/ui/theme';

const index = new CatalogIndex();
/** Height the top bar and a peek at the panel below take, so the whole cross fits on screen. */
const CHROME_HEIGHT = 190;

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
        style={({ pressed }) => [styles.empty, { width: crop.width, height: crop.height }, pressed && styles.pressed]}>
        <View style={styles.plus}>
          <MaterialCommunityIcons name="plus" size={22} color={colors.onPrimary} />
        </View>
      </Pressable>
    );
  }
  const top = cards.length - 1;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${SLOT_LABELS[slot]}: ${cards.map((c) => index.half(c, slot).species.name).join(', ')}`}
      onPress={() => onCard(top)}
      style={({ pressed }) => pressed && styles.pressed}>
      <CardImage cardId={cards[top]} position={slot} cardWidth={cardWidth} />
      {cards.length > 1 && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>×{cards.length}</Text>
        </View>
      )}
    </Pressable>
  );
}

interface Menu {
  title: string;
  subtitle?: string;
  actions: SheetAction[];
}

export default function HostEditorScreen() {
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const { gameId, hostId, player: playerId } = useLocalSearchParams<{ gameId: string; hostId: string; player: string }>();
  const game = useGame(gameId);
  const update = useGameStore((s) => s.update);
  const scores = useScores(game);
  const [menu, setMenu] = useState<Menu | null>(null);
  const player = game?.players.find((p) => p.id === playerId);
  const host = player?.hosts.find((h) => h.id === hostId);

  const page = (title: string, actions: React.ReactNode, children: React.ReactNode) => (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <ForestBackground />
      <View style={styles.dim} pointerEvents="none" />
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <GlassButton icon="arrow-left" label="Voltar" onPress={() => router.back()} />
          <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>
            {title}
          </Text>
          {actions}
        </View>
        {children}
      </SafeAreaView>
    </View>
  );

  if (!game || !player || !host) {
    return page('Ginásio', null, <Text style={styles.missing}>Ginásio não encontrado.</Text>);
  }

  const score = scores.find((s) => s.playerId === player.id);
  const cardScores = (score?.cards ?? []).filter((c) => c.instanceId.startsWith(`${host.id}:`));
  const manual = cardScores.filter((c) => index.species(c.speciesKey).scoring?.type === 'manual');
  const problems = placementProblems({ ...player, hosts: [host] }, index);
  const gymName = host.cardId ? index.half(host.cardId, 'tree').species.name : 'Pokédex';
  const placed = SLOTS.reduce((n, s) => n + host.slots[s].length, 0);
  const contentWidth = Math.min(width, MAX_CONTENT_WIDTH + 2 * spacing.lg) - spacing.lg * 2;
  const { cardWidth, gap } = crossLayout(Math.min(contentWidth, 520), height - CHROME_HEIGHT);

  const pick = (slot: HalfPosition, i?: number) =>
    router.push({
      pathname: '/game/[gameId]/pick',
      params: { gameId: game.id, player: player.id, host: host.id, slot, ...(i !== undefined && { index: String(i) }) },
    });
  const cardMenu = (slot: Slot, i: number) =>
    setMenu({
      title: index.half(host.slots[slot][i], slot).species.name,
      subtitle: `${SLOT_LABELS[slot]} de ${gymName}`,
      actions: [
        { label: 'Trocar', icon: 'swap-horizontal', onPress: () => pick(slot, i) },
        { label: 'Empilhar outra', icon: 'layers-plus', onPress: () => pick(slot) },
        {
          label: 'Remover',
          icon: 'trash-can-outline',
          destructive: true,
          onPress: () => update(game.id, (g) => removeFromSlot(g, player.id, host.id, slot, i)),
        },
      ],
    });
  const gymMenu = () =>
    setMenu({
      title: gymName,
      subtitle: pluralize(placed, 'carta encaixada', 'cartas encaixadas'),
      actions: [{ label: 'Trocar Ginásio', icon: 'swap-horizontal', onPress: () => pick('tree') }],
    });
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
  const slotProps = (slot: Slot) => ({
    host,
    slot,
    cardWidth,
    onAdd: () => pick(slot),
    onCard: (i: number) => cardMenu(slot, i),
  });

  return page(
    player.name,
    <>
      <GlassButton icon="help-circle-outline" label="Carta de suporte" onPress={() => router.push('/support')} />
      <GlassButton icon="trash-can-outline" label="Remover Ginásio" onPress={deleteHost} />
    </>,
    <>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={[styles.cross, { gap }]}>
          <SlotView {...slotProps('top')} />
          <View style={[styles.middle, { gap }]}>
            <SlotView {...slotProps('left')} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Opções do Ginásio ${gymName}`}
              onPress={gymMenu}
              style={({ pressed }) => [styles.gym, pressed && styles.pressed]}>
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

        <View style={styles.panel}>
          <View style={styles.panelHeader}>
            <Text style={styles.panelTitle} numberOfLines={1}>
              {gymName}
            </Text>
            <Text style={styles.count}>{pluralize(placed, 'carta', 'cartas')}</Text>
          </View>
          {placed === 0 && <Text style={styles.hint}>Toque no + de um lado para encaixar uma carta.</Text>}
          {SLOTS.filter((s) => host.slots[s].length > 0).map((s) => (
            <View key={s} style={styles.slotRow}>
              <Text style={styles.slotLabel}>{SLOT_LABELS[s]}</Text>
              <Text style={styles.slotCards}>{host.slots[s].map((c) => index.half(c, s).species.name).join(', ')}</Text>
            </View>
          ))}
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
          <ManualPoints
            key={c.instanceId}
            card={c}
            value={game.manualPoints?.[c.instanceId]}
            onChange={(v) => update(game.id, (g) => setManualPoints(g, c.instanceId, v))}
          />
        ))}
      </ScrollView>
      <ActionSheet
        title={menu?.title ?? null}
        subtitle={menu?.subtitle}
        actions={menu?.actions ?? []}
        onClose={() => setMenu(null)}
      />
    </>,
  );
}

/** Cards whose points the players work out themselves (Mewtwo...): typed in. */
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

const shadow = { textShadowColor: 'rgba(0, 0, 0, 0.8)', textShadowRadius: 6 } as const;
const panel = {
  alignSelf: 'stretch',
  borderRadius: radius.lg,
  backgroundColor: colors.glass,
  borderWidth: 1,
  borderColor: colors.glassBorder,
} as const;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  dim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(8, 20, 12, 0.6)' },
  safe: { flex: 1 },
  header: {
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH + 2 * spacing.lg,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  title: { flex: 1, color: colors.text, fontSize: font.title + 2, fontWeight: '800', marginLeft: spacing.xs, ...shadow },
  content: {
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH + 2 * spacing.lg,
    alignSelf: 'center',
    alignItems: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
  missing: { color: colors.text, textAlign: 'center', margin: spacing.xl, ...shadow },
  cross: { alignItems: 'center' },
  middle: { flexDirection: 'row', alignItems: 'center' },
  gym: {
    borderRadius: radius.sm,
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  empty: {
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.primary,
    backgroundColor: 'rgba(14, 30, 20, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  plus: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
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
  panel: { ...panel, padding: spacing.lg, gap: spacing.sm },
  panelHeader: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: spacing.md },
  panelTitle: { flex: 1, color: colors.text, fontSize: font.title, fontWeight: '800', fontStyle: 'italic' },
  count: { color: colors.primary, fontSize: font.body, fontWeight: '800' },
  hint: { color: colors.textMuted, fontSize: font.small },
  slotRow: { flexDirection: 'row', gap: spacing.md },
  slotLabel: {
    width: 76,
    paddingTop: 2,
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  slotCards: { flex: 1, color: colors.text, fontSize: font.body, fontWeight: '600' },
  problem: {
    ...panel,
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
    padding: spacing.md,
    borderColor: colors.warning,
  },
  problemText: { color: colors.warning, flex: 1 },
  manual: { ...panel, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: spacing.md },
  manualLabel: { color: colors.text, flex: 1 },
  manualInput: {
    color: colors.text,
    fontSize: font.title,
    minWidth: 60,
    textAlign: 'right',
    borderBottomWidth: 2,
    borderBottomColor: colors.primary,
  },
  pressed: { opacity: 0.7 },
});
