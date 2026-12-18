import { Stack, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Text } from 'react-native';

import { CatalogIndex } from '@/catalog';
import { cardImages } from '@/catalog/images';
import { ZoomableImage } from '@/components/zoomable-image';
import { CARD_RATIO } from '@/ui/card-geometry';
import { EXPANSION_INFO } from '@/ui/expansions';
import { glossaryEntries, KIND_LABELS } from '@/ui/glossary';
import { colors, font, spacing } from '@/ui/theme';

const ENTRIES = new Map(glossaryEntries(new CatalogIndex()).map((e) => [e.id, e]));

/** One card of the glossary, full width, with pinch to zoom. */
export default function CardScreen() {
  const { cardId } = useLocalSearchParams<{ cardId: string }>();
  const entry = ENTRIES.get(cardId);
  if (!entry) return <Text style={styles.missing}>Carta não encontrada.</Text>;
  const title = entry.names.join(' / ');
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title }} />
      <ZoomableImage source={cardImages[entry.id]} aspectRatio={1 / CARD_RATIO} accessibilityLabel={`Carta ${title}`} />
      <Text style={styles.info}>
        {EXPANSION_INFO[entry.expansion].name} · {KIND_LABELS[entry.kind]} ·{' '}
        {entry.copies.length > 1 ? `${entry.copies.length} cópias (${entry.copies.join(', ')})` : entry.id}
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingVertical: spacing.lg, gap: spacing.md },
  info: { color: colors.textMuted, fontSize: font.small, textAlign: 'center' },
  missing: { color: colors.textMuted, textAlign: 'center', marginTop: spacing.xl },
});
