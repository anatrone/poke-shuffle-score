// Forest theme, from the home screen's painting: deep greens, moss, poppies and daisies.
export const colors = {
  background: '#142617',
  surface: '#1B3324',
  surfaceAlt: '#274A31',
  border: '#436F46',
  primary: '#F0B040',
  onPrimary: '#1E1A0C',
  accent: '#9CCB5B',
  text: '#F3F1E2',
  textMuted: '#BFCBAE',
  danger: '#E0603F',
  warning: '#F0A23B',
  overlay: 'rgba(0, 0, 0, 0.85)',
  /** Translucent panels over the painting. */
  glass: 'rgba(14, 30, 20, 0.74)',
  glassBorder: 'rgba(191, 203, 174, 0.3)',
  /** Mossy round buttons at the bottom of the home screen. */
  moss: '#7E9C3E',
  mossDark: '#40561C',
  poppy: '#E2563C',
  daisy: '#F6F3E6',
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 6, md: 10, lg: 16, pill: 999 } as const;
export const font = { small: 13, body: 15, title: 20, hero: 28 } as const;
