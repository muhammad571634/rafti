import { useRouter } from 'expo-router';
import { createContext, memo, useContext, useEffect, useMemo, useReducer, useRef, useState, type ComponentProps, type ReactElement, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { HEROES } from '@/assets/heroes/registry';
import { placeLook } from '@/components/date/ticket';
import { useRadioPlayer } from '@/components/radio/radio-player';
import { useRadioClips, type ClipView } from '@/components/radio/use-clips';
import { featuredFriendOf } from '@/components/today-hero';
import { characterImage } from '@/components/ui/avatar';
import { FIRST_STEP_KEYS, firstStepReward } from '@/economy/first-steps';
import { onPaidPlan, planStatus } from '@/economy/plans';
import { useDayKey } from '@/hooks/use-day-key';
import { useFirstSteps } from '@/hooks/use-first-steps';
import { localDiaryPage } from '@/i18n/content';
import { alarmTime, uses12Hour } from '@/lib/alarm-format';
import { helplineToday } from '@/lib/daily-note';
import { relativeStamp, shortName } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import {
  alarmCountdown,
  boardQuoteForPost,
  earliest,
  effectiveWalletShells,
  freeShellsLeft,
  missedCall,
  MORNING_DIARY_EDGES,
  nextHourAt,
  nextRelativeWakeAt,
  resolveDateWidget,
  resolveGiftsOverview,
  resolveSleepWidget,
  scoreBondRelevance,
  scorePhotoRelevance,
  scoreSleepRelevance,
  scoreStoreRelevance,
  WIDGET_SCORE,
} from '@/lib/today-widgets';
import type { WidgetAttention } from '@/lib/widget-stacks';
import { DAILY_CHECK_IN, dateFromKey, dayKey, FREE_SPINS_PER_DAY, levelForIntimacy, MAX_LEVEL, radioTracks, shellCosts } from '@/mock';
import { DATE_PLACES } from '@/mock/dates';
import { allowAlarms } from '@/notifications/alarms';
import { pushesAllowed } from '@/notifications/sync';
import { minutesOf, useAppStore } from '@/store/use-app-store';
import { night, systemColors } from '@/theme';
import { ink } from '@/theme/ink';
import type { Character, Conversation, WidgetKind } from '@/types';

import type { WidgetGlyph } from './widget-archetypes';
import { widgetLabel, WidgetView, type WidgetModel } from './widgets';

/**
 * Today's 11 Smart Widgets, one hook per kind (Apple HIG Widgets + Interactive Widgets +
 * TimelineEntryRelevance 0–100). Each hook subscribes only to its own slice of the store,
 * wakes at exact clock edges (`useWakeAt`, zero polling), respects optional per-widget friend
 * pinning (`pinnedFriendId`), and supports inline actions (Alarm ON/OFF toggle, Gifts instant
 * Claim, Radio inline Play/Pause) without leaving Today.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const SOON_MS = 2 * 60 * 60 * 1000;
const FRESH_REPLY_MS = 6 * 60 * 60 * 1000;

const SOUND_TILES: Record<string, { fill: string; glyph: WidgetGlyph }> = {
  r_rain: { fill: systemColors.cyan, glyph: { ios: 'cloud.rain.fill', icon: 'rainy' } },
  r_fire: { fill: systemColors.red, glyph: { ios: 'flame.fill', icon: 'flame' } },
  r_waves: { fill: systemColors.teal, glyph: { ios: 'water.waves', icon: 'water' } },
  r_cafe: { fill: systemColors.brown, glyph: { ios: 'cup.and.saucer.fill', icon: 'cafe' } },
  r_lullaby: { fill: systemColors.indigo, glyph: { ios: 'moon.stars.fill', icon: 'moon' } },
};
const DEFAULT_SOUND_TILE: { fill: string; glyph: WidgetGlyph } = {
  fill: systemColors.pink,
  glyph: { ios: 'music.note', icon: 'musical-notes' },
};

const planStart = (date: string, time: string | undefined) => {
  if (!time || !/^\d{1,2}:\d{2}$/.test(time)) return undefined;
  const at = Date.parse(`${date}T${time.padStart(5, '0')}:00`);
  return Number.isNaN(at) ? undefined : at;
};

const isMorning = (ms: number) => {
  const hour = new Date(ms).getHours();
  return hour >= MORNING_DIARY_EDGES[0] && hour < MORNING_DIARY_EDGES[1];
};

const formatClipClock = (sec: number) => {
  const clamped = Math.max(0, Math.floor(sec));
  return `${Math.floor(clamped / 60)}:${String(clamped % 60).padStart(2, '0')}`;
};

/** Re-runs `wake` at `at` (a timer, re-armed within a day) and whenever the app returns to foreground. */
function useWakeAt(at: number | undefined, wake: () => void) {
  const latest = useRef(wake);
  latest.current = wake;
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => state === 'active' && latest.current());
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (at == null) return;
    const id = setTimeout(() => latest.current(), Math.min(DAY_MS, Math.max(0, at - Date.now()) + 500));
    return () => clearTimeout(id);
  }, [at]);
}

function useClock(): [number, () => void] {
  return useReducer((n: number) => n + 1, 0);
}

let friendOrder: { conversations: Conversation[]; ids: string[] } | undefined;
function friendIdsOf(s: { conversations: Conversation[] }): string[] {
  if (friendOrder?.conversations !== s.conversations) {
    friendOrder = {
      conversations: s.conversations,
      ids: [...s.conversations].sort((a, b) => Date.parse(b.lastMessageAt) - Date.parse(a.lastMessageAt)).map((c) => c.characterId),
    };
  }
  return friendOrder.ids;
}

function useKitValue() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const today = useDayKey();
  const characters = useAppStore((s) => s.characters);
  const blockedIds = useAppStore((s) => s.blockedIds);
  const [pushOn, setPushOn] = useState<boolean | undefined>(undefined);
  useEffect(() => {
    void pushesAllowed().then(setPushOn);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void pushesAllowed().then(setPushOn);
    });
    return () => sub.remove();
  }, []);
  const nicknames = useAppStore(
    useShallow((s) => {
      const out: Record<string, string> = {};
      for (const id in s.relationships) {
        const nick = s.relationships[id]?.nickname;
        if (nick) out[id] = nick;
      }
      return out;
    }),
  );
  return useMemo(() => {
    const blocked = new Set(blockedIds);
    const byId = new Map<string, Character>();
    for (const c of characters) {
      if (!blocked.has(c.id)) byId.set(c.id, c);
    }
    const has = (id: string) => byId.has(id);
    const nameOf = (c: Character) => shortName(nicknames[c.id] || c.name);
    const pick = (ids: readonly string[]) => ids.map((id) => byId.get(id)).filter((c): c is Character => !!c);
    return { t, lang: i18n.language, router, today, pushOn, byId, has, nameOf, pick, label: (kind: WidgetKind) => widgetLabel(kind, t) };
  }, [t, i18n.language, router, today, pushOn, characters, blockedIds, nicknames]);
}
type Kit = ReturnType<typeof useKitValue>;

const WidgetKitContext = createContext<Kit | null>(null);

/** Shares one character lookup and translation bundle across all Today widgets. */
export function WidgetKitProvider({ children }: { children: ReactNode }) {
  const value = useKitValue();
  return <WidgetKitContext.Provider value={value}>{children}</WidgetKitContext.Provider>;
}

function useKit(): Kit {
  return useContext(WidgetKitContext)!;
}

const useHeroId = () => useAppStore((s) => featuredFriendOf(s)?.character.id);
const useFriendIds = () => useAppStore(useShallow(friendIdsOf));
const useChatIdOf = (characterId: string | undefined) =>
  useAppStore((s) => (characterId ? s.conversations.find((c) => c.characterId === characterId)?.id : undefined));
const useHelplineActive = (characterId: string | undefined) => {
  const chatId = useChatIdOf(characterId);
  return useAppStore((s) => (chatId ? helplineToday(s.messages[chatId] ?? []) : false));
};

const pickTargetId = (pinnedId: string | undefined, heroId: string | undefined, has: (id: string) => boolean) =>
  pinnedId && has(pinnedId) ? pinnedId : heroId && has(heroId) ? heroId : undefined;

function dayWord(k: Kit, date: string) {
  const tomorrow = dateFromKey(k.today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  return date === k.today
    ? k.t('common.today')
    : date === dayKey(tomorrow)
      ? k.t('common.tomorrow')
      : new Date(`${date}T12:00:00`).toLocaleDateString(k.lang, { weekday: 'short', day: 'numeric', month: 'short' });
}

const newest = <T extends { createdAt: string; characterId: string }>(list: readonly T[], has: (id: string) => boolean, onlyId?: string) =>
  [...list]
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .find((x) => has(x.characterId) && (!onlyId || x.characterId === onlyId));

/**
 * 1. Calls — Contact Action Archetype: missed call takes top priority (score 95) with relative time
 * & green Call Back pill; otherwise shows the pinned or active voice friend with Call & Chat pills.
 */
function useCallsModel(pinnedFriendId?: string): WidgetModel {
  const k = useKit();
  const heroId = useHeroId();
  const friendIds = useFriendIds();
  const calls = useAppStore((s) => s.calls);
  const wallet = useAppStore((s) => s.wallet);
  const addFriend = useAppStore((s) => s.addFriend);
  const [tick, wake] = useClock();
  const nowMs = Date.now() + tick * 0;
  const callMinutes = useMemo(() => Math.floor(minutesOf(wallet, 'call', nowMs).total / 60), [wallet, nowMs]);
  const missed = useMemo(() => {
    const filtered = calls.filter((c) => k.has(c.characterId) && (!pinnedFriendId || !k.has(pinnedFriendId) || c.characterId === pinnedFriendId));
    return missedCall(filtered, nowMs);
  }, [calls, k, pinnedFriendId, nowMs]);
  const missedAt = missed.call ? missed.call.startedAt : undefined;
  useWakeAt(earliest(missed.changesAt, nextRelativeWakeAt(missedAt, nowMs)), wake);

  const missedFrom = missed.call ? k.byId.get(missed.call.characterId) : undefined;
  const targetId = pickTargetId(pinnedFriendId, heroId, k.has);
  const preferred = targetId ? k.byId.get(targetId) : undefined;
  const caller = missedFrom ?? (preferred?.voiceReady ? preferred : k.pick(friendIds).find((c) => c.voiceReady) ?? preferred);
  const chatId = useChatIdOf(caller?.id);

  return useMemo(() => {
    const { t, router, nameOf, label } = k;
    const missedStamp = missedAt ? relativeStamp(missedAt) : '';
    const subtitle = missedAt
      ? missedStamp || t('chat.callMissed')
      : callMinutes > 0
        ? t('callHistory.min', { count: callMinutes })
        : t('home.widget.hearVoice');

    return {
      kind: 'calls',
      label: label('calls'),
      attention: missedAt ? 'now' : undefined,
      score: missedAt ? WIDGET_SCORE.missedCall : 0,
      moment: missedAt,
      onPress: () => router.push(missedAt ? { pathname: '/call-history', params: { filter: 'missed' } } : '/call-history'),
      face: {
        kind: 'contact',
        person: caller,
        missed: !!missedAt,
        title: caller ? nameOf(caller) : label('calls'),
        subtitle,
        actions: caller
          ? [
              {
                glyph: { ios: 'phone.fill', icon: 'call' },
                label: missedAt ? t('chat.callBack') : t('home.widget.call', { name: nameOf(caller) }),
                tone: missedAt ? 'go' : undefined,
                onPress: () => {
                  haptic.tap();
                  router.push(`/call/${caller.id}`);
                },
              },
              {
                glyph: { ios: 'message.fill', icon: 'chatbubble' },
                label: t('characterProfile.chat'),
                onPress: () => {
                  haptic.tap();
                  const id = chatId ?? addFriend(caller.id);
                  router.push(`/chat/${id}`);
                },
              },
            ]
          : undefined,
      },
    };
  }, [k, caller, chatId, addFriend, callMinutes, missedAt]);
}

/**
 * 2. Diary — Editorial Literary Card: overnight unread pages surface in the morning (05:00–12:00,
 * score 78); later in the day shows the localized opening quote (`localDiaryPage`) + 1-tap write button.
 */
function useDiaryModel(pinnedFriendId?: string): WidgetModel {
  const k = useKit();
  const heroId = useHeroId();
  const friendIds = useFriendIds();
  const pages = useAppStore((s) => s.characterDiary);
  const read = useAppStore((s) => s.diaryPagesRead);
  const activePin = pinnedFriendId && k.has(pinnedFriendId) ? pinnedFriendId : undefined;
  const activeChatSet = useMemo(() => new Set(friendIds), [friendIds]);

  const fresh = useMemo(
    () =>
      pages.filter(
        (p) =>
          p.date === k.today &&
          !read.includes(p.id) &&
          k.has(p.characterId) &&
          activeChatSet.has(p.characterId) &&
          (!activePin || p.characterId === activePin),
      ),
    [pages, read, k, activeChatSet, activePin],
  );
  const lastPage = useMemo(
    () =>
      fresh.length
        ? undefined
        : [...pages]
            .sort((a, b) => b.date.localeCompare(a.date) || Date.parse(b.writtenAt) - Date.parse(a.writtenAt))
            .find((p) => k.has(p.characterId) && activeChatSet.has(p.characterId) && (!activePin || p.characterId === activePin)),
    [fresh.length, pages, k, activeChatSet, activePin],
  );
  const quiet = useHelplineActive(lastPage?.characterId);
  const [tick, wake] = useClock();
  const nowMs = Date.now() + tick * 0;
  useWakeAt(nextHourAt(nowMs, MORNING_DIARY_EDGES), wake);
  const morning = isMorning(nowMs);

  return useMemo(() => {
    const { t, router, byId, nameOf, label, today } = k;
    const writers = k.pick([...new Set(fresh.map((p) => p.characterId))]);
    const lastWriter = lastPage ? byId.get(lastPage.characterId) : undefined;
    const localizedLast = lastPage ? localDiaryPage(lastPage) : undefined;
    const openPage = fresh[0] ?? lastPage;
    const writeTarget = openPage?.characterId ?? pickTargetId(pinnedFriendId, heroId, k.has);
    const writeFriend = writeTarget ? byId.get(writeTarget) : undefined;

    const pageDay = (date: string) => {
      const yesterday = dateFromKey(today);
      yesterday.setDate(yesterday.getDate() - 1);
      return date === today
        ? t('common.today')
        : date === dayKey(yesterday)
          ? t('common.yesterday')
          : new Date(`${date}T12:00:00`).toLocaleDateString(k.lang, { day: 'numeric', month: 'short' });
    };

    const isFresh = fresh.length > 0;
    const quoteText =
      !isFresh && lastWriter && localizedLast && !quiet
        ? localizedLast.body[0]
        : !isFresh
          ? t('home.widget.writeToday')
          : undefined;
    const footerFaces = isFresh ? writers : lastWriter ? [lastWriter] : writeFriend ? [writeFriend] : [];
    const footerText = isFresh
      ? writers.map(nameOf).join(', ')
      : lastWriter && lastPage
        ? `${nameOf(lastWriter)} · ${pageDay(lastPage.date)}`
        : writeFriend
          ? nameOf(writeFriend)
          : label('diary');

    return {
      kind: 'diary',
      label: label('diary'),
      attention: isFresh ? (morning ? 'now' : 'dot') : undefined,
      score: isFresh ? (morning ? WIDGET_SCORE.diaryMorning : WIDGET_SCORE.passiveDot) : 0,
      moment: isFresh ? `diary:${today}:${fresh.length}` : undefined,
      onPress: () =>
        openPage
          ? router.push({ pathname: '/diary/page/[characterId]', params: { characterId: openPage.characterId, date: openPage.date } })
          : router.push('/diary'),
      face: {
        kind: 'quote',
        tone: 'diary',
        kickerText: label('diary'),
        kickerPillTone: isFresh ? 'peach' : undefined,
        kickerIcon: { ios: 'book', icon: 'book-outline' },
        figure: isFresh ? String(fresh.length) : undefined,
        unit: isFresh ? t('home.widget.newPages', { count: fresh.length }) : undefined,
        quote: quoteText,
        footerFaces,
        footerText,
        topButton: {
          glyph: { ios: 'square.and.pencil', icon: 'create-outline' },
          label: t('home.widget.writeToday'),
          onPress: () => router.push(writeTarget ? { pathname: '/diary/write', params: { characterId: writeTarget } } : '/diary/write'),
        },
      },
    };
  }, [k, fresh, lastPage, quiet, pinnedFriendId, heroId, morning]);
}

/**
 * 3. Date / Plans — Nested Wallet Ticket Archetype: active date (score 100), upcoming plan (< 2h,
 * score 88), or a proactive unlocked Date Place ticket suggestion that pre-selects that exact place in `/dating`.
 */
function useDateModel(pinnedFriendId?: string): WidgetModel {
  const k = useKit();
  const heroId = useHeroId();
  const activeDate = useAppStore((s) => s.activeDate);
  const schedules = useAppStore((s) => s.schedules);
  const relationships = useAppStore((s) => s.relationships);
  const [tick, wake] = useClock();
  const nowMs = Date.now() + tick * 0;

  const targetId = pickTargetId(pinnedFriendId, heroId, k.has);
  const activePin = pinnedFriendId && k.has(pinnedFriendId) ? pinnedFriendId : undefined;
  const partnerLevel = targetId ? (relationships[targetId]?.level ?? 1) : 1;

  const state = useMemo(() => {
    const scopedSchedules = activePin ? schedules.filter((p) => p.characterId === activePin) : schedules;
    return resolveDateWidget({
      activeDate,
      schedules: scopedSchedules,
      today: k.today,
      now: nowMs,
      heroId: targetId,
      hasCharacter: k.has,
      places: DATE_PLACES,
      partnerLevel,
    });
  }, [activeDate, schedules, activePin, k.today, k.has, targetId, partnerLevel, nowMs]);

  const planAt = state.mode === 'plan' ? planStart(state.plan.date, state.plan.time) : undefined;
  const soon = planAt !== undefined && planAt - nowMs <= SOON_MS && planAt > nowMs - SOON_MS / 4;
  useWakeAt(earliest(state.changesAt, planAt !== undefined && !soon ? planAt - SOON_MS : undefined), wake);

  return useMemo(() => {
    const { t, router, byId, nameOf, label, today } = k;
    if (state.mode === 'activeDate') {
      const friend = byId.get(state.characterId);
      const place = DATE_PLACES.find((p) => p.id === state.placeId);
      const look = placeLook(state.placeId);
      const placeTitle = state.customTitle ?? (place ? t(`dating.places.${place.titleKey}`) : label('date'));
      return {
        kind: 'date',
        label: label('date'),
        attention: 'now',
        score: WIDGET_SCORE.activeDate,
        moment: `active:${state.placeId}:${state.characterId}`,
        onPress: () => router.push({ pathname: '/date/[placeId]', params: { placeId: state.placeId, characterId: state.characterId } }),
        face: {
          kind: 'ticket',
          kickerText: t('home.widget.live'),
          kickerTone: 'green',
          liveDot: true,
          topFace: friend,
          ticketColors: look.colors,
          ticketIcon: { ios: look.sf, icon: look.icon },
          ticketTopLeft: t('common.today'),
          ticketTitle: placeTitle,
          ticketChip: friend ? nameOf(friend) : undefined,
          footerFace: friend,
          footerText: friend ? nameOf(friend) : label('date'),
        },
      };
    }

    if (state.mode === 'plan') {
      const { plan, nextPlan } = state;
      const planFriend = byId.get(plan.characterId);
      const nextFriend = nextPlan ? byId.get(nextPlan.characterId) : undefined;
      const look = placeLook('ds_rooftop');
      const dayText = dayWord(k, plan.date);
      const minsLeft = planAt !== undefined ? Math.max(1, Math.round((planAt - nowMs) / 60_000)) : undefined;
      const soonText =
        soon && minsLeft !== undefined
          ? minsLeft >= 60
            ? t('home.widget.hm', { h: Math.floor(minsLeft / 60), m: minsLeft % 60 })
            : t('home.widget.m', { m: minsLeft })
          : dayText;

      return {
        kind: 'date',
        label: label('date'),
        attention: soon ? 'now' : plan.date === today ? 'dot' : undefined,
        score: soon ? WIDGET_SCORE.planSoon : plan.date === today ? WIDGET_SCORE.passiveDot : 0,
        moment: `plan:${plan.date}:${plan.time ?? ''}:${plan.characterId}:${plan.title}`,
        onPress: () => router.navigate({ pathname: '/(tabs)/us', params: { friend: plan.characterId, day: plan.date, at: String(Date.now()) } }),
        face: {
          kind: 'ticket',
          kickerText: soonText,
          kickerTone: soon ? 'peach' : 'plain',
          liveDot: soon,
          topFace: planFriend,
          ticketColors: look.colors,
          ticketIcon: { ios: 'calendar', icon: 'calendar-outline' },
          ticketTopLeft: dayText,
          ticketTopRight: plan.time || undefined,
          ticketTitle: plan.title,
          ticketChip: planFriend ? nameOf(planFriend) : undefined,
          footerFace: nextFriend ?? planFriend,
          footerText: nextPlan
            ? `${dayWord(k, nextPlan.date)}${nextPlan.time ? ` ${nextPlan.time}` : ''} · ${nextPlan.title}`
            : planFriend
              ? nameOf(planFriend)
              : label('date'),
        },
      };
    }

    // Proactive empty state: crisp nested Wallet Date suggestion that pre-selects `suggested.id` on `/dating`.
    const partner = state.partnerId ? byId.get(state.partnerId) : undefined;
    const suggested = DATE_PLACES.find((p) => p.id === state.suggestedPlaceId) ?? DATE_PLACES[0];
    const look = placeLook(suggested.id);
    const placeTitle = t(`dating.places.${suggested.titleKey}`);
    return {
      kind: 'date',
      label: label('date'),
      score: 0,
      onPress: () =>
        router.push({
          pathname: '/dating',
          params: { ...(partner ? { partner: partner.id } : {}), place: suggested.id },
        }),
      face: {
        kind: 'ticket',
        kickerText: t('home.widget.dateIdea'),
        kickerTone: 'plain',
        topButton: {
          glyph: { ios: 'plus', icon: 'add' },
          label: t('us.newPlan'),
          onPress: () =>
            router.navigate(
              partner ? { pathname: '/(tabs)/us', params: { friend: partner.id, day: today, plan: '1', at: String(Date.now()) } } : '/(tabs)/us',
            ),
        },
        ticketColors: look.colors,
        ticketIcon: { ios: look.sf, icon: look.icon },
        ticketTopRight: String(suggested.cost),
        ticketTitle: placeTitle,
        footerFace: partner,
        footerText: partner ? nameOf(partner) : label('date'),
      },
    };
  }, [k, state, soon, planAt, nowMs]);
}

/**
 * 4. Sleep / Alarm — Clock Archetype + Live Inline ON/OFF Toggle:
 * - Enabled alarm: compact tabular countdown pill, big clock, 7-day strip, waker (or melody fallback),
 *   inline ON/OFF toggle; surfaces daytime imminent alarms (< 3h, score 92) and night alarms (< 12h, score 84).
 * - Disabled alarm: dimmed clock + waker + inline OFF toggle (1 tap arms & requests OS alarm permission!).
 * - Zero alarms: smart 07:30 suggestion preview + 1-tap `+` button.
 */
function useSleepModel(): WidgetModel {
  const k = useKit();
  const heroId = useHeroId();
  const alarms = useAppStore((s) => s.alarms);
  const setAlarmEnabled = useAppStore((s) => s.setAlarmEnabled);
  const h12 = uses12Hour();
  const [tick, wake] = useClock();
  const nowMs = Date.now() + tick * 0;

  const state = useMemo(
    () => resolveSleepWidget({ alarms, now: nowMs, heroId, hasCharacter: k.has }),
    [alarms, heroId, k.has, nowMs],
  );
  const countdown = useMemo(
    () => (state.mode === 'alarm' ? alarmCountdown(state.alarm, nowMs) : null),
    [state, nowMs],
  );
  const rel = useMemo(() => scoreSleepRelevance(countdown, nowMs), [countdown, nowMs]);
  useWakeAt(earliest(state.changesAt, countdown?.nextWakeAt, rel.wakeAt), wake);

  return useMemo(() => {
    const { t, router, byId, nameOf, label, lang } = k;
    const formatRowClock = (hour: number, minute: number) => {
      const c = alarmTime(hour, minute, h12);
      return c.period ? `${c.time} ${t(`alarms.${c.period}`)}` : c.time;
    };
    const weekday = (d: number) => new Date(2026, 10, 1 + d).toLocaleDateString(lang, { weekday: 'narrow' });
    const openNewAlarm = () =>
      router.push(state.addFriendId ? { pathname: '/alarms/edit', params: { characterId: state.addFriendId } } : '/alarms/edit');

    if (state.mode === 'alarm') {
      const { alarm, later } = state;
      const waker = alarm.characterId ? byId.get(alarm.characterId) : undefined;
      const mainClock = alarmTime(alarm.hour, alarm.minute, h12);
      const nextAlarm = later[0];
      const nextWaker = nextAlarm?.characterId ? byId.get(nextAlarm.characterId) : undefined;
      const countdownText = countdown
        ? countdown.hours > 0
          ? t('home.widget.hm', { h: countdown.hours, m: countdown.minutes })
          : t('home.widget.m', { m: countdown.minutes })
        : label('sleep');

      return {
        kind: 'sleep',
        label: label('sleep'),
        attention: rel.attention,
        score: rel.score,
        moment: countdown ? `ring:${countdown.ringAt}` : undefined,
        onPress: () => router.push('/alarms'),
        face: {
          kind: 'clock',
          statusText: countdownText,
          statusTone: 'violet',
          clock: mainClock.time,
          unit: mainClock.period ? t(`alarms.${mainClock.period}`) : undefined,
          days: alarm.repeat.length && !nextAlarm ? [1, 2, 3, 4, 5, 6, 0].map((d) => ({ label: weekday(d), on: alarm.repeat.includes(d) })) : undefined,
          nextRow: nextAlarm
            ? {
                face: nextWaker,
                text: `${formatRowClock(nextAlarm.hour, nextAlarm.minute)} · ${nextWaker ? nameOf(nextWaker) : nextAlarm.label || t('alarms.melodyOnly')}`,
              }
            : undefined,
          footerFace: waker,
          footerText: waker ? nameOf(waker) : alarm.label || t('alarms.melodyOnly'),
          toggle: {
            value: true,
            label: `${mainClock.time} · ${t('alarms.title')}`,
            onToggle: () => {
              haptic.toggle(false);
              setAlarmEnabled(alarm.id, false);
            },
          },
          cornerButton: {
            glyph: { ios: 'moon.fill', icon: 'moon' },
            label: t('bedtime.title'),
            onPress: () =>
              router.push(state.bedtimePartnerId ? { pathname: '/bedtime', params: { partner: state.bedtimePartnerId } } : '/bedtime'),
          },
        },
      };
    }

    if (state.mode === 'disabledAlarm') {
      const { alarm } = state;
      const waker = alarm.characterId ? byId.get(alarm.characterId) : undefined;
      const mainClock = alarmTime(alarm.hour, alarm.minute, h12);
      return {
        kind: 'sleep',
        label: label('sleep'),
        score: 0,
        onPress: () => router.push('/alarms'),
        face: {
          kind: 'clock',
          statusText: t('home.widget.alarmOff'),
          statusTone: 'muted',
          clock: mainClock.time,
          unit: mainClock.period ? t(`alarms.${mainClock.period}`) : undefined,
          dimmed: true,
          footerFace: waker,
          footerText: waker ? nameOf(waker) : alarm.label || t('alarms.melodyOnly'),
          toggle: {
            value: false,
            label: `${mainClock.time} · ${t('alarms.title')}`,
            onToggle: () => {
              haptic.toggle(true);
              setAlarmEnabled(alarm.id, true);
              void allowAlarms();
            },
          },
          cornerButton: {
            glyph: { ios: 'plus', icon: 'add' },
            label: t('home.widget.setWake'),
            onPress: openNewAlarm,
          },
        },
      };
    }

    const partner = state.partnerId ? byId.get(state.partnerId) : undefined;
    const previewClock = alarmTime(state.suggestedHour, state.suggestedMinute, h12);
    return {
      kind: 'sleep',
      label: label('sleep'),
      score: 0,
      onPress: () => router.push(partner ? { pathname: '/bedtime', params: { partner: partner.id } } : '/bedtime'),
      face: {
        kind: 'clock',
        statusText: label('sleep'),
        statusTone: 'muted',
        clock: previewClock.time,
        unit: previewClock.period ? t(`alarms.${previewClock.period}`) : undefined,
        dimmed: true,
        footerFace: partner,
        footerText: partner ? nameOf(partner) : t('home.widget.setWake'),
        cornerButton: {
          glyph: { ios: 'plus', icon: 'add' },
          label: t('home.widget.setWake'),
          onPress: openNewAlarm,
        },
      },
    };
  }, [k, state, h12, countdown, rel, setAlarmEnabled]);
}

/**
 * 5. Gifts — 7-Day Streak Capsules + Hero Reward + Inline 1-Tap Claim: shares `resolveGiftsOverview`
 * with `/gifts` (`GiftsScreen` + `CheckInPillars`), honoring `onPaidPlan` (0z121 / SQL `B7`) and
 * syncing OS push status (`k.pushOn`) so streak days, checkmarks, and First Steps always match 100%.
 */
function useGiftsModel(): WidgetModel {
  const k = useKit();
  const daily = useAppStore((s) => s.daily);
  const subscription = useAppStore((s) => s.wallet.subscription);
  const claimDailyLogin = useAppStore((s) => s.claimDailyLogin);
  const claimFirstStep = useAppStore((s) => s.claimFirstStep);
  const firstSteps = useFirstSteps(k.pushOn);
  const [tick, wake] = useClock();
  const nowMs = Date.now() + tick * 0;
  const subEndsAt = planStatus(subscription, nowMs)?.renewsAt;
  useWakeAt(subEndsAt !== undefined && subEndsAt > nowMs ? subEndsAt : undefined, wake);

  return useMemo(() => {
    const { t, router, label, today } = k;
    const paidPlan = onPaidPlan(subscription, nowMs);
    const yesterdayDate = dateFromKey(today);
    yesterdayDate.setDate(yesterdayDate.getDate() - 1);
    const overview = resolveGiftsOverview({
      daily,
      today,
      yesterday: dayKey(yesterdayDate),
      paidPlan,
      stepReady: firstSteps.ready,
      ladder: DAILY_CHECK_IN,
      freeSpinsPerDay: FREE_SPINS_PER_DAY,
    });
    const readyStep = FIRST_STEP_KEYS.find((key) => firstSteps.states[key] === 'ready');
    const stepPrize = readyStep ? firstStepReward(readyStep) : undefined;
    const { action } = overview;

    const heroReward =
      action === 'spin'
        ? t('home.widget.oneFree')
        : action === 'checkIn'
          ? `+${overview.checkInPrize}`
          : action === 'firstStep'
            ? `+${stepPrize ?? 20}`
            : `${overview.daysTaken}/${DAILY_CHECK_IN.length}`;
    const heroShell = action === 'checkIn' || action === 'firstStep';

    const cta =
      action === 'spin'
        ? {
            label: t('gifts.spin'),
            onPress: () => {
              haptic.tap();
              router.push({ pathname: '/gifts', params: { spin: '1' } });
            },
          }
        : action === 'checkIn'
          ? {
              label: t('gifts.firstSteps.claim'),
              onPress: () => {
                haptic.tap();
                const earned = claimDailyLogin();
                if (earned > 0) haptic.success();
              },
            }
          : action === 'firstStep' && readyStep
            ? {
                label: t('gifts.firstSteps.claim'),
                onPress: () => {
                  if (claimFirstStep(readyStep)) haptic.success();
                  else router.push('/gifts');
                },
              }
            : {
                label: t('home.widget.tomorrow'),
                done: true,
                onPress: () => router.push('/gifts'),
              };

    return {
      kind: 'gifts',
      label: label('gifts'),
      attention: action === 'none' ? undefined : 'now',
      score: action === 'none' ? 0 : WIDGET_SCORE.giftReady,
      moment: action === 'none' ? undefined : `gift:${today}:${action}`,
      onPress: () => router.push('/gifts'),
      face: {
        kind: 'streak',
        title: paidPlan && overview.daysTaken === 0 ? label('gifts') : t('gifts.day', { count: overview.displayDay }),
        heroReward,
        heroShell,
        daysTaken: overview.daysTaken,
        todayIndex: overview.todayIndex,
        todayDone: overview.todayDone,
        cta,
      },
    };
  }, [k, daily, subscription, nowMs, firstSteps, claimDailyLogin, claimFirstStep]);
}

/**
 * 6. Store — Mini Wallet Card Archetype: embossed shell balance card (`effectiveWalletShells` so
 * un-expired yesterday free shells never inflate the display) + iconic [History | +] dock.
 */
function useStoreModel(): WidgetModel {
  const k = useKit();
  const shells = useAppStore((s) => effectiveWalletShells(s.wallet, k.today));
  const free = useAppStore((s) => freeShellsLeft(s.wallet, k.today));
  const [tick, wake] = useClock();
  const nowMs = Date.now() + tick * 0;
  const rel = useMemo(() => scoreStoreRelevance({ shells, freeLeft: free, nowMs }), [shells, free, nowMs]);
  useWakeAt(rel.wakeAt, wake);

  return useMemo(() => {
    const { t, router, label, today, lang } = k;
    const approxMessages = Math.floor(shells / shellCosts.textMessage);
    const formattedBalance = shells >= 10_000 ? shells.toLocaleString(lang) : String(shells);
    const subIcon =
      rel.reason === 'low'
        ? undefined
        : free > 0
          ? ({ ios: 'sparkles', icon: 'sparkles' } as const)
          : ({ ios: 'bubble.left.fill', icon: 'chatbubble' } as const);
    const subText =
      rel.reason === 'low'
        ? t('profile.getMore')
        : free > 0
          ? `${free} · 00:00`
          : `~${approxMessages}`;

    return {
      kind: 'store',
      label: label('store'),
      attention: rel.attention,
      score: rel.score,
      moment: rel.reason ? `store:${today}:${rel.reason}` : undefined,
      onPress: () => router.push('/store/ledger'),
      face: {
        kind: 'wallet',
        brandTag: 'SIGMAZAM',
        balance: formattedBalance,
        subIcon,
        subText,
        subTone: rel.reason === 'low' ? 'danger' : free > 0 ? 'peach' : 'muted',
        historyLabel: t('ledger.title'),
        onHistory: () => router.push('/store/ledger'),
        addLabel: t('profile.getMore'),
        onAdd: () => router.push('/store/shell?tab=shells'),
      },
    };
  }, [k, shells, free, rel]);
}

/**
 * 7. Photos — Full-Bleed Glass Photo Card: surfaces fresh Photo Booth shots (< 24h, score 60)
 * with clean floating glass friend pill & 1-tap camera shutter.
 */
function usePhotosModel(pinnedFriendId?: string): WidgetModel {
  const k = useKit();
  const photos = useAppStore((s) => s.photos);
  const heroId = useHeroId();
  const [tick, wake] = useClock();
  const nowMs = Date.now() + tick * 0;
  const activePin = pinnedFriendId && k.has(pinnedFriendId) ? pinnedFriendId : undefined;
  const photo = useMemo(() => newest(photos, k.has, activePin), [photos, k.has, activePin]);
  const rel = useMemo(() => scorePhotoRelevance(photo?.createdAt, nowMs), [photo?.createdAt, nowMs]);
  useWakeAt(rel.wakeAt, wake);

  return useMemo(() => {
    const { t, router, byId, nameOf } = k;
    const fallbackId = pickTargetId(pinnedFriendId, heroId, k.has);
    const friend = photo ? byId.get(photo.characterId) : fallbackId ? byId.get(fallbackId) : undefined;
    const openBooth = () => router.push(friend ? { pathname: '/photo-booth', params: { partner: friend.id } } : '/photo-booth');
    return {
      kind: 'photos',
      label: k.label('photos'),
      attention: rel.attention,
      score: rel.score,
      moment: photo && rel.attention ? `photo:${photo.id}` : undefined,
      onPress: () => (photo ? router.push({ pathname: '/photo/[id]', params: { id: photo.id } }) : openBooth()),
      face: {
        kind: 'photo',
        photo: friend ? (HEROES[friend.id] ?? characterImage(friend)) : undefined,
        pillText: photo && friend ? nameOf(friend) : t('home.widget.takeOne'),
        topButton: {
          glyph: { ios: 'camera', icon: 'camera-outline' },
          label: t('home.modules.photoBooth'),
          tone: 'photo',
          onPress: openBooth,
        },
      },
    };
  }, [k, photos, photo, pinnedFriendId, heroId, rel]);
}

/**
 * 8. Radio — Inline Mini Player Archetype: surfaces new unlocked voice gift clips (score 70) and
 * mirrors BOTH voice clips AND ambient background sounds (`Rain`, `Fireplace`, etc.) via `useRadioPlayer`.
 */
function useRadioModel(): WidgetModel {
  const k = useKit();
  const { gifts, mine } = useRadioClips();
  const radioClips = useAppStore((s) => s.radioClips);
  const markHeard = useAppStore((s) => s.markRadioGiftHeard);
  const playerKind = useRadioPlayer((s) => s.kind);
  const playerId = useRadioPlayer((s) => s.id);
  const isPlaying = useRadioPlayer((s) => s.playing);
  const elapsed = useRadioPlayer((s) => s.elapsed);
  const playerTotal = useRadioPlayer((s) => s.total);
  const togglePlayer = useRadioPlayer((s) => s.toggle);

  return useMemo(() => {
    const { t, router, nameOf, label, has } = k;
    const validGifts = gifts.filter((c) => has(c.character.id));
    const validMine = mine.filter((c) => has(c.character.id));
    const own = newest(radioClips, has);
    const freshGift = validGifts.find((c) => c.isNew && !c.locked);

    const activeSound = playerKind === 'sound' && playerId ? radioTracks.find((r) => r.id === playerId) : undefined;
    if (activeSound && (isPlaying || !freshGift)) {
      const soundTitle = t(`radio.tracks.${activeSound.titleKey}`);
      const soundTile = SOUND_TILES[activeSound.id] ?? DEFAULT_SOUND_TILE;
      const total = playerTotal > 0 ? playerTotal : activeSound.minutes * 60;
      const progress = total > 0 ? elapsed / total : 0;
      return {
        kind: 'radio',
        label: label('radio'),
        score: 0,
        onPress: () => router.push({ pathname: '/radio', params: { tab: 'sounds' } }),
        face: {
          kind: 'media',
          badgeText: isPlaying ? t('home.widget.onAir') : label('radio'),
          badgeTone: isPlaying ? 'green' : 'plain',
          liveDot: isPlaying,
          coverIcon: soundTile,
          title: soundTitle,
          by: t('radio.tabSounds'),
          playing: isPlaying,
          progress,
          elapsedText: formatClipClock(elapsed),
          totalText: formatClipClock(total),
          playLabel: t(isPlaying ? 'radio.pause' : 'radio.play', { title: soundTitle }),
          onTogglePlay: () => {
            haptic.tap();
            togglePlayer('sound', activeSound.id, activeSound.minutes * 60);
          },
        },
      };
    }

    const loadedClip = playerKind === 'clip' && playerId ? [...validGifts, ...validMine].find((c) => c.id === playerId && !c.locked) : undefined;
    const clip: ClipView | undefined =
      loadedClip ??
      freshGift ??
      (own ? validMine.find((c) => c.id === own.id) : undefined) ??
      validGifts.find((c) => !c.locked);

    const friend = clip?.character;
    const isThisLoaded = !!clip && playerKind === 'clip' && playerId === clip.id;
    const playingNow = isThisLoaded && isPlaying;
    const shownElapsed = isThisLoaded ? elapsed : 0;
    const total = clip?.durationSec ?? 0;
    const progress = total > 0 ? shownElapsed / total : 0;
    const isNewGift = !!clip && clip.isNew && !clip.locked;

    return {
      kind: 'radio',
      label: label('radio'),
      attention: isNewGift ? 'now' : undefined,
      score: isNewGift ? WIDGET_SCORE.radioNew : 0,
      moment: isNewGift && clip ? `clip:${clip.id}` : undefined,
      onPress: () => (clip ? router.push({ pathname: '/radio/[id]', params: { id: clip.id } }) : router.push('/radio')),
      face: {
        kind: 'media',
        badgeText: playingNow ? t('home.widget.onAir') : isNewGift ? t('home.widget.newClip') : label('radio'),
        badgeTone: playingNow ? 'green' : isNewGift ? 'peach' : 'plain',
        liveDot: playingNow || isNewGift,
        cover: friend ? characterImage(friend) : undefined,
        title: clip && friend ? clip.title : label('radio'),
        by: clip && friend ? nameOf(friend) : t('home.widget.tuneIn'),
        playing: playingNow,
        progress,
        elapsedText: formatClipClock(shownElapsed),
        totalText: formatClipClock(total),
        playLabel: clip ? t(playingNow ? 'radio.pause' : 'radio.play', { title: clip.title }) : label('radio'),
        onTogglePlay: clip
          ? () => {
              haptic.tap();
              if (clip.isNew) markHeard(clip.id);
              togglePlayer('clip', clip.id, clip.durationSec);
            }
          : undefined,
        emptyAction: !clip
          ? {
              label: t('radio.make'),
              glyph: { ios: 'mic.fill', icon: 'mic-outline' },
              onPress: () => router.push('/radio/make'),
            }
          : undefined,
      },
    };
  }, [k, gifts, mine, radioClips, playerKind, playerId, isPlaying, elapsed, playerTotal, togglePlayer, markHeard]);
}

/**
 * 9. Board — Expressive Pinned Note Archetype: reads the character's real reply message from chat
 * (`boardQuoteForPost`, never leaking canned stock `post.reply` when `realAi` is on) or your pinned note.
 */
function useBoardModel(pinnedFriendId?: string): WidgetModel {
  const k = useKit();
  const heroId = useHeroId();
  const posts = useAppStore((s) => s.boardPosts);
  const realAi = useAppStore((s) => s.settings.realAi !== false);
  const activePin = pinnedFriendId && k.has(pinnedFriendId) ? pinnedFriendId : undefined;
  const post = useMemo(() => newest(posts, k.has, activePin), [posts, k.has, activePin]);
  const chatId = useChatIdOf(post?.characterId);
  const chatMessages = useAppStore((s) => (chatId ? s.messages[chatId] : undefined));
  const resolved = useMemo(
    () => (post ? boardQuoteForPost({ post, messages: chatMessages ?? [], realAi }) : undefined),
    [post, chatMessages, realAi],
  );
  const stampIso = post ? (resolved?.fromCharacter ? post.replyAt : post.createdAt) : undefined;
  const [tick, wake] = useClock();
  const nowMs = Date.now() + tick * 0;
  const replyExpiresAt = resolved?.fromCharacter && post?.replyAt ? Date.parse(post.replyAt) + FRESH_REPLY_MS : undefined;
  useWakeAt(earliest(nextRelativeWakeAt(stampIso, nowMs), replyExpiresAt && replyExpiresAt > nowMs ? replyExpiresAt : undefined), wake);
  const quiet = useHelplineActive(post?.characterId);

  return useMemo(() => {
    const { t, router, byId, nameOf, label } = k;
    const friend = post ? byId.get(post.characterId) : undefined;
    const writeTo = friend?.id ?? pickTargetId(pinnedFriendId, heroId, k.has);
    const writeFriend = writeTo ? byId.get(writeTo) : undefined;
    const when = stampIso ? relativeStamp(stampIso) : '';
    const freshReply = !!(resolved?.fromCharacter && post?.replyAt && nowMs - Date.parse(post.replyAt) < FRESH_REPLY_MS && !quiet);

    return {
      kind: 'board',
      label: label('board'),
      attention: freshReply ? 'now' : undefined,
      score: freshReply ? WIDGET_SCORE.boardReply : 0,
      moment: freshReply && post ? `reply:${post.id}` : undefined,
      onPress: () => router.push('/board'),
      face: {
        kind: 'quote',
        tone: 'board',
        kickerText: freshReply ? t('home.widget.newReply') : label('board'),
        kickerPillTone: freshReply ? 'cyan' : undefined,
        kickerIcon: { ios: 'pin', icon: 'pin-outline' },
        quote: post && friend && !quiet && resolved ? resolved.text : t('home.widget.pinNote'),
        footerFaces: friend ? [friend] : writeFriend ? [writeFriend] : [],
        footerText: friend
          ? resolved?.fromCharacter
            ? `${nameOf(friend)}${when ? ` · ${when}` : ''}`
            : `${t('home.widget.noteTo', { name: nameOf(friend) })}${when ? ` · ${when}` : ''}`
          : writeFriend
            ? nameOf(writeFriend)
            : label('board'),
        topButton: {
          glyph: { ios: 'square.and.pencil', icon: 'create-outline' },
          label: t('home.widget.pinNote'),
          onPress: () => router.push(writeTo ? { pathname: '/board/write', params: { characterId: writeTo } } : '/board/write'),
        },
      },
    };
  }, [k, post, resolved, stampIso, quiet, pinnedFriendId, heroId, nowMs]);
}

/**
 * 10. Contacts — Social Cluster + Stat Chips: counts the exact same unblocked `relationships` set
 * as `/contacts` (`ContactsScreen`, All & Created by you), ordered with recently talked friends on top.
 */
function useContactsModel(): WidgetModel {
  const k = useKit();
  const friendIds = useFriendIds();
  const bondIds = useAppStore(useShallow((s) => Object.keys(s.relationships)));
  return useMemo(() => {
    const { t, router, label } = k;
    const bondSet = new Set(bondIds);
    const recent = k.pick(friendIds).filter((c) => bondSet.has(c.id));
    const recentSet = new Set(recent.map((c) => c.id));
    const rest = k.pick(bondIds).filter((c) => !recentSet.has(c.id));
    const friends = [...recent, ...rest];
    const voiceCount = friends.filter((c) => c.voiceReady).length;
    const customCount = friends.filter((c) => !c.isOfficial).length;
    const chips: { glyph: { ios: 'mic.fill' | 'sparkles'; icon: 'mic-outline' | 'sparkles' }; text: string }[] = [];
    if (friends.length === 0) {
      chips.push({ glyph: { ios: 'sparkles', icon: 'sparkles' }, text: t('home.todo.meet') });
    } else {
      if (voiceCount > 0) chips.push({ glyph: { ios: 'mic.fill', icon: 'mic-outline' }, text: `${voiceCount}` });
      if (customCount > 0) chips.push({ glyph: { ios: 'sparkles', icon: 'sparkles' }, text: `${customCount}` });
      if (chips.length === 0) chips.push({ glyph: { ios: 'sparkles', icon: 'sparkles' }, text: t('find.title') });
    }
    return {
      kind: 'contacts',
      label: label('contacts'),
      score: 0,
      onPress: () => router.push('/contacts'),
      face: {
        kind: 'cluster',
        faces: friends.slice(0, 3),
        figure: String(friends.length),
        unit: t('home.widget.friends', { count: friends.length }),
        chips,
        topButton: {
          glyph: { ios: 'plus', icon: 'add' },
          label: t('home.todo.meet'),
          onPress: () => router.navigate('/(tabs)/find'),
        },
      },
    };
  }, [k, friendIds, bondIds]);
}

/**
 * 11. Bond — Chunky Glowing Progress Gauge: matches `/(tabs)/us` friend selection and max-level
 * handling (`MAX_LEVEL`), surfacing when >= 85% toward the next level (score 68).
 */
function useBondModel(pinnedFriendId?: string): WidgetModel {
  const k = useKit();
  const heroId = useHeroId();
  const friendIds = useFriendIds();
  const fallbackBondId = useAppStore((s) => {
    let bestId: string | undefined;
    let bestIntimacy = -1;
    for (const c of s.conversations) {
      const rel = s.relationships[c.characterId];
      if (rel && !s.blockedIds.includes(c.characterId) && rel.intimacy > bestIntimacy) {
        bestIntimacy = rel.intimacy;
        bestId = c.characterId;
      }
    }
    return bestId;
  });
  const activeChatSet = useMemo(() => new Set(friendIds), [friendIds]);
  const hasUsBond = (id: string) => k.has(id) && activeChatSet.has(id);
  const targetId = pickTargetId(pinnedFriendId, heroId, hasUsBond) ?? (fallbackBondId && k.has(fallbackBondId) ? fallbackBondId : undefined);
  const bond = useAppStore((s) => (targetId ? s.relationships[targetId] : undefined));

  return useMemo(() => {
    const { t, router, byId, nameOf, label } = k;
    const friend = targetId ? byId.get(targetId) : undefined;
    const atMax = !!bond && bond.level >= MAX_LEVEL;
    const toGo = bond && !atMax ? Math.max(0, Math.ceil(bond.nextLevelAt - bond.intimacy)) : 0;
    const progress = bond ? levelForIntimacy(bond.intimacy).progress : 0;
    const rel = scoreBondRelevance(bond ? progress : undefined, atMax);

    return {
      kind: 'bond',
      label: label('bond'),
      attention: rel.attention,
      score: rel.score,
      moment: rel.attention && friend && bond ? `bond:${friend.id}:${bond.level}` : undefined,
      onPress: () =>
        friend
          ? router.navigate({ pathname: '/(tabs)/us', params: { friend: friend.id, at: String(Date.now()) } })
          : router.navigate('/(tabs)/find'),
      face: {
        kind: 'gauge',
        label: label('bond'),
        friend,
        figure: bond && friend ? String(bond.level) : '0',
        unit: t('us.ringLevel'),
        progress: bond && friend ? progress : 0.08,
        accentColor: friend ? night.friendAccent(friend.id).strong : ink.accent,
        hint:
          bond && friend
            ? atMax
              ? nameOf(friend)
              : `${nameOf(friend)} · ${toGo} → ${bond.level + 1}`
            : t('home.todo.meet'),
        topButton: friend
          ? {
              glyph: { ios: 'person.crop.circle', icon: 'person-circle-outline' },
              label: nameOf(friend),
              onPress: () => router.push(`/character/${friend.id}`),
            }
          : undefined,
      },
    };
  }, [k, targetId, bond]);
}

type ViewProps = Omit<ComponentProps<typeof WidgetView>, 'model'> & {
  /** Optional friend pinned specifically to this widget inside its stack. */
  pinnedFriendId?: string;
  /** false: the face is far from the screen, so it only reports (its stack still hears it) and draws a plain card. */
  drawn?: boolean;
  /** Its stack hears how much this widget wants to be seen (continuous 0–100 relevance + page dots). */
  onAttention?: (kind: WidgetKind, attention: WidgetAttention | undefined, moment: string | undefined, score: number | undefined) => void;
};

/** Draws a model and tells its stack, when it changes, how much it wants to be seen. */
function Face({ model, onAttention, drawn = true, pinnedFriendId: _pin, ...view }: ViewProps & { model: WidgetModel }) {
  useEffect(() => {
    onAttention?.(model.kind, model.attention, model.moment, model.score);
  }, [onAttention, model.kind, model.attention, model.moment, model.score]);
  return drawn ? <WidgetView model={model} {...view} /> : <View style={{ height: view.height, backgroundColor: ink.card }} />;
}

const CallsWidget = (p: ViewProps) => <Face model={useCallsModel(p.pinnedFriendId)} {...p} />;
const DiaryWidget = (p: ViewProps) => <Face model={useDiaryModel(p.pinnedFriendId)} {...p} />;
const DateWidget = (p: ViewProps) => <Face model={useDateModel(p.pinnedFriendId)} {...p} />;
const SleepWidget = (p: ViewProps) => <Face model={useSleepModel()} {...p} />;
const GiftsWidget = (p: ViewProps) => <Face model={useGiftsModel()} {...p} />;
const StoreWidget = (p: ViewProps) => <Face model={useStoreModel()} {...p} />;
const PhotosWidget = (p: ViewProps) => <Face model={usePhotosModel(p.pinnedFriendId)} {...p} />;
const RadioWidget = (p: ViewProps) => <Face model={useRadioModel()} {...p} />;
const BoardWidget = (p: ViewProps) => <Face model={useBoardModel(p.pinnedFriendId)} {...p} />;
const ContactsWidget = (p: ViewProps) => <Face model={useContactsModel()} {...p} />;
const BondWidget = (p: ViewProps) => <Face model={useBondModel(p.pinnedFriendId)} {...p} />;

const WIDGETS: Record<WidgetKind, (p: ViewProps) => ReactElement> = {
  calls: CallsWidget,
  diary: DiaryWidget,
  date: DateWidget,
  sleep: SleepWidget,
  gifts: GiftsWidget,
  store: StoreWidget,
  photos: PhotosWidget,
  radio: RadioWidget,
  board: BoardWidget,
  contacts: ContactsWidget,
  bond: BondWidget,
};

/** One widget with its live content; shares `WidgetKitProvider` when mounted under Today. */
export const LiveWidget = memo(function LiveWidget({ kind, ...view }: { kind: WidgetKind } & ViewProps) {
  const kit = useContext(WidgetKitContext);
  const Widget = WIDGETS[kind];
  return kit ? <Widget {...view} /> : <WidgetKitProvider><Widget {...view} /></WidgetKitProvider>;
});
