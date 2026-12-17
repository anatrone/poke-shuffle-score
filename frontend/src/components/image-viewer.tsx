import { StyleSheet, Text, View } from 'react-native';

import { colors, font, spacing } from '@/ui/theme';

import { ZoomableImage } from './zoomable-image';

/** Full-screen zoomable image of the manual pages (both are 870 x 560). */
export function ImageViewer({ source, label }: { source: number; label: string }) {
  return (
    <View style={styles.screen}>
      <ZoomableImage source={source} aspectRatio={870 / 560} accessibilityLabel={label} />
      <Text style={styles.hint}>Use dois dedos para dar zoom. Toque duas vezes para voltar ao tamanho original.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, justifyContent: 'center', gap: spacing.lg },
  hint: { color: colors.textMuted, fontSize: font.small, textAlign: 'center', paddingHorizontal: spacing.lg },
});
