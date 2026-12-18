import { Image } from 'expo-image';
import { Stack, useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ForestPage } from '@/components/forest-page';
import { GameHeader } from '@/components/game-header';
import { GlassButton } from '@/components/round-buttons';
import { EXPANSION_INFO } from '@/ui/expansions';
import { CARD_SYMBOLS, EQUIVALENTS, NAME_BAR, NAME_BAR_RATIO, SUPPORT_EXPANSIONS, SUPPORT_TYPES } from '@/ui/support';
import { colors, font, radius, spacing } from '@/ui/theme';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle} accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

/** The game's support card, as readable text with its icons. */
export default function SupportScreen() {
  const router = useRouter();
  return (
    <ForestPage top={<GlassButton icon="arrow-left" label="Voltar" onPress={() => router.back()} />}>
      <Stack.Screen options={{ headerShown: false }} />
      <GameHeader />
      <Text style={styles.title} accessibilityRole="header">
        Carta de suporte
      </Text>

      <Section title="Tipos de Pokémon/Cartas">
        <View style={styles.types}>
          {SUPPORT_TYPES.map((t) => (
            <View key={t.key} style={styles.type} accessible accessibilityLabel={`Tipo ${t.label}`}>
              <Image source={t.icon} style={styles.typeIcon} />
              <Text style={styles.typeLabel}>{t.label}</Text>
            </View>
          ))}
        </View>
      </Section>

      <Section title="Equivalentes em Forest Shuffle">
        {EQUIVALENTS.map((e) => (
          <View key={e.pokemon} style={styles.row}>
            {e.icon != null ? <Image source={e.icon} style={styles.smallIcon} /> : <View style={styles.smallIcon} />}
            <Text style={styles.rowText}>
              <Text style={styles.strong}>{e.pokemon}: </Text>
              <Text style={styles.italic}>{e.forest}</Text>
            </Text>
          </View>
        ))}
      </Section>

      <Section title="Cartas e Expansões">
        {SUPPORT_EXPANSIONS.map((e) => (
          <View key={e.expansion} style={styles.row}>
            <Image source={EXPANSION_INFO[e.expansion].icon} style={styles.expansionIcon} />
            <View style={styles.rowBody}>
              <Text style={styles.expansionTitle}>{e.title}</Text>
              <Text style={styles.italicMuted}>{e.text}</Text>
            </View>
          </View>
        ))}
      </Section>

      <Section title="Símbolos das cartas">
        <View style={styles.symbols}>
          {CARD_SYMBOLS.map((s) => (
            <View key={s.label} style={styles.symbol} accessible accessibilityLabel={s.label}>
              <Image source={s.icon} style={styles.symbolIcon} contentFit="contain" />
              <Text style={styles.symbolLabel}>{s.label}</Text>
            </View>
          ))}
        </View>
        <View style={styles.nameBar}>
          <Image
            source={NAME_BAR}
            style={[styles.nameBarImage, { aspectRatio: NAME_BAR_RATIO }]}
            contentFit="contain"
            accessibilityLabel="Faixa com o nome do Pokémon"
          />
          <View style={styles.nameBarLabels}>
            <Text style={styles.symbolLabel}>◂ Tipo original do Pokémon</Text>
            <Text style={styles.symbolLabel}>Ocorrências no deck ▸</Text>
          </View>
        </View>
      </Section>
    </ForestPage>
  );
}

const shadow = { textShadowColor: 'rgba(0, 0, 0, 0.8)', textShadowRadius: 6 } as const;

const styles = StyleSheet.create({
  title: { color: colors.text, fontSize: font.hero, fontWeight: '800', marginTop: spacing.md, ...shadow },
  section: {
    alignSelf: 'stretch',
    padding: spacing.lg,
    gap: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.glass,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  sectionTitle: { color: colors.text, fontSize: font.title, fontWeight: '800', fontStyle: 'italic' },
  types: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.sm },
  type: { width: 64, alignItems: 'center', gap: 4 },
  typeIcon: { width: 48, height: 48 },
  typeLabel: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  rowBody: { flex: 1 },
  rowText: { color: colors.text, fontSize: font.body, flex: 1 },
  smallIcon: { width: 28, height: 28 },
  strong: { fontWeight: '800' },
  italic: { fontStyle: 'italic' },
  italicMuted: { color: colors.textMuted, fontSize: font.small, fontStyle: 'italic' },
  expansionIcon: { width: 40, height: 40 },
  expansionTitle: { color: colors.text, fontSize: font.body + 1, fontWeight: '800' },
  symbols: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.md },
  symbol: { width: 92, alignItems: 'center', gap: 4 },
  symbolIcon: { width: 64, height: 52 },
  symbolLabel: { color: colors.textMuted, fontSize: 12, fontWeight: '600', textAlign: 'center' },
  nameBar: { gap: 4, marginTop: spacing.sm },
  nameBarImage: { width: '100%' },
  nameBarLabels: { flexDirection: 'row', justifyContent: 'space-between' },
});
