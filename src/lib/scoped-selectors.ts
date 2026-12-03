import {
  firstStepProgress,
  firstStepReady,
  firstStepsDone,
  firstStepsOpen,
  firstStepStates,
  FIRST_STEP_KEYS,
  type FirstStepKey,
  type FirstStepsInput,
  type FirstStepState,
} from '../economy/first-steps';
import { computeDiscoveryWeights, type DiscoverySignalInput, type DiscoveryWeights } from './discovery-rank';
import { talkShares, type TalkShare } from './talk-shares';
import { pushDay, type RhythmState } from '../notifications/budget';
import type { Character, Conversation, Message } from '../types';

const WEIGHT_BUCKET_MS = 600_000;
const PUSH_BUCKET_MS = 60_000;

export interface PushDaySummary {
  sent: number;
  budget: number;
  sleepFrom: number;
  sleepTo: number;
}

export interface FirstStepsResult {
  states: Record<FirstStepKey, FirstStepState>;
  progress: { friends: number; deep: number };
  open: boolean;
  ready: boolean;
}

function shallowNumberMapEqual(a: Readonly<Record<string, number | undefined>>, b: Readonly<Record<string, number | undefined>>): boolean {
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  return keysA.every((k) => a[k] === b[k]);
}

function sharesEqual(a: readonly TalkShare[], b: readonly TalkShare[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((item, i) => item.characterId === b[i].characterId && item.lines === b[i].lines && item.percent === b[i].percent);
}

function firstStepsEqual(a: FirstStepsResult, b: FirstStepsResult): boolean {
  if (a.open !== b.open || a.ready !== b.ready) return false;
  if (a.progress.friends !== b.progress.friends || a.progress.deep !== b.progress.deep) return false;
  return FIRST_STEP_KEYS.every((k) => a.states[k] === b.states[k]);
}

function discoveryWeightsEqual(a: DiscoveryWeights, b: DiscoveryWeights): boolean {
  return (
    a.totalSignal === b.totalSignal &&
    a.behavioralConfidence === b.behavioralConfidence &&
    a.preferredGender === b.preferredGender &&
    a.genderAffinity.female === b.genderAffinity.female &&
    a.genderAffinity.male === b.genderAffinity.male &&
    shallowNumberMapEqual(a.tagWeights, b.tagWeights) &&
    shallowNumberMapEqual(a.tropeWeights, b.tropeWeights) &&
    shallowNumberMapEqual(a.roleWeights, b.roleWeights)
  );
}

/**
 * Memoizes `pushDay` per store snapshot and preserves the previous summary object when none of
 * the four scalar outputs (`sent`, `budget`, `sleepFrom`, `sleepTo`) changed.
 */
export function createPushDaySelector(): (state: RhythmState, nowMs?: number) => PushDaySummary {
  let lastInputs:
    | {
        messages: RhythmState['messages'];
        care: RhythmState['care'];
        subscription: RhythmState['wallet']['subscription'];
        pushLog: RhythmState['daily']['pushLog'];
        bucket: number;
      }
    | undefined;
  let lastResult: PushDaySummary | undefined;

  return (state, nowMs = Date.now()) => {
    const bucket = Math.floor(nowMs / PUSH_BUCKET_MS);
    if (
      lastInputs &&
      lastResult &&
      lastInputs.messages === state.messages &&
      lastInputs.care === state.care &&
      lastInputs.subscription === state.wallet.subscription &&
      lastInputs.pushLog === state.daily.pushLog &&
      lastInputs.bucket === bucket
    ) {
      return lastResult;
    }

    const bucketMs = bucket * PUSH_BUCKET_MS;
    const res = pushDay(state, new Date(bucketMs));
    const next: PushDaySummary = {
      sent: res.sent,
      budget: res.budget,
      sleepFrom: res.sleep.from,
      sleepTo: res.sleep.to,
    };

    lastInputs = {
      messages: state.messages,
      care: state.care,
      subscription: state.wallet.subscription,
      pushLog: state.daily.pushLog,
      bucket,
    };

    if (
      lastResult &&
      lastResult.sent === next.sent &&
      lastResult.budget === next.budget &&
      lastResult.sleepFrom === next.sleepFrom &&
      lastResult.sleepTo === next.sleepTo
    ) {
      return lastResult;
    }

    lastResult = next;
    return next;
  };
}

/**
 * Memoizes `talkShares` and returns the prior `TalkShare[]` reference when typing, reactions, or
 * edits in unrelated chats leave line counts and percents unchanged.
 */
export function createTalkSharesSelector(): (
  state: {
    conversations: readonly Pick<Conversation, 'id' | 'characterId'>[];
    messages: Readonly<Record<string, readonly Message[] | undefined>>;
  },
  since: number,
) => TalkShare[] {
  let lastInputs:
    | {
        conversations: readonly Pick<Conversation, 'id' | 'characterId'>[];
        messages: Readonly<Record<string, readonly Message[] | undefined>>;
        since: number;
      }
    | undefined;
  let lastResult: TalkShare[] | undefined;

  return (state, since) => {
    if (
      lastInputs &&
      lastResult &&
      lastInputs.conversations === state.conversations &&
      lastInputs.messages === state.messages &&
      lastInputs.since === since
    ) {
      return lastResult;
    }

    const next = talkShares(
      state.conversations.map((c) => ({ conversationId: c.id, characterId: c.characterId })),
      state.messages,
      since,
    );

    lastInputs = { conversations: state.conversations, messages: state.messages, since };
    if (lastResult && sharesEqual(lastResult, next)) {
      return lastResult;
    }
    lastResult = next;
    return next;
  };
}

export interface FirstStepsStoreSlice {
  characters: FirstStepsInput['characters'];
  conversations: FirstStepsInput['conversations'];
  messages: FirstStepsInput['messages'];
  schedules: readonly unknown[];
  alarms: readonly unknown[];
  pushHealth?: { off?: boolean; scheduled: number } | null;
  daily: { firstSteps?: Partial<Record<FirstStepKey, string>> };
}

/**
 * Memoizes First Steps progress/states and preserves referential equality when message updates
 * do not cross any milestone threshold.
 */
export function createFirstStepsSelector(): (state: FirstStepsStoreSlice, pushOn?: boolean) => FirstStepsResult {
  let lastInputs:
    | {
        characters: FirstStepsInput['characters'];
        conversations: FirstStepsInput['conversations'];
        messages: FirstStepsInput['messages'];
        plans: number;
        notifications: boolean;
        claimed: Partial<Record<FirstStepKey, string>> | undefined;
      }
    | undefined;
  let lastResult: FirstStepsResult | undefined;

  return (state, pushOn) => {
    const plans = state.schedules.length + state.alarms.length;
    const pushesPlanned = !!state.pushHealth && !state.pushHealth.off && state.pushHealth.scheduled > 0;
    const notifications = pushOn ?? pushesPlanned;
    const claimed = state.daily.firstSteps;

    if (
      lastInputs &&
      lastResult &&
      lastInputs.characters === state.characters &&
      lastInputs.conversations === state.conversations &&
      lastInputs.messages === state.messages &&
      lastInputs.plans === plans &&
      lastInputs.notifications === notifications &&
      lastInputs.claimed === claimed
    ) {
      return lastResult;
    }

    const input: FirstStepsInput = {
      characters: state.characters,
      conversations: state.conversations,
      messages: state.messages,
      plans,
      notifications,
    };
    const states = firstStepStates(firstStepsDone(input), claimed);
    const next: FirstStepsResult = {
      states,
      progress: firstStepProgress(input),
      open: firstStepsOpen(claimed),
      ready: firstStepReady(states),
    };

    lastInputs = {
      characters: state.characters,
      conversations: state.conversations,
      messages: state.messages,
      plans,
      notifications,
      claimed,
    };

    if (lastResult && firstStepsEqual(lastResult, next)) {
      return lastResult;
    }
    lastResult = next;
    return next;
  };
}

export interface DiscoveryStoreSlice {
  user: Pick<DiscoverySignalInput['user'], 'pronouns'>;
  characters: readonly Character[];
  conversations: DiscoverySignalInput['conversations'];
  messages: DiscoverySignalInput['messagesByConversation'];
  relationships: DiscoverySignalInput['relationships'];
  recentlyViewed: readonly string[];
}

/**
 * Memoizes discovery preference weights per 10-minute decay bucket and keeps the previous
 * `DiscoveryWeights` object when score maps are unchanged.
 */
export function createDiscoveryWeightsSelector(): (state: DiscoveryStoreSlice, nowMs?: number) => DiscoveryWeights {
  let lastInputs:
    | {
        pronouns: DiscoverySignalInput['user']['pronouns'];
        characters: readonly Character[];
        conversations: DiscoverySignalInput['conversations'];
        messages: DiscoverySignalInput['messagesByConversation'];
        relationships: DiscoverySignalInput['relationships'];
        recentlyViewed: readonly string[];
        bucket: number;
      }
    | undefined;
  let lastResult: DiscoveryWeights | undefined;

  return (state, nowMs = Date.now()) => {
    const bucket = Math.floor(nowMs / WEIGHT_BUCKET_MS);
    if (
      lastInputs &&
      lastResult &&
      lastInputs.pronouns === state.user.pronouns &&
      lastInputs.characters === state.characters &&
      lastInputs.conversations === state.conversations &&
      lastInputs.messages === state.messages &&
      lastInputs.relationships === state.relationships &&
      lastInputs.recentlyViewed === state.recentlyViewed &&
      lastInputs.bucket === bucket
    ) {
      return lastResult;
    }

    const next = computeDiscoveryWeights({
      user: { pronouns: state.user.pronouns },
      characters: state.characters,
      conversations: state.conversations,
      messagesByConversation: state.messages,
      relationships: state.relationships,
      recentlyViewed: state.recentlyViewed,
      nowMs: bucket * WEIGHT_BUCKET_MS,
    });

    lastInputs = {
      pronouns: state.user.pronouns,
      characters: state.characters,
      conversations: state.conversations,
      messages: state.messages,
      relationships: state.relationships,
      recentlyViewed: state.recentlyViewed,
      bucket,
    };

    if (lastResult && discoveryWeightsEqual(lastResult, next)) {
      return lastResult;
    }
    lastResult = next;
    return next;
  };
}
