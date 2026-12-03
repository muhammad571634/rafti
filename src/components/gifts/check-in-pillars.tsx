import { Ionicons } from '@expo/vector-icons';
import { memo, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { Txt } from '@/components/ui';
import { DAILY_CHECK_IN, DAILY_CHECK_IN_TOP } from '@/mock';
import { colors, signature } from '@/theme';
import { ink, inkFace, inkRadius } from '@/theme/ink';

/** Stepped pillar heights for days 1..7 so the streak visually builds toward Day 7. */
const PILLAR_HEIGHTS = [28, 34, 42, 48, 54, 60, 70] as const;
const APPLE_SPRING = { damping: 18, stiffness: 180, mass: 0.8 };

export interface CheckInPillarsProps {
  /** Number of completed days in the current 7-day check-in cycle (`0..7`). */
  checkInDay: number;
  /** Whether today's check-in was collected today (`daily.lastLoginDay === today`). */
  checkedInToday: boolean;
  /** Explicit 1-based next claimable day (`null` on paid plans where daily check-in is paused). */
  nextDay?: number | null;
  /** Actual awarded amount on Day 7 if claimed today (`daily.checkInAmount`). */
  checkInAmount?: number;
}

/**
 * 7-day stepped check-in pillar strip (Apple HIG spring physics, GPU-driven):
 * past claimed days glow in Gifts' pink, today's pillar stands bright white with a calm breath,
 * and Day 7 holds a crisp rose rim for the top prize — zero gold, zero helper copy.
 */
export const CheckInPillars = memo(function CheckInPillars({
  checkInDay,
  checkedInToday,
  nextDay,
  checkInAmount,
}: CheckInPillarsProps) {
  const { t } = useTranslation();
  const reduced = useReducedMotion();

  return (
    <View style={styles.pillars}>
      {DAILY_CHECK_IN.map((amount, index) => {
        const day = index + 1;
        const claimed = day <= checkInDay;
        const isToday = checkedInToday && day === checkInDay;
        const next = nextDay === undefined ? !checkedInToday && day === checkInDay + 1 : day === nextDay;
        const last = index === DAILY_CHECK_IN.length - 1;
        const shown = last
          ? isToday
            ? `+${checkInAmount ?? amount}`
            : claimed
              ? `+${amount}`
              : t('common.atLeast', { count: amount })
          : `+${amount}`;
        const worth = last && !claimed ? t('common.range', { min: amount, max: DAILY_CHECK_IN_TOP }) : shown;
        const height = PILLAR_HEIGHTS[index] ?? 54;

        return (
          <PillarColumn
            key={day}
            index={index}
            day={day}
            height={height}
            shown={shown}
            claimed={claimed}
            isToday={isToday}
            next={next}
            last={last}
            reduced={reduced}
            accessibilityLabel={`${isToday ? t('common.today') : t('gifts.day', { count: day })}, ${worth}`}
          />
        );
      })}
    </View>
  );
});

interface PillarColumnProps {
  index: number;
  day: number;
  height: number;
  shown: string;
  claimed: boolean;
  isToday: boolean;
  next: boolean;
  last: boolean;
  reduced: boolean;
  accessibilityLabel: string;
}

const PillarColumn = memo(function PillarColumn({
  index,
  day,
  height,
  shown,
  claimed,
  isToday,
  next,
  last,
  reduced,
  accessibilityLabel,
}: PillarColumnProps) {
  const rise = useSharedValue(reduced ? 1 : 0);
  const breath = useSharedValue(1);

  useEffect(() => {
    if (reduced) {
      rise.value = 1;
      breath.value = 1;
      return;
    }
    rise.value = withDelay(index * 55, withSpring(1, APPLE_SPRING));
    if (isToday) {
      breath.value = withDelay(
        520,
        withRepeat(
          withSequence(
            withTiming(1.045, { duration: 1300, easing: Easing.inOut(Easing.sin) }),
            withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.sin) }),
          ),
          -1,
          true,
        ),
      );
    } else {
      breath.value = 1;
    }
  }, [index, isToday, reduced, rise, breath]);

  const barStyle = useAnimatedStyle(() => {
    const sy = Math.max(0.01, rise.value * breath.value);
    // Anchor growth at the baseline by shifting down half the missing height.
    const ty = (height * (1 - sy)) / 2;
    return {
      opacity: 0.25 + 0.75 * rise.value,
      transform: [{ translateY: ty }, { scaleY: sy }],
    };
  });

  return (
    <View style={styles.col} accessible accessibilityLabel={accessibilityLabel}>
      <Txt
        style={[
          styles.amount,
          claimed && styles.amountOn,
          isToday && styles.amountToday,
          last && !isToday && styles.amountTop,
        ]}
        maxFontSizeMultiplier={1.15}>
        {shown}
      </Txt>
      <Animated.View
        style={[
          styles.bar,
          { height },
          claimed && !isToday && styles.barClaimed,
          isToday && styles.barToday,
          !claimed && next && styles.barNext,
          !claimed && last && styles.barTop,
          barStyle,
        ]}>
        {claimed ? (
          <Ionicons
            name="checkmark"
            size={14}
            color={isToday ? ink.onPill : colors.white}
          />
        ) : null}
      </Animated.View>
      <Txt style={[styles.dayLabel, isToday && styles.dayLabelToday]} maxFontSizeMultiplier={1.15}>
        {day}
      </Txt>
    </View>
  );
});

export interface StepsProgressBarProps {
  done: number;
  total: number;
}

/** Thin 3pt Apple HIG spring progress strip above the First Steps card. */
export const StepsProgressBar = memo(function StepsProgressBar({ done, total }: StepsProgressBarProps) {
  const reduced = useReducedMotion();
  const ratio = total > 0 ? Math.max(0, Math.min(1, done / total)) : 0;
  const progress = useSharedValue(ratio);

  useEffect(() => {
    progress.value = reduced ? ratio : withSpring(ratio, { damping: 24, stiffness: 160, mass: 0.9 });
  }, [ratio, reduced, progress]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${Math.round(progress.value * 1000) / 10}%`,
  }));

  return (
    <View
      style={styles.track}
      accessible
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: total, now: done }}>
      <Animated.View style={[styles.fill, fillStyle]} />
    </View>
  );
});

const styles = StyleSheet.create({
  pillars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 8,
    height: 108,
    marginTop: 14,
  },
  col: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 5,
  },
  amount: {
    ...inkFace('caption'),
    fontSize: 11,
    fontWeight: '500',
    color: ink.text2,
    fontVariant: ['tabular-nums'],
  },
  amountOn: { color: ink.text, fontWeight: '600' },
  amountToday: { color: ink.text, fontWeight: '700' },
  amountTop: { color: signature.gifts.text, fontWeight: '700' },
  bar: {
    width: '100%',
    maxWidth: 30,
    borderTopLeftRadius: 9,
    borderTopRightRadius: 9,
    borderBottomLeftRadius: 5,
    borderBottomRightRadius: 5,
    borderCurve: 'continuous',
    backgroundColor: ink.hairlineFill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: ink.edge,
    alignItems: 'center',
    justifyContent: 'center',
  },
  barClaimed: {
    backgroundColor: signature.gifts.strong,
    borderColor: signature.gifts.strong,
  },
  barToday: {
    backgroundColor: ink.pill,
    borderColor: ink.pill,
  },
  barNext: {
    backgroundColor: ink.tintFill,
    borderWidth: 1.5,
    borderColor: signature.gifts.strong,
  },
  barTop: {
    backgroundColor: ink.tintFill,
    borderWidth: 1,
    borderColor: signature.gifts.strong,
  },
  dayLabel: {
    ...inkFace('caption'),
    fontSize: 10.5,
    fontWeight: '600',
    color: ink.text3,
    fontVariant: ['tabular-nums'],
  },
  dayLabelToday: { color: ink.text },
  track: {
    height: 3,
    marginHorizontal: 24,
    marginBottom: 10,
    borderRadius: inkRadius.pill,
    backgroundColor: ink.hairlineFill,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: inkRadius.pill,
    backgroundColor: ink.pill,
  },
});
