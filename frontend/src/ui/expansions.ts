/* eslint-disable @typescript-eslint/no-require-imports */
import type { Expansion } from '@/catalog';

export interface ExpansionInfo {
  name: string;
  /** Which Forest Shuffle box it reskins. */
  description: string;
  /** Symbol cut from docs/manual/legend.png by pipeline.export_expansion_icons. */
  icon: number;
}

export const EXPANSION_INFO: Record<Expansion, ExpansionInfo> = {
  kanto: {
    name: 'Liga Kanto',
    description: 'Jogo base',
    icon: require('../../assets/images/expansions/kanto.png'),
  },
  johto: {
    name: 'Liga Johto',
    description: '1ª expansão (Alpine)',
    icon: require('../../assets/images/expansions/johto.png'),
  },
  hoenn: {
    name: 'Liga Hoenn',
    description: '2ª expansão (Woodland Edge)',
    icon: require('../../assets/images/expansions/hoenn.png'),
  },
  sinnoh: {
    name: 'Liga Sinnoh',
    description: '3ª expansão (Exploration)',
    icon: require('../../assets/images/expansions/sinnoh.png'),
  },
  promo: {
    name: 'Cartas promocionais',
    description: 'Baseadas em cartas promocionais da editora original',
    icon: require('../../assets/images/expansions/promo.png'),
  },
};
