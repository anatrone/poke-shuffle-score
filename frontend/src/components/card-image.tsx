import { Image } from 'expo-image';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import type { HalfPosition } from '@/catalog';
import { cardImages, manualImages } from '@/catalog/images';
import { CARD_RATIO, halfCrop } from '@/ui/card-geometry';
import { colors, radius } from '@/ui/theme';

interface Props {
  cardId: string;
  /** Which part of the card to show: the whole card ("tree") or one half. */
  position: HalfPosition;
  /** Width of the full card as drawn. */
  cardWidth: number;
  style?: StyleProp<ViewStyle>;
}

/** Shows a whole card or one of its halves, clipped from the full card image. */
export function CardImage({ cardId, position, cardWidth, style }: Props) {
  const crop = halfCrop(position, cardWidth);
  return (
    <View
      testID={`card-${cardId}-${position}`}
      style={[styles.frame, { width: crop.width, height: crop.height }, style]}>
      <Image
        source={cardImages[cardId]}
        style={{ width: crop.imageWidth, height: crop.imageHeight, marginLeft: crop.offsetX, marginTop: crop.offsetY }}
        contentFit="fill"
        recyclingKey={cardId}
      />
    </View>
  );
}

/** The back of a card: how a Pokédex (a card played face down) looks. */
export function CardBack({ cardWidth, style }: { cardWidth: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View testID="card-back" style={[styles.frame, { width: cardWidth, height: cardWidth * CARD_RATIO }, style]}>
      <Image
        source={manualImages.back}
        accessibilityLabel="Pokédex"
        style={{ width: cardWidth, height: cardWidth * CARD_RATIO }}
        contentFit="fill"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { overflow: 'hidden', borderRadius: radius.sm, backgroundColor: colors.surfaceAlt },
});
