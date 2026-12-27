// ─────────────────────────────────────────────────────────────
// MindLink Design Tokens
// The single source of truth for every colour, font, and space
// value used across the entire app.
//
// HOW TO USE:
//   import { Colors, Typography, Spacing, BorderRadius } from '../theme';
//   Then use them in StyleSheet.create({ ... })
// ─────────────────────────────────────────────────────────────

export const Colors = {
  // ── Brand colours ──────────────────────────────────────────
  teal:      '#1D9E75',   // primary brand green
  tealLight: '#5DCAA5',   // lighter teal for secondary text
  tealDark:  '#0F6E56',   // darker teal for borders
  tealFaint: 'rgba(29,158,117,0.09)', // very faint teal for card backgrounds
  navy:      '#185FA5',   // secondary blue accent
  navyDark:  '#0C447C',

  // ── Background colours ─────────────────────────────────────
  bgDark:    '#0B1A14',   // main screen background
  bgCard:    '#0F2219',   // card / section backgrounds
  bgInput:   '#122219',   // input fields and chips

  // ── Text colours ───────────────────────────────────────────
  textPrimary:   '#E8F5F0', // headings and important text
  textSecondary: '#9FE1CB', // body text and descriptions
  textMuted:     '#5DCAA5', // hints, labels, placeholders
  textFaint:     '#2A5040', // very subtle / terms text

  // ── Status colours ─────────────────────────────────────────
  success: '#1D9E75',
  error:   '#E24B4A',
  warning: '#BA7517',

  // ── Utility ────────────────────────────────────────────────
  white:       '#FFFFFF',
  transparent: 'transparent',
  border:      'rgba(29,158,117,0.19)', // default border colour
  borderLight: 'rgba(29,158,117,0.09)', // very subtle border
};

export const Typography = {
  // ── Font families ──────────────────────────────────────────
  // These names must exactly match the expo-google-fonts export names
  serif:       'DMSerifDisplay_400Regular',
  serifItalic: 'DMSerifDisplay_400Regular_Italic',
  sans:        'DMSans_400Regular',
  sansMedium:  'DMSans_500Medium',

  // ── Font sizes ─────────────────────────────────────────────
  sizes: {
    xs:   10,  // badge labels, legal text
    sm:   12,  // secondary info, timestamps
    md:   14,  // standard body text
    lg:   16,  // slightly larger body
    xl:   20,  // section subheadings
    xxl:  28,  // screen headings
    hero: 36,  // large display text (welcome screen)
  },
};

export const Spacing = {
  xs:             4,
  sm:             8,
  md:             16,
  lg:             24,
  xl:             32,
  xxl:            48,
  screenPadding:  20, // consistent horizontal padding on all screens
};

export const BorderRadius = {
  sm:   8,
  md:   12,
  lg:   16,
  xl:   24,
  full: 9999, // creates a pill / circle shape
};
