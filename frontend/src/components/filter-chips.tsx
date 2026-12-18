import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { Expansion } from '@/catalog';
import { EXPANSION_INFO } from '@/ui/expansions';
import { TYPE_LABELS } from '@/ui/glossary';
import { TYPE_ICONS } from '@/ui/support';
import { colors, font, radius, spacing } from '@/ui/theme';

/** A filter toggle: golden when on. */
export function FilterToggle({
  label,
  on,
  onPress,
  children,
  style,
}: {
  label: string;
  on: boolean;
  onPress: () => void;
  children: ReactNode;
  style?: object;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: on }}
      onPress={onPress}
      style={({ pressed }) => [styles.toggle, style, on && styles.toggleOn, pressed && styles.pressed]}>
      {children}
    </Pressable>
  );
}

/** A titled row of toggles that scrolls sideways. */
export function FilterRow({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowTitle}>{title}</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.rowItems}>
        {children}
      </ScrollView>
    </View>
  );
}

/** "Ligas": one toggle per expansion, with its badge. */
export function ExpansionRow({
  expansions,
  selected,
  onToggle,
}: {
  expansions: readonly Expansion[];
  selected: ReadonlySet<Expansion>;
  onToggle: (e: Expansion) => void;
}) {
  return (
    <FilterRow title="Ligas">
      {expansions.map((e) => (
        <FilterToggle key={e} label={EXPANSION_INFO[e].name} on={selected.has(e)} onPress={() => onToggle(e)}>
          <Image source={EXPANSION_INFO[e].icon} style={styles.chipIcon} contentFit="contain" />
          <Text style={[styles.chipText, selected.has(e) && styles.textOn]}>{EXPANSION_INFO[e].name}</Text>
        </FilterToggle>
      ))}
    </FilterRow>
  );
}

/** "Tipos": one toggle per Pokémon type, with its icon. */
export function TypeRow({
  types,
  selected,
  onToggle,
}: {
  types: readonly string[];
  selected: ReadonlySet<string>;
  onToggle: (t: string) => void;
}) {
  return (
    <FilterRow title="Tipos">
      {types.map((t) => (
        <FilterToggle key={t} label={TYPE_LABELS[t] ?? t} on={selected.has(t)} onPress={() => onToggle(t)}>
          {TYPE_ICONS[t] != null && <Image source={TYPE_ICONS[t]} style={styles.chipIcon} />}
          <Text style={[styles.chipText, selected.has(t) && styles.textOn]}>{TYPE_LABELS[t] ?? t}</Text>
        </FilterToggle>
      ))}
    </FilterRow>
  );
}

export const filterStyles = StyleSheet.create({
  textOn: { color: colors.onPrimary },
});

const styles = StyleSheet.create({
  row: { gap: 6 },
  rowTitle: { color: colors.textMuted, fontSize: 12, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1 },
  rowItems: { gap: spacing.sm, paddingRight: spacing.sm },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(8, 20, 12, 0.45)',
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  toggleOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipIcon: { width: 22, height: 22 },
  chipText: { color: colors.text, fontSize: font.small, fontWeight: '700' },
  textOn: { color: colors.onPrimary },
  pressed: { opacity: 0.7 },
});
