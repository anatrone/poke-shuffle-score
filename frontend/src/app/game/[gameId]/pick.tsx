import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';

import { CatalogIndex, type HalfPosition, type Slot } from '@/catalog';
import { IconButton } from '@/components/buttons';
import { CardBack, CardImage } from '@/components/card-image';
import { addToSlot, replaceInSlot, setHostCard, useGame, useGameStore } from '@/store';
import { pickerOptions, SLOT_LABELS, type PickerOption } from '@/ui/picker';
import { colors, font, radius, spacing } from '@/ui/theme';

const index = new CatalogIndex();
const POSITIONS: HalfPosition[] = ['tree', 'top', 'bottom', 'left', 'right'];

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
  const position = (POSITIONS.includes(params.slot as HalfPosition) ? params.slot : 'tree') as HalfPosition;
  // when replacing a card, that card becomes free again
  const replaced = useMemo(() => {
    if (!game || params.index === undefined || position === 'tree') return undefined;
    const host = game.players.find((p) => p.id === params.player)?.hosts.find((h) => h.id === params.host);
    return host?.slots[position as Slot][Number(params.index)];
  }, [game, params.player, params.host, params.index, position]);
  const options = useMemo(
    () => (game ? pickerOptions(index, position, query, game, replaced) : []),
    [game, position, query, replaced],
  );
  if (!game) return <Text style={styles.missing}>Contagem não encontrada.</Text>;

  const columns = position === 'left' || position === 'right' ? 4 : position === 'tree' ? 3 : 2;
  const gap = spacing.sm;
  const tile = (width - spacing.lg * 2 - gap * (columns - 1)) / columns;
  // the visible half fills the tile width: horizontal halves are half as wide as the card
  const cardWidth = position === 'left' || position === 'right' ? tile * 2 : tile;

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
      style={({ pressed }) => [{ width: tile }, pressed && styles.pressed]}>
      <CardImage cardId={item.cardId} position={position} cardWidth={cardWidth} />
      <Text style={styles.name} numberOfLines={1}>
        {item.species.name.replace('Ginásio de ', '')}
      </Text>
    </Pressable>
  );

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          title: params.index !== undefined ? `Trocar · ${SLOT_LABELS[position]}` : `Escolher · ${SLOT_LABELS[position]}`,
          headerRight: () => <IconButton icon="help-circle-outline" label="Carta de suporte" onPress={() => router.push('/support')} />,
        }}
      />
      <View style={styles.search}>
        <MaterialCommunityIcons name="magnify" size={22} color={colors.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Buscar por nome, tipo ou código"
          placeholderTextColor={colors.textMuted}
          accessibilityLabel="Buscar carta"
          autoCorrect={false}
          style={styles.input}
        />
      </View>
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
        </Pressable>
      )}
      <FlatList
        key={columns}
        data={options}
        numColumns={columns}
        keyExtractor={(o) => o.key}
        renderItem={renderItem}
        columnWrapperStyle={columns > 1 ? { gap } : undefined}
        contentContainerStyle={styles.list}
        initialNumToRender={12}
        ListEmptyComponent={<Text style={styles.missing}>Nenhuma carta encontrada.</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  missing: { color: colors.textMuted, textAlign: 'center', margin: spacing.xl },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    margin: spacing.lg,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  input: { flex: 1, color: colors.text, fontSize: font.body, paddingVertical: spacing.md },
  pokedex: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginHorizontal: spacing.lg,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
  },
  pokedexBody: { flex: 1 },
  pokedexText: { color: colors.text, fontWeight: '700' },
  pokedexHint: { color: colors.textMuted, fontSize: font.small },
  list: { padding: spacing.lg, gap: spacing.sm },
  pressed: { opacity: 0.6 },
  name: { color: colors.text, fontSize: font.small, fontWeight: '600', marginTop: spacing.xs },
});
