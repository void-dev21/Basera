import { Platform, TextStyle, ViewStyle } from 'react-native';

// Tokens taken from the Figma variables (Basera/*).
export const colors = {
  bg: '#F7F4EE',
  ink: '#1E2A28',
  teal: '#14574F',
  tint: '#E6EFED',
  amber: '#F2A23A',
  white: '#FFFFFF',
  divider: '#E3E5E3',
  secondary: '#5D6764',
  bedBorder: '#B6D6CF',
  // Soft UI surfaces: a recessed field is a little darker than the cream page, a raised one is white.
  sunken: '#EEE9DF',
  sunkenEdge: '#DDD6C8',
};

export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
};

export const type: Record<string, TextStyle> = {
  title: { fontFamily: fonts.bold, fontSize: 28, lineHeight: 36 },
  heading: { fontFamily: fonts.semibold, fontSize: 20, lineHeight: 28 },
  action: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 24 },
  label: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20 },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 24 },
  bodySm: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  caption: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 16 },
  captionMedium: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 16 },
};

export const radius = { card: 18, pill: 28, small: 12 };
export const PAD = 24;

// Soft UI depth. One warm-ink shadow colour, three restrained levels. iOS uses shadow*, Android elevation.
const SHADOW_INK = '#3B3A33';
const level = (opacity: number, blur: number, dy: number, elev: number): ViewStyle =>
  Platform.select<ViewStyle>({
    android: { elevation: elev, shadowColor: SHADOW_INK },
    default: { shadowColor: SHADOW_INK, shadowOpacity: opacity, shadowRadius: blur, shadowOffset: { width: 0, height: dy } },
  }) as ViewStyle;

export const shadow = {
  soft: level(0.08, 12, 4, 2), // cards, raised controls
  lift: level(0.14, 14, 6, 4), // primary buttons, selected states, dialogs
  press: level(0.05, 5, 1, 1), // a control while it is being pressed
  up: Platform.select<ViewStyle>({
    android: { elevation: 8, shadowColor: SHADOW_INK },
    default: { shadowColor: SHADOW_INK, shadowOpacity: 0.07, shadowRadius: 12, shadowOffset: { width: 0, height: -4 } },
  }) as ViewStyle, // bottom navigation, casts upward
};

// A small raised control (stepper button, icon button, unselected chip): white, no border, soft shadow.
export const raised: ViewStyle = { backgroundColor: colors.white, ...shadow.soft };

// A recessed field: slightly darker than the page, with a darker top edge to suggest an inner shadow.
export const sunken: ViewStyle = {
  backgroundColor: colors.sunken,
  borderWidth: 1,
  borderColor: colors.sunkenEdge,
  borderTopColor: '#CFC8B8',
};

// Pill that is either raised (off) or teal and lifted (on).
export const pill = (on: boolean): ViewStyle => (on ? { backgroundColor: colors.teal, ...shadow.lift } : raised);
