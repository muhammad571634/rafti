import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  clamp,
  easeInOutCubic,
  easeOutCubic,
  easeOutQuint,
  END_AT,
  evaluateLaunchScene,
  FADE_AT,
  invLerp,
  LAND_AT,
  LOGO_MASCOT_X,
  LOGO_MASCOT_Y,
  RELEASE_AT,
  RELEASE_ORBS,
} from './uncontained-timeline';

describe('uncontained launch intro timeline', () => {
  it('keeps easing helpers bounded and monotonic', () => {
    assert.equal(clamp(-2, 0, 1), 0);
    assert.equal(clamp(3, 0, 1), 1);
    assert.equal(invLerp(1, 3, 2), 0.5);
    assert.equal(easeOutCubic(0), 0);
    assert.equal(easeOutCubic(1), 1);
    assert.equal(easeOutQuint(0), 0);
    assert.equal(easeOutQuint(1), 1);
    assert.equal(easeInOutCubic(0), 0);
    assert.equal(easeInOutCubic(0.5), 0.5);
    assert.equal(easeInOutCubic(1), 1);
    assert.ok(easeOutQuint(0.3) > easeOutCubic(0.3));
  });

  it('produces 18 deterministic, finite release orbs with valid palette slots', () => {
    assert.equal(RELEASE_ORBS.length, 18);
    for (const orb of RELEASE_ORBS) {
      assert.ok(Number.isFinite(orb.ox) && Number.isFinite(orb.oy));
      assert.ok(Number.isFinite(orb.vx) && Number.isFinite(orb.vy));
      assert.ok(orb.r >= 2.5 && orb.r <= 9.1);
      assert.ok(orb.colorIdx >= 0 && orb.colorIdx <= 3);
    }
  });

  it('Act 1: fades the frosted squircle and mascot in from zero with logo hidden', () => {
    const start = evaluateLaunchScene(0);
    assert.equal(start.box.opacity, 0);
    assert.equal(start.mascot.opacity, 0);
    assert.equal(start.logo.opacity, 0);
    assert.ok(start.burstDt < 0);

    const mid = evaluateLaunchScene(0.3);
    assert.ok(mid.box.opacity > 0.9);
    assert.ok(mid.box.scale > 0.95 && mid.box.scale <= 1.0);
    assert.ok(mid.mascot.opacity > 0.9);
    assert.equal(mid.logo.opacity, 0);
  });

  it('Act 2: nudges the right elastic wall with bulge + ripple, then crouches at peak tension', () => {
    const tap = evaluateLaunchScene(0.77);
    assert.ok(tap.mascot.x > 18);
    assert.ok(tap.box.bulgeR > 0);
    assert.ok(tap.box.ripple > 0 && tap.box.ripple < 1);
    assert.ok(tap.box.tension > 0.25);

    const crouch = evaluateLaunchScene(RELEASE_AT - 0.02);
    assert.equal(crouch.mascot.x, 0);
    assert.ok(crouch.mascot.squashX > 1.12);
    assert.ok(crouch.mascot.squashY < 0.88);
    assert.ok(crouch.box.tension > 0.9);
    assert.ok(crouch.box.bulgeT > 8);
  });

  it('Act 3: dissolves the glass, emits bokeh orbs, and arcs the mascot into the logo G', () => {
    const burst = evaluateLaunchScene(RELEASE_AT + 0.1);
    assert.ok(burst.burstDt > 0);
    assert.ok(burst.box.opacity < 0.5);
    assert.ok(burst.box.scale > 1.05);
    assert.ok(burst.mascot.y < 10);

    const approach = evaluateLaunchScene(LAND_AT - 0.04);
    assert.equal(approach.box.opacity, 0);
    assert.ok(Math.abs(approach.mascot.x - LOGO_MASCOT_X) < 10);
    assert.ok(Math.abs(approach.mascot.y - LOGO_MASCOT_Y) < 16);
    assert.ok(approach.mascot.opacity < 0.5);
    assert.ok(approach.logo.opacity > 0.9);
    assert.ok(approach.logo.reveal > 0.8);
  });

  it('Act 4: hands off cleanly to the settled logo, pulses halo, and stays stable during long hydration holds', () => {
    const landed = evaluateLaunchScene(LAND_AT + 0.05);
    assert.equal(landed.mascot.opacity, 0);
    assert.equal(landed.logo.opacity, 1);
    assert.equal(landed.logo.reveal, 1);

    const pulse = evaluateLaunchScene(2.6);
    assert.ok(pulse.haloPulse > 0 && pulse.haloPulse < 1);

    // Extended hydration hold well past END_AT stays finite and softly hovering
    const hold = evaluateLaunchScene(END_AT + 3.5);
    assert.equal(hold.logo.opacity, 1);
    assert.equal(hold.logo.reveal, 1);
    assert.ok(Number.isFinite(hold.logo.y) && Math.abs(hold.logo.y) < 3);
    assert.ok(FADE_AT < END_AT);
  });

  it('clamps negative timestamps safely without NaN', () => {
    const neg = evaluateLaunchScene(-0.5);
    assert.equal(neg.box.opacity, 0);
    assert.equal(neg.mascot.opacity, 0);
    assert.ok(Number.isFinite(neg.box.scale));
  });
});
