import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AgeConfirmSheet } from '@/components/age-confirm-sheet';
import { Group, LinkRow, ProgressCard } from '@/components/character/kit';
import { InkNavBar, InkText } from '@/components/ink';
import { BirthdaySheet, InterestsSheet, OptionSheet, TextFieldSheet } from '@/components/profile/field-sheets';
import { PressableScale, Screen, SFIcon, Txt, UserAvatar, useScrolledPast } from '@/components/ui';
import {
  ABOUT_MAX,
  JOB_MAX,
  MAX_INTERESTS,
  NAME_MAX,
  birthdayLabel,
  profileCompletion,
} from '@/lib/profile';
import { phrase } from '@/i18n';
import { ageDoubt } from '@/lib/age-check';
import { useAppStore } from '@/store/use-app-store';
import { space, systemColors } from '@/theme';
import { ink, inkFace, inkGutter, inkPeachGlass, inkRadius } from '@/theme/ink';
import type { Pronouns } from '@/types';

const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
const PRONOUNS: Pronouns[] = ['she', 'he', 'they'];
const AVATAR = 112;
/** iOS system colours for the rows' icon tiles (owner 2026-11-08: keep the coloured icons). */
const FILL = {
  name: systemColors.blue,
  pronouns: systemColors.purple,
  // A gift glyph wears Gifts' pink (red is for delete and errors, audit 2026-11-24).
  birthday: systemColors.pink,
  born: systemColors.gray,
  job: systemColors.brown,
};

type Field = 'name' | 'pronouns' | 'birthday' | 'job' | 'interests' | 'about';

/**
 * What the characters know about the user, in Apple HIG Ink Night+: sticky scroll-edge nav bar,
 * editorial display title, photo with peach camera badge, completion meter, hairline-rimmed inset
 * cards with coloured iOS icon tiles, and instant-save field sheets.
 */
export default function EditProfileScreen() {
  const insets = useSafeAreaInsets();
  const { t, i18n } = useTranslation();
  const { scrolled, onScroll } = useScrolledPast(44);
  const user = useAppStore((s) => s.user);
  const updateProfile = useAppStore((s) => s.updateProfile);

  const [open, setOpen] = useState<Field | null>(null);
  const [ageOpen, setAgeOpen] = useState(false);
  const doubt = ageDoubt(user);
  const confirmable = doubt === 'chat' || doubt === 'noYear';
  const [photoError, setPhotoError] = useState(false);
  const close = () => setOpen(null);

  const interests = user.interests ?? [];
  const percent = profileCompletion(user);
  const interestsTitle = t('editProfile.interests', { count: interests.length, max: MAX_INTERESTS });

  const pickPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
      allowsEditing: true,
      aspect: [1, 1],
    });
    const asset = result.canceled ? undefined : result.assets[0];
    if (!asset) return;
    const tooLarge = (asset.fileSize ?? 0) > MAX_PHOTO_BYTES;
    setPhotoError(tooLarge);
    if (!tooLarge) updateProfile({ avatarUri: asset.uri });
  };

  return (
    <Screen background={ink.ground}>
      <InkNavBar title={t('editProfile.title')} scrolled={scrolled} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingBottom: insets.bottom + space.huge }}>
        <InkText variant="display" accessibilityRole="header" style={styles.screenTitle}>
          {t('editProfile.title')}
        </InkText>

        <View style={styles.hero}>
          <PressableScale onPress={() => void pickPhoto()} scaleTo={0.95} accessibilityRole="button" accessibilityLabel={t('editProfile.photo')}>
            <View style={styles.ring}>
              <UserAvatar user={user} size={AVATAR} />
            </View>
            <View style={styles.camera} pointerEvents="none">
              <SFIcon icon="camera" size={16} color={inkPeachGlass.ctaText} />
            </View>
          </PressableScale>
          {photoError ? <Txt style={styles.error}>{t('editProfile.photoTooLarge')}</Txt> : null}
        </View>

        {/* Only while something is missing; a full profile needs no meter. */}
        {percent < 100 ? <ProgressCard title={t('profile.completeTitle')} percent={percent} /> : null}

        <Group title={t('editProfile.basics')}>
          <LinkRow icon="person" fill={FILL.name} label={t('editProfile.name')} meta={user.displayName} onPress={() => setOpen('name')} />
          <LinkRow
            icon="chatbubble-ellipses"
            fill={FILL.pronouns}
            label={t('editProfile.pronouns')}
            meta={user.pronouns && t(`editProfile.pronounOptions.${user.pronouns}`)}
            onPress={() => setOpen('pronouns')}
          />
          <LinkRow
            icon="gift"
            fill={FILL.birthday}
            label={t('editProfile.birthday')}
            meta={birthdayLabel(user.birthday, i18n.language)}
            onPress={() => setOpen('birthday')}
          />
          {/* The 18+ answer from onboarding, read-only; while the age is unclear (src/lib/age-check.ts) a tap confirms it. */}
          {confirmable ? (
            <LinkRow icon="calendar" fill={FILL.born} label={t('editProfile.born')} meta={t('ageCheck.confirm')} onPress={() => setAgeOpen(true)} />
          ) : user.birthYear ? (
            <LinkRow icon="calendar" fill={FILL.born} label={t('editProfile.born')} meta={String(user.birthYear)} />
          ) : null}
          <LinkRow icon="briefcase" fill={FILL.job} label={t('editProfile.job')} meta={user.job} onPress={() => setOpen('job')} last />
        </Group>

        <Group title={interestsTitle}>
          <View style={styles.chips}>
            {interests.map((interest) => (
              <Pressable
                key={interest}
                onPress={() => setOpen('interests')}
                accessibilityRole="button"
                accessibilityLabel={phrase(interest)}
                style={({ pressed }) => [styles.chip, pressed && styles.chipPressed]}>
                <Txt style={styles.chipText} maxFontSizeMultiplier={1.5}>
                  {phrase(interest)}
                </Txt>
              </Pressable>
            ))}
            {interests.length < MAX_INTERESTS ? (
              <PressableScale
                scaleTo={0.94}
                onPress={() => setOpen('interests')}
                accessibilityRole="button"
                accessibilityLabel={interestsTitle}
                style={[styles.chip, styles.add]}>
                <SFIcon icon="add" size={18} color={ink.accent} />
              </PressableScale>
            ) : null}
          </View>
        </Group>

        <Group title={t('editProfile.about')}>
          <Pressable
            onPress={() => setOpen('about')}
            accessibilityRole="button"
            accessibilityLabel={t('editProfile.about')}
            style={({ pressed }) => [styles.about, pressed && styles.aboutPressed]}>
            {user.about ? (
              <Txt style={styles.aboutText}>{user.about}</Txt>
            ) : (
              <View style={[styles.chip, styles.add]}>
                <SFIcon icon="add" size={18} color={ink.accent} />
              </View>
            )}
          </Pressable>
        </Group>
      </ScrollView>

      <TextFieldSheet
        visible={open === 'name'}
        title={t('editProfile.name')}
        value={user.displayName}
        max={NAME_MAX}
        required
        onSave={(displayName) => updateProfile({ displayName })}
        onClose={close}
      />
      <OptionSheet
        visible={open === 'pronouns'}
        title={t('editProfile.pronouns')}
        options={PRONOUNS.map((value) => ({ value, label: t(`editProfile.pronounOptions.${value}`) }))}
        value={user.pronouns}
        onPick={(pronouns) => updateProfile({ pronouns })}
        onClose={close}
      />
      <AgeConfirmSheet visible={ageOpen} onClose={() => setAgeOpen(false)} />
      <BirthdaySheet
        visible={open === 'birthday'}
        value={user.birthday}
        onSave={(birthday) => updateProfile({ birthday })}
        onClose={close}
      />
      <TextFieldSheet
        visible={open === 'job'}
        title={t('editProfile.job')}
        value={user.job ?? ''}
        max={JOB_MAX}
        onSave={(job) => updateProfile({ job: job || undefined })}
        onClose={close}
      />
      <InterestsSheet
        visible={open === 'interests'}
        value={interests}
        onSave={(next) => updateProfile({ interests: next })}
        onClose={close}
      />
      <TextFieldSheet
        visible={open === 'about'}
        title={t('editProfile.about')}
        value={user.about ?? ''}
        max={ABOUT_MAX}
        multiline
        onSave={(about) => updateProfile({ about: about || undefined })}
        onClose={close}
      />
    </Screen>
  );
}

const CAMERA = 34;

const styles = StyleSheet.create({
  screenTitle: { marginTop: 4, marginHorizontal: inkGutter },
  hero: { alignItems: 'center', gap: space.sm, paddingTop: space.md, paddingBottom: space.xs },
  ring: {
    padding: 4,
    borderRadius: inkRadius.pill,
    backgroundColor: ink.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: ink.edge,
  },
  camera: {
    position: 'absolute',
    right: 0,
    bottom: 4,
    width: CAMERA,
    height: CAMERA,
    borderRadius: inkRadius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: inkPeachGlass.ctaSolid,
    borderWidth: 3,
    borderColor: ink.ground,
  },
  error: { ...inkFace('footnote'), color: ink.danger },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 18, paddingTop: 10, paddingBottom: 18 },
  chip: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: inkRadius.pill,
    borderCurve: 'continuous',
    justifyContent: 'center',
    backgroundColor: ink.raised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: ink.edge,
  },
  chipPressed: { opacity: 0.72 },
  chipText: { ...inkFace('subStrong'), color: ink.text },
  add: {
    width: 52,
    alignItems: 'center',
    paddingHorizontal: 0,
    backgroundColor: inkPeachGlass.flat,
    borderColor: inkPeachGlass.rim,
  },
  about: { minHeight: 54, paddingHorizontal: 18, paddingTop: 8, paddingBottom: 18, justifyContent: 'center', alignItems: 'flex-start' },
  aboutPressed: { backgroundColor: ink.raised },
  aboutText: { ...inkFace('body'), color: ink.text },
});
