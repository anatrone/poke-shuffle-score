import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MAX_CONTENT_WIDTH } from '@/ui/responsive';
import { colors, font, spacing } from '@/ui/theme';

import { ForestBackground } from './forest-background';

interface Props {
  /** Usually a round back button. */
  top?: ReactNode;
  /** Shown next to `top`. */
  title?: string;
  footer?: ReactNode;
  children: ReactNode;
}

/** A scrolling page over the dimmed forest painting, with an optional top bar and footer. */
export function ForestPage({ top, title, footer, children }: Props) {
  return (
    <View style={styles.screen}>
      <ForestBackground />
      <View style={styles.dim} pointerEvents="none" />
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        {(top || title) && (
          <View style={styles.topBar}>
            {top}
            {title && (
              <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>
                {title}
              </Text>
            )}
          </View>
        )}
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.content}>{children}</View>
        </ScrollView>
        {footer && (
          <View style={styles.footer}>
            <View style={styles.footerInner}>{footer}</View>
          </View>
        )}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  dim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(8, 20, 12, 0.5)' },
  safe: { flex: 1 },
  topBar: {
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH + 2 * spacing.lg,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  title: {
    flex: 1,
    color: colors.text,
    fontSize: font.title,
    fontWeight: '800',
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowRadius: 6,
  },
  scroll: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xxl },
  content: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', alignItems: 'center', gap: spacing.md },
  footer: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md, paddingTop: spacing.sm },
  footerInner: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center' },
});
