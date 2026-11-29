import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { InkText } from '@/components/ink';
import { BoothPicture, fitWidth } from '@/components/photo-booth/booth-picture';
import { planDate } from '@/components/plans/copy';
import { BackButton, CharacterAvatar, glassStyle, Header, PressableScale, Screen, Txt } from '@/components/ui';
import { useFriendName } from '@/hooks/use-friend-name';
import { dropSelfie } from '@/lib/booth-selfies';
import { confirmAction } from '@/lib/confirm';
import { haptic } from '@/lib/haptics';
import { useAppStore } from '@/store/use-app-store';
import { bottomRoom, colors, friendAccent, space } from '@/theme';
import { ink, inkFace, inkGutter, inkRadius } from '@/theme/ink';

/**
 * One kept Photo Booth picture (Garnet Easel rising ink sheet + Sable Salon key row): the print
 * hangs centered in a dark gallery spotlight tinted by the friend's accent, above a rising obsidian
 * curator sheet with hairline details and one clear Send / Sent action capsule.
 */
export default function PhotoScreen() {
  const friendName = useFriendName();
  const { t } = useTranslation();
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const photo = useAppStore((s) => s.photos.find((p) => p.id === id));
  const friend = useAppStore((s) => s.characters.find((c) => c.id === photo?.characterId));
  const chat = useAppStore((s) => s.conversations.find((c) => c.characterId === photo?.characterId));
  const sendPhoto = useAppStore((s) => s.sendPhoto);
  const deletePhoto = useAppStore((s) => s.deletePhoto);

  if (!photo || !friend) {
    return (
      <Screen background={colors.bg}>
        <Header />
      </Screen>
    );
  }

  const name = friendName(friend, true);
  const sent = !!photo.sentAt;
  const accent = friendAccent(friend.id);
  const dateText = planDate(Date.parse(photo.createdAt));
  const styleText = t(`photoBooth.styleNames.${photo.style}`);

  const handleDelete = () =>
    confirmAction({
      title: t('photoBooth.deleteTitle'),
      action: t('common.delete'),
      cancel: t('common.cancel'),
      onConfirm: () => {
        const selfie = photo.selfie;
        deletePhoto(photo.id);
        if (selfie) void dropSelfie(selfie);
        router.back();
      },
    });

  const handlePrimary = () => {
    haptic.tap();
    if (!sent) {
      sendPhoto(photo.id);
    } else if (chat) {
      router.push(`/chat/${chat.id}`);
    }
  };

  return (
    <Screen background={ink.ground}>
      <View style={styles.stageWrap}>
        <LinearGradient
          pointerEvents="none"
          colors={[accent.soft, 'transparent']}
          start={{ x: 0.5, y: 0.25 }}
          end={{ x: 0.5, y: 1 }}
          style={[StyleSheet.absoluteFill, styles.spotlight]}
        />

        <View style={styles.bar}>
          <BackButton />
          <PressableScale
            scaleTo={0.88}
            accessibilityRole="button"
            accessibilityLabel={t('photoBooth.delete')}
            onPress={handleDelete}
            style={[styles.trash, glassStyle]}>
            <Ionicons name="trash-outline" size={18} color={ink.text} />
          </PressableScale>
        </View>

        <View style={styles.stage}>
          <View style={styles.shadow}>
            <BoothPicture
              photo={photo}
              character={friend}
              width={fitWidth(photo.style, { width: width - space.xxxl * 2, height: height * 0.44 })}
            />
          </View>
        </View>
      </View>

      {/* Garnet Easel Rising Ink Sheet */}
      <View style={[styles.sheet, { paddingBottom: bottomRoom(insets.bottom, space.lg) }]}>
        <View style={styles.sheetTop}>
          <View style={styles.sheetTitles}>
            <Txt style={styles.eyebrow} lines={1}>
              {`${styleText} · ${dateText}`}
            </Txt>
            <InkText variant="title" lines={1}>
              {t('photoBooth.together', { name })}
            </InkText>
          </View>
          <View style={[styles.avatarRing, { borderColor: accent.strong }]}>
            <CharacterAvatar character={friend} size={38} />
          </View>
        </View>

        <View style={styles.kvList}>
          <View style={styles.kvRow}>
            <Txt style={styles.kvLabel}>{t('photoBooth.with')}</Txt>
            <Txt style={styles.kvValue} lines={1}>
              {name}
            </Txt>
          </View>
          <View style={styles.kvRow}>
            <Txt style={styles.kvLabel}>{t('photoBooth.styles')}</Txt>
            <Txt style={styles.kvValue} lines={1}>
              {styleText}
            </Txt>
          </View>
        </View>

        {/* Sable Salon Key Row */}
        <PressableScale
          scaleTo={0.97}
          accessibilityRole="button"
          accessibilityLabel={sent ? t('photoBooth.sent') : t('photoBooth.sendTo', { name })}
          onPress={handlePrimary}
          style={[styles.keyButton, sent ? styles.keySent : styles.keyPrimary]}>
          <Ionicons
            name={sent ? 'checkmark' : 'arrow-up'}
            size={17}
            color={sent ? ink.accent : ink.onPill}
          />
          <Txt style={[styles.keyText, sent ? styles.keyTextSent : styles.keyTextPrimary]} lines={1}>
            {sent ? t('photoBooth.sent') : t('photoBooth.sendTo', { name })}
          </Txt>
          {sent && chat ? <Ionicons name="chevron-forward" size={16} color={ink.accent} /> : null}
        </PressableScale>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stageWrap: {
    flex: 1,
    overflow: 'hidden',
  },
  spotlight: {
    opacity: 0.72,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: inkGutter,
    paddingTop: space.xs,
    zIndex: 5,
  },
  trash: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.xxxl,
    paddingBottom: 20,
  },
  shadow: {
    shadowColor: colors.black,
    shadowOpacity: 0.36,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 14 },
    elevation: 10,
  },
  sheet: {
    marginTop: -18,
    backgroundColor: ink.ground,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: ink.elevatedRim,
    paddingHorizontal: inkGutter,
    paddingTop: 22,
    gap: 16,
  },
  sheetTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  sheetTitles: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  eyebrow: {
    ...inkFace('caption'),
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '600',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    color: ink.accent,
  },
  avatarRing: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1.8,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  kvList: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: ink.edge,
  },
  kvRow: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: ink.edge,
  },
  kvLabel: {
    ...inkFace('sub'),
    color: ink.text2,
  },
  kvValue: {
    ...inkFace('subStrong'),
    fontStyle: 'italic',
    color: ink.text,
  },
  keyButton: {
    minHeight: 50,
    borderRadius: inkRadius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 20,
  },
  keyPrimary: {
    backgroundColor: ink.pill,
  },
  keySent: {
    backgroundColor: ink.tintFill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: ink.tintRim,
  },
  keyText: {
    ...inkFace('bodyStrong'),
    fontSize: 16,
  },
  keyTextPrimary: {
    color: ink.onPill,
  },
  keyTextSent: {
    color: ink.accent,
  },
});
