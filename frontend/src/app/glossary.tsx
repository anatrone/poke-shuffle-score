import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CatalogIndex, EXPANSIONS, type Expansion } from '@/catalog';
import { CardImage } from '@/components/card-image';
import { CardKindIcon } from '@/components/card-kind-icon';
import { ExpansionRow, FilterToggle, filterStyles, TypeRow } from '@/components/filter-chips';
import { ForestBackground } from '@/components/forest-background';
import { GlassButton } from '@/components/round-buttons';
import {
  copiesIn,
  countLabel,
  filterGlossary,
  glossaryEntries,
  KIND_LABELS,
  KIND_SHORT_LABELS,
  toggle,
  typesIn,
  type CardKindFilter,
} from '@/ui/glossary';
import { cellWidth, gridColumns, MAX_CONTENT_WIDTH } from '@/ui/responsive';
import { colors, font, radius, spacing } from '@/ui/theme';

const index = new CatalogIndex();
const ENTRIES = glossaryEntries(index);
const TYPES = typesIn(ENTRIES);
const KINDS = Object.keys(KIND_LABELS) as CardKindFilter[];
const NONE = new Set<never>();

export default function GlossaryScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [query, setQuery] = useState('');
  const [expansions, setExpansions] = useState<ReadonlySet<Expansion>>(NONE);
  const [kinds, setKinds] = useState<ReadonlySet<CardKindFilter>>(NONE);
  const [types, setTypes] = useState<ReadonlySet<string>>(NONE);
  const shown = useMemo(() => filterGlossary(ENTRIES, { expansions, kinds, types, query }), [expansions, kinds, types, query]);
  const filtered = query.trim() !== '' || expansions.size + kinds.size + types.size > 0;
  const columns = gridColumns(width);
  const cardWidth = cellWidth(width, columns, spacing.lg, spacing.sm);

  const clear = () => {
    setQuery('');
    setExpansions(NONE);
    setKinds(NONE);
    setTypes(NONE);
  };

  const filters = (
    <View style={styles.panel}>
      <View style={styles.search}>
        <MaterialCommunityIcons name="magnify" size={22} color={colors.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Buscar por nome"
          placeholderTextColor={colors.textMuted}
          accessibilityLabel="Buscar carta"
          returnKeyType="search"
          style={styles.searchInput}
        />
        {query !== '' && (
          <Pressable accessibilityRole="button" accessibilityLabel="Limpar busca" hitSlop={8} onPress={() => setQuery('')}>
            <MaterialCommunityIcons name="close-circle" size={20} color={colors.textMuted} />
          </Pressable>
        )}
      </View>

      <View style={styles.kinds}>
        {KINDS.map((k) => {
          const on = kinds.has(k);
          return (
            <FilterToggle key={k} label={KIND_LABELS[k]} on={on} onPress={() => setKinds(toggle(kinds, k))} style={styles.kind}>
              <CardKindIcon kind={k} color={on ? colors.onPrimary : colors.accent} />
              <Text
                style={[styles.kindText, on && filterStyles.textOn]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}>
                {KIND_SHORT_LABELS[k]}
              </Text>
            </FilterToggle>
          );
        })}
      </View>

      <ExpansionRow expansions={EXPANSIONS} selected={expansions} onToggle={(e) => setExpansions(toggle(expansions, e))} />
      <TypeRow types={TYPES} selected={types} onToggle={(t) => setTypes(toggle(types, t))} />

      <View style={styles.countRow}>
        <MaterialCommunityIcons name="cards-outline" size={18} color={colors.primary} />
        <Text style={styles.count}>{countLabel(shown.length, copiesIn(shown))}</Text>
        {filtered && (
          <Pressable accessibilityRole="button" accessibilityLabel="Limpar filtros" hitSlop={8} onPress={clear}>
            <Text style={styles.clear}>Limpar filtros</Text>
          </Pressable>
        )}
      </View>
    </View>
  );

  return (
    <View style={styles.screen}>
      <ForestBackground />
      <View style={styles.dim} pointerEvents="none" />
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.header}>
          <GlassButton icon="arrow-left" label="Voltar" onPress={() => router.back()} />
          <MaterialCommunityIcons name="book-open-variant" size={28} color={colors.accent} />
          <Text style={styles.title} accessibilityRole="header">
            Glossário
          </Text>
        </View>
        <FlatList
          data={shown}
          keyExtractor={(e) => e.id}
          key={columns}
          numColumns={columns}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          ListHeaderComponent={filters}
          contentContainerStyle={styles.grid}
          columnWrapperStyle={styles.gridRow}
          initialNumToRender={12}
          ListEmptyComponent={<Text style={styles.empty}>Nenhuma carta com esses filtros.</Text>}
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${item.names.join(' e ')} (${item.id})`}
              onPress={() => router.push({ pathname: '/card/[cardId]', params: { cardId: item.id } })}
              style={({ pressed }) => pressed && styles.pressed}>
              <CardImage cardId={item.id} position="tree" cardWidth={cardWidth} />
              {item.copies.length > 1 && (
                <View style={styles.copies}>
                  <Text style={styles.copiesText}>×{item.copies.length}</Text>
                </View>
              )}
            </Pressable>
          )}
        />
      </SafeAreaView>
    </View>
  );
}

const shadow = { textShadowColor: 'rgba(0, 0, 0, 0.8)', textShadowRadius: 6 } as const;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  dim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(8, 20, 12, 0.6)' },
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  title: { flex: 1, color: colors.text, fontSize: font.hero, fontWeight: '800', ...shadow },
  panel: {
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
    marginBottom: spacing.md,
    padding: spacing.md,
    gap: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.glass,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 46,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(8, 20, 12, 0.6)',
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  searchInput: { flex: 1, color: colors.text, fontSize: font.body, paddingVertical: spacing.sm },
  kinds: { flexDirection: 'row', gap: spacing.sm },
  kind: { flex: 1, flexDirection: 'column', gap: 6, paddingVertical: spacing.sm, paddingHorizontal: 4, borderRadius: radius.md },
  kindText: { color: colors.textMuted, fontSize: 12, fontWeight: '700' },
  countRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  count: { flex: 1, color: colors.text, fontSize: font.small, fontWeight: '700' },
  clear: { color: colors.primary, fontSize: font.small, fontWeight: '800' },
  grid: { padding: spacing.lg, paddingTop: spacing.xs, gap: spacing.sm },
  gridRow: { gap: spacing.sm },
  copies: {
    position: 'absolute',
    right: spacing.xs,
    bottom: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.glass,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  copiesText: { color: colors.text, fontSize: font.small, fontWeight: '800' },
  empty: { color: colors.text, textAlign: 'center', marginTop: spacing.xl, ...shadow },
  pressed: { opacity: 0.7 },
});
