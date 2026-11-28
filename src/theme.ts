import { TextStyle } from 'react-native';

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

export const radius = { card: 12, pill: 24 };
export const PAD = 24;
