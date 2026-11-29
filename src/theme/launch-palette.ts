import { ink } from './ink';

export type RgbChannels = readonly [number, number, number];

/**
 * Nocturnal colour tokens for the cold-start launch intro (`src/components/launch/`).
 * Keeps every launch visual on Sigmazam's Ink night-only ground (`#09090D`),
 * calm brand peach (`#EBAD84`), and soft lunar violet (`#A78BFA`) — zero raw literals in components.
 */
export const launchPalette = {
  /** Exact match to `app.json` native splash (`#09090D`) for a zero-flash handoff. */
  groundTop: ink.ground,
  groundMid: '#0B0B11',
  groundBot: '#0E0E17',

  /** Soft drifting nocturnal background washes (lunar violet + brand peach). */
  ambientViolet: 'rgba(167,139,250,0.11)',
  ambientPeach: 'rgba(235,173,132,0.11)',

  /** Frosted dark-glass squircle surfaces and hairline specular highlights. */
  glassFillTop: 'rgba(255,255,255,0.068)',
  glassFillBot: 'rgba(167,139,250,0.024)',
  glassSheen: 'rgba(255,255,255,0.088)',
  glassStroke: 'rgba(255,255,255,0.15)',
  clear: 'rgba(0,0,0,0)',

  /** RGB channel tuples for alpha-modulated Skia shaders & glow stops. */
  rgb: {
    peach: [235, 173, 132] as RgbChannels,
    violet: [167, 139, 250] as RgbChannels,
    pearl: [255, 246, 238] as RgbChannels,
    apricotSoft: [244, 195, 163] as RgbChannels,
    violetSoft: [196, 181, 253] as RgbChannels,
    white: [255, 255, 255] as RgbChannels,
    shadow: [0, 0, 0] as RgbChannels,
  },

  /** Four harmonious Velvet Night mote colours for the glass-release bokeh. */
  orbRgb: [
    [235, 173, 132] as RgbChannels,
    [167, 139, 250] as RgbChannels,
    [244, 195, 163] as RgbChannels,
    [196, 181, 253] as RgbChannels,
  ] as readonly [RgbChannels, RgbChannels, RgbChannels, RgbChannels],
} as const;

/** Builds a CSS rgba string inside Skia/Reanimated UI worklets without hardcoding colours in screens. */
export function launchRgba(rgb: RgbChannels, alpha: number): string {
  'worklet';
  const a = Math.max(0, Math.min(1, alpha));
  return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a.toFixed(3)})`;
}
