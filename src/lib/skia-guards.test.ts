import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const STATIC_RUNTIME_SKIA = /^\s*import\s+(?!type\b)[\s\S]*?from\s+['"]@shopify\/react-native-skia['"]/m;

describe('native Skia boot & barrel guards (Wave 1 P0-2)', () => {
  it('_layout.tsx does not statically pull @shopify/react-native-skia into boot', () => {
    const layout = readFileSync('src/app/_layout.tsx', 'utf8');
    assert.ok(!STATIC_RUNTIME_SKIA.test(layout), '_layout.tsx must not statically import @shopify/react-native-skia');
    assert.ok(
      !layout.includes("@/components/launch/launch-intro"),
      '_layout.tsx must import LaunchIntro from the skiaReady-gated barrel @/components/launch',
    );
  });

  it('skia-gated barrels guard their modules behind skiaReady', () => {
    for (const file of [
      'src/components/launch/index.ts',
      'src/components/coin-drop/index.ts',
      'src/components/level-up/index.ts',
    ]) {
      const code = readFileSync(file, 'utf8');
      assert.ok(code.includes('skiaReady'), `${file} must gate require() with skiaReady`);
      assert.ok(!STATIC_RUNTIME_SKIA.test(code), `${file} must not statically import Skia`);
    }
  });

  it('ui/dot-matrix.tsx guards Skia behind skiaReady so @/components/ui stays import-safe', () => {
    const dotMatrix = readFileSync('src/components/ui/dot-matrix.tsx', 'utf8');
    assert.ok(dotMatrix.includes('skiaReady'), 'dot-matrix.tsx must check skiaReady');
    assert.ok(
      !STATIC_RUNTIME_SKIA.test(dotMatrix),
      'dot-matrix.tsx must only use type imports or dynamic skiaReady-guarded require()',
    );
  });

  it('full-screen call routes render CallMissing escape fallback when friend/group is missing', () => {
    for (const file of [
      'src/app/call/[id].tsx',
      'src/app/call/incoming/[id].tsx',
      'src/app/group/[id]/call.tsx',
    ]) {
      const code = readFileSync(file, 'utf8');
      assert.ok(code.includes('<CallMissing'), `${file} must render CallMissing fallback`);
    }
  });
});
