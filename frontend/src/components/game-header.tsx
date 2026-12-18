import { Image } from 'expo-image';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { colors, font } from '@/ui/theme';

const LOGO = require('../../assets/images/logo.png');
const LOGO_RATIO = 900 / 434;
const shadow = { textShadowColor: 'rgba(0, 0, 0, 0.8)', textShadowRadius: 6 } as const;

/** The Pokémon Shuffle logo with its author, as at the top of the game's reference sheets. */
export function GameHeader() {
  const { width } = useWindowDimensions();
  const logoWidth = Math.min(width * 0.6, 280);
  return (
    <View style={styles.header}>
      <Image
        source={LOGO}
        accessibilityLabel="Pokémon Shuffle"
        style={{ width: logoWidth, height: logoWidth / LOGO_RATIO }}
        contentFit="contain"
      />
      <Text style={styles.line}>
        criado por <Text style={styles.name}>Daniel Sas</Text>
      </Text>
      <Text style={styles.handle}>@sas_</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: 'center', gap: 2 },
  line: { color: colors.text, fontSize: font.body, marginTop: 8, ...shadow },
  name: { fontWeight: '800' },
  handle: { color: colors.textMuted, fontSize: font.small, fontStyle: 'italic', ...shadow },
});
