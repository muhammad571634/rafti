import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, TextInput, type TextInputInstance, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { InkGlassPill, InkNavBar, InkSegmented, InkText } from '@/components/ink';
import { Pill } from '@/components/create/quick-create';
import { GroupLabel } from '@/components/plans/store-look';
import { Avatar, InsetGroup, PressableScale, Screen, SFIcon, Toggle, Txt, useScrolledPast } from '@/components/ui';
import { confirmAction } from '@/lib/confirm';
import { haptic } from '@/lib/haptics';
import { perkLimit } from '@/economy/perks';
import { addTopicLine, PERSONA_ABOUT_MAX, PERSONA_NAME_MAX, PERSONA_TOPICS, PROFILE_PERSONA } from '@/lib/personas';
import { useAppStore } from '@/store/use-app-store';
import { space, systemColors } from '@/theme';
import { ink, inkFace, inkGutter, inkPeachGlass, inkRadius } from '@/theme/ink';
import type { Pronouns } from '@/types';

const PRONOUNS: Pronouns[] = ['she', 'he', 'they'];
const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

/**
 * Make or edit a persona in Apple HIG Ink Night+: sticky scroll-edge nav bar with Save capsule,
 * editorial display title, photo with peach camera badge, hairline-rimmed inset cards, InkSegmented
 * pronouns, topic chips, default toggle, and destructive delete row.
 */
export default function PersonaEditScreen() {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editId = Array.isArray(id) ? id[0] : id;
  const existing = useAppStore((s) => (editId ? s.personas.find((p) => p.id === editId) : undefined));
  const isDefault = useAppStore((s) => !!editId && s.defaultPersonaId === editId);
  const savePersona = useAppStore((s) => s.savePersona);
  const deletePersona = useAppStore((s) => s.deletePersona);
  const setDefaultPersona = useAppStore((s) => s.setDefaultPersona);
  const limit = useAppStore((s) => perkLimit('personas', s.wallet.subscription, Date.now()));
  const { scrolled, onScroll } = useScrolledPast(44);

  const [avatarUri, setAvatarUri] = useState(existing?.avatarUri);
  const [name, setName] = useState(existing?.name ?? '');
  const [pronouns, setPronouns] = useState<Pronouns | undefined>(existing?.pronouns);
  const [about, setAbout] = useState(existing?.about ?? '');
  const [useByDefault, setUseByDefault] = useState(isDefault);
  const [error, setError] = useState<string | null>(null);
  const aboutRef = useRef<TextInputInstance>(null);

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/personas'));

  // A topic chip starts its line and puts the cursor there.
  const addTopic = (label: string) => {
    setAbout((a) => addTopicLine(a, label).slice(0, PERSONA_ABOUT_MAX));
    aboutRef.current?.focus();
  };

  const title = existing ? t('personas.edit') : t('personas.new');

  const pickPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8, allowsEditing: true, aspect: [1, 1] });
    const asset = result.canceled ? undefined : result.assets[0];
    if (!asset) return;
    if ((asset.fileSize ?? 0) > MAX_PHOTO_BYTES) return setError(t('editProfile.photoTooLarge'));
    setError(null);
    setAvatarUri(asset.uri);
  };

  const save = () => {
    const result = savePersona({ name, pronouns, about, avatarUri }, existing?.id);
    if ('problem' in result) {
      haptic.error();
      return setError(t(`personas.problems.${result.problem}`, { max: limit }));
    }
    if (useByDefault) setDefaultPersona(result.id);
    else if (isDefault) setDefaultPersona(PROFILE_PERSONA);
    haptic.success();
    leave();
  };

  const remove = () => {
    if (!existing) return;
    confirmAction({
      title: t('personas.deleteConfirm', { name: existing.name }),
      action: t('common.delete'),
      cancel: t('common.cancel'),
      onConfirm: () => {
        deletePersona(existing.id);
        leave();
      },
    });
  };

  return (
    <Screen background={ink.ground}>
      <InkNavBar
        title={title}
        scrolled={scrolled}
        right={<InkGlassPill label={t('common.save')} accessibilityLabel={t('common.save')} onPress={save} />}
      />
      <KeyboardAvoidingView style={styles.flex} behavior="padding" keyboardVerticalOffset={90}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: insets.bottom + space.huge }}>
          <InkText variant="display" accessibilityRole="header" style={styles.screenTitle}>
            {title}
          </InkText>

          <View style={styles.hero}>
            <PressableScale onPress={() => void pickPhoto()} scaleTo={0.95} accessibilityRole="button" accessibilityLabel={t('editProfile.photo')}>
              <View style={styles.ring}>
                <Avatar source={avatarUri} name={name || '?'} size={104} />
              </View>
              <View style={styles.camera} pointerEvents="none">
                <SFIcon icon="camera" size={15} color={inkPeachGlass.ctaText} />
              </View>
            </PressableScale>
          </View>

          <InsetGroup>
            <View style={[styles.formRow, styles.line]}>
              <Txt style={styles.formLabel} lines={2}>
                {t('personas.name')}
              </Txt>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder={t('personas.namePlaceholder')}
                placeholderTextColor={ink.placeholder}
                selectionColor={ink.accent}
                style={styles.formInput}
                maxLength={PERSONA_NAME_MAX}
                accessibilityLabel={t('personas.name')}
              />
            </View>
            <View style={styles.formRow}>
              <Txt style={styles.formLabel} lines={2}>
                {t('editProfile.pronouns')}
              </Txt>
              {/* iOS segmented control; tapping the chosen one again clears it (pronouns are optional). */}
              <InkSegmented
                options={PRONOUNS.map((p) => ({ value: p, label: t(`personas.pronounShort.${p}`) }))}
                value={pronouns}
                onChange={(p) => {
                  haptic.selection();
                  setPronouns(pronouns === p ? undefined : p);
                }}
                style={styles.flex}
              />
            </View>
          </InsetGroup>

          <GroupLabel>{t('personas.about')}</GroupLabel>
          <InsetGroup>
            <TextInput
              ref={aboutRef}
              value={about}
              onChangeText={setAbout}
              placeholder={t('personas.aboutPlaceholder')}
              placeholderTextColor={ink.placeholder}
              selectionColor={ink.accent}
              style={styles.about}
              maxLength={PERSONA_ABOUT_MAX}
              multiline
              textAlignVertical="top"
              accessibilityLabel={t('personas.about')}
            />
            <Txt style={styles.count}>{`${about.length}/${PERSONA_ABOUT_MAX}`}</Txt>
            <View style={[styles.topics, styles.topLine]}>
              {PERSONA_TOPICS.map((topic) => (
                <Pill key={topic} label={`+ ${t(`personas.topics.${topic}`)}`} active={false} onPress={() => addTopic(t(`personas.topics.${topic}`))} />
              ))}
            </View>
          </InsetGroup>

          <InsetGroup style={styles.gap}>
            <View style={styles.switchRow}>
              <Txt style={[styles.rowText, styles.flex]} lines={2}>
                {t('personas.default')}
              </Txt>
              <Toggle value={useByDefault} onChange={setUseByDefault} onColor={systemColors.green} accessibilityLabel={t('personas.default')} />
            </View>
          </InsetGroup>

          {error ? <Txt style={styles.error}>{error}</Txt> : null}

          {existing ? (
            <InsetGroup style={styles.gap}>
              <Pressable onPress={remove} accessibilityRole="button" style={({ pressed }) => [styles.switchRow, pressed && styles.pressed]}>
                <Txt style={styles.rowText} color={ink.danger}>
                  {t('personas.delete')}
                </Txt>
              </Pressable>
            </InsetGroup>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  screenTitle: { marginTop: 4, marginHorizontal: inkGutter },
  hero: { alignItems: 'center', paddingTop: space.md, paddingBottom: space.lg },
  ring: {
    padding: 4,
    borderRadius: inkRadius.pill,
    backgroundColor: ink.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: ink.edge,
  },
  camera: {
    position: 'absolute',
    right: -2,
    bottom: 2,
    width: 34,
    height: 34,
    borderRadius: inkRadius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: inkPeachGlass.ctaSolid,
    borderWidth: 3,
    borderColor: ink.ground,
  },
  line: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: ink.line },
  topLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: ink.line },
  pressed: { backgroundColor: ink.raised },
  formRow: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: space.md, marginLeft: 18, paddingRight: 18, paddingVertical: 6 },
  formLabel: { ...inkFace('body'), width: 92, color: ink.text },
  formInput: { ...inkFace('body'), flex: 1, minHeight: 48, color: ink.text, textAlign: 'right' },
  about: { ...inkFace('body'), minHeight: 150, paddingHorizontal: 18, paddingTop: 14, color: ink.text },
  count: { ...inkFace('footnote'), paddingHorizontal: 18, paddingBottom: 10, textAlign: 'right', color: ink.text3, fontVariant: ['tabular-nums'] },
  topics: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, padding: 14 },
  gap: { marginTop: space.lg },
  switchRow: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: 18, paddingVertical: 8 },
  rowText: { ...inkFace('body'), color: ink.text },
  error: { ...inkFace('footnote'), marginTop: space.md, marginHorizontal: inkGutter + 14, color: ink.danger },
});
