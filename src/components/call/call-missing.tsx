import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { InkNavBar, InkText, PillButton } from '@/components/ink';
import { Screen } from '@/components/ui/screen';
import { ink, inkGutter } from '@/theme/ink';

export interface CallMissingProps {
  message: string;
  onClose?: () => void;
}

/** Safe fallback for full-screen call routes when the friend or group no longer exists. */
export function CallMissing({ message, onClose }: CallMissingProps) {
  const { t } = useTranslation();
  const router = useRouter();

  const close = () => {
    if (onClose) return onClose();
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  return (
    <Screen background={ink.ground} statusBarStyle="light">
      <InkNavBar backLabel={t('common.back')} onBack={close} />
      <View style={styles.center}>
        <InkText variant="card" color={ink.text2} style={styles.message}>
          {message}
        </InkText>
        <PillButton label={t('common.back')} kind="secondary" size="md" full={false} onPress={close} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: inkGutter,
    gap: 18,
  },
  message: {
    textAlign: 'center',
  },
});
