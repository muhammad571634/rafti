/**
 * Framing the tall Cast 2.0 portraits (3:4) on their faces. Each painting puts the face somewhere else
 * (Clara's at the top right, Mia's lower down), so a picture cropped from its middle cut faces off on
 * Today and in the chat (seen on the A51, 2026-11-11). Pure maths: no React Native here.
 */

/** The tall portraits are 3:4 (assets/portraits). */
export const PORTRAIT_ASPECT = 3 / 4;

/** Where a face sits in a picture: `x` 0 left to 1 right, `y` 0 top to 1 bottom. */
export interface FacePoint {
  x: number;
  y: number;
}

/** The middle of each face in its tall portrait, measured on the paintings (2026-11-11). */
export const PORTRAIT_FACES: Record<string, FacePoint> = {
  c_milo: { x: 0.79, y: 0.17 },
  c_jace: { x: 0.68, y: 0.15 },
  c_sam: { x: 0.64, y: 0.18 },
  c_roman: { x: 0.68, y: 0.19 },
  c_ethan: { x: 0.67, y: 0.17 },
  c_clara: { x: 0.78, y: 0.09 },
  c_caleb: { x: 0.74, y: 0.14 },
  c_asher: { x: 0.72, y: 0.15 },
  c_mia: { x: 0.74, y: 0.25 },
  c_lena: { x: 0.69, y: 0.2 },
  c_victor: { x: 0.71, y: 0.11 },
  c_yuna: { x: 0.81, y: 0.16 },
};

/** The story templates' scenes (docs/nano-banana-story-templates.md), keyed by template id, measured on the paintings (2026-11-27). */
export const TEMPLATE_FACES: Record<string, FacePoint> = {
  t_noah: { x: 0.6, y: 0.27 },
  t_maya: { x: 0.58, y: 0.2 },
  t_lucas: { x: 0.62, y: 0.3 },
  t_ivy: { x: 0.62, y: 0.22 },
  t_adrian: { x: 0.52, y: 0.27 },
  t_kira: { x: 0.62, y: 0.2 },
  t_aurora: { x: 0.66, y: 0.3 },
  t_alexander: { x: 0.62, y: 0.2 },
  t_isabella: { x: 0.64, y: 0.23 },
  t_kane: { x: 0.66, y: 0.19 },
  t_raven: { x: 0.56, y: 0.5 },
  t_elliot: { x: 0.68, y: 0.35 },
  t_camille: { x: 0.58, y: 0.23 },
  t_scarlett: { x: 0.66, y: 0.23 },
  t_oliver: { x: 0.6, y: 0.29 },
  t_cassian: { x: 0.56, y: 0.25 },
  t_aiko: { x: 0.58, y: 0.33 },
  t_alaric: { x: 0.65, y: 0.28 },
  t_anya: { x: 0.6, y: 0.33 },
  t_arjun: { x: 0.63, y: 0.3 },
  t_ash: { x: 0.46, y: 0.34 },
  t_aurelian: { x: 0.65, y: 0.28 },
  t_austin: { x: 0.53, y: 0.22 },
  t_axel: { x: 0.69, y: 0.2 },
  t_bianca: { x: 0.6, y: 0.27 },
  t_callum: { x: 0.52, y: 0.25 },
  t_chloe: { x: 0.58, y: 0.28 },
  t_cole: { x: 0.52, y: 0.35 },
  t_damian: { x: 0.54, y: 0.25 },
  t_dana: { x: 0.69, y: 0.22 },
  t_daniel: { x: 0.65, y: 0.25 },
  t_dante: { x: 0.63, y: 0.25 },
  t_diego: { x: 0.65, y: 0.25 },
  t_dominic: { x: 0.65, y: 0.2 },
  t_draven: { x: 0.5, y: 0.25 },
  t_elena: { x: 0.54, y: 0.25 },
  t_elowen: { x: 0.6, y: 0.34 },
  t_ezra: { x: 0.65, y: 0.25 },
  t_felix: { x: 0.48, y: 0.22 },
  t_freya: { x: 0.56, y: 0.3 },
  t_gabriel: { x: 0.62, y: 0.25 },
  t_gideon: { x: 0.69, y: 0.27 },
  t_grace: { x: 0.56, y: 0.3 },
  t_grant: { x: 0.67, y: 0.2 },
  t_hana: { x: 0.58, y: 0.27 },
  t_hayden: { x: 0.54, y: 0.23 },
  t_henry: { x: 0.52, y: 0.2 },
  t_hugo: { x: 0.6, y: 0.27 },
  t_idris: { x: 0.48, y: 0.28 },
  t_jade: { x: 0.65, y: 0.47 },
  t_jasper: { x: 0.65, y: 0.3 },
  t_jonah: { x: 0.63, y: 0.28 },
  t_julian: { x: 0.63, y: 0.25 },
  t_june: { x: 0.71, y: 0.2 },
  t_kenji: { x: 0.6, y: 0.3 },
  t_leila: { x: 0.63, y: 0.27 },
  t_leon: { x: 0.63, y: 0.28 },
  t_lily: { x: 0.6, y: 0.23 },
  t_lorenzo: { x: 0.56, y: 0.28 },
  t_luca: { x: 0.63, y: 0.34 },
  t_lucia: { x: 0.69, y: 0.31 },
  t_lucien: { x: 0.56, y: 0.25 },
  t_lyra: { x: 0.52, y: 0.27 },
  t_malik: { x: 0.65, y: 0.27 },
  t_mara: { x: 0.52, y: 0.34 },
  t_marco: { x: 0.56, y: 0.2 },
  t_matteo: { x: 0.69, y: 0.23 },
  t_nadia: { x: 0.65, y: 0.3 },
  t_nathan: { x: 0.54, y: 0.25 },
  t_nikolai: { x: 0.54, y: 0.25 },
  t_nina: { x: 0.48, y: 0.33 },
  t_nyx: { x: 0.65, y: 0.31 },
  t_orion: { x: 0.52, y: 0.25 },
  t_owen: { x: 0.63, y: 0.25 },
  t_priya: { x: 0.58, y: 0.38 },
  t_quinn: { x: 0.71, y: 0.34 },
  t_rafael: { x: 0.66, y: 0.25 },
  t_reina: { x: 0.56, y: 0.31 },
  t_rhys: { x: 0.5, y: 0.34 },
  t_river: { x: 0.48, y: 0.31 },
  t_robin: { x: 0.63, y: 0.36 },
  t_rosa: { x: 0.56, y: 0.34 },
  t_rowan: { x: 0.65, y: 0.27 },
  t_ruby: { x: 0.56, y: 0.36 },
  t_ryder: { x: 0.65, y: 0.3 },
  t_sebastian: { x: 0.71, y: 0.2 },
  t_seraphine: { x: 0.58, y: 0.34 },
  t_serena: { x: 0.52, y: 0.34 },
  t_silas: { x: 0.63, y: 0.31 },
  t_simon: { x: 0.67, y: 0.27 },
  t_sky: { x: 0.65, y: 0.22 },
  t_sofia: { x: 0.58, y: 0.27 },
  t_talia: { x: 0.58, y: 0.3 },
  t_theo: { x: 0.67, y: 0.27 },
  t_tristan: { x: 0.52, y: 0.22 },
  t_valentina: { x: 0.65, y: 0.3 },
  t_vera: { x: 0.6, y: 0.34 },
  t_yasmin: { x: 0.52, y: 0.34 },
  t_zane: { x: 0.65, y: 0.3 },
  t_zoe: { x: 0.56, y: 0.3 },
};

/** A portrait without a measured face: the upper middle, where a painting of one person puts it. */
const UNKNOWN: FacePoint = { x: 0.5, y: 0.2 };

export const portraitFace = (characterId: string): FacePoint => PORTRAIT_FACES[characterId] ?? TEMPLATE_FACES[characterId] ?? UNKNOWN;

/** Where a face lands down a frame: its upper third, clear of a header and of words at the bottom. */
export const FACE_DOWN = 0.3;

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/**
 * The object-position (percent of the slack, as CSS and expo-image read it) that puts `face` of a
 * cover-fit picture `imageAspect` (width / height) at (`at`, `down`) of a frame `frameAspect` wide,
 * as near as the picture allows. An axis with no slack stays in the middle.
 */
export function coverFocus(face: FacePoint, imageAspect: number, frameAspect: number, at = 0.5, down = FACE_DOWN) {
  // In frame heights: cover makes the picture at least as wide and at least as tall as the frame.
  const width = Math.max(frameAspect, imageAspect);
  const height = width / imageAspect;
  const slide = (point: number, size: number, frame: number, target: number) =>
    size - frame > 1e-6 ? clamp01((point * size - target * frame) / (size - frame)) : 0.5;
  return { left: slide(face.x, width, frameAspect, at), top: slide(face.y, height, 1, down) };
}

/**
 * How many frame widths wide to draw a portrait in a frame `frameAspect` wide so its face can reach
 * `at`: 1 when the picture is already wider than the frame (it slides instead), else only as much as
 * the face needs, never more than `most` (a bigger zoom blurs the painting).
 */
export function portraitStretch(face: FacePoint, frameAspect: number, at: number, most: number) {
  if (PORTRAIT_ASPECT >= frameAspect) return 1;
  const need = Math.max(at / Math.max(face.x, 0.01), (1 - at) / Math.max(1 - face.x, 0.01));
  return Math.min(Math.max(1, most), Math.max(1, need));
}

/** Where a picture drawn `stretch` frames wide starts, so its point `faceX` lands at `at` of a `width` frame. */
export const stretchLeft = (width: number, stretch: number, at: number, faceX = 0.5) =>
  Math.min(0, Math.max(width - width * stretch, at * width - faceX * width * stretch));
