import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, TextInput, View } from 'react-native';

import { Button, Chip, PressableScale, Sheet, Txt } from '@/components/ui';
import { phrase } from '@/i18n';
import { haptic } from '@/lib/haptics';
import { INTEREST_OPTIONS, MAX_INTERESTS, birthdayKey, daysInMonth, monthNames } from '@/lib/profile';
import { space } from '@/theme';
import { ink, inkFace, inkPeachGlass, inkRadius } from '@/theme/ink';

/** One text field and Save. Cleared to the saved value each time it opens. */
export function TextFieldSheet({
  visible,
  title,
  value,
  max,
  multiline,
  required,
  onSave,
  onClose,
}: {
  visible: boolean;
  title: string;
  value: string;
  max: number;
  multiline?: boolean;
  /** A name cannot be saved empty; the other fields can be cleared. */
  required?: boolean;
  onSave: (value: string) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    if (visible) setDraft(value);
  }, [visible, value]);

  const trimmed = draft.trim();

  return (
    <Sheet visible={visible} onClose={onClose} title={title} avoidKeyboard>
      <TextInput
        value={draft}
        onChangeText={setDraft}
        maxLength={max}
        multiline={multiline}
        autoFocus={visible}
        placeholderTextColor={ink.placeholder}
        selectionColor={ink.accent}
        style={[styles.input, multiline && styles.multiline]}
        accessibilityLabel={title}
      />
      <Txt variant="caption" color={ink.text3} style={styles.count}>
        {draft.length}/{max}
      </Txt>
      <Button
        label={t('editProfile.save')}
        size="lg"
        full
        disabled={(required && !trimmed) || trimmed === value.trim()}
        onPress={() => {
          onSave(trimmed);
          onClose();
        }}
      />
    </Sheet>
  );
}

/** A short list with a check on the current pick; picking saves and closes. */
export function OptionSheet<T extends string>({
  visible,
  title,
  options,
  value,
  onPick,
  onClose,
}: {
  visible: boolean;
  title: string;
  options: { value: T; label: string }[];
  value?: T;
  onPick: (value: T) => void;
  onClose: () => void;
}) {
  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      <View style={styles.options}>
        {options.map((option) => (
          <Chip
            key={option.value}
            label={option.label}
            active={option.value === value}
            style={styles.option}
            onPress={() => {
              haptic.selection();
              onPick(option.value);
              onClose();
            }}
          />
        ))}
      </View>
    </Sheet>
  );
}

/** Month and day only: the year is the one from the 18+ gate and is not edited here. */
export function BirthdaySheet({
  visible,
  value,
  onSave,
  onClose,
}: {
  visible: boolean;
  /** "MM-DD" */
  value?: string;
  onSave: (value: string) => void;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  // Month names in the app's language (they were always English).
  const months = useMemo(() => monthNames(i18n.language), [i18n.language]);
  const [month, setMonth] = useState<number | null>(null);
  const [day, setDay] = useState<number | null>(null);

  useEffect(() => {
    if (!visible) return;
    const [m, d] = value ? value.split('-').map(Number) : [null, null];
    setMonth(m);
    setDay(d);
  }, [visible, value]);

  const days = month ? daysInMonth(month) : 31;

  return (
    <Sheet visible={visible} onClose={onClose} title={t('editProfile.birthday')} scroll>
      <View style={styles.months}>
        {months.map((label, i) => (
          <Chip
            key={label}
            label={label}
            active={month === i + 1}
            style={styles.month}
            onPress={() => {
              haptic.selection();
              setMonth(i + 1);
              if (day && day > daysInMonth(i + 1)) setDay(null);
            }}
          />
        ))}
      </View>
      <View style={styles.days}>
        {Array.from({ length: days }, (_, i) => i + 1).map((d) => {
          const on = day === d;
          return (
            <PressableScale
              key={d}
              scaleTo={0.9}
              onPress={() => {
                haptic.selection();
                setDay(d);
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              style={styles.dayCell}>
              <View collapsable={false} style={[styles.day, on && styles.dayOn]}>
                <Txt variant="smallStrong" color={on ? inkPeachGlass.ctaText : ink.text} style={styles.tabular}>
                  {d}
                </Txt>
              </View>
            </PressableScale>
          );
        })}
      </View>
      <Button
        label={t('editProfile.save')}
        size="lg"
        full
        disabled={!month || !day}
        onPress={() => {
          if (!month || !day) return;
          onSave(birthdayKey(month, day));
          onClose();
        }}
      />
    </Sheet>
  );
}

/** Up to ten from the fixed list. */
export function InterestsSheet({
  visible,
  value,
  onSave,
  onClose,
}: {
  visible: boolean;
  value: string[];
  onSave: (value: string[]) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [picked, setPicked] = useState<string[]>(value);

  useEffect(() => {
    if (visible) setPicked(value);
  }, [visible, value]);

  const toggle = (interest: string) => {
    haptic.selection();
    setPicked((prev) =>
      prev.includes(interest)
        ? prev.filter((i) => i !== interest)
        : prev.length < MAX_INTERESTS
          ? [...prev, interest]
          : prev,
    );
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t('editProfile.interests', { count: picked.length, max: MAX_INTERESTS })}
      scroll>
      <View style={styles.options}>
        {INTEREST_OPTIONS.map((interest) => (
          <Chip
            key={interest}
            label={phrase(interest)}
            active={picked.includes(interest)}
            onPress={() => toggle(interest)}
          />
        ))}
      </View>
      <Button
        label={t('editProfile.save')}
        size="lg"
        full
        onPress={() => {
          onSave(picked);
          onClose();
        }}
      />
    </Sheet>
  );
}

const DAY = 38;

const styles = StyleSheet.create({
  tabular: { fontVariant: ['tabular-nums'] },
  input: {
    minHeight: 52,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderRadius: inkRadius.field,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: ink.edge,
    backgroundColor: ink.elevatedCard,
    color: ink.text,
    ...inkFace('body'),
  },
  multiline: { minHeight: 118, textAlignVertical: 'top' },
  count: { alignSelf: 'flex-end', marginTop: space.xs, marginBottom: space.md, fontVariant: ['tabular-nums'] },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginBottom: space.lg },
  option: { height: 44 },
  months: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginBottom: space.lg },
  month: { width: '22.5%', paddingHorizontal: 0, alignItems: 'center' },
  // A week per row, like a calendar.
  days: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: space.lg },
  dayCell: { width: `${100 / 7}%`, height: DAY + space.xs, alignItems: 'center', justifyContent: 'center' },
  day: {
    width: DAY,
    height: DAY,
    borderRadius: inkRadius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayOn: { backgroundColor: inkPeachGlass.ctaSolid, borderWidth: 1, borderColor: inkPeachGlass.ctaRim },
});
