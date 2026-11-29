import { Ionicons } from '@expo/vector-icons';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { useOnPhoto } from '@/components/chat/chat-ground';
import { InkText } from '@/components/ink';
import { ink, inkRadius } from '@/theme/ink';

interface ChapterCardProps {
  title: string;
  level?: number;
}

/**
 * Inline story chapter milestone rendered in chat when the bond crosses an arc beat (Levels 2, 4, 6).
 * Calm Ink Night+ glass capsule with warm peach rim; zero tokens sent to the model.
 */
export const ChapterCard = memo(function ChapterCard({ title, level }: ChapterCardProps) {
  const { t } = useTranslation();
  const onPhoto = useOnPhoto();
  const kicker =
    level != null && level > 0
      ? `${t('chat.chapterUnlocked')} · ${t('closeness.level', { level })}`
      : t('chat.chapterUnlocked');
  return (
    <View style={styles.wrap} accessibilityRole="header" accessibilityLabel={`${kicker}. ${title}`}>
      <View style={[styles.card, onPhoto ? styles.cardPhoto : styles.cardPlain]}>
        <View style={styles.kickerRow}>
          <Ionicons name="sparkles" size={12} color={ink.accent} />
          <InkText variant="caption" color={ink.accent} style={styles.kicker} lines={1} maxFontSizeMultiplier={1.25}>
            {kicker}
          </InkText>
        </View>
        {title.trim() ? (
          <InkText variant="cardSmall" color={ink.text} style={styles.title} wordSafe>
            {title}
          </InkText>
        ) : null}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  card: {
    maxWidth: 300,
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: inkRadius.row,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: ink.tintRim,
  },
  cardPhoto: {
    backgroundColor: ink.photoGlass,
  },
  cardPlain: {
    backgroundColor: ink.elevatedCard,
  },
  kickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  kicker: {
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  title: {
    textAlign: 'center',
  },
});
