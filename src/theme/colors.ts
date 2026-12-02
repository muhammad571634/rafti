
import { friendHueIndex } from '../lib/friend-color';

/**
 * Sigmazam palette — soft peach and mint, built around the Sigmazam mascot.
 * Raw values live in `palette`; screens should only use the semantic `colors` map
 * so a future dark theme / re-skin is a one-file change.
 */
export const palette = {
  // Soft peach — the whole Home + navigation identity (owner's pick, 2026-10-15: light and
  // gentle, away from the old terracotta). Fills are 200→400 with ink-brown text on them.
  apricot50: '#FFF7F0',
  apricot100: '#FFF0E4',
  apricot200: '#FFD3B1',
  apricot300: '#FFC497',
  apricot400: '#FFB37A',
  apricot500: '#F79E63',
  apricot600: '#EF8A4E',
  apricot700: '#C96A32',
  /** The brand's ink: peach text and small icons on a light ground, readable (owner 2026-11-08). */
  apricot800: '#A8531F',
  /** Text and icons on a peach fill: white would vanish on it. */
  peachInk: '#6A2F0C',
  /**
   * The one peach fill at night (owner 2026-11-18: "peach stays, but it must not glare"): the same
   * hue with less saturation and light, flat, so a button on the dark ground no longer shines.
   */
  apricotCalm: '#EBAD84',

  // Mint — Rafti's scarf: Secret Note, level-up moments
  mint50: '#EEFBF8',
  mint100: '#D9F6F0',
  mint200: '#B5EDE2',
  mint400: '#3CCFB4',
  mint500: '#1FA88F',
  mint600: '#138A75',

  // Cream — app background and Heartbeat Diary paper
  cream100: '#FFFAF1',
  cream200: '#FBF1DF',
  cream300: '#F0E2C6',

  // Caramel — Rafti's fur, warm shadows
  caramel300: '#E3BE9C',

  // Neutrals: warm lines, ink-blue text
  white: '#FFFFFF',
  gray100: '#F5F0EA',
  gray300: '#DAD1C6',
  gray400: '#B3B5C1',
  gray500: '#8D90A0',
  gray600: '#6B6F82',
  gray800: '#3A3E55',
  gray900: '#2A2E45',
  black: '#000000',

  // Shell — the currency pill
  shellSoft: '#FFF1E4',
  shellBorder: '#FFD2A8',
  shellText: '#C96A2A',

  // Status
  red: '#FF5A5A',
  redSoft: '#FFE6E3',
  green: '#3CCF8E',
  amber: '#FFB23F',
  blue: '#4D9BFF',
} as const;

const lightColors = {
  // Raw passthroughs used directly on tinted surfaces
  white: palette.white,
  black: palette.black,

  // Surfaces: iOS system grounds (owner's pick, 2026-10-16). `bg` is the grouped grey behind
  // cards, `bgPlain` the white of a plain list (Chats).
  bg: '#F2F2F7',
  bgPlain: palette.white,
  surface: palette.white,
  surfaceAlt: '#EBEBF0',
  /** Apple HIG Elevated modal/sheet surface (lighter than `surface` in Dark Mode to show depth without shadows). */
  elevated: palette.white,
  elevatedAlt: '#F2F2F7',
  overlay: 'rgba(0,0,0,0.4)',
  scrim: 'rgba(0,0,0,0.2)',
  /** Fades the chat behind a message being edited, so the field stands out. */
  veil: 'rgba(255,255,255,0.72)',
  /** The floating tab bar's frosted fill, its hairline and the current tab's capsule. */
  glass: 'rgba(255,255,255,0.94)',
  glassLine: 'rgba(0,0,0,0.10)',
  glassActive: 'rgba(120,120,128,0.14)',

  // Lines
  border: '#E5E5EA',
  /** An inset well inside a card (Gifts' code box, Photo Booth's and the frame editor's trays). */
  well: '#F2F2F7',
  /** The empty part of a progress bar. */
  track: '#E5E5EA',
  borderStrong: '#D1D1D6',
  divider: '#EFEFF4',

  // Text
  text: '#1C1C1E',
  textSecondary: '#636366',
  textMuted: '#8E8E93',
  textFaint: '#AEAEB2',
  textOnPrimary: palette.peachInk,
  /** Text or icon on an ink fill (unread count, ticked box, selected segment). */
  textOnInk: palette.white,

  // Brand (owner, 2026-11-08): one peach, #FFC497, the alarm editor's on colour, for buttons, the
  // chosen state, dots and rings in both themes; never the deep Claude-like orange (#EF8A4E). Small
  // peach text and icons on a light ground use `brandText`, the same hue made readable.
  primary: palette.apricot300,
  primaryFill: palette.apricot300,
  primarySoft: palette.apricot100,
  primarySofter: palette.apricot50,
  // Tinted text: a step darker than `primary` so it reads on white (3.8:1 vs 2.5:1).
  brandText: palette.apricot800,

  // Accent (Secret Note / relationship)
  accent: palette.mint500,
  accentSoft: palette.mint100,

  // On a photo or blurred portrait (call screens)
  onMedia: palette.white,
  onMediaMuted: 'rgba(255,255,255,0.75)',
  onMediaGlass: 'rgba(255,255,255,0.16)',
  onMediaSoft: 'rgba(255,255,255,0.88)',
  /** Hairline round a glass chip on a photo. */
  onMediaHairline: 'rgba(255,255,255,0.28)',
  /** The solid round action sitting on a photo (the Today hero's chat button). */
  onMediaButton: 'rgba(255,255,255,0.92)',
  /** Their line on a picture (the Today card, a chat on an Art wallpaper): dark glass under white words. */
  onMediaBubble: 'rgba(22,22,28,0.62)',
  /** A field drawn on a picture (the Today card's "Message", the composer on an Art wallpaper). */
  onMediaField: 'rgba(28,28,34,0.58)',
  /** Frosted glass on a picture's dark foot (Today's "Message" field) and its rim. */
  onMediaFrost: 'rgba(255,255,255,0.14)',
  onMediaRim: 'rgba(255,255,255,0.22)',
  /** Under white words that sit straight on a picture (times, notes), so a bright patch never swallows them. */
  onMediaShadow: 'rgba(0,0,0,0.6)',
  /** The Today card's light over their picture, following the user's hour (Replika's room light); none by day. */
  heroDawn: 'rgba(255,164,110,0.16)',
  heroEvening: 'rgba(255,112,84,0.14)',
  heroNight: 'rgba(16,24,72,0.34)',

  // Bond: the only place mint carries meaning (level progress, "voice ready").
  bond: palette.mint400,
  bondText: palette.mint600,
  bondSoft: palette.mint100,
  /** Bond mint that stays readable on a dark photo. */
  bondOnMedia: palette.mint200,

  // Diary
  paper: palette.cream200,
  paperLine: palette.cream300,
  paperText: palette.gray800,

  // Chat
  // Your bubble wears the brand's one peach, their bubble is white with a faint rim (owner, 2026-11-08: calm, alive).
  bubbleSelf: palette.apricot300,
  bubbleSelfText: palette.gray900,
  bubbleOther: '#FFFFFF',
  bubbleOtherRim: 'rgba(31,26,23,0.07)',
  bubbleOtherText: palette.gray900,
  bubbleTranscript: 'rgba(242,242,247,0.92)',
  bubbleTranscriptText: '#636366',

  // Nav
  tabActive: '#1C1C1E',

  // Status
  danger: palette.red,
  /** Green that stays readable as text (a credit in Shell history): iOS's accessible green. */
  successText: '#248A3D',
  dangerSoft: palette.redSoft,
  success: palette.green,
  info: palette.blue,
} as const;

/**
 * Dark mode: every token of `colors` on iOS's black grounds (owner's pick, 2026-10-16), so
 * screens must read colours from tokens.
 */
export const nightColors: Record<keyof typeof lightColors, string> = {
  ...lightColors,
  // A rich obsidian, not pure black, and cards a step above it (owner's brief, 2026-11-11: the app
  // is used most from 9 PM to 2 AM; #000 under white text tires the eye).
  bg: '#09090D',
  bgPlain: '#09090D',
  surface: '#16161E',
  surfaceAlt: '#24242E',
  /** Apple Dark Mode Elevated surface (bottom sheets, modals, popovers): one step lighter than `surface`. */
  elevated: '#1F1F2B',
  elevatedAlt: '#2A2A38',
  overlay: 'rgba(0,0,0,0.62)',
  scrim: 'rgba(0,0,0,0.56)',
  veil: 'rgba(0,0,0,0.62)',
  glass: 'rgba(30,30,32,0.94)',
  glassLine: 'rgba(255,255,255,0.16)',
  glassActive: 'rgba(255,255,255,0.12)',
  border: 'rgba(84,84,88,0.6)',
  well: 'rgba(118,118,128,0.24)',
  track: '#2A2A38',
  borderStrong: 'rgba(118,118,128,0.5)',
  divider: 'rgba(84,84,88,0.6)',
  text: '#FFFFFF',
  /** Four text levels on Apple's label ladder (audit #6): label, secondary, tertiary, placeholder. */
  textSecondary: 'rgba(235,235,245,0.62)',
  textMuted: 'rgba(235,235,245,0.55)',
  textFaint: 'rgba(235,235,245,0.55)',
  textOnPrimary: '#2B1305',
  primary: palette.apricotCalm,
  primaryFill: palette.apricotCalm,
  /** A soft selected or tinted state: Apple's neutral glass fill, the peach goes on the glyph (audit 2026-11-24 #2: peach washes read brown). */
  primarySoft: 'rgba(255,255,255,0.13)',
  primarySofter: 'rgba(118,118,128,0.24)',
  /** One peach (audit 2026-11-24 #1): the brand's own, never the brighter `apricot300`. */
  brandText: palette.apricotCalm,
  accentSoft: '#163F3A',
  bondText: '#5FE0C4',
  bondSoft: '#163F3A',
  /** Your bubble wears the brand, as iMessage wears the accent (audit #2: it was brown `#5C3A28`). */
  bubbleSelf: palette.apricotCalm,
  bubbleSelfText: '#2B1305',
  bubbleOther: '#1F1F2B',
  bubbleOtherRim: 'rgba(255,255,255,0.06)',
  bubbleOtherText: '#FFFFFF',
  bubbleTranscript: 'rgba(28,28,30,0.92)',
  bubbleTranscriptText: 'rgba(235,235,245,0.62)',
  tabActive: '#FFFFFF',
  textOnInk: '#000000',
  successText: '#30D158',
  danger: '#FF453A',
  dangerSoft: '#3A1D1D',
};

/**
 * Bedtime's own palette, the same in both themes: obsidian with smoky glass since the owner's brief
 * of 2026-11-11 (it was the dark navy of the iOS Sleep look from 2026-10-14). Alarms share it.
 */
export const sleepColors: Record<keyof typeof lightColors, string> = {
  ...lightColors,
  glass: 'rgba(26,26,34,0.75)',
  glassLine: 'rgba(255,255,255,0.18)',
  glassActive: 'rgba(255,255,255,0.12)',
  bg: '#07070B',
  bgPlain: '#07070B',
  surface: '#1A1A22',
  surfaceAlt: '#262630',
  elevated: '#22222E',
  elevatedAlt: '#2E2E3D',
  overlay: 'rgba(0,0,0,0.6)',
  scrim: 'rgba(0,0,0,0.54)',
  veil: 'rgba(7,7,11,0.7)',
  border: '#2A2A34',
  well: 'rgba(255,255,255,0.08)',
  track: '#2A2A34',
  borderStrong: '#3A3A46',
  divider: '#1E1E28',
  text: '#F4F4F8',
  textSecondary: '#A8A8B8',
  textMuted: '#8A8A9C',
  textFaint: '#8C8C9E',
  textOnPrimary: '#2B1305',
  primary: palette.apricotCalm,
  primaryFill: palette.apricotCalm,
  /** A soft selected or tinted state: Apple's neutral glass fill, the peach goes on the glyph (audit 2026-11-24 #2: peach washes read brown). */
  primarySoft: 'rgba(255,255,255,0.13)',
  primarySofter: 'rgba(118,118,128,0.24)',
  /** One peach (audit 2026-11-24 #1): the brand's own, never the brighter `apricot300`. */
  brandText: palette.apricotCalm,
  accentSoft: '#163F3A',
  bondText: '#5FE0C4',
  bondSoft: '#163F3A',
  /** Your bubble wears the brand, as iMessage wears the accent (audit #2: it was brown `#5C3A28`). */
  bubbleSelf: palette.apricotCalm,
  bubbleSelfText: '#2B1305',
  bubbleOther: '#1A1A22',
  bubbleOtherRim: 'rgba(255,255,255,0.06)',
  bubbleOtherText: '#F4F4F8',
  bubbleTranscript: 'rgba(26,26,34,0.92)',
  bubbleTranscriptText: '#A8A8B8',
  tabActive: '#F4F4F8',
  textOnInk: '#07070B',
  successText: '#30D158',
  dangerSoft: '#4A1F24',
};

/**
 * Night only (owner, 2026-11-15, docs/agent-tasks/design-audit-2026-11-15.md §8.1): the app is used
 * in the evening and its character art is lit for the dark, so every screen is night whatever the
 * phone is set to. The light sets below are kept, unreached, for a possible later setting; the root
 * layout also tells the native side (keyboard, pickers, system bars) the app is dark.
 * Paper (diary pages, polaroids, board notes) stays light in both themes, so text on it
 * uses paper ink (`paperText`, `palette.gray*`), never `text`, which turns light here.
 */
export const isDark = true;

export const colors: Record<keyof typeof lightColors, string> = isDark ? nightColors : lightColors;

/**
 * The aurora ground (owner's pick, 2026-10-21): the app's default ground from now on. Light is
 * a dawn of peach, lavender, mint and pink on warm white; dark is a northern light of teal,
 * violet, deep blue and plum on near-black. Controls on it use the glass tokens below, so the
 * colour shows through them (HIG Materials: Liquid Glass needs a rich layer underneath).
 */
const auroraLight = {
  base: '#FBF6F1',
  /** Baked into assets/images/aurora-*.png: re-run scripts/build-aurora.py after changing them. */
  blobs: ['#FFC9A3', '#C9C2FF', '#A8EBDD', '#FFD6E4'] as readonly string[],
  glass: 'rgba(255,255,255,0.46)',
  glassOn: 'rgba(255,255,255,0.78)',
  /** Top highlight and outer edge of a glass control (iOS 27: brighter rims, darker edges). */
  glassRim: 'rgba(255,255,255,0.85)',
  glassEdge: 'rgba(0,0,0,0.10)',
  /**
   * Today's widgets (owner, 2026-11-04, from a Payme screenshot): one milky colour for every widget,
   * ink on it, instead of a saturated block per module; opaque enough that the aurora's peach and
   * lavender do not make neighbours differ. A plain fill, not a blur: cheap on Android.
   */
  frost: 'rgba(255,255,255,0.72)',
  frostRim: 'rgba(255,255,255,0.9)',
  /** The selected segment's thumb. */
  thumb: '#FFFFFF',
  textMuted: '#5C5C63',
  /** Solid content on the aurora (the Chats list card); glass stays on controls. */
  card: '#FFFFFF',
  separator: 'rgba(60,60,67,0.16)',
  /** Tint of the soft shadow under cards and glass on the aurora (black in dark mode). */
  shadow: '#3C285A',
  /** Unread dots and "typing…" on the aurora: the brand's ink (owner 2026-11-08). */
  tint: palette.apricot800 as string,
  /** The pinned chat's bubble ("Race you…", the typing dots). */
  bubble: 'rgba(255,255,255,0.9)',
  /** The light ring round a pinned avatar. */
  ring: 'rgba(255,255,255,0.7)',
};

const auroraDark: typeof auroraLight = {
  base: '#05060F',
  blobs: ['#0F7F72', '#4B32B8', '#123A8C', '#7A2466'],
  glass: 'rgba(255,255,255,0.10)',
  glassOn: 'rgba(255,255,255,0.22)',
  glassRim: 'rgba(255,255,255,0.28)',
  glassEdge: 'rgba(0,0,0,0.6)',
  frost: 'rgba(255,255,255,0.12)',
  frostRim: 'rgba(255,255,255,0.24)',
  thumb: 'rgba(255,255,255,0.24)',
  textMuted: '#B4B4BE',
  card: '#1C1C1E',
  separator: 'rgba(84,84,88,0.5)',
  shadow: '#000000',
  tint: '#FFB27A',
  bubble: 'rgba(44,44,46,0.92)',
  ring: 'rgba(255,255,255,0.14)',
};

export const aurora = isDark ? auroraDark : auroraLight;

/**
 * Each module's own colour (owner's ask, 2026-10-24, from HIG Color and Branding). Apple gives an
 * app one accent colour for actions and status, and each kind of content its own hue (Health's
 * categories, Settings' icons). Our accent is the logo's apricot (`colors.primary`: buttons,
 * selection, unread dots), so no module wears orange except the Store, which takes the brand
 * itself, as the App Store wears Apple's blue. Mint stays the bond's.
 *
 * `moduleColors` is the app-icon gradient (Today's tiles and widgets): light at the top, deep at
 * the bottom where a widget's white text sits (3.5:1 or more).
 */
export const moduleColors: Record<string, readonly [string, string]> = {
  calls: ['#4CD964', '#17903D'],
  diary: ['#C9A47A', '#8C6A44'],
  date: ['#FF5A7E', '#E0194B'],
  sleep: ['#7A77FF', '#3F3CC4'],
  store: [palette.apricotCalm, palette.apricotCalm],
  photo: ['#4F8DFF', '#0052D9'],
  contacts: ['#A8A8B0', '#6B6B72'],
  gifts: ['#FF5C7A', '#D91E4A'],
  radio: ['#C86BF5', '#8A2FCC'],
  board: ['#5AC8FA', '#1A7FC9'],
  bond: ['#3CCFB4', '#13866F'],
  // Only ever an icon (the sealed note row), never under text.
  note: ['#FFD84D', '#F0A800'],
};

/**
 * iOS system colours (UIColor.systemRed … systemGray) with the variants iOS gives them in dark
 * mode, plus the tertiary fill and a switch thumb. Every Settings-style tile, status colour and
 * call control takes its hue from here, never from a new hex, so dark mode gets Apple's tones.
 */
const systemColorsNight = {
      red: '#FF453A',
      orange: '#FF9F0A',
      yellow: '#FFD60A',
      green: '#30D158',
      mint: '#63E6E2',
      teal: '#40C8E0',
      cyan: '#64D2FF',
      blue: '#0A84FF',
      indigo: '#5E5CE6',
      purple: '#BF5AF2',
      pink: '#FF375F',
      brown: '#AC8E68',
      gray: '#98989D',
      gray2: '#636366',
      fill: 'rgba(118,118,128,0.24)',
      thumb: '#636366',
};

const systemColorsDay = {
      red: '#FF3B30',
      orange: '#FF9500',
      yellow: '#FFCC00',
      green: '#34C759',
      mint: '#00C7BE',
      teal: '#30B0C7',
      cyan: '#32ADE6',
      blue: '#007AFF',
      indigo: '#5856D6',
      purple: '#AF52DE',
      pink: '#FF2D55',
      brown: '#A2845E',
      gray: '#8E8E93',
      gray2: '#AEAEB2',
      fill: 'rgba(118,118,128,0.12)',
      thumb: '#FFFFFF',
};

export const systemColors = isDark ? systemColorsNight : systemColorsDay;

/** The glyph on a Settings-style tile: white on a system colour, the brand's ink on the brand's peach (white reads 1.9:1 there). */
export const glyphOn = (fill: string) => (fill === palette.apricotCalm ? '#2B1305' : palette.white);

/**
 * The same hues as flat iOS system colours, with their dark-mode variants, for Settings-style row
 * tiles (chat "+" menu, Us moments, notifications, Shell history, the publish sheet), as iOS pairs
 * a gradient app icon with a flat Settings icon of the same colour.
 */
export const moduleFills: Record<string, string> = {
  calls: systemColors.green,
  diary: systemColors.brown,
  date: systemColors.pink,
  sleep: systemColors.indigo,
  store: isDark ? palette.apricotCalm : palette.apricot600,
  photo: systemColors.blue,
  contacts: systemColors.gray,
  // Pink, not red (owner, 2026-11-24): red stays for delete, errors and badges (HIG: one colour, one meaning).
  gifts: systemColors.pink,
  radio: systemColors.purple,
  board: systemColors.cyan,
  bond: systemColors.mint,
  note: palette.apricotCalm,
};

/**
 * The Store on the aurora (canvas "Store: Plans and Shells", 2026-10-22): the colours the canvas
 * uses beyond the aurora tokens. Peach is the brand (buy buttons, offer tags), violet is Pro.
 */
export const storeColors = isDark
  ? {
      ring: 'rgba(235,235,245,0.34)',
      tint: palette.apricotCalm,
      onTint: '#2B1305',
      faint: '#8E8E9A',
      peachSoft: 'rgba(235,173,132,0.18)',
      peachInk: palette.apricotCalm,
      violetSoft: '#2E1A3C',
      violetInk: '#D9A6F5',
      inkTag: palette.white,
      inkTagText: '#1C1C1E',
      greyTag: systemColors.fill,
      proColumn: 'rgba(166,75,214,0.16)',
      proInk: '#D9A6F5',
      cta: palette.apricotCalm,
      ctaInk: '#2B1305',
      barLine: 'rgba(255,255,255,0.16)',
    }
  : {
      ring: 'rgba(60,60,67,0.3)',
      tint: palette.apricot300,
      onTint: palette.peachInk,
      faint: '#AEAEB2',
      peachSoft: palette.apricot100,
      peachInk: '#A8531F',
      violetSoft: '#F3E8FB',
      violetInk: '#8E3BB8',
      inkTag: '#1C1C1E',
      inkTagText: palette.white,
      greyTag: systemColors.fill,
      proColumn: 'rgba(91,63,217,0.07)',
      proInk: '#5B3FD9',
      cta: palette.apricot400,
      ctaInk: palette.peachInk,
      barLine: 'rgba(0,0,0,0.12)',
    };

/** Gradients used on hero surfaces (expo-linear-gradient `colors` prop). */
export const gradients = {
  /** The primary button: one flat peach (a lighter top read as a shine, owner 2026-11-18). */
  primary: isDark ? ([palette.apricotCalm, palette.apricotCalm] as const) : ([palette.apricot300, palette.apricot300] as const),
  /**
   * A call's ground under the friend's blurred picture: cinematic obsidian, the same in both themes
   * (owner's brief, 2026-11-11: calls are always dark). It was a pale sky.
   */
  call: ['#1B1B26', '#0E0E15', '#07070B'] as const,
  /** The wake-up alarm's ringing screen: sunrise. */
  wake: ['#F6C89F', '#E9A27E', '#B9739A'] as const,
  /**
   * Left-to-right shade under the Today hero's copy, so white text reads on any scene.
   * Not decoration: it is the one gradient the flat design allows. Stops: `gradientStops`.
   */
  heroScrim: ['rgba(24,22,38,0.62)', 'rgba(24,22,38,0.28)', 'rgba(24,22,38,0)'] as const,
  /** The Today card's shade, top to bottom: the name on top, their line and the field at the bottom. */
  portraitCardScrim: ['rgba(15,18,32,0.45)', 'rgba(15,18,32,0)', 'rgba(15,18,32,0.2)', 'rgba(15,18,32,0.86)'] as const,
  /** The Today picture from the screen's top: dark under the status bar and top row, clear on the face, dark under the words. */
  heroTopScrim: ['rgba(15,18,32,0.55)', 'rgba(15,18,32,0)', 'rgba(15,18,32,0.12)', 'rgba(15,18,32,0.9)'] as const,
  /** Shade on the hero's leading side, where the name and their line sit; the friend stands clear on the trailing side. */
  heroSideScrim: ['rgba(15,18,32,0.5)', 'rgba(15,18,32,0)'] as const,
  /**
   * Top to bottom over an Art wallpaper in a chat: dark under the header, the picture clear, then
   * dark under the conversation, the controls and the composer. Stops: `gradientStops`.
   */
  pictureScrim: ['rgba(10,10,14,0.6)', 'rgba(10,10,14,0.05)', 'rgba(10,10,14,0.3)', 'rgba(10,10,14,0.82)', 'rgba(10,10,14,0.94)'] as const,
  /** Where the conversation ends on a picture (iOS has no fading edge): a soft dark valley. */
  pictureEdge: ['rgba(10,10,14,0)', 'rgba(10,10,14,0.5)', 'rgba(10,10,14,0)'] as const,
  /** Pro's own colour: violet into peach, on the Pro card, the Pro pill and a chosen Pro plan. */
  pro: ['#5B3FD9', '#A64BD6', '#F0795A'] as const,
} as const;

/** `locations` for the gradients above that do not spread their colours evenly. */
export const gradientStops = {
  heroScrim: [0, 0.45, 0.7] as const,
  portraitCardScrim: [0, 0.24, 0.4, 1] as const,
  heroTopScrim: [0, 0.22, 0.46, 1] as const,
  heroSideScrim: [0, 0.62] as const,
  pictureScrim: [0, 0.2, 0.4, 0.66, 1] as const,
  pictureEdge: [0, 0.38, 1] as const,
} as const;

/**
 * Apple's "system" grounds (HIG Color, iOS: primary for the view, secondary for the content grouped
 * on it), the owner's pick for the main tabs (2026-11-08, option B): a white view with
 * secondary-grey cards, black with #1C1C1E at night. Today first; Chats, Us and Find follow.
 */
const darkSystemGround = {
      ground: '#09090D',
      card: '#16161E',
      label: '#FFFFFF',
      secondaryLabel: 'rgba(235,235,245,0.6)',
      fill: systemColorsNight.fill,
      /** A dashed outline: an empty slot waiting to be filled. */
      dash: 'rgba(235,235,245,0.3)',
      /** Inside an empty slot. */
      well: 'rgba(118,118,128,0.12)',
      groundFade: ['rgba(9,9,13,0)', 'rgba(9,9,13,0.94)'] as readonly [string, string],
      /** The scroll edge under the status bar once content runs beneath it (Today's `TopEdge`). */
      topEdge: ['rgba(9,9,13,0.96)', 'rgba(9,9,13,0.8)', 'rgba(9,9,13,0)'] as readonly [string, string, string],
      /** A bar pinned over the ground (a buy button): see-through on iOS (blurred), solid on Android (no blur, so rows would ghost through). */
      bar: 'rgba(9,9,13,0.72)',
      barSolid: '#09090D',
      /** `fill` made opaque (systemGray5) for a control on a see-through bar: a disabled button. */
      fillSolid: '#2C2C2E',
    };

/**
 * The night grounds whatever the phone is set to (appearance B, owner 2026-11-11: every screen where
 * you are with a character is always dark, docs/appearance-plan.md): those screens read this, not
 * `systemGround`.
 */
export const darkGround = darkSystemGround;

export const systemGround = isDark
  ? darkSystemGround
  : {
      ground: '#FFFFFF',
      card: '#F2F2F7',
      label: '#000000',
      secondaryLabel: 'rgba(60,60,67,0.6)',
      fill: systemColors.fill,
      dash: 'rgba(60,60,67,0.29)',
      well: 'rgba(118,118,128,0.06)',
      groundFade: ['rgba(255,255,255,0)', 'rgba(255,255,255,0.94)'] as readonly [string, string],
      topEdge: ['rgba(255,255,255,0.96)', 'rgba(255,255,255,0.8)', 'rgba(255,255,255,0)'] as readonly [string, string, string],
      bar: 'rgba(255,255,255,0.78)',
      barSolid: '#FFFFFF',
      fillSolid: '#E5E5EA',
    };

/**
 * The tactile screens at night (Photo Booth, the board; owner's brief 2026-11-11, HIG Dark Mode:
 * "soften the color of white backgrounds"): a slightly warmer, softer room than the obsidian, and
 * photo paper that reads as real paper under a warm lamp instead of glaring white. By day: the ground
 * and white paper as before.
 */
export const paperRoom = isDark ? '#0E0E14' : systemGround.ground;
export const warmPaper = isDark ? '#F4F1EA' : '#FFFFFF';

/** A feature's signature look: its fill and glyph colour, a tint, its words on the ground, its hero card's gradient. */
export interface Look {
  strong: string;
  soft: string;
  text: string;
  hero: readonly [string, string];
}

const look = (strong: string, text: string, hero: readonly [string, string]): Look => ({ strong, soft: `${strong}${isDark ? '33' : '1F'}`, text, hero });

/**
 * Each feature's signature colour on the system ground (design-style §10, feature screens; HIG Color:
 * a brand colour in the content layer): its home-screen tile's hue as one hero card, the screen's
 * buttons and chips. Shells keep the Store's apricot, Plans the Pro gradient (`gradients.pro`).
 */
export const signature = {
  gifts: look(systemColors.pink, isDark ? '#FF7A93' : '#D30F45', isDark ? ['#FF5C7A', '#B3194A'] : ['#FF6482', '#FF2D55']),
  radio: look(systemColors.purple, isDark ? '#DA8FFF' : '#8944AB', isDark ? ['#B05CF0', '#6A2BB0'] : ['#C77DFF', '#8E3FD6']),
  board: look(systemColors.cyan, isDark ? '#70D7FF' : '#0071A4', isDark ? ['#4FC3F7', '#1A6FA0'] : ['#5AC8FA', '#1E9BD7']),
  photo: look(systemColors.blue, isDark ? '#409CFF' : '#0062CC', isDark ? ['#3D8BFF', '#1550B8'] : ['#4FA3FF', '#0A6CFF']),
  // Tier 1 Store Sokin brand peach (Variant A, owner 2026-11-24): matches primary CTAs across the app.
  shells: { hero: isDark ? ([palette.apricotCalm, palette.apricotCalm] as const) : (['#FFC497', '#EF8A4E'] as const), heroInk: '#2B1305' },
};

/**
 * The playful layer's ground and controls (design-style §10, owner 2026-11-07): warm cream instead
 * of the aurora on the four main tabs (warm near-black in dark mode), ink pills, soft chips.
 */
/** The playful layer's warm near-black, whatever the phone is set to (appearance B, the chats' cream at night). */
export const playfulNightGround = '#1A1613';

const playfulNight = {
      ground: playfulNightGround,
      ink: '#FFFFFF',
      /** A pill or chip that is off. */
      chip: 'rgba(255,255,255,0.10)',
      /** A pill that is on, and its text. */
      chipOn: '#FFFFFF',
      chipOnText: '#1F1A17',
      /** Round top-bar buttons. */
      round: 'rgba(255,255,255,0.10)',
      /** A dashed outline: an empty seat or slot waiting to be filled. */
      dash: 'rgba(255,255,255,0.28)',
      /** Inside an empty seat. */
      well: 'rgba(255,255,255,0.06)',
      card: '#2A2420',
      /** A group's bubble: one soft mint for every group. */
      group: { fill: '#1D5A47', ink: '#FFFFFF' },
      /** Streams' own tile in the pencil sheet. */
      plum: '#3A2C55',
      plumInk: '#FFFFFF',
      /** The red count chip (Unread) and the LIVE chip. */
      red: systemColors.red,
      /** Today's "Waiting for you" bubble and the sealed note's envelope, and what reads on them. */
      sun: '#9A4F12',
      sunInk: '#FFFFFF',
      /**
       * The tab bar's chosen tab: a grey capsule with a white glyph, as by day (owner 2026-11-09: no
       * brand colour in the tab bar; before it was the peach of the + buttons). systemGray4 at night,
       * one step lighter than the bar so it reads; opaque so Android keeps its corners.
       */
      tabOn: '#3A3A3C',
      tabOnText: '#FFFFFF',
      /** The floating tab bar's fill, a tab that is off, and the fade under the bar. */
      bar: 'rgba(28,28,30,0.94)',
      /** The bar's rim: a light edge at night, as a lit glass edge. */
      barRim: 'rgba(255,255,255,0.12)',
      tabOff: 'rgba(235,235,245,0.6)',
      groundFade: ['rgba(26,22,19,0)', 'rgba(26,22,19,0.94)'] as readonly [string, string],
};

const playfulDay = {
      ground: '#FBF6EE',
      ink: '#1F1A17',
      chip: '#F3EEE6',
      chipOn: '#1F1A17',
      chipOnText: '#FFFFFF',
      round: 'rgba(31,26,23,0.07)',
      dash: 'rgba(31,26,23,0.22)',
      well: 'rgba(255,255,255,0.5)',
      card: '#FFFFFF',
      group: { fill: '#BDEBD7', ink: '#1F1A17' },
      plum: '#2B2140',
      plumInk: '#FFFFFF',
      red: systemColors.red,
      sun: '#FFC93C',
      sunInk: '#1F1A17',
      // A light grey capsule with an ink glyph (owner 2026-11-09: the black pill read heavy): the
      // selected tab of iOS 26's monochrome tab bar, systemGray5, opaque so Android keeps its corners.
      tabOn: '#E5E5EA',
      tabOnText: '#000000',
      bar: 'rgba(255,255,255,0.94)',
      /** By day a faint dark hairline: a white rim vanishes on the white ground. */
      barRim: 'rgba(60,60,67,0.12)',
      tabOff: 'rgba(60,60,67,0.6)',
      groundFade: ['rgba(251,246,238,0)', 'rgba(251,246,238,0.94)'] as readonly [string, string],
};

export const playful = isDark ? playfulNight : playfulDay;

/** A fill and the text that reads on it (WCAG 4.5 or more, docs/main-tabs-inventory.md). */
export interface Hue {
  fill: string;
  ink: string;
}

const INK = '#1F1A17';
/**
 * The eight friend hues: a friend's bubble in Chats, their ring on pinned faces and on Us. Light
 * ones carry ink (the blue carries white); the dark-mode set is deeper, all with white.
 */
const friendHuesNight: readonly Hue[] = [
      { fill: '#9E3B32', ink: '#FFFFFF' },
      { fill: '#8A6400', ink: '#FFFFFF' },
      { fill: '#9A4F12', ink: '#FFFFFF' },
      { fill: '#2456B8', ink: '#FFFFFF' },
      { fill: '#5E4BA0', ink: '#FFFFFF' },
      { fill: '#1D7356', ink: '#FFFFFF' },
      { fill: '#9A3E62', ink: '#FFFFFF' },
      { fill: '#16707F', ink: '#FFFFFF' },
];

const friendHuesDay: readonly Hue[] = [
      { fill: '#FF6B5B', ink: INK },
      { fill: '#FFC93C', ink: INK },
      { fill: '#FF9A3C', ink: INK },
      { fill: '#2563EB', ink: '#FFFFFF' },
      { fill: '#C7B2F5', ink: INK },
      { fill: '#8FE0C0', ink: INK },
      { fill: '#FFB0C8', ink: INK },
      { fill: '#FFE07A', ink: INK },
];

export const friendHues: readonly Hue[] = isDark ? friendHuesNight : friendHuesDay;

/** A character's own hue, the same on every screen (`friendHueIndex`). */
export const friendColor = (characterId: string): Hue => friendHues[friendHueIndex(characterId, friendHues.length)];

/** A friend's colour as an accent on the system ground: glyphs, tracks and tiles (`strong`) and tints (`soft`). */
export interface Accent {
  strong: string;
  soft: string;
}

/**
 * The eight friend hues as accents, in `friendHues`' order: deep enough for a white glyph and for a
 * glyph on the ground by day, light enough on black at night (WCAG 3:1 for glyphs and tracks).
 */
const friendAccentsNight: readonly Accent[] = ['#FF7A6B', '#E8B53A', '#FF9F4A', '#6E9BFF', '#A893F0', '#4FD1A0', '#E8749C', '#5FC3D3'].map((strong) => ({ strong, soft: `${strong}33` }));
const friendAccentsDay: readonly Accent[] = ['#D93A2B', '#A67400', '#C9620A', '#2563EB', '#7B5CD6', '#1E8C63', '#D6457A', '#A07A00'].map((strong) => ({ strong, soft: `${strong}1F` }));
const friendAccents = isDark ? friendAccentsNight : friendAccentsDay;

/** A character's accent, from the same hue as `friendColor`, on every screen of their own space. */
export const friendAccent = (characterId: string): Accent => friendAccents[friendHueIndex(characterId, friendAccents.length)];

/** One of the same accents by place (0-7), for things that are not a character: Find's family roles. */
export const friendAccentAt = (index: number): Accent => friendAccents[((index % friendAccents.length) + friendAccents.length) % friendAccents.length];

/**
 * Today's widgets in the playful skin (four-tab prototype): each module's own light tint with ink
 * on it, deep tints with white in dark mode. Hues follow `moduleFills`, so a widget, its tile and
 * its Us moment read as one thing.
 */
export const moduleTints: Record<string, string> = isDark
  ? {
      calls: '#1E3A26',
      diary: '#3A2E22',
      date: '#4A1F2B',
      sleep: '#26254A',
      store: '#2A2A38',
      photo: '#1D2D4A',
      contacts: '#2E2E33',
      gifts: '#4A1F2B',
      radio: '#37244A',
      board: '#163A44',
      bond: '#163F3A',
      note: '#3A281E',
    }
  : {
      calls: '#CDEFD6',
      diary: '#EFE3D3',
      date: '#FFD9E2',
      sleep: '#DCDBF8',
      store: '#FFE3CF',
      photo: '#D6E6FF',
      contacts: '#E6E6EA',
      gifts: '#FFD9E1',
      radio: '#EEDCFA',
      board: '#C9EEF9',
      bond: '#CBF2E9',
      note: '#FFF0B8',
    };

/**
 * Today's widgets at night as stained glass over the obsidian ground (owner's brief, 2026-11-11):
 * the module's hue at 22% fading to a deeper one at 10-12%, a 1 pt rim of the hue at 28%, white
 * words. By day the widgets keep their pastel `moduleTints`; null then.
 */
export interface StainedGlass {
  from: string;
  to: string;
  rim: string;
}
const stained = (a: string, b: string, rim: string): StainedGlass => ({ from: `rgba(${a},0.22)`, to: `rgba(${b},0.11)`, rim: `rgba(${rim},0.28)` });
export const moduleGlass: Record<string, StainedGlass> | null = isDark
  ? {
      calls: stained('34,197,139', '20,83,61', '52,211,153'),
      bond: stained('20,184,166', '17,94,89', '45,212,191'),
      sleep: stained('139,92,246', '67,56,202', '167,139,250'),
      // The Store wears the brand as clear glass with a peach rim (owner, 2026-11-24): an amber stain read as a second, yellow peach.
      store: stained('255,255,255', '255,255,255', '235,173,132'),
      radio: stained('236,72,153', '157,23,77', '244,114,182'),
      diary: stained('194,106,74', '108,48,32', '235,173,132'),
      date: stained('244,63,94', '136,19,55', '251,113,133'),
      photo: stained('59,130,246', '30,64,175', '96,165,250'),
      contacts: stained('148,163,184', '51,65,85', '203,213,225'),
      gifts: stained('255,55,95', '150,20,55', '255,110,140'),
      board: stained('6,182,212', '21,94,117', '34,211,238'),
      note: stained('235,173,132', '124,62,42', '235,173,132'),
    }
  : null;

/**
 * Always-dark screens (owner's brief, 2026-11-11; HIG Dark Mode: "a permanently dark appearance
 * that lets the UI recede" for immersive media): the radio player and a date round, whatever the
 * phone's setting. Obsidian ground, smoky glass controls with a lit top rim, white words.
 */
export const immersive = {
  ground: '#07070B',
  glass: 'rgba(26,26,34,0.75)',
  rim: 'rgba(255,255,255,0.18)',
  card: 'rgba(26,26,34,0.75)',
  fill: 'rgba(118,118,128,0.28)',
  label: '#FFFFFF',
  secondaryLabel: 'rgba(235,235,245,0.62)',
} as const;

/** A world's folder on Find: the front and its text, and the back panel with the tab (a shade deeper). */
export interface WorldHue extends Hue {
  back: string;
}

// The circles of the cast (docs/cast-2.md): friends warm, partners pink, it's complicated violet, around you sky.
const worldHuesLight: Record<string, WorldHue> = {
  Friends: { fill: '#FFD25C', back: '#DBB54F', ink: INK },
  Partners: { fill: '#FF7AB6', back: '#DB699D', ink: INK },
  "It's complicated": { fill: '#B9A4F0', back: '#9F8DCE', ink: INK },
  'Around you': { fill: '#7CC4F5', back: '#6BA9D3', ink: INK },
};
const worldHuesDark: Record<string, WorldHue> = {
  Friends: { fill: '#8A6400', back: '#6E5000', ink: '#FFFFFF' },
  Partners: { fill: '#9A2F6B', back: '#7B2656', ink: '#FFFFFF' },
  "It's complicated": { fill: '#4B3C99', back: '#3C307A', ink: '#FFFFFF' },
  'Around you': { fill: '#1F5F8B', back: '#194C6F', ink: '#FFFFFF' },
};
/** User creations and any world without its own colour: warm sand. */
const otherWorld: WorldHue = isDark
  ? { fill: '#4A403A', back: '#3B332E', ink: '#FFFFFF' }
  : { fill: '#E4DCD2', back: '#C4BDB5', ink: INK };

/** The folder colours of the worlds (the four-tab prototype), each with ink that reads on it. */
export const worldHue = (series: string): WorldHue => (isDark ? worldHuesDark : worldHuesLight)[series] ?? otherWorld;

/** Deterministic pastel pair for an avatar with no image yet. */
export const avatarGradients = [
  ['#FFC999', '#FF9F5A'],
  ['#CFE6FF', '#6BB8FF'],
  ['#B5EDE2', '#3CCFB4'],
  ['#FFE3A3', '#FFB23F'],
  ['#E3BE9C', '#C98B5E'],
  ['#FFC7B8', '#FF8A70'],
] as const;

export type ColorToken = keyof typeof lightColors;

/**
 * Every token a screen reads, at night, whatever the phone is set to (appearance B, owner 2026-11-11):
 * the screens where you are with a character wrap themselves in `NightScope` (`src/theme/scheme.ts`)
 * and the kit reads this set there. By night the phone's own set is this one.
 */
export const night = {
  colors: nightColors,
  ground: darkSystemGround,
  playful: playfulNight,
  aurora: auroraDark,
  systemColors: systemColorsNight,
  friendColor: (characterId: string): Hue => friendHuesNight[friendHueIndex(characterId, friendHuesNight.length)],
  friendAccent: (characterId: string): Accent => friendAccentsNight[friendHueIndex(characterId, friendAccentsNight.length)],
};

/** The phone's own set (light by day, `night` at night). */
export const day: typeof night = { colors, ground: systemGround, playful, aurora, systemColors, friendColor, friendAccent };
