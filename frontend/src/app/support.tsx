import { manualImages } from '@/catalog/images';
import { ImageViewer } from '@/components/image-viewer';

export default function SupportScreen() {
  return <ImageViewer source={manualImages.support} label="Carta de suporte do Pokémon Shuffle" />;
}
