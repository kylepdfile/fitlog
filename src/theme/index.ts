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
  tooltip: '#0b0c0f',
} as const;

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
