// Dark forest theme.
export const colors = {
  background: '#122016',
  surface: '#1C2D1F',
  surfaceAlt: '#26402A',
  border: '#36553A',
  primary: '#E8B931',
  onPrimary: '#1B1A0E',
  accent: '#6CC266',
  text: '#F2F5EE',
  textMuted: '#A9B8A6',
  danger: '#E5604D',
  warning: '#F0A23B',
  overlay: 'rgba(0, 0, 0, 0.85)',
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 6, md: 10, lg: 16, pill: 999 } as const;
export const font = { small: 13, body: 15, title: 20, hero: 28 } as const;
