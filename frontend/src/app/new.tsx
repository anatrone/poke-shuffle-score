import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button, IconButton } from '@/components/buttons';
import { useGameStore } from '@/store';
import { colors, font, radius, spacing } from '@/ui/theme';

const MAX_PLAYERS = 5;

export default function NewGameScreen() {
  const router = useRouter();
  const createGame = useGameStore((s) => s.createGame);
  const [names, setNames] = useState<string[]>([]);
  const [draft, setDraft] = useState('');

  const add = () => {
    const name = draft.trim() || `Jogador ${names.length + 1}`;
    if (names.length >= MAX_PLAYERS) return;
    setNames([...names, name]);
    setDraft('');
  };

  const start = () => {
    const gameId = createGame(names);
    router.replace({ pathname: '/game/[gameId]', params: { gameId } });
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Quem vai jogar?</Text>
      <View style={styles.inputRow}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={add}
          placeholder={`Nome do jogador ${names.length + 1}`}
          placeholderTextColor={colors.textMuted}
          accessibilityLabel="Nome do jogador"
          returnKeyType="done"
          maxLength={20}
          style={styles.input}
        />
        <IconButton icon="plus" label="Adicionar jogador" onPress={add} color={colors.primary} size={28} />
      </View>
      <Text style={styles.hint}>
        {names.length}/{MAX_PLAYERS} jogadores
      </Text>
      {names.map((name, i) => (
        <View key={`${name}-${i}`} style={styles.player}>
          <Text style={styles.playerName}>{name}</Text>
          <IconButton
            icon="close"
            label={`Remover ${name}`}
            color={colors.textMuted}
            onPress={() => setNames(names.filter((_, j) => j !== i))}
          />
        </View>
      ))}
      <Button label="Começar" icon="play" onPress={start} disabled={names.length === 0} style={styles.start} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md },
  title: { color: colors.text, fontSize: font.title, fontWeight: '800' },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  input: {
    flex: 1,
    color: colors.text,
    fontSize: font.body,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  hint: { color: colors.textMuted, fontSize: font.small },
  player: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  playerName: { color: colors.text, fontSize: font.body, fontWeight: '600' },
  start: { marginTop: spacing.lg },
});
