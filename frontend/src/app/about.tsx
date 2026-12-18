import Constants from 'expo-constants';
import { Image } from 'expo-image';
import { Stack, useRouter } from 'expo-router';
import { Linking, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { ForestPage } from '@/components/forest-page';
import { GlassButton, PillButton } from '@/components/round-buttons';
import { ABOUT_PARAGRAPHS, CREDITS, GAME_CREATOR, MANUAL_URL } from '@/ui/about';
import { colors, font, radius, spacing } from '@/ui/theme';

const LOGO = require('../../assets/images/logo.png');
const LOGO_RATIO = 900 / 434;

export default function AboutScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const logoWidth = Math.min(width * 0.78, 360);
  return (
    <ForestPage top={<GlassButton icon="arrow-left" label="Voltar" onPress={() => router.back()} />}>
      <Stack.Screen options={{ headerShown: false }} />
      <Image
        source={LOGO}
        accessibilityLabel="Pokémon Shuffle"
        style={{ width: logoWidth, height: logoWidth / LOGO_RATIO }}
        contentFit="contain"
      />
      <View style={styles.byline}>
        <Text style={styles.label}>Jogo criado por</Text>
        <Text style={styles.name}>{GAME_CREATOR}</Text>
      </View>

      <Text style={styles.heading} accessibilityRole="header">
        Poke Shuffle Score
      </Text>
      <Text style={styles.subheading}>App de pontuação</Text>
      {CREDITS.map((c) => (
        <View key={c.role} style={styles.credit}>
          <Text style={styles.label}>{c.role}</Text>
          <Text style={styles.name}>{c.names}</Text>
        </View>
      ))}

      <Text style={styles.heading} accessibilityRole="header">
        Sobre o jogo
      </Text>
      <View style={styles.panel}>
        {ABOUT_PARAGRAPHS.map((p) => (
          <Text key={p} style={styles.paragraph}>
            {p}
          </Text>
        ))}
      </View>

      <View style={styles.actions}>
        <PillButton icon="book-open-variant" label="Manual do jogo (PDF)" primary onPress={() => Linking.openURL(MANUAL_URL)} />
        <PillButton icon="file-document-outline" label="Ver aviso legal" onPress={() => router.push('/disclaimer')} />
        <PillButton icon="help-circle-outline" label="Ver carta de suporte" onPress={() => router.push('/support')} />
      </View>

      <Text style={styles.version}>Versão {Constants.expoConfig?.version ?? '-'}</Text>
    </ForestPage>
  );
}

const shadow = { textShadowColor: 'rgba(0, 0, 0, 0.8)', textShadowRadius: 6 } as const;

const styles = StyleSheet.create({
  byline: { alignItems: 'center', marginTop: -spacing.sm },
  heading: { color: colors.text, fontSize: font.hero, fontWeight: '800', marginTop: spacing.xl, textAlign: 'center', ...shadow },
  subheading: { color: colors.primary, fontSize: font.body, fontWeight: '700', marginTop: -spacing.sm, ...shadow },
  credit: { alignItems: 'center' },
  label: { color: colors.textMuted, fontSize: font.body, fontWeight: '700', ...shadow },
  name: { color: colors.text, fontSize: font.title, fontStyle: 'italic', fontWeight: '600', ...shadow },
  panel: {
    alignSelf: 'stretch',
    padding: spacing.lg,
    gap: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.glass,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  paragraph: { color: colors.text, fontSize: font.body, lineHeight: 22 },
  actions: { alignSelf: 'stretch', gap: spacing.sm, marginTop: spacing.md },
  version: { color: colors.textMuted, fontSize: font.small, marginTop: spacing.xl, ...shadow },
});
