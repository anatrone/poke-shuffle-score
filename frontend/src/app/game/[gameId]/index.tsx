import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { CatalogIndex } from "@/catalog";
import { CardBack, CardImage } from "@/components/card-image";
import { ForestBackground } from "@/components/forest-background";
import { NameModal } from "@/components/name-modal";
import { PlayerChips } from "@/components/player-chips";
import { GlassButton, PillButton } from "@/components/round-buttons";
import { Stepper } from "@/components/stepper";
import { placementProblems, SLOTS, type Host } from "@/scoring";
import {
  addPlayer,
  removePlayer,
  renamePlayer,
  setPokecentro,
  useGame,
  useGameStore,
  useScores,
} from "@/store";
import { hostPoints, pokecentroOptions } from "@/ui/field-summary";
import { CARD_RATIO } from "@/ui/card-geometry";
import { pluralize } from "@/ui/format";
import { cellWidth, FIELD_COLUMNS, MAX_CONTENT_WIDTH } from "@/ui/responsive";
import { colors, font, radius, spacing } from "@/ui/theme";

const index = new CatalogIndex();
const TILE_PADDING = spacing.sm;
/** Under the card in a tile: its name and its points. */
const TILE_TEXT_HEIGHT = 40;

interface TileProps {
  host: Host;
  points: number;
  warning: boolean;
  onPress: () => void;
  width: number;
}

function HostTile({ host, points, warning, onPress, width }: TileProps) {
  const cardWidth = width - 2 * TILE_PADDING;
  const pokemon = SLOTS.reduce((n, s) => n + host.slots[s].length, 0);
  const name = host.cardId
    ? index.half(host.cardId, "tree").species.name
    : "Pokédex";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${points} pontos`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.tile,
        { width },
        pressed && styles.pressed,
      ]}
    >
      {host.cardId ? (
        <CardImage cardId={host.cardId} position="tree" cardWidth={cardWidth} />
      ) : (
        <CardBack cardWidth={cardWidth} />
      )}
      <Text style={styles.tileName} numberOfLines={1}>
        {name.replace("Ginásio de ", "")}
      </Text>
      <Text style={styles.tileInfo}>
        {points} pts · {pluralize(pokemon, "carta", "cartas")}
      </Text>
      {warning && (
        <View style={styles.warning}>
          <MaterialCommunityIcons
            name="alert"
            size={16}
            color={colors.warning}
          />
        </View>
      )}
    </Pressable>
  );
}

export default function FieldScreen() {
  const router = useRouter();
  const { gameId } = useLocalSearchParams<{ gameId: string }>();
  const game = useGame(gameId);
  const update = useGameStore((s) => s.update);
  const scores = useScores(game);
  const [selected, setSelected] = useState<string>();
  const [naming, setNaming] = useState<"add" | "rename" | null>(null);
  const [choosingPokecentro, setChoosingPokecentro] = useState(false);
  const centers = useMemo(
    () => pokecentroOptions(index, game?.expansions),
    [game?.expansions],
  );
  const { width } = useWindowDimensions();
  const gridWidth = Math.min(width, MAX_CONTENT_WIDTH + 2 * spacing.lg);
  const tileWidth = cellWidth(gridWidth, FIELD_COLUMNS, spacing.lg, spacing.sm);
  const tileHeight =
    (tileWidth - 2 * TILE_PADDING) * CARD_RATIO +
    2 * TILE_PADDING +
    TILE_TEXT_HEIGHT;

  if (!game) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ headerShown: false }} />
        <ForestBackground />
        <View style={styles.dim} pointerEvents="none" />
        <SafeAreaView style={styles.safe}>
          <View style={styles.header}>
            <GlassButton
              icon="arrow-left"
              label="Voltar"
              onPress={() => router.back()}
            />
          </View>
          <Text style={styles.missing}>Contagem não encontrada.</Text>
        </SafeAreaView>
      </View>
    );
  }
  const player = game.players.find((p) => p.id === selected) ?? game.players[0];
  const score = scores.find((s) => s.playerId === player?.id);
  const center =
    player &&
    (centers.find((c) => c.cardId === player.pokecentro.cardId) ?? centers[0]);

  const openHost = (hostId: string) =>
    router.push({
      pathname: "/game/[gameId]/host/[hostId]",
      params: { gameId: game.id, hostId, player: player!.id },
    });
  const addHost = () =>
    router.push({
      pathname: "/game/[gameId]/pick",
      params: {
        gameId: game.id,
        player: player!.id,
        host: "new",
        slot: "tree",
      },
    });
  const playerMenu = (playerId: string) => {
    const p = game.players.find((x) => x.id === playerId)!;
    setSelected(playerId);
    Alert.alert(p.name, undefined, [
      { text: "Renomear", onPress: () => setNaming("rename") },
      {
        text: "Remover",
        style: "destructive",
        onPress: () => update(game.id, (g) => removePlayer(g, playerId)),
      },
      { text: "Cancelar", style: "cancel" },
    ]);
  };

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <ForestBackground />
      <View style={styles.dim} pointerEvents="none" />
      <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
        <View style={styles.column}>
          <View style={styles.header}>
            <GlassButton
              icon="arrow-left"
              label="Voltar"
              onPress={() => router.back()}
            />
            <Text style={styles.title} accessibilityRole="header">
              Campo
            </Text>
            <GlassButton
              icon="help-circle-outline"
              label="Carta de suporte"
              onPress={() => router.push("/support")}
            />
            <GlassButton
              icon="trophy-outline"
              label="Resultado"
              onPress={() =>
                router.push({
                  pathname: "/game/[gameId]/results",
                  params: { gameId: game.id },
                })
              }
            />
          </View>
          <View style={styles.chipsRow}>
            <View style={styles.chips}>
              <PlayerChips
                players={game.players}
                scores={scores}
                selectedId={player?.id}
                onSelect={setSelected}
              />
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Adicionar jogador"
              hitSlop={6}
              onPress={() => setNaming("add")}
              style={({ pressed }) => [
                styles.addPlayer,
                pressed && styles.pressed,
              ]}
            >
              <MaterialCommunityIcons
                name="account-plus"
                size={22}
                color={colors.onPrimary}
              />
            </Pressable>
          </View>
          {player ? (
            <>
              <View style={styles.playerHeader}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Opções de ${player.name}`}
                  onPress={() => playerMenu(player.id)}
                  style={({ pressed }) => [
                    styles.playerButton,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.playerName} numberOfLines={1}>
                    {player.name}
                  </Text>
                  <MaterialCommunityIcons
                    name="pencil"
                    size={16}
                    color={colors.textMuted}
                  />
                </Pressable>
                <View style={styles.totalBox}>
                  <Text style={styles.total}>{score?.total ?? 0}</Text>
                  <Text style={styles.totalUnit}>pts</Text>
                </View>
              </View>
              <Text style={styles.subtitle}>
                {pluralize(player.hosts.length, "Ginásio", "Ginásios")} no campo
              </Text>
              <ScrollView
                contentContainerStyle={[styles.grid, { width: gridWidth }]}
                style={styles.gridScroll}
              >
                {player.hosts.map((h) => {
                  const solo = { ...player, hosts: [h] };
                  return (
                    <HostTile
                      key={h.id}
                      host={h}
                      width={tileWidth}
                      points={hostPoints(score, h.id)}
                      warning={placementProblems(solo, index).length > 0}
                      onPress={() => openHost(h.id)}
                    />
                  );
                })}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Adicionar Ginásio"
                  onPress={addHost}
                  style={({ pressed }) => [
                    styles.tile,
                    styles.addTile,
                    { width: tileWidth, height: tileHeight },
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={styles.addCircle}>
                    <MaterialCommunityIcons
                      name="plus"
                      size={30}
                      color={colors.onPrimary}
                    />
                  </View>
                  <Text style={styles.tileName}>Ginásio</Text>
                </Pressable>
              </ScrollView>
              <View style={styles.bottom}>
                <PillButton
                  icon="line-scan"
                  label="Escanear Ginásio"
                  primary
                  onPress={() =>
                    router.push({
                      pathname: "/game/[gameId]/scan",
                      params: { gameId: game.id, player: player.id },
                    })
                  }
                />
                <View style={styles.bar}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Pokécentro: ${center!.label}`}
                    onPress={() => setChoosingPokecentro(true)}
                    style={({ pressed }) => [
                      styles.center,
                      pressed && styles.pressed,
                    ]}
                  >
                    <MaterialCommunityIcons
                      name="hospital-building"
                      size={24}
                      color={colors.poppy}
                    />
                    <View style={styles.centerText}>
                      <Text style={styles.centerName} numberOfLines={2}>
                        {center!.label}
                      </Text>
                      <Text style={styles.centerPoints}>
                        {score?.pokecentro ?? 0} pts
                      </Text>
                    </View>
                    <MaterialCommunityIcons
                      name="chevron-down"
                      size={20}
                      color={colors.textMuted}
                    />
                  </Pressable>
                  <Stepper
                    label="no Pokécentro"
                    value={player.pokecentro.cards}
                    onChange={(cards) =>
                      update(game.id, (g) =>
                        setPokecentro(g, player.id, { cards }),
                      )
                    }
                  />
                </View>
              </View>
            </>
          ) : (
            <Text style={styles.missing}>
              Adicione um jogador para começar.
            </Text>
          )}
        </View>
      </SafeAreaView>
      <NameModal
        visible={naming !== null}
        title={naming === "rename" ? "Renomear jogador" : "Nome do jogador"}
        initial={naming === "rename" ? player?.name : ""}
        onCancel={() => setNaming(null)}
        onSave={(name) => {
          if (naming === "rename" && player)
            update(game.id, (g) => renamePlayer(g, player.id, name));
          else update(game.id, (g) => addPlayer(g, name));
          setNaming(null);
        }}
      />
      <Modal
        visible={choosingPokecentro}
        transparent
        animationType="fade"
        onRequestClose={() => setChoosingPokecentro(false)}
      >
        <Pressable
          style={styles.backdrop}
          onPress={() => setChoosingPokecentro(false)}
        >
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Pokécentro</Text>
            {centers.map((c) => (
              <Pressable
                key={c.cardId}
                accessibilityRole="button"
                accessibilityLabel={c.label}
                onPress={() => {
                  update(game.id, (g) =>
                    setPokecentro(g, player!.id, { cardId: c.cardId }),
                  );
                  setChoosingPokecentro(false);
                }}
                style={[
                  styles.option,
                  c.cardId === center?.cardId && styles.optionSelected,
                ]}
              >
                <Text style={styles.optionLabel}>{c.label}</Text>
                <Text style={styles.optionRule}>{c.rule}</Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const shadow = {
  textShadowColor: "rgba(0, 0, 0, 0.8)",
  textShadowRadius: 6,
} as const;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  dim: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(8, 20, 12, 0.55)",
  },
  safe: { flex: 1 },
  // on a tablet the whole field keeps the content width, centred
  column: {
    flex: 1,
    width: "100%",
    maxWidth: MAX_CONTENT_WIDTH + 2 * spacing.lg,
    alignSelf: "center",
  },
  missing: {
    color: colors.text,
    textAlign: "center",
    margin: spacing.xl,
    ...shadow,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  title: {
    flex: 1,
    color: colors.text,
    fontSize: font.hero,
    fontWeight: "800",
    marginLeft: spacing.xs,
    ...shadow,
  },
  chipsRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingRight: spacing.lg,
    paddingTop: spacing.sm,
  },
  chips: { flex: 1 },
  addPlayer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primary,
  },
  playerHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  playerButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    flexShrink: 1,
  },
  playerName: {
    color: colors.text,
    fontSize: font.hero,
    fontWeight: "800",
    flexShrink: 1,
    ...shadow,
  },
  totalBox: { flexDirection: "row", alignItems: "baseline", gap: 4 },
  total: { color: colors.primary, fontSize: 34, fontWeight: "900", ...shadow },
  totalUnit: {
    color: colors.primary,
    fontSize: font.body,
    fontWeight: "800",
    ...shadow,
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: font.small,
    paddingHorizontal: spacing.lg,
    ...shadow,
  },
  gridScroll: { flex: 1 },
  grid: {
    alignSelf: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    padding: spacing.lg,
  },
  tile: {
    padding: TILE_PADDING,
    borderRadius: radius.md,
    backgroundColor: colors.glass,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    alignItems: "center",
    gap: 2,
  },
  addTile: {
    justifyContent: "center",
    gap: spacing.sm,
    borderStyle: "dashed",
    borderColor: colors.primary,
  },
  addCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primary,
  },
  pressed: { opacity: 0.7 },
  tileName: {
    color: colors.text,
    fontSize: font.small,
    fontWeight: "800",
    marginTop: 4,
  },
  tileInfo: { color: colors.textMuted, fontSize: 11 },
  warning: {
    position: "absolute",
    top: spacing.xs,
    right: spacing.xs,
    padding: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.glass,
  },
  bottom: {
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    paddingVertical: spacing.xs,
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
    borderRadius: radius.lg,
    backgroundColor: colors.glass,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  center: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    flex: 1,
  },
  centerText: { flexShrink: 1 },
  centerName: { color: colors.text, fontSize: font.small, fontWeight: "700" },
  centerPoints: {
    color: colors.primary,
    fontSize: font.small,
    fontWeight: "800",
  },
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: "flex-end",
  },
  sheet: {
    width: "100%",
    maxWidth: MAX_CONTENT_WIDTH + 2 * spacing.lg,
    alignSelf: "center",
    backgroundColor: colors.surface,
    padding: spacing.lg,
    gap: spacing.sm,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  sheetTitle: {
    color: colors.text,
    fontSize: font.title,
    fontWeight: "800",
    fontStyle: "italic",
  },
  option: {
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: "rgba(8, 20, 12, 0.45)",
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  optionSelected: {
    backgroundColor: "rgba(240, 176, 64, 0.14)",
    borderColor: colors.primary,
  },
  optionLabel: { color: colors.text, fontSize: font.body, fontWeight: "700" },
  optionRule: { color: colors.textMuted, fontSize: font.small },
});
