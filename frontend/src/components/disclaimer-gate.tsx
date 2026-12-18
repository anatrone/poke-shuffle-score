import { Image } from 'expo-image';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { manualImages } from '@/catalog/images';
import { useGameStore } from '@/store';
import { useSplash } from '@/store/splash';
import { colors, font, spacing } from '@/ui/theme';

import { Button } from './buttons';

export const DISCLAIMER_RATIO = 870 / 560;

/** Shows the legal notice once, on first launch, after saved data has loaded and the opening screen is gone. */
export function DisclaimerGate() {
  const hydrated = useGameStore((s) => s.hydrated);
  const accepted = useGameStore((s) => s.disclaimerAccepted);
  const accept = useGameStore((s) => s.acceptDisclaimer);
  const splashDone = useSplash((s) => s.done);
  return (
    <Modal visible={hydrated && splashDone && !accepted} animationType="fade" onRequestClose={() => undefined}>
      <SafeAreaView style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.title} accessibilityRole="header">
            Aviso
          </Text>
          <Image
            source={manualImages.disclaimer}
            accessibilityLabel="Aviso legal do Pokémon Shuffle"
            style={styles.image}
            contentFit="contain"
          />
          <Text style={styles.text}>
            Este app só conta pontos do Pokémon Shuffle, uma versão feita por fãs do jogo Forest Shuffle, de Daniel
            Sas. Ele não tem fins lucrativos e não é afiliado à The Pokémon Company, Nintendo, Game Freak ou Creatures.
            Você pode rever este aviso a qualquer momento em Sobre.
          </Text>
        </ScrollView>
        <View style={styles.footer}>
          <Button label="Entendi" icon="check" onPress={accept} />
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.lg },
  title: { color: colors.text, fontSize: font.hero, fontWeight: '800' },
  image: { width: '100%', aspectRatio: DISCLAIMER_RATIO },
  text: { color: colors.textMuted, fontSize: font.body, lineHeight: 22 },
  footer: { padding: spacing.lg },
});
