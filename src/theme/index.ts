// All of FitLog's colours, sizes and spacing live here, so the whole look can be changed in one place.

export const colors = {
  // Navy and white, from the MultiStride logo. Orange (brand) is only for small icons, like the logo's thin line.
  bg: '#0e1a2b', // page background (the logo's navy)
  surface: '#16253b', // cards (also the chart surface)
  surface2: '#20324d', // inputs, raised bits
  line: '#2c4262', // hairlines, chart gridlines
  axis: '#3a5072', // chart baseline
  text: '#f3f6fa',
  text2: '#a3b3c9',
  accent: '#f3f6fa', // buttons, active tab, picked things (white)
  accentInk: '#0e1a2b', // text on accent
  accentSoft: 'rgba(255,255,255,0.12)', // background of a picked chip or option
  brand: '#ff6a2b', // the logo's orange: small icons, notifications
  brandSoft: 'rgba(255,106,43,0.16)', // background tile behind a brand icon
  series: '#338ced', // chart marks (validated against `surface` with the dataviz checker)
  seriesHover: '#5aa4f2',
  meterTrack: '#24395a',
  good: '#53c556',
  goodInk: '#0b1a0c',
  critical: '#eb6263',
  warn: '#f2b33d', // warnings that aren't dangerous (too little food, low protein)
  tooltip: '#08111e',
  glass: 'rgba(14,26,43,0.72)', // see-through cards on top of the background photo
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
