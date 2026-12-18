import { Image } from 'expo-image';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CatalogIndex } from '@/catalog';
import { cardImages } from '@/catalog/images';
import { CardKindIcon } from '@/components/card-kind-icon';
import { ForestPage } from '@/components/forest-page';
import { GlassButton } from '@/components/round-buttons';
import { ZoomableImage } from '@/components/zoomable-image';
import { CARD_RATIO } from '@/ui/card-geometry';
import { EXPANSION_INFO } from '@/ui/expansions';
import { glossaryEntries, KIND_LABELS, TYPE_LABELS } from '@/ui/glossary';
import { cardDisplayWidth } from '@/ui/responsive';
import { TYPE_ICONS } from '@/ui/support';
import { colors, font, radius, spacing } from '@/ui/theme';

const ENTRIES = new Map(glossaryEntries(new CatalogIndex()).map((e) => [e.id, e]));

function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.info}>
      <Text style={styles.infoLabel}>{label}</Text>
      <View style={styles.infoValue}>{children}</View>
    </View>
  );
}

/** One card of the glossary, as large as the screen allows, with pinch to zoom and its details. */
export default function CardScreen() {
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { cardId } = useLocalSearchParams<{ cardId: string }>();
  const entry = ENTRIES.get(cardId);
  const back = <GlassButton icon="arrow-left" label="Voltar" onPress={() => router.back()} />;

  if (!entry) {
    return (
      <ForestPage top={back} title="Carta">
        <Stack.Screen options={{ headerShown: false }} />
        <Text style={styles.missing}>Carta não encontrada.</Text>
      </ForestPage>
    );
  }

  const title = entry.names.join(' / ');
  const expansion = EXPANSION_INFO[entry.expansion];
  // the whole card fits on screen under the top bar, with a peek at the details below
  const cardWidth = cardDisplayWidth(width, height - insets.top - insets.bottom, CARD_RATIO);

  return (
    <ForestPage top={back} title={title}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.card}>
        <ZoomableImage
          source={cardImages[entry.id]}
          aspectRatio={1 / CARD_RATIO}
          width={cardWidth}
          borderRadius={radius.md}
          accessibilityLabel={`Carta ${title}`}
        />
      </View>
      <Text style={styles.hint}>Pinça para ampliar · toque duas vezes para voltar</Text>

      <View style={styles.panel}>
        <Info label="Liga">
          <Image source={expansion.icon} style={styles.icon} contentFit="contain" />
          <Text style={styles.value}>{expansion.name}</Text>
        </Info>
        <Info label="Formato">
          <CardKindIcon kind={entry.kind} color={colors.accent} size={20} />
          <Text style={styles.value}>{KIND_LABELS[entry.kind]}</Text>
        </Info>
        {entry.types.length > 0 && (
          <Info label={entry.types.length > 1 ? 'Tipos' : 'Tipo'}>
            {entry.types.map((t) => (
              <View key={t} style={styles.type}>
                {TYPE_ICONS[t] != null && <Image source={TYPE_ICONS[t]} style={styles.icon} />}
                <Text style={styles.value}>{TYPE_LABELS[t] ?? t}</Text>
              </View>
            ))}
          </Info>
        )}
        <Info label={entry.copies.length > 1 ? `${entry.copies.length} cópias` : 'Código'}>
          {entry.copies.map((id) => (
            <View key={id} style={styles.code}>
              <Text style={styles.codeText}>{id.toUpperCase()}</Text>
            </View>
          ))}
        </Info>
      </View>
    </ForestPage>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.md,
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
    backgroundColor: colors.surface,
  },
  hint: {
    color: colors.textMuted,
    fontSize: 12,
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowRadius: 6,
  },
  panel: {
    alignSelf: 'stretch',
    padding: spacing.lg,
    gap: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.glass,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  info: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  infoLabel: {
    width: 84,
    paddingTop: 4,
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  infoValue: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  icon: { width: 24, height: 24 },
  value: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  type: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  code: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.sm,
    backgroundColor: 'rgba(8, 20, 12, 0.6)',
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  codeText: { color: colors.text, fontSize: font.small, fontWeight: '700', fontVariant: ['tabular-nums'] },
  missing: { color: colors.text, textAlign: 'center', marginTop: spacing.xl },
});
