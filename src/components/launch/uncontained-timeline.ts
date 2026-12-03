/**
 * Pure worklet-safe choreography and geometry for Sigmazam's cold-start launch intro.
 *
 * Four acts on a crisp native mobile timeline (3.24 s total, instant tap-to-skip):
 *   0.00 - 0.56 s  Serene presence inside the frosted dark-glass squircle
 *   0.56 - 1.36 s  Tactile nudge against the right elastic wall (bulge + ripple) + crouch breath
 *   1.36 - 2.26 s  Effortless glass release (ring + 18 motes) -> soaring arc onto the logo's G
 *   2.26 - 2.90 s  Micro-spring logo settle + quiet halo pulse (holds softly while app hydrates)
 *   2.90 - 3.24 s  Smooth dissolve straight into the first screen
 */

export const STAGE_REF_W = 380;
export const STAGE_REF_H = 620;

/** Official wordmark (`sigmazam-logo.png`, 1670 x 356) logical dimensions and peeking-mascot anchor. */
export const LOGO_ASPECT = 1670 / 356;
export const LOGO_W = 308;
export const LOGO_H = LOGO_W / LOGO_ASPECT;
export const LOGO_CENTER_Y = 0;
/** Measured horizontal centre of the mascot peeking over the 'G' in `sigmazam-logo.png` (25.39%). */
export const LOGO_MASCOT_X = -LOGO_W * 0.5 + LOGO_W * 0.2539;
export const LOGO_MASCOT_Y = LOGO_CENTER_Y - 11;

/** Official hopping mascot (`sigmazam-hop.png`, 577 x 640) logical draw box. */
export const MASCOT_DRAW_H = 90;
export const MASCOT_DRAW_W = MASCOT_DRAW_H * (577 / 640);

/** Key timeline cue timestamps (seconds). */
export const RELEASE_AT = 1.36;
export const LAND_AT = 2.26;
export const FADE_AT = 2.9;
export const END_AT = 3.24;
export const FADE_DURATION = END_AT - FADE_AT;

export interface MascotPose {
  x: number;
  y: number;
  scale: number;
  squashX: number;
  squashY: number;
  /** Radians; convert to degrees when passing to Skia `canvas.rotate`. */
  rotation: number;
  glow: number;
  opacity: number;
  shadowAlpha: number;
  shadowOffsetY: number;
}

export interface SquirclePose {
  x: number;
  y: number;
  size: number;
  scale: number;
  opacity: number;
  bulgeL: number;
  bulgeR: number;
  bulgeT: number;
  bulgeB: number;
  tension: number;
  ripple: number;
  rippleX: number;
  rippleY: number;
}

export interface LogoPose {
  x: number;
  y: number;
  scale: number;
  squashX: number;
  squashY: number;
  rotation: number;
  opacity: number;
  /** Left-to-right horizontal reveal fraction [0..1]. */
  reveal: number;
  glow: number;
}

export interface LaunchScene {
  mascot: MascotPose;
  box: SquirclePose;
  logo: LogoPose;
  /** Seconds since glass release (`< 0` before Act 3). */
  burstDt: number;
  /** Normalised halo pulse [0..1] after landing (`< 0` before pulse). */
  haloPulse: number;
}

export interface ReleaseOrb {
  readonly ox: number;
  readonly oy: number;
  readonly vx: number;
  readonly vy: number;
  readonly r: number;
  readonly colorIdx: 0 | 1 | 2 | 3;
  readonly phase: number;
}

export function clamp(v: number, min: number, max: number): number {
  'worklet';
  return Math.max(min, Math.min(max, v));
}

export function lerp(a: number, b: number, t: number): number {
  'worklet';
  return a + (b - a) * t;
}

export function invLerp(a: number, b: number, v: number): number {
  'worklet';
  return clamp((v - a) / (b - a), 0, 1);
}

export function easeOutCubic(t: number): number {
  'worklet';
  return 1 - Math.pow(1 - t, 3);
}

export function easeInOutCubic(t: number): number {
  'worklet';
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function easeOutQuint(t: number): number {
  'worklet';
  return 1 - Math.pow(1 - t, 5);
}

export function easeInOutSine(t: number): number {
  'worklet';
  return -(Math.cos(Math.PI * t) - 1) / 2;
}

function detHash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/** Deterministic 18-mote ring layout for the soft glass-release bokeh. */
export const RELEASE_ORBS: readonly ReleaseOrb[] = Array.from({ length: 18 }, (_, i) => {
  const ang = (i / 18) * Math.PI * 2 + (detHash(i * 3.1) - 0.5) * 0.3;
  const speed = 62 + detHash(i * 7.7) * 115;
  return {
    ox: Math.cos(ang) * 68,
    oy: Math.sin(ang) * 68,
    vx: Math.cos(ang) * speed,
    vy: Math.sin(ang) * speed - 16,
    r: 2.5 + detHash(i * 13.3) * 6.5,
    colorIdx: (i % 4) as 0 | 1 | 2 | 3,
    phase: detHash(i * 19.1) * Math.PI * 2,
  };
});

/** Computes the complete scene pose at `rawTime` seconds (safe for extended hydration holds). */
export function evaluateLaunchScene(rawTime: number): LaunchScene {
  'worklet';
  const t = Math.max(0, rawTime);

  const mascot: MascotPose = {
    x: 0,
    y: 10,
    scale: 1,
    squashX: 1,
    squashY: 1,
    rotation: 0,
    glow: 0.16,
    opacity: 1,
    shadowAlpha: 0.8,
    shadowOffsetY: 44,
  };

  const box: SquirclePose = {
    x: 0,
    y: 0,
    size: 146,
    scale: 1,
    opacity: 0,
    bulgeL: 0,
    bulgeR: 0,
    bulgeT: 0,
    bulgeB: 0,
    tension: 0,
    ripple: 0,
    rippleX: 73,
    rippleY: 10,
  };

  const logo: LogoPose = {
    x: 0,
    y: LOGO_CENTER_Y,
    scale: 1,
    squashX: 1,
    squashY: 1,
    rotation: 0,
    opacity: 0,
    reveal: 0,
    glow: 0,
  };

  let burstDt = -1;
  let haloPulse = -1;

  // Act 1 (0.00 - 0.56 s): Serene presence inside the frosted dark-glass squircle
  if (t < 0.56) {
    const boxIn = easeOutQuint(invLerp(0, 0.36, t));
    box.opacity = easeOutCubic(invLerp(0, 0.28, t));
    box.scale = lerp(0.88, 1.0, boxIn);

    const wake = easeOutCubic(invLerp(0.03, 0.38, t));
    mascot.opacity = easeOutCubic(invLerp(0.02, 0.26, t));
    mascot.scale = lerp(0.84, 0.96, wake);
    mascot.y = lerp(18, 10, wake) + Math.sin(t * 4.4) * 2.0;
    mascot.rotation = Math.sin(t * 3.4) * 0.035;
  }
  // Act 2 (0.56 - 1.36 s): Tactile nudge on the right wall + confident anticipation crouch
  else if (t < RELEASE_AT) {
    box.opacity = 1;
    if (t < 0.98) {
      const push = easeInOutCubic(invLerp(0.56, 0.74, t));
      const ret = easeOutCubic(invLerp(0.75, 0.98, t));
      const segU = invLerp(0.56, 0.98, t);
      mascot.x = lerp(0, 32, push) - lerp(0, 32, ret);
      mascot.y = 10 - Math.sin(segU * Math.PI) * 8;
      mascot.rotation = lerp(0, 0.12, push) - lerp(0, 0.12, ret);
      mascot.scale = lerp(0.96, 1.06, segU);
      mascot.glow = lerp(0.18, 0.52, segU);

      if (t >= 0.73) {
        const dtTap = t - 0.73;
        mascot.squashX = 1 - Math.exp(-dtTap * 15) * 0.1;
        mascot.squashY = 1 + Math.exp(-dtTap * 15) * 0.1;
        box.bulgeR = Math.exp(-dtTap * 8.5) * Math.sin(dtTap * 28) * 7.5;
        box.ripple = invLerp(0.73, 1.08, t);
        box.tension = clamp(0.25 + Math.exp(-dtTap * 6.0) * 0.5, 0, 1);
      }
    } else {
      // Smooth anticipation crouch before effortless release
      const u = invLerp(0.98, RELEASE_AT, t);
      const sq = easeInOutCubic(u);
      mascot.x = 0;
      mascot.y = lerp(10, 22, sq);
      mascot.scale = lerp(1.06, 1.15, sq);
      mascot.squashX = lerp(1.0, 1.18, sq);
      mascot.squashY = lerp(1.0, 0.82, sq);
      mascot.glow = lerp(0.52, 1.05, sq);
      mascot.shadowAlpha = 0.88;
      mascot.shadowOffsetY = 32;

      box.scale = lerp(1.0, 0.94, sq);
      box.bulgeT = lerp(2, 10, sq);
      box.bulgeL = lerp(1, 7, sq);
      box.bulgeR = lerp(1, 7, sq);
      box.tension = lerp(0.45, 1.0, sq);
      // Let any remaining nudge ripple decay smoothly inside the crouch
      box.ripple = invLerp(0.73, 1.08, t);
    }
  }
  // Act 3 (1.36 - 2.26 s): Effortless glass release -> soaring arc directly onto the logo's G
  else if (t < LAND_AT) {
    burstDt = t - RELEASE_AT;

    // Glass dissolves cleanly in 0.20 s
    const fade = invLerp(RELEASE_AT, RELEASE_AT + 0.2, t);
    box.opacity = Math.max(0, 1 - easeOutCubic(fade));
    box.scale = lerp(0.94, 1.28, easeOutCubic(fade));
    box.tension = 1.0;

    if (t < 1.76) {
      const u = invLerp(RELEASE_AT, 1.76, t);
      mascot.x = lerp(0, -24, easeInOutSine(u));
      mascot.y = lerp(22, -96, easeOutQuint(u));
      const stretch = Math.sin(clamp(u * 1.4, 0, 1) * Math.PI);
      mascot.scale = lerp(1.15, 0.82, u);
      mascot.squashX = 1 - stretch * 0.14;
      mascot.squashY = 1 + stretch * 0.18;
      mascot.rotation = -0.12 * Math.sin(u * Math.PI);
      mascot.glow = lerp(1.1, 0.68, easeOutCubic(u));
      mascot.shadowAlpha = 0;
    } else {
      const u = invLerp(1.76, LAND_AT, t);
      mascot.x = lerp(-24, LOGO_MASCOT_X, easeInOutCubic(u));
      mascot.y = lerp(-96, LOGO_MASCOT_Y, easeInOutCubic(u)) - Math.sin(u * Math.PI) * 28;
      mascot.scale = lerp(0.82, 0.56, easeInOutCubic(u));
      mascot.rotation = Math.sin(u * Math.PI) * -0.12;
      mascot.glow = lerp(0.68, 0.5, u);
      mascot.shadowAlpha = 0;
      mascot.opacity = 1 - easeOutCubic(invLerp(2.14, LAND_AT, t));

      // Seamless horizontal light reveal of the official logo right as the mascot meets the G
      const lu = invLerp(1.98, LAND_AT, t);
      logo.opacity = easeOutCubic(clamp(lu * 1.5, 0, 1));
      logo.reveal = easeOutQuint(lu);
      logo.scale = lerp(0.95, 1.0, easeOutCubic(lu));
      logo.glow = lu * 0.82;
    }
  }
  // Act 4 (2.26 s+): Micro-spring settle, quiet halo pulse, and calm breathing hover while loading
  else {
    burstDt = t - RELEASE_AT;
    mascot.opacity = 0;

    const dtL = t - LAND_AT;
    const sq = Math.exp(-dtL * 7.8) * Math.cos(dtL * 16);
    const breath = Math.sin(Math.max(0, t - 2.65) * 2.2);

    logo.opacity = 1;
    logo.reveal = 1;
    logo.scale = 1;
    logo.squashX = 1 + sq * 0.055;
    logo.squashY = 1 - sq * 0.055;
    logo.y = LOGO_CENTER_Y + Math.exp(-dtL * 8) * Math.sin(dtL * 14) * 2.8 + breath * 1.8;
    logo.glow = 0.8 + Math.exp(-dtL * 3.5) * 0.32;

    if (t >= 2.34) {
      haloPulse = invLerp(2.34, 3.04, t);
    }
  }

  return { mascot, box, logo, burstDt, haloPulse };
}
