import { Stack, useRouter } from 'expo-router';

import { DisclaimerContent } from '@/components/disclaimer-content';
import { ForestPage } from '@/components/forest-page';
import { GlassButton } from '@/components/round-buttons';

export default function DisclaimerScreen() {
  const router = useRouter();
  return (
    <ForestPage top={<GlassButton icon="arrow-left" label="Voltar" onPress={() => router.back()} />}>
      <Stack.Screen options={{ headerShown: false }} />
      <DisclaimerContent />
    </ForestPage>
  );
}
