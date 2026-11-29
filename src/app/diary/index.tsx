import { Ionicons } from '@expo/vector-icons';
import { Image, type ImageContentPosition } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { AVATARS } from '@/assets/avatars/registry';
import { BRAND } from '@/assets/brand/registry';
import { HEROES } from '@/assets/heroes/registry';
import { PORTRAITS } from '@/assets/portraits/registry';
import { portraitPosition } from '@/components/chat/chat-ground';
import { CalendarPopover, DiaryRulesSheet } from '@/components/diary';
import { Button, GlassBar, GlassIcons, glassStyle, LargeTitle, portraitKey, PressableScale, Screen, Txt } from '@/components/ui';
import { useFriendName } from '@/hooks/use-friend-name';
import { haptic } from '@/lib/haptics';
import { dateFromKey, dayKey } from '@/mock';
import { useAppStore } from '@/store/use-app-store';
import { bottomRoom, avatarGradients, colors, friendAccent, isDark, radius, shadows, space } from '@/theme';
import { ink } from '@/theme/ink';
import type { Character, CharacterDiaryPage } from '@/types';

/** Aspect ratio of the upper art panel inside a 1:1.46 diary cover (flex 3 of 4). */
const COVER_ASPECT = 1 / (1.46 * 0.75);

const GAP = space.md;
/** Height of the date pill, for placing the calendar under it. */
const PILL = 38;
/** The glass bar and the large title above the date pill (where the calendar opens). */
const BAR = 56;
const TITLE = 51;
/** How far the covers beside the one in front lean, like a fanned deck. */
const TILT = 7;

type Card =
  | { kind: 'mine'; id: 'mine'; pages: number; lastDate?: string }
  | {
      kind: 'character';
      id: string;
      character: Character;
      conversationId?: string;
      /** Their page on the chosen day, if any */
      onDay?: CharacterDiaryPage;
      /** Their latest page up to the chosen day */
      last?: CharacterDiaryPage;
      count: number;
      isNew: boolean;
    };

/**
 * Heartbeat diary: one cover per diary in a fanned carousel, yours first (calm cards,
 * docs/design-style.md). Swipe or tap the arrows; the date pill opens the calendar; the
 * one button below always says what the cover in front leads to: write, read, the last
 * page, or a chat to start one.
 */
export default function DiaryScreen() {
  const friendName = useFriendName();
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const characters = useAppStore((s) => s.characters);
  const conversations = useAppStore((s) => s.conversations);
  const pages = useAppStore((s) => s.characterDiary);
  const read = useAppStore((s) => s.diaryPagesRead);
  const myDiary = useAppStore((s) => s.diary);
  const writeDuePages = useAppStore((s) => s.writeDueDiaryPages);

  // A new morning may have brought pages for yesterday's chats.
  useFocusEffect(useCallback(() => writeDuePages(), [writeDuePages]));

  const today = dayKey();
  const [day, setDay] = useState(today);
  const [newestFirst, setNewestFirst] = useState(true);
  const [active, setActive] = useState(0);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);

  const cardW = Math.min(260, Math.round(width * 0.66));
  const cardH = Math.round(cardW * 1.46);
  const step = cardW + GAP;

  const listRef = useRef<FlatList<Card>>(null);
  const scrollX = useSharedValue(0);

  const cards = useMemo<Card[]>(() => {
    const mine = myDiary.filter((d) => d.date <= day);
    const lastMine = mine.reduce<string | undefined>((acc, d) => (!acc || d.date > acc ? d.date : acc), undefined);

    const people = conversations
      .map((conv) => {
        const character = characters.find((c) => c.id === conv.characterId);
        if (!character) return null;
        const theirs = pages
          .filter((p) => p.characterId === character.id && p.date <= day)
          .sort((a, b) => b.date.localeCompare(a.date));
        const onDay = theirs.find((p) => p.date === day);
        return {
          kind: 'character' as const,
          id: character.id,
          character,
          conversationId: conv.id,
          onDay,
          last: theirs[0],
          count: theirs.length,
          isNew: !!onDay && day === today && !read.includes(onDay.id),
        };
      })
      .filter((c): c is NonNullable<typeof c> => c !== null)
      .sort((a, b) => {
        // A diary with no page yet always waits at the end.
        if (!a.last || !b.last) return a.last ? -1 : b.last ? 1 : 0;
        const diff = b.last.date.localeCompare(a.last.date);
        return newestFirst ? diff : -diff;
      });

    return [{ kind: 'mine', id: 'mine', pages: mine.length, lastDate: lastMine }, ...people];
  }, [characters, conversations, pages, read, myDiary, day, today, newestFirst]);

  const current = cards[Math.min(active, cards.length - 1)];

  // Every day that has a page, yours or theirs, gets a dot in the calendar.
  const marked = useMemo(
    () => new Set([...pages.map((p) => p.date), ...myDiary.map((d) => d.date)]),
    [pages, myDiary],
  );

  const onScroll = useAnimatedScrollHandler((e) => {
    scrollX.value = e.contentOffset.x;
  });

  useAnimatedReaction(
    () => Math.round(scrollX.value / step),
    (index, prev) => {
      if (index !== prev) scheduleOnRN(setActive, index);
    },
    [step],
  );

  const scrollTo = (index: number) => {
    haptic.tap();
    listRef.current?.scrollToOffset({ offset: index * step, animated: true });
  };

  const resetTo = (fn: () => void) => {
    fn();
    setActive(0);
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  };

  const shortDate = (key: string) =>
    dateFromKey(key).toLocaleDateString(i18n.language, { weekday: 'short', month: 'short', day: 'numeric' });

  const open = (card: Card) => {
    if (card.kind === 'mine') return router.push('/diary/mine');
    const page = card.onDay ?? card.last;
    if (page) return router.push({ pathname: '/diary/page/[characterId]', params: { characterId: card.id, date: page.date } });
    if (card.conversationId) router.push(`/chat/${card.conversationId}`);
  };

  const act = (card: Card) => (card.kind === 'mine' ? router.push('/diary/write') : open(card));

  const firstName = (c: Character) => friendName(c, true);

  const line = (card: Card) => {
    if (card.kind === 'mine') {
      return card.lastDate
        ? t('diary.lineMine', { count: card.pages, date: shortDate(card.lastDate) })
        : t('diary.lineMineEmpty');
    }
    const name = firstName(card.character);
    // The verb agrees with the friend where the language needs it ("написал / написала").
    const context = card.character.gender;
    if (card.onDay) return day === today ? t('diary.lineNewToday', { name, context }) : t('diary.lineOnDay', { name, context });
    if (card.last) return t('diary.lineLast', { date: shortDate(card.last.date) });
    return day === today ? t('diary.lineLockedToday', { name, context }) : t('diary.lineLockedDay', { name, context });
  };

  const cta = (card: Card) => {
    if (card.kind === 'mine') return t('diary.writeToday');
    if (card.onDay) return day === today ? t('diary.readToday') : t('diary.readThis');
    if (card.last) return t('diary.openLast');
    return t('diary.chatWith', { name: firstName(card.character) });
  };

  return (
    // iOS chrome around the approved diary (prototype `DiaryIndex.dc.html`): glass bar, large
    // title, glass date pill; the covers, carousel and button are unchanged.
    <Screen background={colors.bg}>
      <GlassBar
        right={
          <GlassIcons
            items={[
              {
                icon: 'swap-vertical',
                label: newestFirst ? t('diary.sortOldest') : t('diary.sortNewest'),
                onPress: () => resetTo(() => setNewestFirst((v) => !v)),
              },
              { icon: 'information-circle-outline', label: t('diary.rulesTitle'), onPress: () => setRulesOpen(true) },
            ]}
          />
        }
      />
      <LargeTitle>{t('diary.title')}</LargeTitle>

      <PressableScale
        style={[glassStyle, styles.datePill, calendarOpen && styles.datePillOpen]}
        scaleTo={0.96}
        accessibilityLabel={t('diary.calendar')}
        onPress={() => {
          haptic.tap();
          setCalendarOpen(true);
        }}>
        <Ionicons name="calendar-outline" size={16} color={colors.text} />
        <Txt variant="smallStrong">{shortDate(day)}</Txt>
        <Ionicons name={calendarOpen ? 'chevron-up' : 'chevron-down'} size={13} color={colors.brandText} />
      </PressableScale>

      <View style={styles.middle}>
        <View>
          <Animated.FlatList
            ref={listRef}
            data={cards}
            keyExtractor={(c) => c.id}
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToInterval={step}
            decelerationRate="fast"
            disableIntervalMomentum
            onScroll={onScroll}
            scrollEventThrottle={16}
            style={{ height: cardH + space.xxxl }}
            contentContainerStyle={{ paddingHorizontal: (width - cardW) / 2, alignItems: 'center', gap: GAP }}
            renderItem={({ item, index }) => (
              <CoverCard
                card={item}
                index={index}
                isFront={index === active}
                step={step}
                width={cardW}
                height={cardH}
                scrollX={scrollX}
                onPress={() => (index === active ? open(item) : scrollTo(index))}
              />
            )}
          />
          {active > 0 ? (
            <Arrow side="left" label={t('diary.prevDiary')} onPress={() => scrollTo(active - 1)} />
          ) : null}
          {active < cards.length - 1 ? (
            <Arrow side="right" label={t('diary.nextDiary')} onPress={() => scrollTo(active + 1)} />
          ) : null}
        </View>

        <View style={styles.dots}>
          {cards.map((c, i) => (
            <View key={c.id} style={[styles.dot, i === active && styles.dotOn]} />
          ))}
        </View>

        {current ? (
          <Txt variant="body" color={colors.textSecondary} center style={styles.line}>
            {line(current)}
          </Txt>
        ) : null}
      </View>

      {current ? (
        <View style={[styles.footer, { paddingBottom: bottomRoom(insets.bottom, space.xl) }]}>
          <Button label={cta(current)} size="lg" full onPress={() => act(current)} />
        </View>
      ) : null}

      <CalendarPopover
        visible={calendarOpen}
        onClose={() => setCalendarOpen(false)}
        value={day}
        onChange={(key) => resetTo(() => setDay(key))}
        marked={marked}
        top={insets.top + BAR + TITLE + space.md + PILL + space.md}
      />

      <DiaryRulesSheet visible={rulesOpen} onClose={() => setRulesOpen(false)} />
    </Screen>
  );
}

function coverArt(card: Card): { source: number | string | undefined; position: ImageContentPosition } {
  if (card.kind === 'mine') return { source: BRAND.diaryCover, position: 'center' };
  if (HEROES[card.id] != null) return { source: HEROES[card.id], position: { left: '68%', top: '30%' } };
  const key = portraitKey(card.character);
  if (key && PORTRAITS[key] != null) {
    return {
      source: PORTRAITS[key],
      position: portraitPosition(key, COVER_ASPECT, 0.5) ?? { left: '50%', top: '20%' },
    };
  }
  return {
    source: card.character.avatarUri ?? AVATARS[card.id],
    position: { left: '50%', top: '24%' },
  };
}

/** A round dark-glass button on the carousel's edge that brings the next cover forward. */
function Arrow({ side, label, onPress }: { side: 'left' | 'right'; label: string; onPress: () => void }) {
  return (
    <PressableScale
      style={[styles.arrow, side === 'left' ? styles.arrowLeft : styles.arrowRight, shadows.card]}
      scaleTo={0.9}
      hitSlop={6}
      accessibilityLabel={label}
      onPress={onPress}>
      <Ionicons name={side === 'left' ? 'chevron-back' : 'chevron-forward'} size={18} color={ink.text} />
    </PressableScale>
  );
}

function CoverCard({
  card,
  index,
  isFront,
  step,
  width,
  height,
  scrollX,
  onPress,
}: {
  card: Card;
  index: number;
  isFront: boolean;
  step: number;
  width: number;
  height: number;
  scrollX: SharedValue<number>;
  onPress: () => void;
}) {
  const friendName = useFriendName();
  const { t } = useTranslation();

  // The cover in front is full size; its neighbours lean away and fade a little.
  const focus = useAnimatedStyle(() => {
    const p = scrollX.value / step - index;
    return {
      opacity: interpolate(Math.abs(p), [0, 1], [1, 0.55], 'clamp'),
      transform: [
        { scale: interpolate(Math.abs(p), [0, 1], [1, 0.9], 'clamp') },
        { rotate: `${interpolate(p, [-1, 0, 1], [TILT, 0, -TILT], 'clamp')}deg` },
      ],
    };
  });

  const locked = card.kind === 'character' && !card.last;
  const { source, position } = coverArt(card);
  const accentSoft = card.kind === 'character' ? friendAccent(card.id).soft : undefined;
  const name = card.kind === 'mine' ? t('diary.myDiary') : t('diary.theirDiary', { name: friendName(card.character, true) });
  const meta =
    card.kind === 'mine'
      ? t('diary.onlyYou')
      : locked
        ? t('diary.startsAfterChat')
        : t('diary.pagesAboutYou', { count: card.count });

  return (
    <Animated.View style={[{ width, height }, focus]}>
      {/* At night a warm amber glow behind the mascot's own diary (owner's brief, 2026-11-11). */}
      {isDark && card.kind === 'mine' ? <View pointerEvents="none" style={styles.mascotGlow} /> : null}
      <PressableScale
        style={[styles.card, isFront && styles.cardFront, shadows.raised]}
        scaleTo={0.97}
        accessibilityLabel={name}
        onPress={onPress}>
        <View style={styles.cover}>
          {source != null ? (
            <Image
              source={typeof source === 'string' ? { uri: source } : source}
              style={[StyleSheet.absoluteFill, locked && styles.lockedImage]}
              contentFit="cover"
              contentPosition={position}
              cachePolicy="memory-disk"
              allowDownscaling
            />
          ) : (
            <View
              style={[
                StyleSheet.absoluteFill,
                {
                  backgroundColor:
                    card.kind === 'character'
                      ? avatarGradients[card.character.accentIndex % avatarGradients.length][0]
                      : ink.diaryCover,
                },
              ]}
            />
          )}

          {/* Soft obsidian seam at the foot of the portrait so the book art blends into the label strip. */}
          <LinearGradient
            pointerEvents="none"
            colors={[ink.groundFade[0], ink.groundFade[1]]}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            style={styles.coverFade}
          />

          {card.kind === 'character' && card.isNew ? (
            <View style={[styles.chip, styles.chipNew]}>
              <Txt variant="chip" color={colors.textOnPrimary}>
                {t('diary.newPage')}
              </Txt>
            </View>
          ) : null}
          {locked ? (
            <View style={[styles.chip, styles.chipLocked]}>
              <Ionicons name="lock-closed-outline" size={11} color={colors.text} />
              <Txt variant="chip" color={colors.text}>
                {t('diary.noPageYet')}
              </Txt>
            </View>
          ) : null}
        </View>

        <View style={styles.label}>
          {accentSoft ? (
            <LinearGradient
              pointerEvents="none"
              colors={[accentSoft, 'transparent']}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={[StyleSheet.absoluteFill, styles.labelGlow]}
            />
          ) : null}
          <Txt variant="handTitle" color={colors.text} lines={1}>
            {name}
          </Txt>
          <Txt variant="caption" color={colors.textSecondary} lines={1} style={styles.metaText}>
            {meta}
          </Txt>
        </View>
      </PressableScale>
    </Animated.View>
  );
}

const ARROW = 40;

const styles = StyleSheet.create({
  mascotGlow: {
    position: 'absolute',
    top: '18%',
    left: '15%',
    right: '15%',
    height: '45%',
    borderRadius: 999,
    experimental_backgroundImage: 'radial-gradient(circle, rgba(251,191,36,0.34) 0%, rgba(251,191,36,0.12) 45%, rgba(251,191,36,0) 72%)',
  },
  datePill: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs + 2,
    height: PILL,
    marginTop: space.md,
    paddingHorizontal: space.md + 2,
    borderRadius: radius.pill,
  },
  datePillOpen: { borderColor: colors.primary },
  middle: { flex: 1, justifyContent: 'center' },
  card: {
    flex: 1,
    borderRadius: 26,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: ink.edge,
    overflow: 'hidden',
  },
  cardFront: {
    borderColor: ink.elevatedRim,
  },
  cover: { flex: 3, overflow: 'hidden', backgroundColor: ink.diaryCover },
  coverFade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 36,
    opacity: 0.55,
  },
  lockedImage: { opacity: 0.55 },
  chip: {
    position: 'absolute',
    top: space.md,
    left: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.sm + 2,
    paddingVertical: space.xs,
    borderRadius: radius.pill,
  },
  chipNew: { backgroundColor: colors.primaryFill },
  chipLocked: {
    backgroundColor: ink.photoGlass,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: ink.photoGlassRim,
  },
  label: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: space.lg,
    gap: space.xxs,
    overflow: 'hidden',
  },
  labelGlow: {
    opacity: 0.22,
  },
  metaText: { fontWeight: '600' },
  arrow: {
    position: 'absolute',
    top: '50%',
    marginTop: -ARROW / 2,
    width: ARROW,
    height: ARROW,
    borderRadius: ARROW / 2,
    backgroundColor: ink.elevated,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: ink.elevatedRim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowLeft: { left: space.sm },
  arrowRight: { right: space.sm },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: space.xs + 2, marginTop: space.xs },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: ink.hairlineFill },
  dotOn: { width: 20, backgroundColor: ink.accent },
  line: { marginTop: space.md, paddingHorizontal: space.xxxl, minHeight: 42 },
  footer: {
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: ink.edge,
    backgroundColor: ink.dock,
  },
});
