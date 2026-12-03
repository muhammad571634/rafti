import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { SF_SYMBOL_MAP, sfSymbolFor } from './sf-symbol-map';

describe('SF Symbol icon map', () => {
  it('maps core Apple navigation, toolbar, settings, and menu icons', () => {
    const required = [
      ['chevron-back', 'chevron.left'],
      ['chevron-forward', 'chevron.right'],
      ['add', 'plus'],
      ['close', 'xmark'],
      ['checkmark', 'checkmark'],
      ['trash-outline', 'trash'],
      ['create-outline', 'square.and.pencil'],
      ['options-outline', 'slider.horizontal.3'],
      ['information-circle-outline', 'info.circle'],
      ['call', 'phone.fill'],
      ['heart', 'heart.fill'],
      ['notifications', 'bell.fill'],
      ['lock-closed', 'lock.fill'],
      ['search', 'magnifyingglass'],
      ['sparkles', 'sparkles'],
    ] as const;

    for (const [ion, sf] of required) {
      assert.equal(sfSymbolFor(ion), sf);
    }
  });

  it('contains only non-empty SF Symbol identifiers and returns undefined for unknown glyphs', () => {
    const entries = Object.entries(SF_SYMBOL_MAP);
    assert.ok(entries.length >= 150, `expected broad icon coverage, got ${entries.length}`);
    for (const [key, value] of entries) {
      assert.ok(key.length > 0 && value.length > 0, `invalid mapping ${key} -> ${value}`);
      assert.match(value, /^[a-z0-9.]+$/, `unexpected SF Symbol format for ${key}: ${value}`);
    }
    assert.equal(sfSymbolFor('not-a-real-icon-xyz'), undefined);
  });
});
