import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CatalogIndex, type Expansion, type HalfPosition, type Slot } from '@/catalog';
import { CardBack, CardImage } from '@/components/card-image';
import { ExpansionRow, TypeRow } from '@/components/filter-chips';
import { ForestBackground } from '@/components/forest-background';
import { GlassButton } from '@/components/round-buttons';
import { addToSlot, replaceInSlot, setHostCard, useGame, useGameStore } from '@/store';
import { toggle } from '@/ui/glossary';
import {
  pickerColumns,
  pickerExpansions,
  pickerOptions,
  pickerTypes,
  SLOT_LABELS,
  tileName,
  type PickerOption,
} from '@/ui/picker';
import { colors, font, radius, spacing } from '@/ui/theme';

const index = new CatalogIndex();
const POSITIONS: HalfPosition[] = ['tree', 'top', 'bottom', 'left', 'right'];
const NONE = new Set<never>();

type Params = { gameId: string; player: string; host: string; slot: string; index?: string };

/** Card picker. host = "new" with slot = "tree" adds a new gym; otherwise it fills or replaces a slot. */
export default function PickerScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams<Params>();
  const game = useGame(params.gameId);
  const update = useGameStore((s) => s.update);
  const addHost = useGameStore((s) => s.addHost);
  const [query, setQuery] = useState('');
  const [types, setTypes] = useState<ReadonlySet<string>>(NONE);
  const [expansions, setExpansions] = useState<ReadonlySet<Expansion>>(NONE);
  const position = (POSITIONS.includes(params.slot as HalfPosition) ? params.slot : 'tree') as HalfPosition;
  // when replacing a card, that card becomes free again
  const replaced = useMemo(() => {
    if (!game || params.index === undefined || position === 'tree') return undefined;
    const host = game.players.find((p) => p.id === params.player)?.hosts.find((h) => h.id === params.host);
    return host?.slots[position as Slot][Number(params.index)];
  }, [game, params.player, params.host, params.index, position]);
  // every free card of this position: the chips offer only the types and leagues found here
  const all = useMemo(() => (game ? pickerOptions(index, position, '', game, replaced) : []), [game, position, replaced]);
  const typeChoices = useMemo(() => pickerTypes(all), [all]);
  const expansionChoices = useMemo(() => pickerExpansions(all), [all]);
  const options = useMemo(
    () => (game ? pickerOptions(index, position, query, game, replaced, { types, expansions }) : []),
    [game, position, query, replaced, types, expansions],
  );
  const filtered = types.size + expansions.size > 0;
  const clearFilters = () => {
    setTypes(NONE);
    setExpansions(NONE);
  };
  const replacing = params.index !== undefined;
  // a gym is replaced unless it is a new one; a slot card is replaced when the menu said so
  const title =
    position === 'tree'
      ? params.host === 'new'
        ? 'Escolher Ginásio'
        : 'Trocar Ginásio'
      : replacing
        ? 'Trocar carta'
        : 'Escolher carta';
  const subtitle = position === 'tree' ? 'Carta do centro' : `Lado: ${SLOT_LABELS[position]}`;

  const columns = pickerColumns(position, width);
  const gap = spacing.sm;
  const tile = (width - spacing.lg * 2 - gap * (columns - 1)) / columns;
  // the visible half fills the tile width (minus its padding): horizontal halves are half as wide as the card
  const inner = tile - 2 * TILE_PADDING;
  const cardWidth = position === 'left' || position === 'right' ? inner * 2 : inner;

  const page = (children: React.ReactNode) => (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <ForestBackground />
      <View style={styles.dim} pointerEvents="none" />
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <GlassButton icon="arrow-left" label="Voltar" onPress={() => router.back()} />
          <View style={styles.titleBox}>
            <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>
              {title}
            </Text>
            <Text style={styles.subtitle}>{subtitle}</Text>
          </View>
          <GlassButton icon="help-circle-outline" label="Carta de suporte" onPress={() => router.push('/support')} />
        </View>
        {children}
      </SafeAreaView>
    </View>
  );
  if (!game) return page(<Text style={styles.missing}>Contagem não encontrada.</Text>);

  const choose = (cardId: string | null) => {
    const playerId = params.player;
    if (params.host === 'new') {
      const hostId = addHost(game.id, playerId, cardId);
      router.replace({ pathname: '/game/[gameId]/host/[hostId]', params: { gameId: game.id, hostId, player: playerId } });
      return;
    }
    if (position === 'tree') update(game.id, (g) => setHostCard(g, playerId, params.host, cardId));
    else if (params.index !== undefined) {
      update(game.id, (g) => replaceInSlot(g, playerId, params.host, position as Slot, Number(params.index), cardId!));
    } else update(game.id, (g) => addToSlot(g, playerId, params.host, position as Slot, cardId!));
    router.back();
  };

  const renderItem = ({ item }: { item: PickerOption }) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.species.name}, ${item.available} disponíve${item.available === 1 ? 'l' : 'is'}`}
      onPress={() => choose(item.cardId)}
      style={({ pressed }) => [styles.tile, { width: tile }, pressed && styles.pressed]}>
      <CardImage cardId={item.cardId} position={position} cardWidth={cardWidth} />
      <View style={styles.nameRow}>
        <Text style={styles.name} numberOfLines={1}>
          {tileName(item.species.name)}
        </Text>
        {item.available > 1 && (
          <View style={styles.copies}>
            <Text style={styles.copiesText}>×{item.available}</Text>
          </View>
        )}
      </View>
    </Pressable>
  );

  const header = (
    <View style={styles.listHeader}>
      <View style={styles.search}>
        <MaterialCommunityIcons name="magnify" size={22} color={colors.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Buscar por nome, tipo ou código"
          placeholderTextColor={colors.textMuted}
          accessibilityLabel="Buscar carta"
          autoCorrect={false}
          returnKeyType="search"
          style={styles.input}
        />
        {query !== '' && (
          <Pressable accessibilityRole="button" accessibilityLabel="Limpar busca" hitSlop={8} onPress={() => setQuery('')}>
            <MaterialCommunityIcons name="close-circle" size={20} color={colors.textMuted} />
          </Pressable>
        )}
      </View>
      {expansionChoices.length > 0 && (
        <ExpansionRow
          expansions={expansionChoices}
          selected={expansions}
          onToggle={(e) => setExpansions(toggle(expansions, e))}
        />
      )}
      {typeChoices.length > 0 && <TypeRow types={typeChoices} selected={types} onToggle={(t) => setTypes(toggle(types, t))} />}
      {position === 'tree' && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Pokédex (carta virada para baixo)"
          onPress={() => choose(null)}
          style={({ pressed }) => [styles.pokedex, pressed && styles.pressed]}>
          <CardBack cardWidth={40} />
          <View style={styles.pokedexBody}>
            <Text style={styles.pokedexText}>Pokédex</Text>
            <Text style={styles.pokedexHint}>Qualquer carta jogada virada para baixo</Text>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={24} color={colors.primary} />
        </Pressable>
      )}
      <View style={styles.countRow}>
        <Text style={styles.count}>{options.length === 1 ? '1 carta disponível' : `${options.length} cartas disponíveis`}</Text>
        {filtered && (
          <Pressable accessibilityRole="button" accessibilityLabel="Limpar filtros" hitSlop={8} onPress={clearFilters}>
            <Text style={styles.clear}>Limpar filtros</Text>
          </Pressable>
        )}
      </View>
    </View>
  );

  return page(
    <FlatList
      key={columns}
      data={options}
      numColumns={columns}
      keyExtractor={(o) => o.key}
      renderItem={renderItem}
      ListHeaderComponent={header}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      columnWrapperStyle={columns > 1 ? { gap } : undefined}
      contentContainerStyle={styles.list}
      initialNumToRender={12}
      ListEmptyComponent={<Text style={styles.missing}>Nenhuma carta encontrada.</Text>}
    />,
  );
}

const TILE_PADDING = spacing.xs;
const shadow = { textShadowColor: 'rgba(0, 0, 0, 0.8)', textShadowRadius: 6 } as const;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  dim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(8, 20, 12, 0.6)' },
  safe: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  titleBox: { flex: 1 },
  title: { color: colors.text, fontSize: font.title + 2, fontWeight: '800', ...shadow },
  subtitle: { color: colors.textMuted, fontSize: font.small, ...shadow },
  missing: { color: colors.text, textAlign: 'center', margin: spacing.xl, ...shadow },
  listHeader: { gap: spacing.md, marginBottom: spacing.xs },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 48,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.glass,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  input: { flex: 1, color: colors.text, fontSize: font.body, paddingVertical: spacing.sm },
  pokedex: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(240, 176, 64, 0.14)',
    borderWidth: 1,
    borderColor: colors.primary,
  },
  pokedexBody: { flex: 1 },
  pokedexText: { color: colors.text, fontSize: font.body + 1, fontWeight: '800' },
  pokedexHint: { color: colors.textMuted, fontSize: font.small },
  countRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  count: { flex: 1, color: colors.textMuted, fontSize: font.small, fontWeight: '700', ...shadow },
  clear: { color: colors.primary, fontSize: font.small, fontWeight: '800', ...shadow },
  list: { padding: spacing.lg, paddingTop: spacing.md, gap: spacing.sm },
  tile: {
    padding: TILE_PADDING,
    borderRadius: radius.md,
    backgroundColor: colors.glass,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  nameRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, marginTop: spacing.xs },
  copies: {
    paddingHorizontal: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
  copiesText: { color: colors.onPrimary, fontSize: 12, fontWeight: '800' },
  pressed: { opacity: 0.6 },
  name: { flexShrink: 1, color: colors.text, fontSize: font.small, fontWeight: '700', textAlign: 'center' },
});
