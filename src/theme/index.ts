// All of FitLog's colours, sizes and spacing live here, so the whole look can be changed in one place.

export const colors = {
  bg: '#0f1115', // page background
  surface: '#1a1c22', // cards (also the chart surface)
  surface2: '#23262e', // inputs, raised bits
  line: '#30333c', // hairlines, chart gridlines
  axis: '#474a54', // chart baseline
  text: '#efefef',
  text2: '#9c9ea6',
  accent: '#ff7a3d', // buttons, active tab
  accentInk: '#14100c', // text on accent
  series: '#338ced', // chart marks (validated against `surface` with the dataviz checker)
  seriesHover: '#5aa4f2',
  meterTrack: '#23324a',
  good: '#53c556',
  goodInk: '#0b1a0c',
  critical: '#eb6263',
  warn: '#f2b33d', // warnings that aren't dangerous (too little food, low protein)
  tooltip: '#0b0c0f',
  glass: 'rgba(17,19,24,0.7)', // see-through cards on top of the background photo
  glassLine: 'rgba(255,255,255,0.12)',
  onPhoto: 'rgba(255,255,255,0.86)', // soft text straight on the photo (section titles, dates)
} as const;

/** A soft shadow behind text that sits straight on the photo, so it stays readable on bright skies. */
export const photoTextShadow = { textShadowColor: 'rgba(0,0,0,0.6)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 8 } as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 10, md: 12, lg: 14, xl: 18, pill: 999 } as const;
export const font = {
  small: 13,
  body: 15,
  title: 17,
  h1: 24,
  big: 30,
  huge: 64,
} as const;

// Content never gets wider than this on tablets / computers.
export const maxWidth = 720;
