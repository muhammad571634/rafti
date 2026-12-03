import { useTranslation } from 'react-i18next';
import { Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

import { InsetGroup, SFIcon, Txt } from '@/components/ui';
import { SUPPORTED_LOCALES, phoneLanguage, phoneLanguageName, setLocale } from '@/i18n';
import { haptic } from '@/lib/haptics';
import { useAppStore } from '@/store/use-app-store';
import { space } from '@/theme';
import { ink, inkFace } from '@/theme/ink';

/**
 * Sets the screen language (null = the phone's) and the language the characters write in before
 * the user has written anything (`User.locale`, src/ai/reply-language.ts).
 */
export async function pickLanguage(code: string | null) {
  await setLocale(code);
  const locale = code ?? phoneLanguage();
  useAppStore.setState((s) => ({ user: { ...s.user, locale } }));
}

/**
 * The language choice as iOS Settings → Language: "Automatic" (the phone's language) alone in the
 * first group, then every language under its own name with its name in the current language
 * beneath it ("Deutsch" / "German"). The chosen one wears the native SF Symbol checkmark.
 */
export function LanguageList({
  value,
  showAuto = true,
  onPick,
  groupStyle,
}: {
  /** The saved language; null while it follows the phone. */
  value: string | null;
  showAuto?: boolean;
  onPick: (code: string | null) => void;
  groupStyle?: StyleProp<ViewStyle>;
}) {
  const { t } = useTranslation();
  const select = (code: string | null) => {
    if (code !== value) haptic.selection();
    onPick(code);
  };
  return (
    <>
      {showAuto ? (
        <InsetGroup style={groupStyle}>
          <Row title={t('profile.languageAuto')} hint={phoneLanguageName()} on={!value} last onPress={() => select(null)} />
        </InsetGroup>
      ) : null}
      <InsetGroup style={[groupStyle, showAuto && styles.gap]}>
        {SUPPORTED_LOCALES.map((locale, i) => {
          const local = t(`languages.${locale.code}`, { defaultValue: '' });
          return (
            <Row
              key={locale.code}
              title={locale.label}
              hint={local && local !== locale.label ? local : undefined}
              on={value === locale.code}
              last={i === SUPPORTED_LOCALES.length - 1}
              onPress={() => select(locale.code)}
            />
          );
        })}
      </InsetGroup>
    </>
  );
}

function Row({ title, hint, on, last, onPress }: { title: string; hint?: string; on: boolean; last?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={hint ? `${title}, ${hint}` : title}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={[styles.body, !last && styles.line]}>
        <View style={styles.flex}>
          <Txt style={[styles.title, on && styles.titleOn]} lines={2}>
            {title}
          </Txt>
          {hint ? (
            <Txt style={styles.hint} lines={1}>
              {hint}
            </Txt>
          ) : null}
        </View>
        {on ? <SFIcon icon="checkmark" weight="semibold" size={18} color={ink.accent} /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  gap: { marginTop: space.lg },
  row: { paddingLeft: 18 },
  pressed: { backgroundColor: ink.raised },
  body: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingRight: 18, paddingVertical: 10 },
  line: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: ink.line },
  flex: { flex: 1, minWidth: 0 },
  title: { ...inkFace('body'), color: ink.text },
  titleOn: { ...inkFace('bodyStrong'), color: ink.accent },
  hint: { marginTop: 2, ...inkFace('footnote'), color: ink.text2 },
});
