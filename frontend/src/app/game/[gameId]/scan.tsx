import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, StyleSheet, Text, useWindowDimensions, Vibration, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Camera, useCameraPermission } from 'react-native-vision-camera';

import { CatalogIndex } from '@/catalog';
import { Button, IconButton } from '@/components/buttons';
import { hostFromReadings, type SlotState } from '@/recognition/decide';
import { FRAME, POSITIONS, REGIONS, type Position } from '@/recognition/inputs';
import { useScanner } from '@/recognition/use-scanner';
import { allLocked, currentReadings } from '@/recognition/votes';
import { saveHost, useGame, useGameStore } from '@/store';
import { readingLabel } from '@/ui/scan-labels';
import { SLOT_LABELS } from '@/ui/picker';
import { colors, font, radius, spacing } from '@/ui/theme';

const index = new CatalogIndex();

type Params = { gameId: string; player: string };

const STATE_COLORS: Record<SlotState['status'], string> = {
  analyzing: colors.textMuted,
  uncertain: colors.warning,
  locked: colors.accent,
};

function Region({ position, state, scale }: { position: Position; state: SlotState; scale: number }) {
  const [x, y, w, h] = REGIONS[position];
  const reading = state.status === 'locked' ? state.reading : state.status === 'uncertain' ? state.best : undefined;
  const color = STATE_COLORS[state.status];
  const label = readingLabel(index, reading, position);
  return (
    <View
      testID={`region-${position}`}
      accessibilityLabel={`${SLOT_LABELS[position]}: ${label}${state.status === 'locked' ? ', reconhecido' : ''}`}
      style={[
        styles.region,
        position === 'tree' && styles.treeRegion,
        { left: x * scale, top: y * scale, width: w * scale, height: h * scale, borderColor: color },
      ]}>
      <View style={[styles.tag, { backgroundColor: color }]}>
        {state.status === 'locked' && <MaterialCommunityIcons name="check" size={14} color={colors.onPrimary} />}
        <Text style={styles.tagText} numberOfLines={2}>
          {label}
        </Text>
      </View>
    </View>
  );
}

/** Live scanner: the player lines a Gym up with the frame; the cards around it are read. */
export default function ScanScreen() {
  const router = useRouter();
  const { gameId, player: playerId } = useLocalSearchParams<Params>();
  const game = useGame(gameId);
  const update = useGameStore((s) => s.update);
  const addHost = useGameStore((s) => s.addHost);
  const { hasPermission, requestPermission } = useCameraPermission();
  const { width } = useWindowDimensions();
  const [done, setDone] = useState(false);
  const scanner = useScanner(index, game?.expansions, done);
  const finished = useRef(false);

  useEffect(() => {
    if (!hasPermission) requestPermission();
  }, [hasPermission, requestPermission]);

  const boxWidth = Math.min(width - spacing.lg * 2, 480);
  const scale = boxWidth / FRAME.width;
  const readings = useMemo(() => currentReadings(scanner.votes), [scanner.votes]);
  const player = game?.players.find((p) => p.id === playerId);

  const confirm = () => {
    if (!game || !player || finished.current) return;
    finished.current = true;
    setDone(true);
    const { host, missing } = hostFromReadings(index, readings, game, game.expansions);
    const hostId = addHost(game.id, player.id, host.cardId);
    update(game.id, (g) => saveHost(g, player.id, { id: hostId, ...host }));
    router.replace({ pathname: '/game/[gameId]/host/[hostId]', params: { gameId: game.id, hostId, player: player.id } });
    if (missing.length > 0) {
      Alert.alert(
        'Confira o Ginásio',
        `Todas as cópias já estão no jogo em: ${missing.map((p) => SLOT_LABELS[p]).join(', ')}. Escolha as cartas à mão.`,
      );
    }
  };

  const complete = allLocked(scanner.votes);
  useEffect(() => {
    if (complete && !finished.current) {
      Vibration.vibrate(60);
      confirm();
    }
    // confirm reads the latest readings; it only has to run when everything locks
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [complete]);

  if (!game || !player) return <Text style={styles.message}>Contagem não encontrada.</Text>;

  const restart = () => {
    finished.current = false;
    setDone(false);
    scanner.reset();
  };

  return (
    <SafeAreaView edges={['bottom']} style={styles.screen}>
      <Stack.Screen
        options={{
          title: `Escanear · ${player.name}`,
          headerRight: () => <IconButton icon="help-circle-outline" label="Carta de suporte" onPress={() => router.push('/support')} />,
        }}
      />
      <View style={[styles.box, { width: boxWidth, height: FRAME.height * scale }]}>
        {hasPermission ? (
          <Camera style={StyleSheet.absoluteFill} device="back" isActive={!done} outputs={[scanner.frameOutput]} resizeMode="cover" />
        ) : (
          <View style={styles.center}>
            <Text style={styles.message}>O app precisa da câmera para ler as cartas. Nada é gravado nem enviado.</Text>
            <Button label="Permitir câmera" icon="camera" onPress={requestPermission} />
          </View>
        )}
        {hasPermission && POSITIONS.map((p) => <Region key={p} position={p} state={scanner.votes[p].state} scale={scale} />)}
      </View>
      <Text style={styles.hint}>
        {scanner.status === 'error'
          ? `Não foi possível iniciar o reconhecimento: ${scanner.error}`
          : scanner.status === 'loading'
            ? 'Carregando o reconhecimento…'
            : 'Encaixe o Ginásio no quadro do meio. As cartas ao redor ficam verdes quando reconhecidas.'}
      </Text>
      <View style={styles.actions}>
        <Button label="Recomeçar" icon="restart" variant="secondary" onPress={restart} style={styles.action} />
        <Button label="Confirmar" icon="check" onPress={confirm} disabled={!readings.tree} style={styles.action} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, alignItems: 'center', paddingTop: spacing.md },
  box: { backgroundColor: '#000', borderRadius: radius.md, overflow: 'hidden' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.lg },
  message: { color: colors.text, textAlign: 'center', margin: spacing.lg },
  region: { position: 'absolute', borderWidth: 2, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  treeRegion: { borderStyle: 'solid', borderWidth: 3 },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    maxWidth: '92%',
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
  tagText: { color: colors.onPrimary, fontSize: font.small, fontWeight: '700', textAlign: 'center' },
  hint: { color: colors.textMuted, fontSize: font.small, textAlign: 'center', marginHorizontal: spacing.lg, marginTop: spacing.md },
  actions: { flexDirection: 'row', gap: spacing.md, padding: spacing.lg, alignSelf: 'stretch', marginTop: 'auto' },
  action: { flex: 1 },
});
