import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';

import { InkText } from '@/components/ink';
import { PressableScale } from '@/components/ui';
import { haptic } from '@/lib/haptics';
import type { StoryStarterKey } from '@/lib/story-starters';
import { ink, inkGutter, inkRadius } from '@/theme/ink';

interface StoryStartersBarProps {
  keys: readonly StoryStarterKey[];
  onPicture: boolean;
  onPick: (text: string) => void;
}

/**
 * First-message reply starter pills shown right above the chat composer when opening one of the
 * 100 story templates before the user has sent their first message. One tap sends the chosen
 * line through the normal send pipeline and disappears immediately.
 */
export const StoryStartersBar = memo(function StoryStartersBar({ keys, onPicture, onPick }: StoryStartersBarProps) {
  const { t } = useTranslation();
  if (keys.length === 0) return null;
  return (
    <View style={styles.wrap}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.row}>
        {keys.map((key) => {
          const text = t(key);
          return (
            <PressableScale
              key={key}
              scaleTo={0.96}
              accessibilityRole="button"
              accessibilityLabel={text}
              onPress={() => {
                haptic.tap();
                onPick(text);
              }}
              style={[styles.pill, onPicture ? styles.pillPhoto : styles.pillPlain]}>
              <InkText variant="footnoteStrong" color={ink.text} maxFontSizeMultiplier={1.35}>
                {text}
              </InkText>
            </PressableScale>
          );
        })}
      </ScrollView>
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: {
    paddingBottom: 8,
  },
  row: {
    paddingHorizontal: inkGutter,
    gap: 8,
    alignItems: 'center',
  },
  pill: {
    minHeight: 36,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: inkRadius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    justifyContent: 'center',
  },
  pillPhoto: {
    backgroundColor: ink.photoGlass,
    borderColor: ink.photoGlassRim,
  },
  pillPlain: {
    backgroundColor: ink.raised,
    borderColor: ink.edge,
  },
});
