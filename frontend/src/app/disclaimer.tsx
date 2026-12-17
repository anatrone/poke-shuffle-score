import { manualImages } from '@/catalog/images';
import { ImageViewer } from '@/components/image-viewer';

export default function DisclaimerScreen() {
  return <ImageViewer source={manualImages.disclaimer} label="Aviso legal do Pokémon Shuffle" />;
}
