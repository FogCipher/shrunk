// Shrunk — Warm & Approachable Dark Theme
// Soft dark grays (not pure black), rounded corners, friendly feel

import { Platform, StyleSheet } from 'react-native';

// ── Color Palette ────────────────────────────────────────────────────────────
export const Colors = {
  // Backgrounds (warm dark grays)
  bg: '#1c1c1e',           // Main background
  bgElevated: '#2c2c2e',   // Cards, modals, elevated surfaces
  bgInput: '#3a3a3c',      // Text inputs, search bars
  bgHover: '#3a3a3c',      // Pressed/hover state

  // Text
  text: '#f2f2f7',         // Primary text (soft white, not pure)
  textSecondary: '#a1a1a6', // Secondary / muted text
  textTertiary: '#636366',  // Hints, timestamps, disabled

  // Brand
  accent: '#e53935',        // Shrunk red
  accentLight: 'rgba(229, 57, 53, 0.15)', // Red tint backgrounds
  accentGlow: 'rgba(229, 57, 53, 0.35)',  // Red shadow/glow

  // Borders & Dividers
  border: '#38383a',        // Card borders, dividers
  borderLight: '#48484a',   // Subtle separators

  // Score colors (adjusted for dark backgrounds)
  scoreGreenBg: 'rgba(76, 175, 80, 0.15)',
  scoreGreenText: '#66bb6a',
  scoreYellowBg: 'rgba(255, 152, 0, 0.15)',
  scoreYellowText: '#ffa726',
  scoreRedBg: 'rgba(229, 57, 53, 0.18)',
  scoreRedText: '#ef5350',

  // Category badge colors (dark-friendly)
  catGeneral: { bg: 'rgba(21, 101, 192, 0.2)', text: '#64b5f6' },
  catTip: { bg: 'rgba(46, 125, 50, 0.2)', text: '#81c784' },
  catRant: { bg: 'rgba(198, 40, 40, 0.2)', text: '#ef5350' },
  catQuestion: { bg: 'rgba(230, 81, 0, 0.2)', text: '#ffb74d' },

  // Misc
  success: '#4caf50',
  successBg: 'rgba(76, 175, 80, 0.15)',
  warning: '#ff9800',
  warningBg: 'rgba(255, 152, 0, 0.12)',
  info: '#64b5f6',
  infoBg: 'rgba(33, 150, 243, 0.15)',
  overlay: 'rgba(0, 0, 0, 0.65)',
} as const;

// ── Score Badge Helper ───────────────────────────────────────────────────────
export function scoreBadgeColor(score: number) {
  if (score < 5) return { bg: Colors.scoreGreenBg, text: Colors.scoreGreenText, label: 'Minor' };
  if (score <= 15) return { bg: Colors.scoreYellowBg, text: Colors.scoreYellowText, label: 'Significant' };
  return { bg: Colors.scoreRedBg, text: Colors.scoreRedText, label: 'Severe' };
}

// ── Category Colors Helper ───────────────────────────────────────────────────
export const CATEGORY_COLORS: Record<string, { bg: string; text: string }> = {
  general: Colors.catGeneral,
  tip: Colors.catTip,
  rant: Colors.catRant,
  question: Colors.catQuestion,
};

// ── Spacing ──────────────────────────────────────────────────────────────────
export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

// ── Border Radius ────────────────────────────────────────────────────────────
export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;

// ── Shadow / Elevation ───────────────────────────────────────────────────────
export function cardShadow(intensity: 'light' | 'medium' | 'strong' = 'medium') {
  const opacity = intensity === 'light' ? 0.15 : intensity === 'medium' ? 0.3 : 0.5;
  const radius = intensity === 'light' ? 6 : intensity === 'medium' ? 12 : 20;
  const elevation = intensity === 'light' ? 2 : intensity === 'medium' ? 4 : 8;

  return Platform.select({
    web: { boxShadow: `0 2px ${radius}px rgba(0,0,0,${opacity})` },
    default: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: opacity,
      shadowRadius: radius,
      elevation,
    },
  });
}

export function accentShadow() {
  return Platform.select({
    web: { boxShadow: '0 4px 14px rgba(229, 57, 53, 0.35)' },
    default: {
      shadowColor: '#e53935',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.35,
      shadowRadius: 14,
      elevation: 8,
    },
  });
}

// ── Shared Styles ────────────────────────────────────────────────────────────
export const SharedStyles = StyleSheet.create({
  // Screen containers
  screen: {
    flex: 1,
    backgroundColor: Colors.bg,
  },

  // Cards
  card: {
    backgroundColor: Colors.bgElevated,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    ...cardShadow('medium'),
  },

  // Inputs
  input: {
    backgroundColor: Colors.bgInput,
    padding: 14,
    borderRadius: Radius.md,
    fontSize: 15,
    color: Colors.text,
    marginBottom: 4,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  inputError: {
    borderColor: Colors.accent,
    backgroundColor: 'rgba(229, 57, 53, 0.08)',
  },

  // Buttons
  primaryBtn: {
    backgroundColor: Colors.accent,
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: Radius.md,
    alignItems: 'center' as const,
    ...accentShadow(),
  },
  primaryBtnText: {
    color: '#fff',
    fontWeight: '700' as const,
    fontFamily: 'Inter_700Bold',
    fontSize: 16,
  },

  // Chips
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: Radius.xl,
    backgroundColor: Colors.bgInput,
  },
  chipActive: {
    backgroundColor: Colors.accent,
  },
  chipText: {
    fontSize: 13,
    color: Colors.textSecondary,
    fontWeight: '600' as const,
    fontFamily: 'Inter_600SemiBold',
  },
  chipTextActive: {
    color: '#fff',
  },

  // Centered empty/error states
  centered: {
    flex: 1,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
    padding: 40,
    backgroundColor: Colors.bg,
  },

  // Section titles
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700' as const,
    fontFamily: 'Inter_700Bold',
    color: Colors.text,
    marginBottom: 12,
  },
});

// ── Pricing ──────────────────────────────────────────────────────────────────
export const PREMIUM_PRICE = '$5/mo';
