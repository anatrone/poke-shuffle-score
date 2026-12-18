import { useState } from 'react';
import { Modal, StyleSheet, Text, TextInput, View } from 'react-native';

import { colors, font, radius, spacing } from '@/ui/theme';

import { IconButton } from './buttons';

interface Props {
  visible: boolean;
  title: string;
  initial?: string;
  onCancel: () => void;
  onSave: (name: string) => void;
}

/** Small dialog to type a player name (✕ cancels, ✓ saves). */
export function NameModal({ visible, title, initial = '', onCancel, onSave }: Props) {
  const [name, setName] = useState(initial);
  // the name starts over each time the dialog opens
  const [shown, setShown] = useState(visible);
  if (shown !== visible) {
    setShown(visible);
    if (visible) setName(initial);
  }
  const save = () => name.trim() && onSave(name.trim());
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={styles.dialog}>
          <Text style={styles.title}>{title}</Text>
          <TextInput
            autoFocus
            value={name}
            onChangeText={setName}
            onSubmitEditing={save}
            maxLength={20}
            accessibilityLabel={title}
            placeholder="Nome"
            placeholderTextColor={colors.textMuted}
            style={styles.input}
          />
          <View style={styles.actions}>
            <IconButton icon="close" label="Cancelar" onPress={onCancel} color={colors.danger} size={28} />
            <IconButton icon="check" label="Salvar" onPress={save} color={colors.accent} size={28} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'center', padding: spacing.xl },
  dialog: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
  title: { color: colors.text, fontSize: font.title, fontWeight: '700' },
  input: {
    color: colors.text,
    fontSize: font.body,
    borderBottomWidth: 2,
    borderBottomColor: colors.primary,
    paddingVertical: spacing.sm,
  },
  actions: { flexDirection: 'row', justifyContent: 'space-between' },
});
