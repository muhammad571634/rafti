import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  alarmCountdown,
  alarmsInOrder,
  boardQuoteForPost,
  earliest,
  effectiveWalletShells,
  freeShellsLeft,
  missedCall,
  MISSED_CALL_MS,
  nextHourAt,
  nextRelativeWakeAt,
  resolveDateWidget,
  resolveGiftsAction,
  resolveGiftsOverview,
  resolveSleepWidget,
  scoreBondRelevance,
  scorePhotoRelevance,
  scoreSleepRelevance,
  scoreStoreRelevance,
  suggestDatePlace,
  upcomingPlans,
  WIDGET_SCORE,
} from './today-widgets';

// Saturday, Nov 7 2026, 15:00 local time.
const NOW = new Date(2026, 10, 7, 15, 0, 0, 0).getTime();
const TODAY = '2026-11-07';
const at = (h: number, m = 0, day = 7) => new Date(2026, 10, day, h, m, 0, 0).getTime();

describe('earliest & nextRelativeWakeAt', () => {
  it('picks the soonest moment and skips missing ones', () => {
    assert.equal(earliest(undefined, 30, 10, undefined), 10);
    assert.equal(earliest(undefined), undefined);
  });

  it('wakes every minute in the first hour, every hour in the first day, and stops after a day', () => {
    const tenSecAgo = new Date(NOW - 10_000).toISOString();
    assert.equal(nextRelativeWakeAt(tenSecAgo, NOW), NOW + 50_000);

    const twoHoursAgo = new Date(NOW - 2 * 3_600_000 - 15 * 60_000).toISOString();
    assert.equal(nextRelativeWakeAt(twoHoursAgo, NOW), NOW + 45 * 60_000);

    const twoDaysAgo = new Date(NOW - 2 * MISSED_CALL_MS).toISOString();
    assert.equal(nextRelativeWakeAt(twoDaysAgo, NOW), undefined);
    assert.equal(nextRelativeWakeAt(undefined, NOW), undefined);
  });
});

describe('upcomingPlans: the Date widget', () => {
  const plans = [
    { id: 'gone', date: TODAY, time: '09:00' },
    { id: 'later', date: TODAY, time: '18:30' },
    { id: 'soon', date: TODAY, time: '16:00' },
    { id: 'untimed', date: TODAY },
    { id: 'tomorrow', date: '2026-11-08', time: '10:00' },
    { id: 'old', date: '2026-11-06', time: '20:00' },
  ];

  it('keeps what is still ahead, nearest first', () => {
    const { plans: ahead } = upcomingPlans(plans, TODAY, NOW);
    assert.deepEqual(
      ahead.map((p) => p.id),
      ['untimed', 'soon', 'later', 'tomorrow'],
    );
  });

  it('changes when the next timed plan of today starts', () => {
    assert.equal(upcomingPlans(plans, TODAY, NOW).changesAt, at(16));
  });

  it('a started plan leaves at its start', () => {
    const { plans: ahead, changesAt } = upcomingPlans(plans, TODAY, at(16, 0) + 1);
    assert.deepEqual(
      ahead.map((p) => p.id),
      ['untimed', 'later', 'tomorrow'],
    );
    assert.equal(changesAt, at(18, 30));
  });

  it('has nothing to wait for without timed plans today', () => {
    assert.equal(upcomingPlans([{ date: '2026-11-09', time: '08:00' }], TODAY, NOW).changesAt, undefined);
  });
});

describe('alarmsInOrder: the Sleep widget', () => {
  const alarms = [
    { id: 'off', enabled: false, hour: 16, minute: 0, repeat: [] },
    { id: 'morning', enabled: true, hour: 7, minute: 0, repeat: [] },
    { id: 'evening', enabled: true, hour: 21, minute: 30, repeat: [] },
  ];

  it('lists the alarms that are on, the next to ring first', () => {
    assert.deepEqual(
      alarmsInOrder(alarms, NOW).alarms.map((a) => a.id),
      ['evening', 'morning'],
    );
  });

  it('changes when the first one rings', () => {
    assert.equal(alarmsInOrder(alarms, NOW).changesAt, at(21, 30));
  });

  it('after it rings, the morning one leads', () => {
    assert.deepEqual(
      alarmsInOrder(alarms, at(21, 31)).alarms.map((a) => a.id),
      ['morning', 'evening'],
    );
  });

  it('has nothing to wait for with every alarm off', () => {
    assert.equal(alarmsInOrder([alarms[0]], NOW).changesAt, undefined);
  });
});

describe('missedCall: the Calls widget', () => {
  const iso = (t: number) => new Date(t).toISOString();

  it('offers to call back a friend whose call went unanswered today', () => {
    const calls = [{ characterId: 'hana', startedAt: iso(at(13)), direction: 'incoming' as const, missed: true }];
    const { call, changesAt } = missedCall(calls, NOW);
    assert.equal(call?.characterId, 'hana');
    assert.equal(changesAt, at(13) + MISSED_CALL_MS);
  });

  it('a later call with that friend settles it', () => {
    const calls = [
      { characterId: 'hana', startedAt: iso(at(13)), direction: 'incoming' as const, missed: true },
      { characterId: 'hana', startedAt: iso(at(14)), direction: 'outgoing' as const, missed: false },
    ];
    assert.equal(missedCall(calls, NOW).call, undefined);
  });

  it('a missed outgoing call is not theirs to call back', () => {
    const calls = [{ characterId: 'hana', startedAt: iso(at(13)), direction: 'outgoing' as const, missed: true }];
    assert.equal(missedCall(calls, NOW).call, undefined);
  });

  it('older than a day, it is gone', () => {
    const calls = [{ characterId: 'hana', startedAt: iso(NOW - MISSED_CALL_MS - 1), direction: 'incoming' as const, missed: true }];
    assert.equal(missedCall(calls, NOW).call, undefined);
  });

  it('looks past a friend whose last call was answered', () => {
    const calls = [
      { characterId: 'erik', startedAt: iso(at(14)), direction: 'outgoing' as const, missed: false },
      { characterId: 'hana', startedAt: iso(at(12)), direction: 'incoming' as const, missed: true },
    ];
    assert.equal(missedCall(calls, NOW).call?.characterId, 'hana');
  });
});

describe('freeShellsLeft: the Store widget', () => {
  it('counts only today free shells', () => {
    assert.equal(freeShellsLeft({ free: { day: TODAY, amount: 40 } }, TODAY), 40);
    assert.equal(freeShellsLeft({ free: { day: '2026-11-06', amount: 40 } }, TODAY), 0);
    assert.equal(freeShellsLeft({}, TODAY), 0);
  });
});

describe('contextual widget chains: Date, Sleep, Gifts', () => {
  const known = new Set(['c_ethan', 'c_clara']);
  const hasCharacter = (id: string) => known.has(id);

  it('Date widget prioritizes an active date, then upcoming plan (targeting friend+day), else hero partner', () => {
    const schedules = [
      { characterId: 'c_blocked', date: TODAY, time: '15:30', title: 'Hidden' },
      { characterId: 'c_ethan', date: TODAY, time: '19:00', title: 'Movie night' },
      { characterId: 'c_clara', date: '2026-11-08', time: '10:00', title: 'Brunch' },
    ];

    const inProgress = resolveDateWidget({
      activeDate: { characterId: 'c_clara', placeId: 'rooftop', live: { title: 'Rooftop Stars' } },
      schedules,
      today: TODAY,
      now: NOW,
      heroId: 'c_ethan',
      hasCharacter,
    });
    assert.equal(inProgress.mode, 'activeDate');
    if (inProgress.mode === 'activeDate') {
      assert.equal(inProgress.characterId, 'c_clara');
      assert.equal(inProgress.placeId, 'rooftop');
      assert.equal(inProgress.customTitle, 'Rooftop Stars');
    }

    const planned = resolveDateWidget({
      activeDate: null,
      schedules,
      today: TODAY,
      now: NOW,
      heroId: 'c_clara',
      hasCharacter,
    });
    assert.equal(planned.mode, 'plan');
    if (planned.mode === 'plan') {
      assert.equal(planned.plan.characterId, 'c_ethan');
      assert.equal(planned.plan.title, 'Movie night');
      assert.equal(planned.nextPlan?.characterId, 'c_clara');
    }

    const empty = resolveDateWidget({
      activeDate: null,
      schedules: [],
      today: TODAY,
      now: NOW,
      heroId: 'c_clara',
      hasCharacter,
    });
    assert.deepEqual(empty, { mode: 'empty', partnerId: 'c_clara' });
  });

  it('Sleep widget keeps Alarms, Bedtime, and disabled alarms all reachable with zero dead ends', () => {
    const active = resolveSleepWidget({
      alarms: [
        { id: 'a1', enabled: true, hour: 7, minute: 30, repeat: [1, 2, 3], label: 'Gym', characterId: 'c_clara' },
        { id: 'a_blocked', enabled: true, hour: 6, minute: 0, repeat: [], label: 'Nope', characterId: 'c_gone' },
      ],
      now: NOW,
      heroId: 'c_ethan',
      hasCharacter,
    });
    assert.equal(active.mode, 'alarm');
    if (active.mode === 'alarm') {
      assert.equal(active.targetRoute, '/alarms');
      assert.equal(active.alarm.id, 'a1');
      assert.equal(active.bedtimePartnerId, 'c_clara');
      assert.equal(active.addFriendId, 'c_clara');
    }

    const disabledOnly = resolveSleepWidget({
      alarms: [{ id: 'a1', enabled: false, hour: 7, minute: 30, repeat: [], label: '', characterId: 'c_clara' }],
      now: NOW,
      heroId: 'c_ethan',
      hasCharacter,
    });
    assert.deepEqual(disabledOnly, {
      mode: 'disabledAlarm',
      alarm: { id: 'a1', enabled: false, hour: 7, minute: 30, repeat: [], label: '', characterId: 'c_clara' },
      otherCount: 0,
      targetRoute: '/alarms',
      bedtimePartnerId: 'c_clara',
      addFriendId: 'c_clara',
    });

    const none = resolveSleepWidget({
      alarms: [],
      now: NOW,
      heroId: 'c_ethan',
      hasCharacter,
    });
    assert.deepEqual(none, {
      mode: 'empty',
      targetRoute: '/bedtime',
      partnerId: 'c_ethan',
      addFriendId: 'c_ethan',
      suggestedHour: 7,
      suggestedMinute: 30,
      hasDisabledAlarms: false,
    });
  });

  it('suggests unlocked Date places when empty so Date never renders a blank void', () => {
    const places = [
      { id: 'ds_rain', levelRequired: 1 },
      { id: 'ds_aquarium', levelRequired: 3 },
    ];
    assert.equal(suggestDatePlace(places, 1, TODAY), 'ds_rain');
    const empty = resolveDateWidget({
      activeDate: null,
      schedules: [],
      today: TODAY,
      now: NOW,
      heroId: 'c_clara',
      hasCharacter,
      places,
      partnerLevel: 1,
    });
    assert.deepEqual(empty, { mode: 'empty', partnerId: 'c_clara', suggestedPlaceId: 'ds_rain' });
  });

  it('scores Sleep relevance for both daytime imminent alarms (< 3h) and evening alarms (< 12h)', () => {
    // 15:00 -> alarm at 17:00 (2h away during daytime) scores 92 ('now')!
    const dayNap = scoreSleepRelevance({ hours: 2, ringAt: at(17, 0) }, NOW);
    assert.equal(dayNap.attention, 'now');
    assert.equal(dayNap.score, WIDGET_SCORE.alarmImminent);

    // 15:00 -> alarm at 07:00 tomorrow (16h away, daytime) stays calm and schedules wake at 20:00.
    const calm = scoreSleepRelevance({ hours: 16, ringAt: at(7, 0, 8) }, NOW);
    assert.equal(calm.attention, undefined);
    assert.equal(calm.score, 0);
    assert.equal(calm.wakeAt, at(20, 0));

    // 22:00 -> alarm at 07:00 tomorrow (9h away, night) scores 84 ('now').
    const night = scoreSleepRelevance({ hours: 9, ringAt: at(7, 0, 8) }, at(22, 0));
    assert.equal(night.attention, 'now');
    assert.equal(night.score, WIDGET_SCORE.alarmNight);
  });

  it('scores Store, Bond, and Photos continuous relevance cleanly', () => {
    // Store: low balance alerts immediately.
    assert.equal(scoreStoreRelevance({ shells: 3, freeLeft: 0, nowMs: NOW }).reason, 'low');
    // Store: free shells during daytime stay calm and wake at 20:00; at 21:00 they surface as expiring.
    const dayStore = scoreStoreRelevance({ shells: 50, freeLeft: 10, nowMs: NOW });
    assert.equal(dayStore.attention, undefined);
    assert.equal(dayStore.wakeAt, at(20, 0));
    const eveStore = scoreStoreRelevance({ shells: 50, freeLeft: 10, nowMs: at(21, 0) });
    assert.equal(eveStore.attention, 'now');
    assert.equal(eveStore.reason, 'expiring');

    // Bond: >= 85% surfaces unless already at max level.
    assert.equal(scoreBondRelevance(0.4).attention, undefined);
    assert.equal(scoreBondRelevance(0.88).attention, 'now');
    assert.equal(scoreBondRelevance(1, true).attention, undefined);
    assert.equal(scoreBondRelevance(1, true).score, 0);

    // Photos: < 24h surfaces and schedules expiry wake.
    const fresh = scorePhotoRelevance(new Date(NOW - 3_600_000).toISOString(), NOW);
    assert.equal(fresh.attention, 'now');
    assert.equal(fresh.score, WIDGET_SCORE.photoFresh);
    const old = scorePhotoRelevance(new Date(NOW - 30 * 3_600_000).toISOString(), NOW);
    assert.equal(old.attention, undefined);
  });

  it('Gifts widget unifies spin, daily check-in, and first-step rewards so More badge never contradicts', () => {
    assert.equal(
      resolveGiftsAction({ daily: { spinDay: undefined, spinsUsed: 0 }, today: TODAY, checkInClaimed: false, stepReady: true }),
      'spin',
    );
    assert.equal(
      resolveGiftsAction({ daily: { spinDay: TODAY, spinsUsed: 1 }, today: TODAY, checkInClaimed: false, stepReady: true }),
      'checkIn',
    );
    assert.equal(
      resolveGiftsAction({ daily: { spinDay: TODAY, spinsUsed: 1 }, today: TODAY, checkInClaimed: true, stepReady: true }),
      'firstStep',
    );
    assert.equal(
      resolveGiftsAction({ daily: { spinDay: TODAY, spinsUsed: 1 }, today: TODAY, checkInClaimed: true, stepReady: false }),
      'none',
    );
  });

  it('computes live alarm countdowns and exact minute rollover boundaries', () => {
    const alarm = { hour: 21, minute: 30, repeat: [] };
    // NOW is 15:00:00 -> 6h 30m left; next minute decrement happens 50ms after 15:00 -> 15:01? No, at 15:00:00 it is 390m -> drops to 389m at 15:00:00.001? Let's test 15:00:20 too.
    const exact = alarmCountdown(alarm, NOW);
    assert.equal(exact.hours, 6);
    assert.equal(exact.minutes, 30);
    assert.equal(exact.ringAt, at(21, 30));

    // At 21:14:40 -> ceil(15m 20s) = 16m -> next drop at 21:15:00 + 50ms.
    const almost = alarmCountdown(alarm, at(21, 14) + 40_000);
    assert.equal(almost.hours, 0);
    assert.equal(almost.minutes, 16);
    assert.equal(almost.nextWakeAt, at(21, 15) + 50);

    // Morning alarm wraps cleanly to next day.
    const morning = alarmCountdown({ hour: 7, minute: 15, repeat: [] }, NOW);
    assert.equal(morning.hours, 16);
    assert.equal(morning.minutes, 15);
    assert.equal(morning.ringAt, at(7, 15, 8));
  });
});

describe('nextHourAt', () => {
  it('picks the nearest boundary later today', () => {
    assert.equal(nextHourAt(at(9, 30), [5, 11]), at(11));
  });
  it('rolls over to tomorrow once every boundary has passed', () => {
    assert.equal(nextHourAt(at(15), [5, 11]), at(5, 0, 8));
  });
  it('treats the exact boundary as passed', () => {
    assert.equal(nextHourAt(at(11), [5, 11]), at(5, 0, 8));
  });
  it('ignores bad hours', () => {
    assert.equal(nextHourAt(at(15), [24, -1, 1.5]), undefined);
  });
});

describe('widget-to-screen parity: Gifts, Store, and Board', () => {
  const YESTERDAY = '2026-11-06';
  const LADDER = [30, 30, 35, 35, 40, 40, 50] as const;

  it('keeps Paid Plan preserved streak (e.g. Day 5) identical on Gifts widget and /gifts without fake Day 1 claim', () => {
    const paidDoneSpin = resolveGiftsOverview({
      daily: { checkInDay: 5, lastLoginDay: '2026-11-01', spinDay: TODAY, spinsUsed: 1 },
      today: TODAY,
      yesterday: YESTERDAY,
      paidPlan: true,
      stepReady: false,
      ladder: LADDER,
    });
    assert.deepEqual(paidDoneSpin, {
      action: 'none',
      displayDay: 5,
      daysTaken: 5,
      todayIndex: 4,
      todayDone: true,
      claimedToday: false,
      nextClaimDay: undefined,
      checkInPrize: 40,
    });

    // Paid user still gets daily free spin and First Step claims!
    const paidWithStep = resolveGiftsOverview({
      daily: { checkInDay: 5, lastLoginDay: '2026-11-01', spinDay: TODAY, spinsUsed: 1 },
      today: TODAY,
      yesterday: YESTERDAY,
      paidPlan: true,
      stepReady: true,
      ladder: LADDER,
    });
    assert.equal(paidWithStep.action, 'firstStep');
    assert.equal(paidWithStep.daysTaken, 5);
    assert.equal(paidWithStep.displayDay, 5);
  });

  it('resets free-user missed-day streak to Day 1 on BOTH Gifts widget and /gifts, and advances consecutive days', () => {
    const missed = resolveGiftsOverview({
      daily: { checkInDay: 5, lastLoginDay: '2026-11-01', spinDay: TODAY, spinsUsed: 1 },
      today: TODAY,
      yesterday: YESTERDAY,
      paidPlan: false,
      stepReady: false,
      ladder: LADDER,
    });
    assert.equal(missed.action, 'checkIn');
    assert.equal(missed.displayDay, 1);
    assert.equal(missed.daysTaken, 0);
    assert.equal(missed.todayDone, false);
    assert.equal(missed.nextClaimDay, 1);
    assert.equal(missed.checkInPrize, 30);

    const consecutive = resolveGiftsOverview({
      daily: { checkInDay: 4, lastLoginDay: YESTERDAY, spinDay: TODAY, spinsUsed: 1 },
      today: TODAY,
      yesterday: YESTERDAY,
      paidPlan: false,
      stepReady: false,
      ladder: LADDER,
    });
    assert.equal(consecutive.action, 'checkIn');
    assert.equal(consecutive.displayDay, 5);
    assert.equal(consecutive.daysTaken, 4);
    assert.equal(consecutive.nextClaimDay, 5);
    assert.equal(consecutive.checkInPrize, 40);

    const claimed = resolveGiftsOverview({
      daily: { checkInDay: 5, lastLoginDay: TODAY, spinDay: TODAY, spinsUsed: 1 },
      today: TODAY,
      yesterday: YESTERDAY,
      paidPlan: false,
      stepReady: false,
      ladder: LADDER,
    });
    assert.equal(claimed.action, 'none');
    assert.equal(claimed.displayDay, 5);
    assert.equal(claimed.daysTaken, 5);
    assert.equal(claimed.todayDone, true);
    assert.equal(claimed.claimedToday, true);
    assert.equal(claimed.nextClaimDay, undefined);
  });

  it('subtracts un-expired prior-day free shells so Store widget matches /store/ledger across midnight', () => {
    assert.equal(effectiveWalletShells({ shells: 120, free: { day: '2026-11-06', amount: 20 } }, TODAY), 100);
    assert.equal(effectiveWalletShells({ shells: 120, free: { day: TODAY, amount: 20 } }, TODAY), 120);
    assert.equal(effectiveWalletShells({ shells: 15, free: { day: '2026-11-06', amount: 30 } }, TODAY), 0);
  });

  it('reads real AI reply from chat for Board widget and never leaks stock post.reply when realAi is on', () => {
    const post = { id: 'bp1', text: 'Coffee later?', reply: 'Canned stock reply!', replied: true };
    // With realAi ON and no AI reply in chat yet -> shows user's pinned note, NOT canned stock reply!
    assert.deepEqual(
      boardQuoteForPost({
        post,
        messages: [{ author: 'me', kind: 'system', card: 'board', boardId: 'bp1', text: 'Coffee later?' }],
        realAi: true,
      }),
      { text: 'Coffee later?', fromCharacter: false },
    );
    // With realAi ON and real character reply after the board card -> shows the character's real words!
    assert.deepEqual(
      boardQuoteForPost({
        post,
        messages: [
          { author: 'me', kind: 'system', card: 'board', boardId: 'bp1', text: 'Coffee later?' },
          { author: 'them', kind: 'text', text: 'Name the place, I am buying.' },
        ],
        realAi: true,
      }),
      { text: 'Name the place, I am buying.', fromCharacter: true },
    );
    // With realAi OFF (offline mock mode) -> falls back to stock reply when replied.
    assert.deepEqual(
      boardQuoteForPost({ post, messages: [], realAi: false }),
      { text: 'Canned stock reply!', fromCharacter: true },
    );
  });
});
