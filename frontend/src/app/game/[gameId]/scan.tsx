import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, useWindowDimensions, Vibration, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Camera, useCameraPermission } from 'react-native-vision-camera';

import { CatalogIndex } from '@/catalog';
import { ActionSheet } from '@/components/action-sheet';
import { PillButton } from '@/components/round-buttons';
import { EMPTY, hostFromReadings } from '@/recognition/decide';
import { FRAME, POSITIONS, REGIONS, type Position } from '@/recognition/inputs';
import { useScanner } from '@/recognition/use-scanner';
import { CAPTURE_TIMEOUT_MS, captureDone, currentReadings } from '@/recognition/votes';
import { saveHost, useGame, useGameStore, useScores } from '@/store';
import { SLOT_LABELS } from '@/ui/picker';
import { colors, font, radius, spacing } from '@/ui/theme';

const index = new CatalogIndex();

type Params = { gameId: string; player: string };

/** A first guess of the room above and below the camera, until the real one is measured. */
const CHROME_GUESS = 300;

/** The four L-shaped corners of a guide region, like a camera's focus marks. */
function Corners({ position, scale }: { position: Position; scale: number }) {
  const [x, y, w, h] = REGIONS[position];
  const size = Math.min(w, h) * scale * 0.22;
  const tree = position === 'tree';
  const corner = { width: size, height: size, borderColor: tree ? colors.primary : 'rgba(255, 255, 255, 0.85)' };
  return (
    <View
      testID={`guide-${position}`}
      accessibilityLabel={`Quadro: ${SLOT_LABELS[position]}`}
      pointerEvents="none"
      style={[styles.region, { left: x * scale, top: y * scale, width: w * scale, height: h * scale }]}>
      <View style={[styles.corner, corner, styles.topLeft]} />
      <View style={[styles.corner, corner, styles.topRight]} />
      <View style={[styles.corner, corner, styles.bottomLeft]} />
      <View style={[styles.corner, corner, styles.bottomRight]} />
    </View>
  );
}

/**
 * Scanner: the player lays the Gym and its cards out in the guide and presses the capture button.
 * Only then are the camera frames read (nothing is saved); the Gym it found opens in the editor.
 */
export default function ScanScreen() {
  const router = useRouter();
  const { gameId, player: playerId } = useLocalSearchParams<Params>();
  const game = useGame(gameId);
  const scores = useScores(game);
  const update = useGameStore((s) => s.update);
  const addHost = useGameStore((s) => s.addHost);
  const { hasPermission, requestPermission } = useCameraPermission();
  const { width, height } = useWindowDimensions();
  const [capturing, setCapturing] = useState(false);
  const [choosingPlayer, setChoosingPlayer] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const scanner = useScanner(index, game?.expansions, capturing);
  const finished = useRef(false);
  // the timer below ends a capture with the votes of that moment, not those of when it started
  const votes = useRef(scanner.votes);
  useEffect(() => {
    votes.current = scanner.votes;
  }, [scanner.votes]);

  useEffect(() => {
    if (!hasPermission) requestPermission();
  }, [hasPermission, requestPermission]);

  // the camera box keeps the guide's proportions and takes the room the bars leave, measured
  const [room, setRoom] = useState({ width: width - spacing.lg * 2, height: height - CHROME_GUESS });
  const scale = Math.min(room.width / FRAME.width, room.height / FRAME.height);
  const player = game?.players.find((p) => p.id === playerId);
  const points = scores.find((s) => s.playerId === playerId)?.total ?? 0;

  const finish = () => {
    if (!game || !player || finished.current) return;
    setCapturing(false);
    const readings = currentReadings(votes.current);
    const tree = readings.tree;
    if (!tree || tree.species === EMPTY) {
      setNotFound(true);
      return;
    }
    finished.current = true;
    Vibration.vibrate(60);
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

  // a capture ends once it has read enough frames, or after a while on a slow phone
  const done = capturing && captureDone(scanner.votes, scanner.frames);
  useEffect(() => {
    if (done) finish();
    // finish reads the latest votes; it only has to run when the capture is over
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);
  useEffect(() => {
    if (!capturing) return;
    const timer = setTimeout(finish, CAPTURE_TIMEOUT_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [capturing]);

  const page = (children: React.ReactNode) => (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      {children}
    </View>
  );
  if (!game || !player) return page(<Text style={styles.message}>Contagem não encontrada.</Text>);

  const capture = () => {
    if (capturing || scanner.status !== 'ready') return;
    setNotFound(false);
    scanner.reset();
    setCapturing(true);
  };

  const hint =
    scanner.status === 'error'
      ? `Não foi possível iniciar o reconhecimento: ${scanner.error}`
      : scanner.status === 'loading'
        ? 'Carregando o reconhecimento…'
        : capturing
          ? 'Analisando… segure o celular parado.'
          : notFound
            ? 'Não encontrei o Ginásio. Enquadre de novo e capture.'
            : 'Encaixe o Ginásio no quadro do meio e as cartas nos lados.';

  return page(
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Jogador: ${player.name}. Trocar jogador`}
          onPress={() => setChoosingPlayer(true)}
          style={({ pressed }) => [styles.pill, styles.playerPill, pressed && styles.pressed]}>
          <Text style={styles.playerName} numberOfLines={1}>
            {player.name}
          </Text>
          {game.players.length > 1 && <MaterialCommunityIcons name="chevron-down" size={22} color={colors.text} />}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Resultado: ${player.name} tem ${points} pontos`}
          onPress={() => router.push({ pathname: '/game/[gameId]/results', params: { gameId: game.id } })}
          style={({ pressed }) => [styles.pill, pressed && styles.pressed]}>
          <Text style={styles.points}>{points}</Text>
          <MaterialCommunityIcons name="trophy" size={24} color={colors.primary} />
        </Pressable>
      </View>

      <View
        style={styles.room}
        onLayout={(e) => {
          const { width: w, height: h } = e.nativeEvent.layout;
          if (w > 0 && h > 0) setRoom({ width: w, height: h });
        }}>
        <View style={[styles.box, { width: FRAME.width * scale, height: FRAME.height * scale }]}>
          {hasPermission ? (
            <Camera style={StyleSheet.absoluteFill} device="back" isActive outputs={[scanner.frameOutput]} resizeMode="cover" />
          ) : (
            <View style={styles.center}>
              <Text style={styles.message}>O app precisa da câmera para ler as cartas. Nada é gravado nem enviado.</Text>
              <PillButton label="Permitir câmera" icon="camera" primary onPress={requestPermission} />
            </View>
          )}
          {hasPermission && POSITIONS.map((p) => <Corners key={p} position={p} scale={scale} />)}
          {capturing && (
            <View style={styles.analyzing} pointerEvents="none">
              <ActivityIndicator color={colors.primary} size="large" />
            </View>
          )}
        </View>
      </View>

      <Text style={styles.hint} accessibilityLiveRegion="polite">
        {hint}
      </Text>

      <View style={styles.bottomBar}>
        <View style={styles.side} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Capturar Ginásio"
          accessibilityState={{ disabled: !hasPermission || scanner.status !== 'ready' || capturing, busy: capturing }}
          disabled={!hasPermission || scanner.status !== 'ready' || capturing}
          onPress={capture}
          style={({ pressed }) => [
            styles.shutter,
            (!hasPermission || scanner.status !== 'ready') && styles.disabled,
            pressed && styles.pressed,
          ]}>
          <MaterialCommunityIcons name="crop-free" size={44} color={colors.onPrimary} />
        </Pressable>
        <View style={styles.side}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Campo de ${player.name}`}
            onPress={() => router.back()}
            style={({ pressed }) => [styles.fieldButton, pressed && styles.pressed]}>
            <MaterialCommunityIcons name="cards-outline" size={30} color={colors.text} />
          </Pressable>
        </View>
      </View>

      <ActionSheet
        title={choosingPlayer ? 'Quem está escaneando?' : null}
        actions={game.players.map((p) => ({
          label: p.id === player.id ? `${p.name} (atual)` : p.name,
          icon: 'account' as const,
          onPress: () => {
            setChoosingPlayer(false);
            router.setParams({ player: p.id });
          },
        }))}
        onClose={() => setChoosingPlayer(false)}
      />
    </SafeAreaView>,
  );
}

const CORNER = 4;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#060d08' },
  safe: { flex: 1, alignItems: 'center' },
  message: { color: colors.text, textAlign: 'center', margin: spacing.lg },
  topBar: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 48,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.glass,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  playerPill: { flexShrink: 1 },
  playerName: { flexShrink: 1, color: colors.text, fontSize: font.title, fontWeight: '800' },
  points: { color: colors.text, fontSize: font.title, fontWeight: '800' },
  room: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', marginHorizontal: spacing.lg },
  box: { backgroundColor: '#000', borderRadius: radius.md, overflow: 'hidden' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.lg },
  region: { position: 'absolute' },
  corner: { position: 'absolute', borderRadius: 4 },
  topLeft: { left: 6, top: 6, borderLeftWidth: CORNER, borderTopWidth: CORNER },
  topRight: { right: 6, top: 6, borderRightWidth: CORNER, borderTopWidth: CORNER },
  bottomLeft: { left: 6, bottom: 6, borderLeftWidth: CORNER, borderBottomWidth: CORNER },
  bottomRight: { right: 6, bottom: 6, borderRightWidth: CORNER, borderBottomWidth: CORNER },
  analyzing: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
  },
  hint: {
    color: colors.textMuted,
    fontSize: font.small,
    textAlign: 'center',
    marginHorizontal: spacing.lg,
    marginTop: spacing.sm,
  },
  bottomBar: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
  },
  side: { flex: 1, alignItems: 'center' },
  shutter: {
    width: 84,
    height: 84,
    borderRadius: 42,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderWidth: 4,
    borderColor: 'rgba(255, 255, 255, 0.35)',
  },
  fieldButton: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.glass,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.7 },
});
