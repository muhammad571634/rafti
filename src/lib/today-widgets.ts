import { nextAlarmAt } from './alarms';
import { planStart } from './schedule';
import type { Alarm, BoardPost, CallRecord, DailyState, Message, ScheduleItem, Wallet } from '../types';

/**
 * The pure picks and contextual deep-links behind Today's widgets: what each one shows at a given
 * moment, when that changes by itself (a plan starts, an alarm rings, a missed call ages out, a
 * relative timestamp ticks), and the exact contextual screen + friend each tap opens (Apple HIG
 * Widgets: "Targeted Deep Links" + "Timeline Entry Relevance").
 */

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
/** A missed call or fresh photo stays highlighted on Today for a day. */
export const MISSED_CALL_MS = 24 * HOUR;
export const FRESH_PHOTO_MS = 24 * HOUR;
/** Any enabled alarm ringing within 3 hours surfaces its stack even during daytime. */
export const IMMINENT_ALARM_MS = 3 * HOUR;
/** Evening/night hours (20:00–05:00) when an alarm < 12h away surfaces its stack. */
export const NIGHT_ALARM_START_HOUR = 20;
export const NIGHT_ALARM_END_HOUR = 5;
/** Morning hours (05:00–12:00) when overnight diary pages surface their stack. */
export const MORNING_DIARY_EDGES = [5, 12] as const;
/** Bond progress threshold (85%) where the Bond widget surfaces to celebrate an upcoming level-up. */
export const BOND_ALMOST_THRESHOLD = 0.85;
/** Low shell balance floor where the Store wallet widget gently alerts. */
export const STORE_LOW_SHELLS = 5;

/**
 * Continuous Apple TimelineEntryRelevance priority table (0–100): higher scores win when two
 * widgets in the same stack want attention simultaneously.
 */
export const WIDGET_SCORE = {
  activeDate: 100,
  missedCall: 95,
  alarmImminent: 92,
  planSoon: 88,
  alarmNight: 84,
  giftReady: 80,
  diaryMorning: 78,
  boardReply: 74,
  radioNew: 70,
  bondAlmost: 68,
  storeUrgent: 65,
  photoFresh: 60,
  passiveDot: 30,
} as const;

/** The earliest of several moments; undefined when there is none. */
export function earliest(...moments: (number | undefined)[]): number | undefined {
  const due = moments.filter((m): m is number => m != null && Number.isFinite(m));
  return due.length ? Math.min(...due) : undefined;
}

/**
 * When a relative timestamp ("Just now", "5m ago", "2h ago") next changes its text: every minute
 * in the first hour, every hour in the first day, and never after that.
 */
export function nextRelativeWakeAt(iso: string | undefined, now: number): number | undefined {
  if (!iso) return undefined;
  const at = Date.parse(iso);
  if (!Number.isFinite(at) || at > now) return undefined;
  const age = now - at;
  if (age < HOUR) return now + (MINUTE - (age % MINUTE));
  if (age < MISSED_CALL_MS) return now + (HOUR - (age % HOUR));
  return undefined;
}

/**
 * The coming plans, nearest first: today's untimed ones and timed ones still ahead, then later
 * days. `changesAt` is when the first timed plan of today starts and so leaves the list.
 */
export function upcomingPlans<T extends Pick<ScheduleItem, 'date' | 'time'>>(
  plans: readonly T[],
  today: string,
  now: number,
): { plans: T[]; changesAt?: number } {
  const ahead = plans
    .filter((p) => (p.date === today ? !p.time || planStart(p).getTime() > now : p.date > today))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? ''));
  const starts = ahead.filter((p) => p.date === today && p.time).map((p) => planStart(p).getTime());
  return { plans: ahead, changesAt: earliest(...starts) };
}

/**
 * Alarms that are on, the next to ring first. `changesAt` is that ring: after it, the alarm's next
 * ring moves on and the order can change.
 */
export function alarmsInOrder<T extends Pick<Alarm, 'enabled' | 'hour' | 'minute' | 'repeat'>>(
  alarms: readonly T[],
  now: number,
): { alarms: T[]; changesAt?: number } {
  const ringing = alarms
    .filter((a) => a.enabled)
    .map((a) => ({ a, at: nextAlarmAt(a, new Date(now)).getTime() }))
    .sort((x, y) => x.at - y.at);
  return { alarms: ringing.map((r) => r.a), changesAt: ringing[0]?.at };
}

/**
 * The friend whose last call was theirs and went unanswered, within the last day: the Calls widget
 * offers to call them back. Any later call with that friend, either way, settles it. `changesAt` is
 * when it gets too old to show.
 */
export function missedCall(
  calls: readonly Pick<CallRecord, 'characterId' | 'startedAt' | 'direction' | 'missed'>[],
  now: number,
): { call?: (typeof calls)[number]; changesAt?: number } {
  const newestFirst = [...calls].sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
  const seen = new Set<string>();
  for (const call of newestFirst) {
    if (seen.has(call.characterId)) continue;
    seen.add(call.characterId);
    const at = Date.parse(call.startedAt);
    if (!(now - at < MISSED_CALL_MS)) break;
    if (call.direction === 'incoming' && call.missed && at <= now) return { call, changesAt: at + MISSED_CALL_MS };
  }
  return {};
}

/** Today's free shells still in the wallet; they go at midnight (`src/economy/shells.ts`). */
export function freeShellsLeft(wallet: Pick<Wallet, 'free'>, today: string): number {
  const free = wallet.free;
  return free && free.day >= today ? Math.max(0, free.amount) : 0;
}

/**
 * Effective spendable shell balance on `today`, subtracting any un-expired prior-day `wallet.free`
 * bucket before `expireFreeShells()` mutates the store, so Today's Store widget and `/store/ledger`
 * never disagree across midnight.
 */
export function effectiveWalletShells(wallet: Pick<Wallet, 'shells' | 'free'>, today: string): number {
  const staleFree = wallet.free && wallet.free.day < today ? Math.min(wallet.shells, Math.max(0, wallet.free.amount)) : 0;
  return Math.max(0, wallet.shells - staleFree);
}

export interface ActiveDateInput {
  characterId: string;
  placeId: string;
  theme?: { title: string };
  live?: { title: string };
}

export type DateWidgetState<P extends Pick<ScheduleItem, 'characterId' | 'date' | 'time' | 'title'>> =
  | {
      mode: 'activeDate';
      characterId: string;
      placeId: string;
      customTitle?: string;
      changesAt?: number;
    }
  | {
      mode: 'plan';
      plan: P;
      nextPlan?: P;
      changesAt?: number;
    }
  | {
      mode: 'empty';
      partnerId?: string;
      suggestedPlaceId?: string;
      changesAt?: undefined;
    };

/**
 * Picks a deterministic daily date suggestion from unlocked places so the Date widget never shows
 * an empty dead box when no plan or active date exists.
 */
export function suggestDatePlace(
  places: readonly { id: string; levelRequired: number }[],
  partnerLevel: number,
  today: string,
): string | undefined {
  if (!places.length) return undefined;
  const unlocked = places.filter((p) => p.levelRequired <= partnerLevel);
  const pool = unlocked.length ? unlocked : [places[0]];
  let hash = 0;
  for (let i = 0; i < today.length; i++) hash = (hash * 31 + today.charCodeAt(i)) | 0;
  return pool[Math.abs(hash) % pool.length]?.id;
}

/**
 * Resolves the Date / Plans widget chain:
 * 1. An unfinished active date leads and resumes `/date/[placeId]?characterId=...`.
 * 2. Otherwise the nearest upcoming calendar plan leads and deep-links to `/(tabs)/us` on that exact friend & day.
 * 3. Otherwise suggests an unlocked Date place with `heroId` so the card stays rich & actionable.
 */
export function resolveDateWidget<P extends Pick<ScheduleItem, 'characterId' | 'date' | 'time' | 'title'>>(input: {
  activeDate?: ActiveDateInput | null;
  schedules: readonly P[];
  today: string;
  now: number;
  heroId?: string;
  hasCharacter: (id: string) => boolean;
  places?: readonly { id: string; levelRequired: number }[];
  partnerLevel?: number;
}): DateWidgetState<P> {
  const validPlans = input.schedules.filter((p) => input.hasCharacter(p.characterId));
  const coming = upcomingPlans(validPlans, input.today, input.now);
  if (input.activeDate && input.hasCharacter(input.activeDate.characterId)) {
    return {
      mode: 'activeDate',
      characterId: input.activeDate.characterId,
      placeId: input.activeDate.placeId,
      customTitle: input.activeDate.live?.title ?? input.activeDate.theme?.title,
      changesAt: coming.changesAt,
    };
  }
  const [plan, nextPlan] = coming.plans;
  if (plan) {
    return {
      mode: 'plan',
      plan,
      nextPlan,
      changesAt: coming.changesAt,
    };
  }
  const partnerId = input.heroId && input.hasCharacter(input.heroId) ? input.heroId : undefined;
  const suggestedPlaceId = input.places ? suggestDatePlace(input.places, input.partnerLevel ?? 1, input.today) : undefined;
  return {
    mode: 'empty',
    partnerId,
    ...(suggestedPlaceId ? { suggestedPlaceId } : {}),
  };
}

export type SleepWidgetState<A extends Pick<Alarm, 'id' | 'enabled' | 'hour' | 'minute' | 'repeat' | 'label' | 'characterId'>> =
  | {
      mode: 'alarm';
      alarm: A;
      later: A[];
      targetRoute: '/alarms';
      bedtimePartnerId?: string;
      addFriendId?: string;
      changesAt?: number;
    }
  | {
      mode: 'disabledAlarm';
      alarm: A;
      otherCount: number;
      targetRoute: '/alarms';
      bedtimePartnerId?: string;
      addFriendId?: string;
      changesAt?: undefined;
    }
  | {
      mode: 'empty';
      targetRoute: '/bedtime';
      partnerId?: string;
      addFriendId?: string;
      suggestedHour: number;
      suggestedMinute: number;
      hasDisabledAlarms: boolean;
      changesAt?: undefined;
    };

/**
 * Resolves the Sleep / Wake-up widget chain with zero dead states and inline alarm toggling:
 * - Enabled alarm -> shows live clock, countdown, waker & inline ON toggle; body opens `/alarms`, Moon opens `/bedtime`.
 * - Saved disabled alarm -> shows that alarm dimmed with inline OFF toggle (1 tap arms it right on Today!); body opens `/alarms`.
 * - Zero alarms -> shows smart `07:30` preview with active friend; body opens `/bedtime`, `+` opens `/alarms/edit`.
 */
export function resolveSleepWidget<
  A extends Pick<Alarm, 'id' | 'enabled' | 'hour' | 'minute' | 'repeat' | 'label' | 'characterId'>,
>(input: {
  alarms: readonly A[];
  now: number;
  heroId?: string;
  hasCharacter: (id: string) => boolean;
}): SleepWidgetState<A> {
  const valid = input.alarms.filter((a) => !a.characterId || input.hasCharacter(a.characterId));
  const ordered = alarmsInOrder(valid, input.now);
  const hero = input.heroId && input.hasCharacter(input.heroId) ? input.heroId : undefined;
  const resolvePartner = (characterId?: string) => (characterId && input.hasCharacter(characterId) ? characterId : hero);
  const [alarm, ...later] = ordered.alarms;
  if (alarm) {
    const partner = resolvePartner(alarm.characterId);
    return {
      mode: 'alarm',
      alarm,
      later,
      targetRoute: '/alarms',
      bedtimePartnerId: partner,
      addFriendId: partner,
      changesAt: ordered.changesAt,
    };
  }
  if (valid.length > 0) {
    // Pick the disabled alarm that would ring next on the clock so turning it on feels immediate.
    const nextOff = [...valid]
      .map((a) => ({ a, at: nextAlarmAt(a, new Date(input.now)).getTime() }))
      .sort((x, y) => x.at - y.at)[0]!.a;
    const partner = resolvePartner(nextOff.characterId);
    return {
      mode: 'disabledAlarm',
      alarm: nextOff,
      otherCount: valid.length - 1,
      targetRoute: '/alarms',
      bedtimePartnerId: partner,
      addFriendId: partner,
    };
  }
  return {
    mode: 'empty',
    targetRoute: '/bedtime',
    partnerId: hero,
    addFriendId: hero,
    suggestedHour: 7,
    suggestedMinute: 30,
    hasDisabledAlarms: false,
  };
}

/**
 * Computes live countdown ("hours + minutes") until the alarm's next ring plus the exact
 * timestamp when the displayed minute next decrements, so Sleep stays fresh with zero polling.
 */
export function alarmCountdown(
  alarm: Pick<Alarm, 'hour' | 'minute' | 'repeat'>,
  now: number,
): { hours: number; minutes: number; ringAt: number; nextWakeAt: number } {
  const ringAt = nextAlarmAt(alarm, new Date(now)).getTime();
  const remainingMs = Math.max(0, ringAt - now);
  const totalMin = Math.max(1, Math.ceil(remainingMs / MINUTE));
  const hours = Math.floor(totalMin / 60);
  const minutes = totalMin % 60;
  const nextDropAt = ringAt - (totalMin - 1) * MINUTE + 50;
  const nextWakeAt = Math.min(ringAt + 50, Math.max(now + 50, nextDropAt));
  return { hours, minutes, ringAt, nextWakeAt };
}

export type GiftsWidgetAction = 'spin' | 'checkIn' | 'firstStep' | 'none';

/**
 * Unifies all three reward sources (free daily spin, daily check-in, and completed First Steps) so
 * Today's Gifts widget and Today's More badge always agree 100%.
 */
export function resolveGiftsAction(input: {
  daily: Pick<DailyState, 'spinDay' | 'spinsUsed'>;
  today: string;
  checkInClaimed: boolean;
  stepReady: boolean;
  freeSpinsPerDay?: number;
}): GiftsWidgetAction {
  const limit = input.freeSpinsPerDay ?? 1;
  const spinReady = input.daily.spinDay !== input.today || input.daily.spinsUsed < limit;
  if (spinReady) return 'spin';
  if (!input.checkInClaimed) return 'checkIn';
  if (input.stepReady) return 'firstStep';
  return 'none';
}

export interface GiftsOverview {
  action: GiftsWidgetAction;
  /** 1-based day shown in both the Gifts widget header and `/gifts` ("Day X of 7"). */
  displayDay: number;
  /** Number of completed check-in days (0..ladderLength) rendered with a checkmark in both places. */
  daysTaken: number;
  /** 0-based index of today's active/claimed capsule on the 7-day strip. */
  todayIndex: number;
  /** True when `todayIndex` is already claimed (or preserved on a paid plan). */
  todayDone: boolean;
  /** True only when today's check-in was actually collected on `today` (animates today's pillar). */
  claimedToday: boolean;
  /** 1-based pillar highlighted as the next claimable day (undefined when already claimed or on paid plan). */
  nextClaimDay?: number;
  /** Shell prize for today's check-in day on the ladder. */
  checkInPrize: number;
}

/**
 * Single source of truth shared by Today's Gifts widget AND `/gifts` (`GiftsScreen` + `CheckInPillars`):
 * - Paid plans (`onPaidPlan`, 0z121 / SQL `B7`) skip daily check-in shells and preserve `daily.checkInDay`,
 *   so neither screen resets to a fake "Day 1 Claim" nor falsely highlights Day N+1 as claimable;
 *   meanwhile Free Spin (Scratch Card) and First Steps still surface normally!
 * - Free / trial users share `checkInStatus` (consecutive day advances, missed day resets to Day 1 on
 *   BOTH the widget and `/gifts`).
 */
export function resolveGiftsOverview(input: {
  daily: Pick<DailyState, 'checkInDay' | 'lastLoginDay' | 'spinDay' | 'spinsUsed'>;
  today: string;
  yesterday: string;
  paidPlan: boolean;
  stepReady: boolean;
  ladder: readonly number[];
  freeSpinsPerDay?: number;
}): GiftsOverview {
  const len = Math.max(1, input.ladder.length);
  const claimedToday = input.daily.lastLoginDay === input.today;

  if (input.paidPlan) {
    const saved = Math.max(0, Math.min(len, input.daily.checkInDay));
    const displayDay = Math.max(1, saved);
    const checkInPrize = input.ladder[Math.max(0, Math.min(len - 1, displayDay - 1))] ?? 30;
    const action = resolveGiftsAction({
      daily: input.daily,
      today: input.today,
      checkInClaimed: true,
      stepReady: input.stepReady,
      freeSpinsPerDay: input.freeSpinsPerDay,
    });
    return {
      action,
      displayDay,
      daysTaken: saved,
      todayIndex: Math.max(0, displayDay - 1),
      todayDone: saved > 0,
      claimedToday: claimedToday && saved > 0,
      nextClaimDay: undefined,
      checkInPrize,
    };
  }

  const consecutive = input.daily.lastLoginDay === input.yesterday;
  const displayDay = claimedToday
    ? Math.max(1, Math.min(len, input.daily.checkInDay))
    : consecutive
      ? (Math.max(0, input.daily.checkInDay) % len) + 1
      : 1;
  const daysTaken = claimedToday ? displayDay : displayDay - 1;
  const checkInPrize = input.ladder[Math.max(0, Math.min(len - 1, displayDay - 1))] ?? 30;
  const action = resolveGiftsAction({
    daily: input.daily,
    today: input.today,
    checkInClaimed: claimedToday,
    stepReady: input.stepReady,
    freeSpinsPerDay: input.freeSpinsPerDay,
  });

  return {
    action,
    displayDay,
    daysTaken,
    todayIndex: Math.max(0, Math.min(len - 1, displayDay - 1)),
    todayDone: claimedToday,
    claimedToday,
    nextClaimDay: claimedToday ? undefined : displayDay,
    checkInPrize,
  };
}

/**
 * Resolves the quote shown on Today's Board widget without ever leaking canned stock `post.reply`
 * when `realAi` is on (`project-memory.md` §4): prefers the character's actual reply message written
 * after the board card in chat, falling back to the user's pinned note (`post.text`).
 */
export function boardQuoteForPost(input: {
  post: Pick<BoardPost, 'id' | 'text' | 'reply' | 'replied'>;
  messages: readonly Pick<Message, 'author' | 'kind' | 'card' | 'boardId' | 'text' | 'failed' | 'pending'>[];
  realAi: boolean;
}): { text: string; fromCharacter: boolean } {
  const cardIdx = input.messages.findIndex((m) => m.card === 'board' && m.boardId === input.post.id);
  if (cardIdx >= 0) {
    for (let i = cardIdx + 1; i < input.messages.length; i++) {
      const m = input.messages[i]!;
      if (m.card === 'board') break;
      if (m.author === 'them' && m.kind === 'text' && !m.failed && !m.pending && m.text?.trim()) {
        return { text: m.text.trim(), fromCharacter: true };
      }
    }
  }
  if (!input.realAi && input.post.replied && input.post.reply?.trim()) {
    return { text: input.post.reply.trim(), fromCharacter: true };
  }
  return { text: input.post.text, fromCharacter: false };
}

/**
 * Continuous Apple-style Smart Stack relevance for Sleep:
 * - Imminent alarm (< 3h away, ANY time of day, including daytime naps) -> score 92 (`now`)
 * - Tonight's alarm (< 12h away during 20:00–05:00) -> score 84 (`now`)
 * - Otherwise calm (0), waking at the exact threshold boundary (`ringAt - 3h` or `20:00`/`05:00`).
 */
export function scoreSleepRelevance(
  countdown: { hours: number; ringAt: number } | null,
  nowMs: number,
): { attention?: 'now'; score: number; wakeAt?: number } {
  if (!countdown) return { score: 0 };
  const remainingMs = countdown.ringAt - nowMs;
  const hour = new Date(nowMs).getHours();
  const isNight = hour >= NIGHT_ALARM_START_HOUR || hour < NIGHT_ALARM_END_HOUR;
  if (remainingMs > 0 && remainingMs <= IMMINENT_ALARM_MS) {
    return { attention: 'now', score: WIDGET_SCORE.alarmImminent, wakeAt: countdown.ringAt };
  }
  const imminentAt = remainingMs > IMMINENT_ALARM_MS ? countdown.ringAt - IMMINENT_ALARM_MS : undefined;
  const nightEdge = nextHourAt(nowMs, [NIGHT_ALARM_START_HOUR, NIGHT_ALARM_END_HOUR]);
  if (isNight && countdown.hours < 12) {
    return { attention: 'now', score: WIDGET_SCORE.alarmNight, wakeAt: earliest(imminentAt, nightEdge) };
  }
  return { score: 0, wakeAt: earliest(imminentAt, nightEdge) };
}

/**
 * Continuous relevance for Store Wallet: surfaces when balance is critically low (< 5) or when
 * today's free shells are about to expire at midnight (evening >= 20:00).
 */
export function scoreStoreRelevance(input: {
  shells: number;
  freeLeft: number;
  nowMs: number;
}): { attention?: 'now'; score: number; reason?: 'low' | 'expiring'; wakeAt?: number } {
  if (input.shells < STORE_LOW_SHELLS) {
    return { attention: 'now', score: WIDGET_SCORE.storeUrgent, reason: 'low' };
  }
  if (input.freeLeft > 0) {
    const hour = new Date(input.nowMs).getHours();
    if (hour >= NIGHT_ALARM_START_HOUR) {
      return { attention: 'now', score: WIDGET_SCORE.storeUrgent, reason: 'expiring' };
    }
    return { score: 0, wakeAt: nextHourAt(input.nowMs, [NIGHT_ALARM_START_HOUR]) };
  }
  return { score: 0 };
}

/** Continuous relevance for Bond: surfaces when >= 85% toward the next level (and not already at max level). */
export function scoreBondRelevance(progress: number | undefined, atMaxLevel = false): { attention?: 'now'; score: number } {
  if (!atMaxLevel && progress != null && progress >= BOND_ALMOST_THRESHOLD) {
    return { attention: 'now', score: WIDGET_SCORE.bondAlmost };
  }
  return { score: 0 };
}

/** Continuous relevance for Photos: surfaces a fresh Photo Booth memory (< 24h old). */
export function scorePhotoRelevance(
  createdAt: string | undefined,
  nowMs: number,
): { attention?: 'now'; score: number; wakeAt?: number } {
  if (!createdAt) return { score: 0 };
  const at = Date.parse(createdAt);
  if (!Number.isFinite(at) || at > nowMs) return { score: 0 };
  const expiresAt = at + FRESH_PHOTO_MS;
  if (nowMs < expiresAt) {
    return { attention: 'now', score: WIDGET_SCORE.photoFresh, wakeAt: expiresAt };
  }
  return { score: 0 };
}

/**
 * The next moment the local clock reaches one of `hours` (whole hours, 0-23), strictly after `now`:
 * a widget whose meaning changes with the time of day (the diary's morning) wakes itself then.
 */
export function nextHourAt(now: number, hours: readonly number[]): number | undefined {
  let best: number | undefined;
  for (const hour of hours) {
    if (!Number.isInteger(hour) || hour < 0 || hour > 23) continue;
    const d = new Date(now);
    d.setHours(hour, 0, 0, 0);
    if (d.getTime() <= now) d.setDate(d.getDate() + 1);
    if (best === undefined || d.getTime() < best) best = d.getTime();
  }
  return best;
}
