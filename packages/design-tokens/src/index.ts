export interface ThemePalette {
  background: string;
  surface: string;
  elevatedSurface: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentHover: string;
  accentSubtle: string;
  border: string;
  borderStrong: string;
  success: string;
  warning: string;
  danger: string;
  focusRing: string;
  shadowSm: string;
  shadowMd: string;
}

export const darkPalette: ThemePalette = {
  background: '#0B0D10',
  surface: '#11151B',
  elevatedSurface: '#1B2230',
  textPrimary: '#F2F2F2',
  textSecondary: '#A7ABB3',
  textMuted: '#737B87',
  accent: '#6C8DFF',
  accentHover: '#7E9BFF',
  accentSubtle: 'rgba(108, 141, 255, 0.14)',
  border: '#252C37',
  borderStrong: '#343D4C',
  success: '#36B37E',
  warning: '#E5AA50',
  danger: '#E46D72',
  focusRing: '#6C8DFF',
  shadowSm: '0 1px 2px 0 rgba(0, 0, 0, 0.35)',
  shadowMd: '0 8px 24px -4px rgba(0, 0, 0, 0.5)',
};

export const lightPalette: ThemePalette = {
  background: '#F7F8FA',
  surface: '#FFFFFF',
  elevatedSurface: '#F0F2F6',
  textPrimary: '#161B24',
  textSecondary: '#626B78',
  textMuted: '#6B7280',
  accent: '#4569E8',
  accentHover: '#3859D6',
  accentSubtle: 'rgba(69, 105, 232, 0.1)',
  border: '#E2E6ED',
  borderStrong: '#CBD2DD',
  success: '#1F9D6B',
  warning: '#C5831F',
  danger: '#C94A50',
  focusRing: '#4569E8',
  shadowSm: '0 1px 2px 0 rgba(22, 27, 36, 0.06)',
  shadowMd: '0 8px 24px -4px rgba(22, 27, 36, 0.1)',
};

export const typography = {
  fontFamily: 'Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  monoFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
  sizes: {
    pageTitle: 30,
    sectionHeading: 22,
    cardHeading: 17,
    body: 15,
    supporting: 13,
    metadata: 12,
  },
  lineHeights: {
    pageTitle: 1.25,
    sectionHeading: 1.3,
    cardHeading: 1.35,
    body: 1.55,
    supporting: 1.45,
    metadata: 1.4,
  },
  weights: {
    regular: '400',
    medium: '500',
    semibold: '600',
    bold: '700',
  },
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  '2xl': 32,
  '3xl': 48,
} as const;

export const layout = {
  sidebarExpandedPx: 240,
  sidebarCollapsedPx: 72,
  headerHeightPx: 60,
  mobileBottomNavHeightPx: 64,
  maxContentWidthPx: 1280,
} as const;

export const radii = {
  sm: 6,
  md: 8,
  lg: 10,
  xl: 12,
} as const;

export const borders = {
  widthThin: 1,
  widthFocus: 2,
  focusOffset: 2,
} as const;

export const interaction = {
  transitionFastMs: 140,
  transitionNormalMs: 200,
  disabledOpacity: 0.5,
  minTouchTargetPx: 44,
} as const;

export type ThemeMode = 'dark' | 'light';

export const themes: Record<ThemeMode, ThemePalette> = {
  dark: darkPalette,
  light: lightPalette,
};
