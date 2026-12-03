import { memo } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ink, inkRadius } from '@/theme/ink';

export interface NotchedChapterBarProps {
  /** Total chapters/segments (typically 3 for Sigmazam's story arcs). */
  total: number;
  /** Number of unlocked/completed chapters from the left (0..total). */
  completed: number;
  /** Accent colour for reached segments; defaults to brand peach (`ink.accent`). */
  activeColor?: string;
  /** Gently lifts the next locked segment so the user sees what unlocks next. */
  highlightNext?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * 4pt segmented chapter progress rail (inspired by iOS Onyx Chapters): equal rounded segments
 * separated by 5pt gaps so "1 of 3 chapters" reads at a glance without a continuous bar or ring.
 */
export const NotchedChapterBar = memo(function NotchedChapterBar({
  total,
  completed,
  activeColor = ink.accent,
  highlightNext = true,
  style,
}: NotchedChapterBarProps) {
  if (total <= 0) return null;
  const clamped = Math.max(0, Math.min(total, completed));
  return (
    <View
      style={[styles.rail, style]}
      accessible
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: total, now: clamped }}>
      {Array.from({ length: total }, (_, idx) => {
        const done = idx < clamped;
        const next = highlightNext && idx === clamped;
        return (
          <View
            key={idx}
            style={[
              styles.segment,
              done && { backgroundColor: activeColor },
              next && styles.nextSegment,
            ]}
          />
        );
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  rail: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 4,
  },
  segment: {
    flex: 1,
    height: 4,
    borderRadius: inkRadius.pill,
    backgroundColor: ink.hairlineFill,
  },
  nextSegment: {
    backgroundColor: ink.tintFill,
  },
});
