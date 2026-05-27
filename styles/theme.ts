export const colours = {
  ink: '#181513',
  inkSoft: '#38312D',
  charcoal: '#211F24',
  muted: '#746C66',
  mutedLight: '#A79D96',
  line: '#E9DED0',
  lineStrong: '#D8C6B7',
  cream: '#FFF6E8',
  creamDeep: '#F3E6D4',
  white: '#FFFCF7',
  surface: '#FFF9F1',
  surfaceWarm: '#FFF1E4',
  coral: '#FF5F5A',
  coralDark: '#E54843',
  coralSoft: '#FFE8E4',
  teal: '#12A89E',
  tealDark: '#087E79',
  tealSoft: '#DDF7F3',
  sunset: '#FF9B50',
  sunsetSoft: '#FFE9D2',
  lavender: '#9B7CFF',
  lavenderSoft: '#EFE9FF',
  green: '#22A06B',
  greenSoft: '#E6F7EF',
  amber: '#C9821F',
  amberSoft: '#FFF0CF',
  danger: '#E54843',
  dangerSoft: '#FFE7E3',
  overlay: 'rgba(18,15,14,0.54)',
  glass: 'rgba(255,252,247,0.78)',
  glassStrong: 'rgba(255,252,247,0.9)',
  focus: '#12A89E',
  // Legacy aliases kept so existing product logic and screen styles can adopt the new palette safely.
  blue: '#12A89E',
  blueDark: '#087E79',
  blueSoft: '#DDF7F3',
  violet: '#9B7CFF',
  violetSoft: '#EFE9FF',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

export const radius = {
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 40,
  pill: 999,
};

export const typography = {
  title: {
    fontSize: 36,
    lineHeight: 42,
    fontWeight: '900' as const,
    letterSpacing: 0,
  },
  h1: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '900' as const,
    letterSpacing: 0,
  },
  h2: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '900' as const,
    letterSpacing: 0,
  },
  body: {
    fontSize: 16,
    lineHeight: 23,
    fontWeight: '400' as const,
    letterSpacing: 0,
  },
  small: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500' as const,
    letterSpacing: 0,
  },
};

export const shadow = {
  shadowColor: '#4B3023',
  shadowOpacity: 0.1,
  shadowRadius: 22,
  shadowOffset: { width: 0, height: 12 },
  elevation: 6,
};

export const softShadow = {
  shadowColor: '#4B3023',
  shadowOpacity: 0.08,
  shadowRadius: 18,
  shadowOffset: { width: 0, height: 10 },
  elevation: 4,
};

export const elevatedShadow = {
  shadowColor: '#3B241B',
  shadowOpacity: 0.18,
  shadowRadius: 30,
  shadowOffset: { width: 0, height: 18 },
  elevation: 10,
};

export const gradients = {
  sunset: [colours.coral, colours.sunset] as const,
  premium: [colours.charcoal, '#3B2D5F', colours.lavender] as const,
  lavenderGlow: [colours.lavenderSoft, colours.coralSoft, colours.sunsetSoft] as const,
  map: [colours.tealSoft, colours.lavenderSoft] as const,
};
