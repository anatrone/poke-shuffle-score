import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MAX_CONTENT_WIDTH } from '@/ui/responsive';
import { colors, font, radius, spacing } from '@/ui/theme';

import type { IconName } from './buttons';

export interface SheetAction {
  label: string;
  icon: IconName;
  onPress: () => void;
  destructive?: boolean;
}

interface Props {
  /** Shown while there is something to choose; null hides the sheet. */
  title: string | null;
  subtitle?: string;
  actions: SheetAction[];
  onClose: () => void;
}

/**
 * A menu that slides up from the bottom, with a "Cancelar" that always shows: Android's alert
 * keeps only three buttons. A tap outside or the back button also closes it without changes.
 */
export function ActionSheet({ title, subtitle, actions, onClose }: Props) {
  return (
    <Modal visible={title !== null} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Fechar menu">
        <SafeAreaView edges={['bottom']} style={styles.wrap}>
          {/* taps on the sheet itself do not close it */}
          <Pressable style={styles.sheet} onPress={() => {}} accessible={false}>
            <View style={styles.head}>
              <Text style={styles.title} accessibilityRole="header">
                {title}
              </Text>
              {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
            </View>
            {actions.map((a) => (
              <Pressable
                key={a.label}
                accessibilityRole="button"
                accessibilityLabel={a.label}
                onPress={() => {
                  onClose();
                  a.onPress();
                }}
                style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
                <MaterialCommunityIcons name={a.icon} size={22} color={a.destructive ? colors.danger : colors.primary} />
                <Text style={[styles.actionText, a.destructive && styles.danger]}>{a.label}</Text>
              </Pressable>
            ))}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cancelar"
              onPress={onClose}
              style={({ pressed }) => [styles.cancel, pressed && styles.pressed]}>
              <Text style={styles.cancelText}>Cancelar</Text>
            </Pressable>
          </Pressable>
        </SafeAreaView>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.6)', justifyContent: 'flex-end' },
  wrap: { width: '100%', maxWidth: MAX_CONTENT_WIDTH + 2 * spacing.lg, alignSelf: 'center' },
  sheet: {
    margin: spacing.md,
    padding: spacing.lg,
    gap: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  head: { gap: 2, marginBottom: spacing.xs },
  title: { color: colors.text, fontSize: font.title, fontWeight: '800', fontStyle: 'italic' },
  subtitle: { color: colors.textMuted, fontSize: font.small },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 50,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(8, 20, 12, 0.45)',
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  actionText: { color: colors.text, fontSize: font.body + 1, fontWeight: '700' },
  danger: { color: colors.danger },
  cancel: {
    minHeight: 50,
    marginTop: spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
  cancelText: { color: colors.onPrimary, fontSize: font.body + 1, fontWeight: '800' },
  pressed: { opacity: 0.7 },
});
