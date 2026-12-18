import { Modal } from 'react-native';

import { useGameStore } from '@/store';
import { useSplash } from '@/store/splash';

import { Button } from './buttons';
import { DisclaimerContent } from './disclaimer-content';
import { ForestPage } from './forest-page';

/** Shows the legal notice once, on first launch, after saved data has loaded and the opening screen is gone. */
export function DisclaimerGate() {
  const hydrated = useGameStore((s) => s.hydrated);
  const accepted = useGameStore((s) => s.disclaimerAccepted);
  const accept = useGameStore((s) => s.acceptDisclaimer);
  const splashDone = useSplash((s) => s.done);
  return (
    <Modal visible={hydrated && splashDone && !accepted} animationType="fade" onRequestClose={() => undefined}>
      <ForestPage footer={<Button label="Entendi" icon="check" onPress={accept} />}>
        <DisclaimerContent />
      </ForestPage>
    </Modal>
  );
}
