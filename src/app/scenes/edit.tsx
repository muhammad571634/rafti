import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { InkGlassPill, InkNavBar, InkText } from '@/components/ink';
import { GroupLabel } from '@/components/plans/store-look';
import { InsetGroup, Screen, Txt, useScrolledPast } from '@/components/ui';
import { perkLimit } from '@/economy/perks';
import { confirmAction } from '@/lib/confirm';
import { haptic } from '@/lib/haptics';
import { SCENE_OPENING_MAX, SCENE_ROLE_MAX, SCENE_SETTING_MAX, SCENE_TITLE_MAX } from '@/lib/scenes';
import { useAppStore } from '@/store/use-app-store';
import { space } from '@/theme';
import { ink, inkFace, inkGutter } from '@/theme/ink';

/**
 * Write or edit one of your own scenes: a title, where you are and what is happening, who you are
 * in it, and (if you like) their first line; without one, they open it themselves. `?id=` edits.
 */
export default function SceneEditScreen() {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editId = Array.isArray(id) ? id[0] : id;
  const existing = useAppStore((s) => (editId ? s.scenes.find((x) => x.id === editId) : undefined));
  const limit = useAppStore((s) => perkLimit('ownScenes', s.wallet.subscription, Date.now()));
  const saveScene = useAppStore((s) => s.saveScene);
  const deleteScene = useAppStore((s) => s.deleteScene);
  const { scrolled, onScroll } = useScrolledPast(44);

  const [title, setTitle] = useState(existing?.title ?? '');
  const [setting, setSetting] = useState(existing?.setting ?? '');
  const [userRole, setUserRole] = useState(existing?.userRole ?? '');
  const [opening, setOpening] = useState(existing?.opening ?? '');
  const [error, setError] = useState<string | null>(null);

  const heading = existing ? t('scenes.edit') : t('scenes.new');
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));

  const save = () => {
    const result = saveScene({ title, setting, userRole, opening }, existing?.id);
    if ('problem' in result) {
      haptic.error();
      return setError(t(`scenes.problems.${result.problem}`, { max: limit }));
    }
    haptic.success();
    leave();
  };

  const remove = () => {
    if (!existing) return;
    confirmAction({
      title: t('scenes.deleteConfirm', { title: existing.title }),
      action: t('common.delete'),
      cancel: t('common.cancel'),
      onConfirm: () => {
        deleteScene(existing.id);
        leave();
      },
    });
  };

  return (
    <Screen background={ink.ground}>
      <InkNavBar title={heading} scrolled={scrolled} right={<InkGlassPill label={t('common.save')} accessibilityLabel={t('common.save')} onPress={save} />} />
      <KeyboardAvoidingView style={styles.flex} behavior="padding" keyboardVerticalOffset={90}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: insets.bottom + space.huge }}>
          <InkText variant="display" accessibilityRole="header" style={styles.screenTitle}>
            {heading}
          </InkText>

          <InsetGroup style={styles.first}>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder={t('scenes.titlePlaceholder')}
              placeholderTextColor={ink.placeholder}
              selectionColor={ink.accent}
              style={styles.titleInput}
              maxLength={SCENE_TITLE_MAX}
              accessibilityLabel={t('scenes.titleLabel')}
            />
          </InsetGroup>

          <Field label={t('scenes.setting')} value={setting} onChange={setSetting} placeholder={t('scenes.settingPlaceholder')} max={SCENE_SETTING_MAX} tall />
          <Field label={t('scenes.role')} value={userRole} onChange={setUserRole} placeholder={t('scenes.rolePlaceholder')} max={SCENE_ROLE_MAX} />
          <Field label={t('scenes.opening')} value={opening} onChange={setOpening} placeholder={t('scenes.openingPlaceholder')} max={SCENE_OPENING_MAX} />

          {error ? <Txt style={styles.error}>{error}</Txt> : null}

          {existing ? (
            <InsetGroup style={styles.gap}>
              <Pressable onPress={remove} accessibilityRole="button" style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
                <Txt style={styles.rowText} color={ink.danger}>
                  {t('scenes.delete')}
                </Txt>
              </Pressable>
            </InsetGroup>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  max,
  tall,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  max: number;
  tall?: boolean;
}) {
  return (
    <>
      <GroupLabel>{label}</GroupLabel>
      <InsetGroup>
        <TextInput
          value={value}
          onChangeText={onChange}
          placeholder={placeholder}
          placeholderTextColor={ink.placeholder}
          selectionColor={ink.accent}
          style={[styles.area, tall && styles.tall]}
          maxLength={max}
          multiline
          textAlignVertical="top"
          accessibilityLabel={label}
        />
        <View style={styles.countRow}>
          <Txt style={styles.count}>{`${value.length}/${max}`}</Txt>
        </View>
      </InsetGroup>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screenTitle: { marginTop: 4, marginHorizontal: inkGutter },
  first: { marginTop: 14 },
  gap: { marginTop: space.xl },
  titleInput: { ...inkFace('bodyStrong'), minHeight: 52, paddingHorizontal: 18, color: ink.text },
  area: { ...inkFace('body'), minHeight: 76, paddingHorizontal: 18, paddingTop: 14, color: ink.text },
  tall: { minHeight: 136 },
  countRow: { paddingHorizontal: 18, paddingBottom: 10 },
  count: { ...inkFace('footnote'), textAlign: 'right', color: ink.text3, fontVariant: ['tabular-nums'] },
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18 },
  rowText: { ...inkFace('body'), color: ink.text },
  pressed: { backgroundColor: ink.raised },
  error: { ...inkFace('footnote'), marginTop: space.md, marginHorizontal: inkGutter + 14, color: ink.danger },
});
