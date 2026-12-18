import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { Stack, useRouter } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { BASE_EXPANSION, EXPANSIONS, type Expansion } from '@/catalog';
import type { IconName } from '@/components/buttons';
import { ForestPage } from '@/components/forest-page';
import { GlassButton, PillButton } from '@/components/round-buttons';
import { useGameStore } from '@/store';
import { EXPANSION_INFO } from '@/ui/expansions';
import { colors, font, radius, spacing } from '@/ui/theme';

const MAX_PLAYERS = 5;
/** One colour per seat, from the painting. */
const SEAT_COLORS = [colors.primary, colors.accent, colors.poppy, colors.daisy, '#8EC5D6'];

function Panel({ icon, title, aside, children }: { icon: IconName; title: string; aside?: string; children: ReactNode }) {
  return (
    <View style={styles.panel}>
      <View style={styles.panelHeader}>
        <MaterialCommunityIcons name={icon} size={22} color={colors.primary} />
        <Text style={styles.panelTitle} accessibilityRole="header">
          {title}
        </Text>
        {aside && <Text style={styles.aside}>{aside}</Text>}
      </View>
      {children}
    </View>
  );
}

function PlayerRow({ name, seat, onRemove }: { name: string; seat: number; onRemove: () => void }) {
  return (
    <View style={styles.player}>
      <View style={[styles.seat, { backgroundColor: SEAT_COLORS[seat % SEAT_COLORS.length] }]}>
        <Text style={styles.seatText}>{seat + 1}</Text>
      </View>
      <Text style={styles.playerName} numberOfLines={1}>
        {name}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Remover ${name}`}
        hitSlop={8}
        onPress={onRemove}
        style={({ pressed }) => [styles.remove, pressed && styles.pressed]}>
        <MaterialCommunityIcons name="close" size={20} color={colors.textMuted} />
      </Pressable>
    </View>
  );
}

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
      <Image source={info.icon} style={styles.expansionIcon} contentFit="contain" />
      <View style={styles.expansionText}>
        <Text style={styles.expansionName}>{info.name}</Text>
        <Text style={styles.expansionDescription}>{fixed ? `${info.description} · sempre incluído` : info.description}</Text>
      </View>
      <View style={[styles.check, selected && styles.checkOn]}>
        {(selected || fixed) && (
          <MaterialCommunityIcons name={fixed ? 'lock' : 'check-bold'} size={16} color={colors.onPrimary} />
        )}
      </View>
    </Pressable>
  );
}

export default function NewGameScreen() {
  const router = useRouter();
  const createGame = useGameStore((s) => s.createGame);
  const [names, setNames] = useState<string[]>([]);
  const [draft, setDraft] = useState('');
  const [expansions, setExpansions] = useState<Expansion[]>([]);
  const full = names.length >= MAX_PLAYERS;

  const toggle = (e: Expansion) =>
    setExpansions(expansions.includes(e) ? expansions.filter((x) => x !== e) : [...expansions, e]);

  const add = () => {
    if (full) return;
    setNames([...names, draft.trim() || `Jogador ${names.length + 1}`]);
    setDraft('');
  };

  const start = () => {
    const gameId = createGame(names, expansions);
    router.replace({ pathname: '/game/[gameId]', params: { gameId } });
  };

  return (
    <ForestPage
      top={<GlassButton icon="arrow-left" label="Voltar" onPress={() => router.back()} />}
      title="Nova contagem"
      footer={
        <View style={styles.footer}>
          {names.length === 0 && <Text style={styles.footerHint}>Adicione pelo menos um jogador para começar</Text>}
          <PillButton icon="play" label="Começar" primary onPress={start} disabled={names.length === 0} />
        </View>
      }>
      <Stack.Screen options={{ headerShown: false }} />

      <Panel icon="account-group" title="Quem vai jogar?" aside={`${names.length}/${MAX_PLAYERS} jogadores`}>
        {!full && (
          <View style={styles.inputRow}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              onSubmitEditing={add}
              submitBehavior="submit"
              placeholder={`Nome do jogador ${names.length + 1}`}
              placeholderTextColor={colors.textMuted}
              accessibilityLabel="Nome do jogador"
              returnKeyType="done"
              maxLength={20}
              style={styles.input}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Adicionar jogador"
              onPress={add}
              style={({ pressed }) => [styles.add, pressed && styles.pressed]}>
              <MaterialCommunityIcons name="plus" size={28} color={colors.onPrimary} />
            </Pressable>
          </View>
        )}
        {names.map((name, i) => (
          <PlayerRow
            key={`${name}-${i}`}
            name={name}
            seat={i}
            onRemove={() => setNames(names.filter((_, j) => j !== i))}
          />
        ))}
        {full && <Text style={styles.hint}>Mesa cheia: o jogo é para até {MAX_PLAYERS} jogadores.</Text>}
      </Panel>

      <Panel icon="cards-outline" title="Quais expansões?">
        <Text style={styles.hint}>Só as cartas das expansões escolhidas aparecem na hora de montar os ginásios.</Text>
        {EXPANSIONS.map((e) =>
          e === BASE_EXPANSION ? (
            <ExpansionRow key={e} expansion={e} selected />
          ) : (
            <ExpansionRow key={e} expansion={e} selected={expansions.includes(e)} onToggle={() => toggle(e)} />
          ),
        )}
      </Panel>
    </ForestPage>
  );
}

const styles = StyleSheet.create({
  panel: {
    alignSelf: 'stretch',
    padding: spacing.lg,
    gap: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.glass,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  panelHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  panelTitle: { flex: 1, color: colors.text, fontSize: font.title, fontWeight: '800', fontStyle: 'italic' },
  aside: { color: colors.textMuted, fontSize: font.small, fontWeight: '600' },
  hint: { color: colors.textMuted, fontSize: font.small, lineHeight: 18 },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  input: {
    flex: 1,
    minHeight: 50,
    color: colors.text,
    fontSize: font.body,
    backgroundColor: 'rgba(8, 20, 12, 0.6)',
    borderWidth: 1,
    borderColor: colors.glassBorder,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
  },
  add: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  player: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    paddingLeft: spacing.sm,
    paddingRight: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(39, 74, 49, 0.7)',
  },
  seat: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  seatText: { color: colors.onPrimary, fontSize: font.body, fontWeight: '800' },
  playerName: { flex: 1, color: colors.text, fontSize: font.body + 1, fontWeight: '700' },
  remove: { padding: 4 },
  expansion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: 'rgba(8, 20, 12, 0.45)',
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  expansionOn: { backgroundColor: 'rgba(240, 176, 64, 0.14)', borderColor: colors.primary },
  expansionIcon: { width: 40, height: 40 },
  expansionText: { flex: 1, gap: 2 },
  expansionName: { color: colors.text, fontSize: font.body, fontWeight: '800' },
  expansionDescription: { color: colors.textMuted, fontSize: font.small, fontStyle: 'italic' },
  check: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.glassBorder,
  },
  checkOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  footer: { gap: spacing.sm },
  footerHint: {
    color: colors.textMuted,
    fontSize: font.small,
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowRadius: 6,
  },
  pressed: { opacity: 0.7 },
});
