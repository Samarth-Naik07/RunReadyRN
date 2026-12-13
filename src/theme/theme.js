/**
 * RunReady's light and dark themes, matching the Flutter Material 3 app:
 * the RunReady blue (#3D8BF2) as accent, a soft blue-grey page in light
 * mode with white cards, and a dark blue-tinted page with lighter cards in
 * dark mode.
 *
 * Components never hard-code colours. They call useTheme() and read
 * `colors`, so the whole app switches when the phone's theme changes.
 */

import { useColorScheme } from 'react-native';

/** The RunReady blue. */
export const ACCENT = '#3D8BF2';

/** Fixed weather-icon colours, the same in both themes. */
export const WEATHER_COLORS = Object.freeze({
  sun: '#FFB300',
  cloud: '#8FB8E8',
  rain: '#3D8BF2',
});

const light = Object.freeze({
  dark: false,
  colors: {
    background: '#E4EBF3',
    card: '#FFFFFF',
    primary: ACCENT,
    onPrimary: '#FFFFFF',
    primarySoft: 'rgba(61, 139, 242, 0.12)', // pale blue circles and badges
    tonal: '#D6E3FF', // "tonal" buttons and the selected segment
    onTonal: '#0F2E57',
    text: '#1A1C20',
    textMuted: '#44474F',
    divider: '#E1E2E8',
    outline: '#74777F',
    error: '#BA1A1A',
    ripple: 'rgba(61, 139, 242, 0.16)',
  },
});

const dark = Object.freeze({
  dark: true,
  colors: {
    background: '#111318',
    card: '#282A2F',
    primary: '#A9C7FF', // lighter blue from the same seed, readable on dark
    onPrimary: '#06305F',
    primarySoft: 'rgba(169, 199, 255, 0.12)',
    tonal: '#3C4758',
    onTonal: '#D8E2F9',
    text: '#E2E2E9',
    textMuted: '#C4C6D0',
    divider: '#44474E',
    outline: '#8E9099',
    error: '#FFB4AB',
    ripple: 'rgba(169, 199, 255, 0.16)',
  },
});

export const themes = Object.freeze({ light, dark });

/**
 * Material 3 type scale (sizes and line heights in dp), used by AppText.
 */
export const typography = Object.freeze({
  displaySmall: { fontSize: 36, lineHeight: 44 },
  titleLarge: { fontSize: 22, lineHeight: 28 },
  titleMedium: { fontSize: 16, lineHeight: 24, fontWeight: '500' },
  titleSmall: { fontSize: 14, lineHeight: 20, fontWeight: '500' },
  bodyLarge: { fontSize: 16, lineHeight: 24 },
  bodyMedium: { fontSize: 14, lineHeight: 20 },
  bodySmall: { fontSize: 12, lineHeight: 16 },
  labelLarge: { fontSize: 14, lineHeight: 20, fontWeight: '500' },
  labelMedium: { fontSize: 12, lineHeight: 16, fontWeight: '500' },
  labelSmall: { fontSize: 11, lineHeight: 16, fontWeight: '500' },
});

/** The theme for the device's current light/dark setting. */
export function useTheme() {
  const scheme = useColorScheme();
  return scheme === 'dark' ? dark : light;
}

/** The widest the content column gets on tablets and in landscape. */
export const MAX_CONTENT_WIDTH = 480;

/**
 * Side padding: at least 20 on each side, and centres a phone-width column
 * on wider screens (tablets, landscape). Same rule as the Flutter app.
 */
export function contentSidePadding(screenWidth) {
  return Math.max(20, (screenWidth - MAX_CONTENT_WIDTH) / 2);
}
