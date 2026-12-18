import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';

import { CatalogIndex, EXPANSIONS, type Expansion } from '@/catalog';
import { CardImage } from '@/components/card-image';
import { EXPANSION_INFO } from '@/ui/expansions';
import {
  copiesIn,
  countLabel,
  filterGlossary,
  glossaryEntries,
  KIND_LABELS,
  toggle,
  TYPE_LABELS,
  typesIn,
  type CardKindFilter,
} from '@/ui/glossary';
import { cellWidth, gridColumns } from '@/ui/responsive';
import { colors, font, radius, spacing } from '@/ui/theme';

const index = new CatalogIndex();
const ENTRIES = glossaryEntries(index);
const TYPES = typesIn(ENTRIES);
const KINDS = Object.keys(KIND_LABELS) as CardKindFilter[];

function Chip({ label, on, onPress, icon }: { label: string; on: boolean; onPress: () => void; icon?: number }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: on }}
      onPress={onPress}
      style={[styles.chip, on && styles.chipOn]}>
      {icon != null && <Image source={icon} style={styles.chipIcon} />}
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

function ChipRow({ children }: { children: React.ReactNode }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
      {children}
    </ScrollView>
  );
}

export default function GlossaryScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [query, setQuery] = useState('');
  const [expansions, setExpansions] = useState<ReadonlySet<Expansion>>(new Set());
  const [kinds, setKinds] = useState<ReadonlySet<CardKindFilter>>(new Set());
  const [types, setTypes] = useState<ReadonlySet<string>>(new Set());
  const shown = useMemo(
    () => filterGlossary(ENTRIES, { expansions, kinds, types, query }),
    [expansions, kinds, types, query],
  );
  const columns = gridColumns(width);
  const cardWidth = cellWidth(width, columns, spacing.lg, spacing.sm);

  return (
    <View style={styles.screen}>
      <View style={styles.filters}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Buscar por nome"
          placeholderTextColor={colors.textMuted}
          accessibilityLabel="Buscar carta"
          style={styles.search}
        />
        <ChipRow>
          {EXPANSIONS.map((e) => (
            <Chip
              key={e}
              label={EXPANSION_INFO[e].name}
              icon={EXPANSION_INFO[e].icon}
              on={expansions.has(e)}
              onPress={() => setExpansions(toggle(expansions, e))}
            />
          ))}
        </ChipRow>
        <ChipRow>
          {KINDS.map((k) => (
            <Chip key={k} label={KIND_LABELS[k]} on={kinds.has(k)} onPress={() => setKinds(toggle(kinds, k))} />
          ))}
        </ChipRow>
        <ChipRow>
          {TYPES.map((t) => (
            <Chip key={t} label={TYPE_LABELS[t] ?? t} on={types.has(t)} onPress={() => setTypes(toggle(types, t))} />
          ))}
        </ChipRow>
        <Text style={styles.count}>{countLabel(shown.length, copiesIn(shown))}</Text>
      </View>
      <FlatList
        data={shown}
        keyExtractor={(e) => e.id}
        key={columns}
        numColumns={columns}
        contentContainerStyle={styles.grid}
        columnWrapperStyle={styles.gridRow}
        initialNumToRender={12}
        ListEmptyComponent={<Text style={styles.empty}>Nenhuma carta com esses filtros.</Text>}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${item.names.join(' e ')} (${item.id})`}
            onPress={() => router.push({ pathname: '/card/[cardId]', params: { cardId: item.id } })}>
            <CardImage cardId={item.id} position="tree" cardWidth={cardWidth} />
            {item.copies.length > 1 && (
              <View style={styles.copies}>
                <Text style={styles.copiesText}>×{item.copies.length}</Text>
              </View>
            )}
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  filters: { paddingTop: spacing.md, gap: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border },
  search: {
    marginHorizontal: spacing.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.text,
    fontSize: font.body,
  },
  chipRow: { paddingHorizontal: spacing.lg, gap: spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipIcon: { width: 16, height: 16 },
  chipText: { color: colors.textMuted, fontSize: font.small, fontWeight: '600' },
  chipTextOn: { color: colors.onPrimary },
  count: { color: colors.textMuted, fontSize: font.small, marginHorizontal: spacing.lg, marginBottom: spacing.sm },
  grid: { padding: spacing.lg, gap: spacing.sm },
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
  empty: { color: colors.textMuted, textAlign: 'center', marginTop: spacing.xl },
});
