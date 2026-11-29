import { BlurStyle, Canvas, ClipOp, PaintStyle, Picture, Skia, TileMode, useImage, type SkCanvas, type SkImage, type SkPath } from '@shopify/react-native-skia';
import { useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useDerivedValue, useFrameCallback, useReducedMotion, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { BRAND } from '@/assets/brand/registry';
import { haptic } from '@/lib/haptics';
import { skiaReady } from '@/lib/skia-ready';
import { useAppStore } from '@/store/use-app-store';
import { launchPalette, launchRgba } from '@/theme/launch-palette';

import {
  clamp,
  easeInOutCubic,
  easeInOutSine,
  easeOutCubic,
  easeOutQuint,
  END_AT,
  evaluateLaunchScene,
  FADE_AT,
  FADE_DURATION,
  invLerp,
  LAND_AT,
  lerp,
  LOGO_H,
  LOGO_MASCOT_X,
  LOGO_MASCOT_Y,
  LOGO_W,
  MASCOT_DRAW_H,
  MASCOT_DRAW_W,
  RELEASE_AT,
  RELEASE_ORBS,
  STAGE_REF_H,
  STAGE_REF_W,
  type LogoPose,
  type MascotPose,
  type SquirclePose,
} from './uncontained-timeline';

// Cold-start launch intro: Sigmazam's "Uncontained Night" choreography on Ink's #09090D ground.
// The official mascot wakes inside an elastic dark-glass squircle, nudges the right wall with a
// tactile ripple, breathes into a crouch, dissolves the frame into peach & lunar-violet light motes,
// and arcs directly onto the 'G' of the official SiGMAZAM wordmark with a horizontal light reveal
// and cushioned micro-spring settle before dissolving seamlessly into the first screen.
//
// Once per cold launch (never on resume); skipped under Reduce Motion; yields immediately to
// onboarding, deep-links off the tabs, ringing alarms, or incoming calls; instant skip on tap.

/** Fade length when the user taps to skip or when yielding to another route. */
const QUICK_SKIP = 0.18;
/** Longest the launch cover waits for hydration before releasing anyway. */
const HOLD_LIMIT = 8;
/** Longest frame step so a slow start drops frames rather than stretching the timeline. */
const MAX_STEP = 0.25;
const RAD_TO_DEG = 180 / Math.PI;

function buildElasticSquircle(half: number, r: number, bulgeL: number, bulgeR: number, bulgeT: number, bulgeB: number): SkPath {
  'worklet';
  const b = Skia.PathBuilder.Make();
  b.moveTo(-half + r, -half);
  b.quadTo(0, -half - bulgeT, half - r, -half);
  b.quadTo(half, -half, half, -half + r);
  b.quadTo(half + bulgeR, 0, half, half - r);
  b.quadTo(half, half, half - r, half);
  b.quadTo(0, half + bulgeB, -half + r, half);
  b.quadTo(-half, half, -half, half - r);
  b.quadTo(-half - bulgeL, 0, -half, -half + r);
  b.quadTo(-half, -half, -half + r, -half);
  b.close();
  return b.detach();
}

function drawBackground(c: SkCanvas, w: number, h: number, t: number): void {
  'worklet';
  const bg = Skia.Paint();
  bg.setShader(
    Skia.Shader.MakeLinearGradient(
      { x: 0, y: 0 },
      { x: 0, y: h },
      [Skia.Color(launchPalette.groundTop), Skia.Color(launchPalette.groundMid), Skia.Color(launchPalette.groundBot)],
      [0, 0.55, 1],
      TileMode.Clamp,
    ),
  );
  c.drawRect(Skia.XYWHRect(0, 0, w, h), bg);

  // Subtle drifting nocturnal ambient orbs (lunar violet + brand peach).
  const rad = Math.max(w, h) * 0.54;
  const x1 = w * 0.24 + Math.sin(t * 0.45) * 22;
  const y1 = h * 0.28 + Math.cos(t * 0.36) * 18;
  const amb1 = Skia.Paint();
  amb1.setShader(
    Skia.Shader.MakeRadialGradient({ x: x1, y: y1 }, rad, [Skia.Color(launchPalette.ambientViolet), Skia.Color(launchPalette.clear)], null, TileMode.Clamp),
  );
  c.drawRect(Skia.XYWHRect(0, 0, w, h), amb1);

  const x2 = w * 0.78 + Math.cos(t * 0.4) * 20;
  const y2 = h * 0.7 + Math.sin(t * 0.48) * 18;
  const amb2 = Skia.Paint();
  amb2.setShader(
    Skia.Shader.MakeRadialGradient({ x: x2, y: y2 }, rad * 0.86, [Skia.Color(launchPalette.ambientPeach), Skia.Color(launchPalette.clear)], null, TileMode.Clamp),
  );
  c.drawRect(Skia.XYWHRect(0, 0, w, h), amb2);
}

function drawHaloPulse(c: SkCanvas, progress: number, cx: number, cy: number): void {
  'worklet';
  if (progress <= 0 || progress >= 1) return;
  const r = lerp(18, 146, easeOutQuint(progress));
  const a = (1 - progress) * (1 - progress) * 0.42;
  const ring = Skia.Paint();
  ring.setAntiAlias(true);
  ring.setStyle(PaintStyle.Stroke);
  ring.setStrokeWidth(1.35 * (1 - progress * 0.5));
  ring.setColor(Skia.Color(launchRgba(launchPalette.rgb.peach, a)));
  c.drawCircle(cx, cy, r, ring);
}

function drawReleaseOrbs(c: SkCanvas, dt: number): void {
  'worklet';
  if (dt <= 0) return;

  // Single pure expanding lunar-peach resonance ring.
  if (dt < 0.78) {
    const u = dt / 0.78;
    const r = lerp(72, 198, easeOutQuint(u));
    const a = (1 - u) * (1 - u) * 0.46;
    const ring = Skia.Paint();
    ring.setAntiAlias(true);
    ring.setStyle(PaintStyle.Stroke);
    ring.setStrokeWidth(lerp(2.0, 0.5, u));
    ring.setColor(Skia.Color(launchRgba(launchPalette.rgb.violet, a)));
    c.drawCircle(0, 0, r, ring);
  }

  // Restrained translucent peach & lunar-violet bokeh motes.
  for (let i = 0; i < RELEASE_ORBS.length; i++) {
    const p = RELEASE_ORBS[i];
    const ease = 1 - Math.exp(-dt * 2.7);
    const x = p.ox + p.vx * ease * 0.78 + Math.sin(dt * 1.3 + p.phase) * 8;
    const y = p.oy + p.vy * ease * 0.78 + Math.cos(dt * 1.1 + p.phase) * 6;

    const fadeIn = easeOutCubic(clamp(dt * 8, 0, 1));
    const fadeOut = 1 - easeInOutSine(invLerp(0.65, 1.9, dt));
    const a = fadeIn * fadeOut * 0.52;
    if (a <= 0.01) continue;

    const rgb = launchPalette.orbRgb[p.colorIdx];
    const rad = p.r * (0.8 + ease * 0.3);
    const mote = Skia.Paint();
    mote.setAntiAlias(true);
    mote.setShader(
      Skia.Shader.MakeRadialGradient(
        { x, y },
        rad,
        [Skia.Color(launchRgba(launchPalette.rgb.pearl, a * 0.85)), Skia.Color(launchRgba(rgb, a * 0.68)), Skia.Color(launchRgba(rgb, 0))],
        [0, 0.45, 1],
        TileMode.Clamp,
      ),
    );
    c.drawCircle(x, y, rad, mote);
  }
}

function drawBrandLogo(c: SkCanvas, logo: LogoPose, image: SkImage | null): void {
  'worklet';
  if (logo.opacity <= 0.005 || !image) return;
  const iw = image.width();
  const ih = image.height();
  if (iw <= 0 || ih <= 0) return;

  c.save();
  c.translate(logo.x, logo.y);
  if (logo.rotation !== 0) c.rotate(logo.rotation * RAD_TO_DEG, 0, 0);
  c.scale(logo.scale * logo.squashX, logo.scale * logo.squashY);

  // Quiet studio backlight behind the peeking mascot on the 'G'.
  if (logo.glow > 0.02) {
    const aura = Skia.Paint();
    aura.setAntiAlias(true);
    aura.setAlphaf(logo.opacity);
    aura.setShader(
      Skia.Shader.MakeRadialGradient(
        { x: LOGO_MASCOT_X, y: -8 },
        92,
        [
          Skia.Color(launchRgba(launchPalette.rgb.peach, 0.28 * logo.glow)),
          Skia.Color(launchRgba(launchPalette.rgb.violet, 0.13 * logo.glow)),
          Skia.Color(launchPalette.clear),
        ],
        [0, 0.55, 1],
        TileMode.Clamp,
      ),
    );
    c.drawCircle(LOGO_MASCOT_X, -8, 92, aura);
  }

  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setAlphaf(logo.opacity);

  const src = Skia.XYWHRect(0, 0, iw, ih);
  const dst = Skia.XYWHRect(-LOGO_W * 0.5, -LOGO_H * 0.5, LOGO_W, LOGO_H);

  if (logo.reveal < 0.999) {
    c.save();
    const wipeW = LOGO_W * 1.12 * logo.reveal;
    c.clipRect(Skia.XYWHRect(-LOGO_W * 0.56, -LOGO_H * 0.7, wipeW, LOGO_H * 1.4), ClipOp.Intersect, true);
    c.drawImageRect(image, src, dst, paint);
    c.restore();
  } else {
    c.drawImageRect(image, src, dst, paint);
  }

  c.restore();
}

function drawMascot(c: SkCanvas, m: MascotPose, image: SkImage | null): void {
  'worklet';
  if (m.opacity <= 0.005 || m.scale <= 0.01) return;

  c.save();
  c.translate(m.x, m.y);

  // Soft elliptical contact shadow inside the glass squircle.
  if (m.shadowAlpha > 0.01) {
    const sw = 32 * m.scale * m.squashX;
    const sh = 7 * m.scale;
    const sy = m.shadowOffsetY * m.scale;
    if (sw > 0.5 && sh > 0.5) {
      c.save();
      c.translate(0, sy);
      c.scale(1, sh / sw);
      const shadow = Skia.Paint();
      shadow.setAntiAlias(true);
      shadow.setShader(
        Skia.Shader.MakeRadialGradient(
          { x: 0, y: 0 },
          sw,
          [Skia.Color(launchRgba(launchPalette.rgb.shadow, 0.55 * m.shadowAlpha * m.opacity)), Skia.Color(launchPalette.clear)],
          null,
          TileMode.Clamp,
        ),
      );
      c.drawCircle(0, 0, sw, shadow);
      c.restore();
    }
  }

  // Dual peach + lunar-violet luminous aura behind the mascot.
  const auraR = (64 + m.glow * 44) * m.scale;
  const auraA = (0.22 + m.glow * 0.3) * m.opacity;
  const aura = Skia.Paint();
  aura.setAntiAlias(true);
  aura.setShader(
    Skia.Shader.MakeRadialGradient(
      { x: -6 * m.scale, y: -6 * m.scale },
      auraR,
      [
        Skia.Color(launchRgba(launchPalette.rgb.peach, auraA)),
        Skia.Color(launchRgba(launchPalette.rgb.violet, auraA * 0.44)),
        Skia.Color(launchRgba(launchPalette.rgb.violet, 0)),
      ],
      [0, 0.5, 1],
      TileMode.Clamp,
    ),
  );
  c.drawCircle(0, 0, auraR, aura);

  if (image) {
    const iw = image.width();
    const ih = image.height();
    if (iw > 0 && ih > 0) {
      if (m.rotation !== 0) c.rotate(m.rotation * RAD_TO_DEG, 0, 0);
      c.scale(m.scale * m.squashX, m.scale * m.squashY);
      const paint = Skia.Paint();
      paint.setAntiAlias(true);
      paint.setAlphaf(m.opacity);
      c.drawImageRect(
        image,
        Skia.XYWHRect(0, 0, iw, ih),
        Skia.XYWHRect(-MASCOT_DRAW_W * 0.5, -MASCOT_DRAW_H * 0.5, MASCOT_DRAW_W, MASCOT_DRAW_H),
        paint,
      );
    }
  }

  c.restore();
}

function drawSquircle(c: SkCanvas, box: SquirclePose, t: number): void {
  'worklet';
  if (box.opacity <= 0.005) return;

  const half = box.size * 0.5;
  const r = Math.min(38, box.size * 0.26);
  const path = buildElasticSquircle(half, r, box.bulgeL, box.bulgeR, box.bulgeT, box.bulgeB);

  c.save();
  c.translate(box.x, box.y);
  c.scale(box.scale, box.scale);

  // Frosted dark-glass surface fill.
  const fill = Skia.Paint();
  fill.setAntiAlias(true);
  fill.setAlphaf(box.opacity);
  fill.setShader(
    Skia.Shader.MakeLinearGradient(
      { x: -half, y: -half },
      { x: half, y: half },
      [Skia.Color(launchPalette.glassFillTop), Skia.Color(launchPalette.glassFillBot)],
      null,
      TileMode.Clamp,
    ),
  );
  c.drawPath(path, fill);

  // Clipped inner specular light sheen and tactile nudge ripple.
  c.save();
  c.clipPath(path, ClipOp.Intersect, true);
  const sheen = Skia.Paint();
  sheen.setAntiAlias(true);
  sheen.setAlphaf(box.opacity);
  sheen.setShader(
    Skia.Shader.MakeLinearGradient(
      { x: -half, y: -half },
      { x: half * 0.45, y: half * 0.45 },
      [Skia.Color(launchPalette.glassSheen), Skia.Color(launchPalette.clear)],
      [0, 0.55],
      TileMode.Clamp,
    ),
  );
  c.drawRect(Skia.XYWHRect(-half - 24, -half - 24, (half + 24) * 2, (half + 24) * 2), sheen);

  if (box.ripple > 0 && box.ripple < 1) {
    const rp = box.ripple;
    const ra = (1 - rp) * (1 - rp) * 0.72 * box.opacity;
    const ripple = Skia.Paint();
    ripple.setAntiAlias(true);
    ripple.setStyle(PaintStyle.Stroke);
    ripple.setStrokeWidth(1.6);
    ripple.setColor(Skia.Color(launchRgba(launchPalette.rgb.peach, ra)));
    c.drawCircle(box.rippleX, box.rippleY, 6 + rp * 54, ripple);
  }
  c.restore();

  // Crisp 1.15 pt hairline glass border.
  const border = Skia.Paint();
  border.setAntiAlias(true);
  border.setStyle(PaintStyle.Stroke);
  border.setStrokeWidth(1.15);
  border.setAlphaf(box.opacity);
  border.setColor(Skia.Color(launchPalette.glassStroke));
  c.drawPath(path, border);

  // Subtle rotating peach <-> pearl <-> lunar-violet edge glow.
  const edgeAlpha = (0.22 + box.tension * 0.78) * box.opacity;
  const ang = t * 1.45;
  const gx = Math.cos(ang) * half;
  const gy = Math.sin(ang) * half;
  const rimShader = Skia.Shader.MakeLinearGradient(
    { x: -gx, y: -gy },
    { x: gx, y: gy },
    [
      Skia.Color(launchRgba(launchPalette.rgb.violet, edgeAlpha)),
      Skia.Color(launchRgba(launchPalette.rgb.pearl, edgeAlpha * 0.28)),
      Skia.Color(launchRgba(launchPalette.rgb.peach, edgeAlpha)),
    ],
    [0, 0.5, 1],
    TileMode.Clamp,
  );

  if (box.tension > 0.02) {
    const glow = Skia.Paint();
    glow.setAntiAlias(true);
    glow.setStyle(PaintStyle.Stroke);
    glow.setStrokeWidth(2.6 + box.tension * 2.0);
    glow.setAlphaf(0.55 * box.tension * box.opacity);
    glow.setShader(rimShader);
    glow.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 7 * box.tension, true));
    c.drawPath(path, glow);
  }

  const rim = Skia.Paint();
  rim.setAntiAlias(true);
  rim.setStyle(PaintStyle.Stroke);
  rim.setStrokeWidth(1.35 + box.tension * 1.15);
  rim.setShader(rimShader);
  c.drawPath(path, rim);

  c.restore();
}

/**
 * Mounted at the root from the first render; `ready` is the root's fonts and i18n. Not drawn without
 * Skia's native side (the web export renders every route in Node, where Skia cannot draw).
 */
export function LaunchIntro({ ready }: { ready: boolean }) {
  const reduced = useReducedMotion();
  const [done, setDone] = useState(reduced || !skiaReady);
  const finish = useCallback(() => setDone(true), []);
  if (done) return null;
  return <Intro ready={ready} onDone={finish} />;
}

function Intro({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const { width, height } = useWindowDimensions();
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const mascot = useImage(BRAND.hop);
  const logo = useImage(BRAND.logo);
  const cx = safeW * 0.5;
  const cy = safeH * 0.49;
  const stageScale = Math.min(safeW / STAGE_REF_W, safeH / STAGE_REF_H);

  const hydrated = useAppStore((s) => s.hydrated);
  const ringing = useAppStore((s) => s.wake?.state === 'ringing');
  const segments = useSegments();
  const settled = ready && hydrated;
  const away = settled && ((segments.length > 0 && segments[0] !== '(tabs)') || ringing);

  const clock = useSharedValue(0);
  const fadeFrom = useSharedValue(FADE_AT);
  const fadeTo = useSharedValue(END_AT);
  const open = useSharedValue(false);
  const skipped = useSharedValue(false);
  const firedRelease = useSharedValue(false);
  const firedLand = useSharedValue(false);
  const finished = useSharedValue(false);

  const pulseHaptic = useCallback(() => {
    haptic.tap();
  }, []);

  useFrameCallback((info) => {
    // Real time: a slow start drops frames rather than stretching the launch intro.
    const now = clock.get() + Math.min((info.timeSincePreviousFrame ?? 0) / 1000, MAX_STEP);
    clock.set(now);

    if (!skipped.get()) {
      if (!firedRelease.get() && now >= RELEASE_AT) {
        firedRelease.set(true);
        scheduleOnRN(pulseHaptic);
      }
      if (!firedLand.get() && now >= LAND_AT) {
        firedLand.set(true);
        scheduleOnRN(pulseHaptic);
      }
    }

    if (now > HOLD_LIMIT) open.set(true);
    // Until fonts, locales, and store are ready the logo hovers gently and the fade waits.
    if (!open.get() && now >= fadeFrom.get()) {
      fadeFrom.set(now);
      fadeTo.set(now + FADE_DURATION);
    }
    if (now >= fadeTo.get() && !finished.get()) {
      finished.set(true);
      scheduleOnRN(onDone);
    }
  }, true);

  // The dark cover is mounted, so the native #09090D splash can fade away seamlessly.
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  const skip = useCallback(() => {
    skipped.set(true);
    open.set(true);
    const now = clock.get();
    if (now + QUICK_SKIP >= fadeTo.get()) return;
    fadeFrom.set(now);
    fadeTo.set(now + QUICK_SKIP);
  }, [skipped, open, clock, fadeFrom, fadeTo]);

  useEffect(() => {
    if (away) skip();
    else if (settled) open.set(true);
  }, [away, settled, skip, open]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => state === 'background' && onDone());
    return () => sub.remove();
  }, [onDone]);

  const picture = useDerivedValue(() => {
    const recorder = Skia.PictureRecorder();
    const canvas = recorder.beginRecording(Skia.XYWHRect(0, 0, safeW, safeH));
    const now = clock.get();
    const scene = evaluateLaunchScene(now);

    drawBackground(canvas, safeW, safeH, now);

    canvas.save();
    canvas.translate(cx, cy);
    canvas.scale(stageScale, stageScale);
    drawHaloPulse(canvas, scene.haloPulse, LOGO_MASCOT_X, LOGO_MASCOT_Y);
    drawReleaseOrbs(canvas, scene.burstDt);
    drawBrandLogo(canvas, scene.logo, logo);
    drawMascot(canvas, scene.mascot, mascot);
    drawSquircle(canvas, scene.box, now);
    canvas.restore();

    return recorder.finishRecordingAsPicture();
  }, [safeW, safeH, cx, cy, stageScale, mascot, logo]);

  const coverStyle = useAnimatedStyle(() => {
    const fade = easeInOutCubic(invLerp(fadeFrom.get(), fadeTo.get(), clock.get()));
    return {
      opacity: 1 - fade,
      transform: [{ scale: 1 + fade * 0.025 }],
    };
  });

  return (
    <Animated.View style={[styles.full, coverStyle]}>
      <StatusBar style="light" />
      <Pressable style={StyleSheet.absoluteFill} onPress={skip} accessibilityRole="button" accessibilityLabel="Sigmazam">
        <Canvas style={StyleSheet.absoluteFill}>
          <Picture picture={picture} />
        </Canvas>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  full: { ...StyleSheet.absoluteFill, zIndex: 1000, elevation: 1000, backgroundColor: launchPalette.groundTop },
});
