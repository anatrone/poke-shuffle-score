import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { BASE_EXPANSION, EXPANSIONS, type Expansion } from '@/catalog';
import { Button, IconButton } from '@/components/buttons';
import { useGameStore } from '@/store';
import { EXPANSION_INFO } from '@/ui/expansions';
import { colors, font, radius, spacing } from '@/ui/theme';

const MAX_PLAYERS = 5;

function ExpansionRow({ expansion, selected, onToggle }: { expansion: Expansion; selected: boolean; onToggle?: () => void }) {
  const info = EXPANSION_INFO[expansion];
  const fixed = !onToggle;
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={info.name}
      accessibilityState={{ checked: selected, disabled: fixed }}
      disabled={fixed}
      onPress={onToggle}
      style={({ pressed }) => [styles.expansion, selected && styles.expansionOn, pressed && styles.pressed]}>
      <Image source={info.icon} style={styles.expansionIcon} />
      <View style={styles.expansionText}>
        <Text style={styles.expansionName}>{info.name}</Text>
        <Text style={styles.expansionDescription}>{fixed ? `${info.description} · sempre incluído` : info.description}</Text>
      </View>
      <MaterialCommunityIcons
        name={fixed ? 'lock-outline' : selected ? 'checkbox-marked' : 'checkbox-blank-outline'}
        size={24}
        color={selected ? colors.primary : colors.textMuted}
      />
    </Pressable>
  );
}

export default function NewGameScreen() {
  const router = useRouter();
  const createGame = useGameStore((s) => s.createGame);
  const [names, setNames] = useState<string[]>([]);
  const [draft, setDraft] = useState('');
  const [expansions, setExpansions] = useState<Expansion[]>([]);

  const toggle = (e: Expansion) =>
    setExpansions(expansions.includes(e) ? expansions.filter((x) => x !== e) : [...expansions, e]);

  const add = () => {
    const name = draft.trim() || `Jogador ${names.length + 1}`;
    if (names.length >= MAX_PLAYERS) return;
    setNames([...names, name]);
    setDraft('');
  };

  const start = () => {
    const gameId = createGame(names, expansions);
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
      <Text style={styles.title}>Quais expansões?</Text>
      <Text style={styles.hint}>Só as cartas das expansões escolhidas aparecem na hora de montar os ginásios.</Text>
      {EXPANSIONS.map((e) =>
        e === BASE_EXPANSION ? (
          <ExpansionRow key={e} expansion={e} selected />
        ) : (
          <ExpansionRow key={e} expansion={e} selected={expansions.includes(e)} onToggle={() => toggle(e)} />
        ),
      )}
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
  expansion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  expansionOn: { borderColor: colors.primary },
  expansionIcon: { width: 36, height: 36 },
  expansionText: { flex: 1, gap: 2 },
  expansionName: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  expansionDescription: { color: colors.textMuted, fontSize: font.small },
  pressed: { opacity: 0.7 },
});
