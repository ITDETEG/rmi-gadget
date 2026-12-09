/**
 * Design tokens dell'app RMI Gadget.
 * Tutti i colori, spaziature e raggi passano da qui: niente valori "a mano" nelle schermate.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#0B1220',
    textSecondary: '#5B6475',
    background: '#F2F4F8',
    card: '#FFFFFF',
    backgroundElement: '#E8ECF2',
    backgroundSelected: '#D6DEEA',
    border: '#D9DEE7',
    accent: '#0B3D91', // blu Marina
    accentText: '#FFFFFF',
    success: '#1E7A46',
    successBg: '#E3F4EA',
    warning: '#A15C00',
    warningBg: '#FFF1DB',
    danger: '#B42318',
    dangerBg: '#FDE7E5',
    info: '#1D5FBF',
    infoBg: '#E4EEFB',
  },
  dark: {
    text: '#F3F5F9',
    textSecondary: '#A3ABBA',
    background: '#000000',
    card: '#15181E',
    backgroundElement: '#20242C',
    backgroundSelected: '#2C323D',
    border: '#2C323D',
    accent: '#6E9BFF',
    accentText: '#06122B',
    success: '#5BD18B',
    successBg: '#12301F',
    warning: '#FFB547',
    warningBg: '#36260C',
    danger: '#FF7B70',
    dangerBg: '#3A1512',
    info: '#7FB0FF',
    infoBg: '#14243D',
  },
} as const;

export type ThemeColors = { [K in keyof typeof Colors.light]: string };
export type ThemeColor = keyof typeof Colors.light;

export const Fonts = Platform.select({
  ios: { sans: 'system-ui', serif: 'ui-serif', rounded: 'ui-rounded', mono: 'ui-monospace' },
  default: { sans: 'normal', serif: 'serif', rounded: 'normal', mono: 'monospace' },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  pill: 999,
} as const;

export const Type = {
  largeTitle: { fontSize: 30, fontWeight: '700' as const },
  title: { fontSize: 22, fontWeight: '700' as const },
  headline: { fontSize: 17, fontWeight: '600' as const },
  body: { fontSize: 16, fontWeight: '400' as const },
  callout: { fontSize: 15, fontWeight: '400' as const },
  caption: { fontSize: 13, fontWeight: '500' as const },
  micro: { fontSize: 11, fontWeight: '600' as const },
};

export const MaxContentWidth = 800;
