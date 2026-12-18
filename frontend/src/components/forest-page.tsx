import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, spacing } from '@/ui/theme';

import { ForestBackground } from './forest-background';

/** A scrolling page over the dimmed forest painting, with an optional top bar and footer. */
export function ForestPage({ top, footer, children }: { top?: ReactNode; footer?: ReactNode; children: ReactNode }) {
  return (
    <View style={styles.screen}>
      <ForestBackground />
      <View style={styles.dim} pointerEvents="none" />
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        {top && <View style={styles.topBar}>{top}</View>}
        <ScrollView contentContainerStyle={styles.content}>{children}</ScrollView>
        {footer && <View style={styles.footer}>{footer}</View>}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  dim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(8, 20, 12, 0.5)' },
  safe: { flex: 1 },
  topBar: { flexDirection: 'row', paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  content: { alignItems: 'center', paddingHorizontal: spacing.xl, paddingTop: spacing.sm, paddingBottom: spacing.xxl, gap: spacing.md },
  footer: { paddingHorizontal: spacing.xl, paddingBottom: spacing.md, paddingTop: spacing.sm },
});
