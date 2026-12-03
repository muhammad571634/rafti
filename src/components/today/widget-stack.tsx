import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type NativeScrollEvent, type NativeSyntheticEvent, ScrollView, type ScrollViewInstance, StyleSheet, View } from 'react-native';

import { haptic } from '@/lib/haptics';
import {
  type AttentionMap,
  dismiss,
  dismissedOf,
  dotsOf,
  faceOf,
  loopPages,
  type MomentMap,
  pageOfFace,
  pruneDismissed,
  type ScoreMap,
  settlePage,
  type WidgetAttention,
  type WidgetStack,
} from '@/lib/widget-stacks';
import { ink, inkRadius } from '@/theme/ink';
import type { WidgetKind } from '@/types';

import { LiveWidget } from './widget-models';
import { widgetLabel } from './widgets';

const DOT = 5;
const DOT_ON = 12;
/** How long after a stack opens its first turn still lands without a slide. */
const SETTLE_MS = 800;

/**
 * One place of Today's 2x2: a stack of widgets the user swipes through, endlessly both ways, as
 * Apple's Smart Stack. It runs the algorithm in `src/lib/widget-stacks.ts`: live widgets report how
 * much they want to be seen, Smart rotate turns the stack to one that matters now (animated), a swipe
 * away dismisses it and the face the user stops on is theirs (`onShow`). Long press opens Edit stack.
 */
export const WidgetStackView = memo(function WidgetStackView({
  stack,
  place,
  width,
  height,
  onShow,
  onEdit,
  onStacks,
}: {
  stack: WidgetStack;
  /** Its place in the 2x2 (0-3), for the callbacks. */
  place: number;
  width: number;
  height: number;
  onShow: (place: number, index: number) => void;
  onEdit: (place: number) => void;
  /** Saves a change to the stacks (a swipe away, a dismissal whose moment is over). */
  onStacks: (change: (all: readonly WidgetStack[]) => readonly WidgetStack[]) => void;
}) {
  const { t } = useTranslation();
  const count = stack.kinds.length;
  const [attention, setAttention] = useState<AttentionMap>({});
  const [scores, setScores] = useState<ScoreMap>({});
  const [moments, setMoments] = useState<MomentMap>({});

  // Step 1: each live face reports; a report that changes nothing keeps the same maps (no render).
  const report = useCallback(
    (kind: WidgetKind, value: WidgetAttention | undefined, moment: string | undefined, score: number | undefined) => {
      setAttention((prev) => (kind in prev && prev[kind] === value ? prev : { ...prev, [kind]: value }));
      setScores((prev) => (prev[kind] === score ? prev : { ...prev, [kind]: score }));
      setMoments((prev) => (prev[kind] === moment ? prev : { ...prev, [kind]: moment }));
    },
    [],
  );
  // Step 2: a swipe away is saved with the stack for its moment and forgotten once that moment is over.
  useEffect(() => onStacks((all) => pruneDismissed(all, place, attention, moments)), [onStacks, place, attention, moments]);
  const dismissed = useMemo(() => dismissedOf(stack, moments), [stack, moments]);
  // Step 3: the face to show (ranked by continuous 0–100 relevance score).
  const face = useMemo(() => faceOf(stack, attention, dismissed, scores), [stack, attention, dismissed, scores]);
  const [index, setIndex] = useState(face.index);

  const scroll = useRef<ScrollViewInstance>(null);
  const pages = useMemo(() => loopPages(count), [count]);
  // The face on screen right now (the user's swipe or the last turn), so a turn from outside animates once.
  const onScreen = useRef(face.index);
  // The widgets report in the first frames after Today opens; a turn then is where the stack already
  // is (no slide in front of the user, as Apple turns a stack while the screen is away), later ones slide.
  const openedAt = useRef(Date.now());
  useEffect(() => {
    if (onScreen.current === face.index) return;
    onScreen.current = face.index;
    setIndex(face.index);
    scroll.current?.scrollTo({ x: pageOfFace(face.index, count) * width, animated: Date.now() - openedAt.current > SETTLE_MS });
  }, [face.index, count, width]);

  // Step 4: a settled swipe; a copy at either end jumps, unseen, to its real page.
  const settle = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const page = Math.round(e.nativeEvent.contentOffset.x / width);
      const { index: next, jumpTo } = settlePage(page, count);
      if (jumpTo !== null) scroll.current?.scrollTo({ x: jumpTo * width, animated: false });
      if (next === onScreen.current) return;
      onScreen.current = next;
      setIndex(next);
      haptic.selection();
      if (face.rotated && next !== face.index) {
        const turned = stack.kinds[face.index];
        onStacks((all) => dismiss(all, place, turned, moments));
      }
      if (!(face.rotated && next === face.index)) onShow(place, next);
    },
    [width, count, face, stack.kinds, onShow, onStacks, moments, place],
  );

  const openEdit = useCallback(() => {
    haptic.lift();
    onEdit(place);
  }, [onEdit, place]);

  const dots = dotsOf(stack, index, attention);
  const shownKind = stack.kinds[index] ?? stack.kinds[0];

  return (
    <View
      style={[styles.stack, { width, height }]}
      accessible={count > 1}
      accessibilityRole={count > 1 ? 'adjustable' : undefined}
      accessibilityLabel={count > 1 ? t('home.widget.page', { name: widgetLabel(shownKind, t), index: index + 1, count }) : undefined}
      accessibilityActions={count > 1 ? [{ name: 'increment' }, { name: 'decrement' }, { name: 'longpress' }] : undefined}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'longpress') return openEdit();
        const next = (index + (e.nativeEvent.actionName === 'increment' ? 1 : count - 1)) % count;
        onScreen.current = next;
        setIndex(next);
        scroll.current?.scrollTo({ x: pageOfFace(next, count) * width, animated: true });
        onShow(place, next);
      }}>
      <ScrollView
        // A new set of widgets starts fresh on its own face (an edit, a reorder).
        key={stack.kinds.join(',')}
        ref={scroll}
        horizontal
        pagingEnabled
        scrollEnabled={count > 1}
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        disableIntervalMomentum
        nestedScrollEnabled
        overScrollMode="never"
        contentOffset={{ x: pageOfFace(face.index, count) * width, y: 0 }}
        onMomentumScrollEnd={settle}>
        {pages.map((faceIndex, page) => {
          const kind = stack.kinds[faceIndex];
          // Only real pages report attention; the copies at the ends only show. A swipe moves one page,
          // so only the face on screen and its two neighbours draw; the rest report and stay plain.
          const real = count <= 1 || (page > 0 && page <= count);
          const near = Math.abs(page - pageOfFace(index, count)) <= 1;
          if (!real && !near) return <View key={`${kind}-${page}`} style={{ width, height }} />;
          return (
            <View key={`${kind}-${page}`} style={{ width, height }}>
              <LiveWidget
                kind={kind}
                pinnedFriendId={stack.pins?.[kind]}
                height={height}
                drawn={near}
                onLongPress={openEdit}
                onAttention={real ? report : undefined}
              />
            </View>
          );
        })}
      </ScrollView>
      {count > 1 ? (
        <View pointerEvents="none" style={styles.dots}>
          {dots.map((d, i) => (
            <View key={stack.kinds[i]} style={[styles.dot, d.on && styles.dotOn]}>
              {d.alert ? <View style={styles.alert} /> : null}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  stack: { borderRadius: inkRadius.card, overflow: 'hidden' },
  // Apple's stack dots: a thin column on the trailing edge, the current one a short bar.
  dots: { position: 'absolute', right: 5, top: 0, bottom: 0, justifyContent: 'center', gap: 4 },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: ink.dotOff },
  dotOn: { height: DOT_ON, backgroundColor: ink.dotOn },
  alert: { position: 'absolute', left: -5, top: 0, width: 4, height: 4, borderRadius: 2, backgroundColor: ink.badge },
});
