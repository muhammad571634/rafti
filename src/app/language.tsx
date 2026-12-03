import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { InkNavBar, InkText } from '@/components/ink';
import { LanguageList, pickLanguage } from '@/components/profile/language-list';
import { Screen, useScrolledPast } from '@/components/ui';
import { getSavedLocaleSync } from '@/i18n';
import { space } from '@/theme';
import { ink, inkGutter } from '@/theme/ink';

/** Profile → Language, an Apple HIG Ink Night+ settings screen: picks apply immediately. */
export default function LanguageScreen() {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { scrolled, onScroll } = useScrolledPast(40);
  const [value, setValue] = useState(getSavedLocaleSync);

  const pick = async (code: string | null) => {
    setValue(code);
    await pickLanguage(code);
  };

  return (
    <Screen background={ink.ground}>
      <InkNavBar title={t('profile.language')} scrolled={scrolled} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingBottom: insets.bottom + space.huge }}>
        <InkText variant="display" accessibilityRole="header" style={styles.title}>
          {t('profile.language')}
        </InkText>
        <View style={styles.list}>
          <LanguageList value={value} onPick={(code) => void pick(code)} />
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: 4, marginHorizontal: inkGutter },
  list: { marginTop: space.md },
});
