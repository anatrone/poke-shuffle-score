import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, font, radius, spacing } from '@/ui/theme';

import type { IconName } from './buttons';

interface Props {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}

/** Translucent round button over the painting (top corners). */
export function GlassButton({ icon, label, onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => [styles.glass, pressed && styles.pressed]}>
      <MaterialCommunityIcons name={icon} size={28} color={colors.text} />
    </Pressable>
  );
}

/** Mossy round button of the bottom bar. */
export function MossButton({ icon, label, onPress, disabled }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.moss, (pressed || disabled) && styles.pressed]}>
      <View style={styles.mossInner}>
        <MaterialCommunityIcons name={icon} size={34} color={colors.mossDark} />
      </View>
    </Pressable>
  );
}

/** Full-width pill button over the painting: golden when primary, glass otherwise. */
export function PillButton({ icon, label, onPress, disabled, primary }: Props & { primary?: boolean }) {
  const gold = primary && !disabled;
  const fg = gold ? colors.onPrimary : disabled ? colors.textMuted : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.pill,
        gold && styles.pillPrimary,
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}>
      <MaterialCommunityIcons name={icon} size={22} color={fg} />
      <Text style={[styles.pillText, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: 52,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.glass,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  pillPrimary: { backgroundColor: colors.primary, borderColor: colors.primary },
  pillText: { fontSize: font.body + 1, fontWeight: '700', flexShrink: 1, textAlign: 'center' },
  // a faded gold button would vanish over the painting: a disabled one turns to glass
  disabled: { borderStyle: 'dashed' },
  glass: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.glass,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  moss: {
    width: 68,
    height: 68,
    borderRadius: 34,
    padding: 3,
    backgroundColor: colors.mossDark,
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 6,
  },
  mossInner: {
    flex: 1,
    borderRadius: 31,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.moss,
    borderWidth: 2,
    borderColor: '#A9C25E',
  },
  pressed: { opacity: 0.6 },
});
