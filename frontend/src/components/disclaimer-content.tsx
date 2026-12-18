import { StyleSheet, Text, View } from 'react-native';

import { LEGAL_PARAGRAPHS, SKIN_NOTE } from '@/ui/disclaimer';
import { colors, font, radius, spacing } from '@/ui/theme';

import { GameHeader } from './game-header';

const shadow = { textShadowColor: 'rgba(0, 0, 0, 0.8)', textShadowRadius: 6 } as const;

/** The legal notice: logo and author, the note on the reskin, and the legal text. */
export function DisclaimerContent() {
  return (
    <View style={styles.content}>
      <GameHeader />

      <Text style={styles.title} accessibilityRole="header">
        Aviso legal
      </Text>

      <View style={styles.note}>
        <Text style={styles.noteText}>
          {SKIN_NOTE.map((run, i) => (
            <Text key={i} style={run.italic && styles.italic}>
              {run.text}
            </Text>
          ))}
        </Text>
      </View>

      <View style={styles.panel}>
        {LEGAL_PARAGRAPHS.map((p) => (
          <Text key={p} style={styles.paragraph}>
            {p}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { alignItems: 'center', gap: spacing.md },
  title: { color: colors.text, fontSize: font.hero, fontWeight: '800', marginTop: spacing.lg, ...shadow },
  note: {
    alignSelf: 'stretch',
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(240, 176, 64, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(240, 176, 64, 0.55)',
  },
  noteText: { color: colors.text, fontSize: font.body + 1, fontWeight: '700', lineHeight: 24, textAlign: 'center' },
  italic: { fontStyle: 'italic' },
  panel: {
    alignSelf: 'stretch',
    padding: spacing.lg,
    gap: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.glass,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  paragraph: { color: colors.text, fontSize: font.small + 1, lineHeight: 21 },
});
