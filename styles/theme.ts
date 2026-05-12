export const colours = {
  ink: '#111114',
  inkSoft: '#2F3137',
  charcoal: '#25272D',
  muted: '#71717A',
  mutedLight: '#9B9AA2',
  line: '#E8E1D6',
  lineStrong: '#D9CEC0',
  cream: '#F8F4EC',
  creamDeep: '#EFE7DA',
  white: '#FFFFFF',
  surface: '#FFFCF7',
  blue: '#246BFE',
  blueDark: '#164AC7',
  blueSoft: '#EAF1FF',
  coral: '#FF624F',
  coralSoft: '#FFF0ED',
  green: '#179C75',
  greenSoft: '#EAFBF5',
  amber: '#C9821F',
  amberSoft: '#FFF3D8',
  violet: '#6D5BD0',
  violetSoft: '#F0EDFF',
  overlay: 'rgba(12,14,18,0.52)',
  glass: 'rgba(255,255,255,0.78)',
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
  md: 14,
  lg: 22,
  xl: 30,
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
  shadowColor: '#000',
  shadowOpacity: 0.08,
  shadowRadius: 18,
  shadowOffset: { width: 0, height: 10 },
  elevation: 6,
};

export const softShadow = {
  shadowColor: '#1C1A16',
  shadowOpacity: 0.06,
  shadowRadius: 14,
  shadowOffset: { width: 0, height: 8 },
  elevation: 4,
};

export const elevatedShadow = {
  shadowColor: '#111114',
  shadowOpacity: 0.14,
  shadowRadius: 26,
  shadowOffset: { width: 0, height: 14 },
  elevation: 10,
};
