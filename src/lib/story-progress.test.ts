import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildStoryProgressMap, filterStoryTemplates } from './story-progress';
import { TEMPLATES } from './templates';

describe('story-progress', () => {
  it('builds O(1) progress preferring customized own copy over @stories copy and skipping group members', () => {
    const characters = [
      { id: 'c1', name: 'Noah', handle: '@stories', fromTemplate: 't_noah', isOfficial: false },
      { id: 'c2', name: 'Alex', handle: '@custom', avatarUri: 'file:///alex.jpg', fromTemplate: 't_noah', isOfficial: false },
      { id: 'c3', name: 'Maya', handle: '@stories', fromTemplate: 't_maya', isOfficial: false },
      { id: 'c4', name: 'Mia', handle: '@group', fromTemplate: 'g_dorm214:mia', isOfficial: false },
      { id: 'c5', name: 'Milo', handle: '@milo', isOfficial: true },
    ];
    const conversations = [
      { id: 'conv_alex', characterId: 'c2' },
      { id: 'conv_maya', characterId: 'c3' },
    ];
    const relationships = {
      c2: { intimacy: 420, level: 4 },
      c3: { intimacy: 3, level: 1 },
    };

    const map = buildStoryProgressMap(characters, conversations, relationships);
    assert.equal(map.size, 2);
    assert.equal(map.has('g_dorm214:mia'), false);

    const noah = map.get('t_noah');
    assert.ok(noah);
    assert.equal(noah.characterId, 'c2');
    assert.equal(noah.ownName, 'Alex');
    assert.equal(noah.avatarUri, 'file:///alex.jpg');
    assert.equal(noah.active, true);
    assert.ok(noah.level >= 2);

    const maya = map.get('t_maya');
    assert.ok(maya);
    assert.equal(maya.ownName, undefined);
    assert.equal(maya.active, true);
    assert.equal(maya.level, 1);
  });

  it('filters by saved, active, and multi-word localized query', () => {
    const savedIds = new Set(['t_noah', 't_maya']);
    const progressMap = buildStoryProgressMap(
      [{ id: 'c1', name: 'Noah', handle: '@stories', fromTemplate: 't_noah', isOfficial: false }],
      [{ id: 'conv_1', characterId: 'c1' }],
      {},
    );

    const saved = filterStoryTemplates(TEMPLATES, { status: 'saved', savedIds, progressMap });
    assert.deepEqual(
      saved.map((t) => t.id).sort(),
      ['t_maya', 't_noah'],
    );

    const active = filterStoryTemplates(TEMPLATES, { status: 'active', savedIds, progressMap });
    assert.deepEqual(
      active.map((t) => t.id),
      ['t_noah'],
    );

    const byHook = filterStoryTemplates(TEMPLATES, { query: 'Berlin', progressMap });
    assert.ok(byHook.some((t) => t.id === 't_noah'));
  });
});
