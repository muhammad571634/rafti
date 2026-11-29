import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { shouldShowStoryStarters, STORY_STARTER_COUNT, storyStarterKeys } from './story-starters';
import { TEMPLATES } from './templates';

describe('story-starters', () => {
  it('returns 3 trope-matched keys for every solo template and none for non-templates or group members', () => {
    for (const template of TEMPLATES) {
      const keys = storyStarterKeys(template.id);
      assert.equal(keys.length, STORY_STARTER_COUNT);
      assert.ok(keys[0].startsWith(`stories.starters.${template.trope}.`));
    }
    assert.deepEqual(storyStarterKeys(undefined), []);
    assert.deepEqual(storyStarterKeys('g_dorm214:mia'), []);
    assert.deepEqual(storyStarterKeys('unknown_id'), []);
  });

  it('shows starters only before the user sends their first message and while idle', () => {
    const opening = [{ author: 'them' as const }];
    assert.equal(
      shouldShowStoryStarters({ fromTemplate: 't_noah', messages: opening, typing: false, editing: false, replying: false }),
      true,
    );
    assert.equal(
      shouldShowStoryStarters({
        fromTemplate: 't_noah',
        messages: [...opening, { author: 'me' as const }],
        typing: false,
        editing: false,
        replying: false,
      }),
      false,
    );
    assert.equal(
      shouldShowStoryStarters({ fromTemplate: 't_noah', messages: opening, typing: true, editing: false, replying: false }),
      false,
    );
    assert.equal(
      shouldShowStoryStarters({ fromTemplate: 't_noah', messages: opening, typing: false, editing: true, replying: false }),
      false,
    );
    assert.equal(
      shouldShowStoryStarters({ fromTemplate: undefined, messages: opening, typing: false, editing: false, replying: false }),
      false,
    );
    assert.equal(
      shouldShowStoryStarters({ fromTemplate: 't_noah', messages: [], typing: false, editing: false, replying: false }),
      false,
    );
  });
});
