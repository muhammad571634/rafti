import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Character, Message } from '../types';

import {
  createDiscoveryWeightsSelector,
  createFirstStepsSelector,
  createPushDaySelector,
  createTalkSharesSelector,
} from './scoped-selectors';

const msg = (id: string, author: 'me' | 'them', createdAt: string, overrides: Partial<Message> = {}): Message => ({
  id,
  conversationId: 'conv-1',
  author,
  kind: 'text',
  text: 'hey',
  createdAt,
  ...overrides,
});

const char = (id: string, isOfficial = true): Character => ({
  id,
  name: id,
  handle: `@${id}`,
  category: 'daily',
  accentIndex: 0,
  gender: 'female',
  tagline: 'tag',
  bio: 'bio',
  tags: ['calm'],
  greeting: 'hi',
  isOfficial,
  voiceReady: true,
});

describe('scoped store selectors preserve references across unrelated message updates', () => {
  it('createPushDaySelector keeps summary reference when message edits do not change scalar budget/sleep', () => {
    const select = createPushDaySelector();
    const now = new Date('2026-12-02T14:00:00.000Z').getTime();
    const baseState = {
      messages: {
        'conv-1': [msg('1', 'them', '2026-12-02T12:00:00.000Z'), msg('2', 'me', '2026-12-02T12:05:00.000Z')],
      },
      care: [],
      wallet: { subscription: undefined },
      daily: { pushLog: [] },
    };

    const first = select(baseState, now);
    const second = select(
      {
        ...baseState,
        messages: {
          ...baseState.messages,
          'conv-1': [...baseState.messages['conv-1'], msg('3', 'me', '2026-12-02T12:05:10.000Z')],
        },
      },
      now,
    );
    assert.strictEqual(second, first);
  });

  it('createTalkSharesSelector preserves TalkShare[] identity on pending/reaction updates', () => {
    const select = createTalkSharesSelector();
    const since = Date.parse('2026-12-01T00:00:00.000Z');
    const conversations = [
      { id: 'c1', characterId: 'f1' },
      { id: 'c2', characterId: 'f2' },
    ];
    const m1 = [msg('1', 'me', '2026-12-02T10:00:00.000Z'), msg('2', 'them', '2026-12-02T10:01:00.000Z')];
    const m2 = [msg('3', 'me', '2026-12-02T10:02:00.000Z'), msg('4', 'them', '2026-12-02T10:03:00.000Z')];

    const first = select({ conversations, messages: { c1: m1, c2: m2 } }, since);
    assert.equal(first.length, 2);

    const second = select(
      {
        conversations,
        messages: {
          c1: [...m1, msg('draft', 'me', '2026-12-02T10:05:00.000Z', { pending: true })],
          c2: m2,
        },
      },
      since,
    );
    assert.strictEqual(second, first);

    const third = select(
      {
        conversations,
        messages: {
          c1: [...m1, msg('5', 'me', '2026-12-02T10:06:00.000Z')],
          c2: m2,
        },
      },
      since,
    );
    assert.notStrictEqual(third, first);
  });

  it('createFirstStepsSelector preserves result identity once milestones are unchanged', () => {
    const select = createFirstStepsSelector();
    const characters = [char('f1')];
    const conversations = [{ id: 'c1', characterId: 'f1' }];
    const mine20 = Array.from({ length: 20 }, (_, i) => msg(`m${i}`, 'me', '2026-12-02T10:00:00.000Z'));

    const first = select(
      {
        characters,
        conversations,
        messages: { c1: mine20 },
        schedules: [],
        alarms: [],
        pushHealth: { scheduled: 0, off: true },
        daily: { firstSteps: {} },
      },
      false,
    );

    const second = select(
      {
        characters,
        conversations,
        messages: { c1: [...mine20, msg('m21', 'me', '2026-12-02T10:10:00.000Z')] },
        schedules: [],
        alarms: [],
        pushHealth: { scheduled: 0, off: true },
        daily: { firstSteps: {} },
      },
      false,
    );
    assert.strictEqual(second, first);
  });

  it('createDiscoveryWeightsSelector preserves weights when neutral system/empty updates arrive', () => {
    const select = createDiscoveryWeightsSelector();
    const now = Date.parse('2026-12-02T12:00:00.000Z');
    const c1 = char('f1');
    const state = {
      user: { pronouns: 'he' as const },
      characters: [c1],
      conversations: [{ id: 'c1', characterId: 'f1', lastMessageAt: '2026-12-02T11:00:00.000Z' }],
      messages: { c1: [] },
      relationships: { f1: { level: 1, intimacy: 10, label: 'Friend' } },
      recentlyViewed: [],
    };

    const first = select(state, now);
    const second = select({ ...state, messages: { c1: [], unrelated: [] } }, now + 5_000);
    assert.strictEqual(second, first);
  });
});
