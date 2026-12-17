import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text } from 'react-native';

import { Button } from '@/components/buttons';
import { colors, font, spacing } from '@/ui/theme';

export default function AboutScreen() {
  const router = useRouter();
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Poke Shuffle Score</Text>
      <Text style={styles.text}>
        Conta os pontos de partidas de Pokémon Shuffle, uma versão feita por fãs, com tema Pokémon, do jogo Forest
        Shuffle, criado por Daniel Sas (@sas_). Funciona sem internet.
      </Text>
      <Text style={styles.text}>
        Projeto pessoal, sem fins lucrativos. Pokémon e todos os nomes relacionados pertencem à The Pokémon Company,
        Nintendo, Game Freak e Creatures Inc. Este app não é afiliado a essas empresas nem à editora do Forest Shuffle.
      </Text>
      <Button label="Ver aviso legal" icon="file-document-outline" variant="secondary" onPress={() => router.push('/disclaimer')} />
      <Button label="Ver carta de suporte" icon="help-circle-outline" variant="secondary" onPress={() => router.push('/support')} />
      <Text style={styles.version}>Versão {Constants.expoConfig?.version ?? '-'}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.lg },
  title: { color: colors.text, fontSize: font.hero, fontWeight: '800' },
  text: { color: colors.textMuted, fontSize: font.body, lineHeight: 22 },
  version: { color: colors.textMuted, fontSize: font.small, textAlign: 'center' },
});
