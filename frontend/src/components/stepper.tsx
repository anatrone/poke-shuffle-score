import { StyleSheet, Text, View } from 'react-native';

import { colors, font, spacing } from '@/ui/theme';

import { IconButton } from './buttons';

interface Props {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
}

export function Stepper({ label, value, onChange, min = 0 }: Props) {
  return (
    <View style={styles.row}>
      <IconButton icon="minus" label={`Diminuir ${label}`} onPress={() => onChange(Math.max(min, value - 1))} />
      <View style={styles.value}>
        <Text style={styles.number} accessibilityLabel={`${label}: ${value}`}>
          {value}
        </Text>
        <Text style={styles.caption}>{label}</Text>
      </View>
      <IconButton icon="plus" label={`Aumentar ${label}`} onPress={() => onChange(value + 1)} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  value: { alignItems: 'center', minWidth: 48 },
  number: { color: colors.text, fontSize: font.title, fontWeight: '700' },
  caption: { color: colors.textMuted, fontSize: font.small },
});
