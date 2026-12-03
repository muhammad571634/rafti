import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FriendRow, useFriends } from '@/components/group/friend-row';
import { InkGlassPill, InkNavBar, InkText } from '@/components/ink';
import { GroupLabel } from '@/components/plans/store-look';
import { InsetGroup, Screen, Txt, useScrolledPast } from '@/components/ui';
import { perkLimit } from '@/economy/perks';
import { confirmAction } from '@/lib/confirm';
import { haptic } from '@/lib/haptics';
import { LORE_ABOUT_MAX, LORE_NAME_MAX, LORE_ROLE_MAX } from '@/lib/lorebook';
import { useAppStore } from '@/store/use-app-store';
import { space } from '@/theme';
import { ink, inkFace, inkGutter } from '@/theme/ink';

/**
 * Make or edit one of the user's world books: a name, the world in a few lines (always known to
 * the friends it serves), and which friends use it. `?id=` edits one; `?characterId=` starts a
 * new one already linked to that friend (from a chat's world books).
 */
export default function LorebookEditScreen() {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string; characterId?: string }>();
  const editId = Array.isArray(params.id) ? params.id[0] : params.id;
  const linkTo = Array.isArray(params.characterId) ? params.characterId[0] : params.characterId;
  const existing = useAppStore((s) => (editId ? s.lorebooks.find((b) => b.id === editId) : undefined));
  const limit = useAppStore((s) => perkLimit('lorebooks', s.wallet.subscription, Date.now()));
  const saveLorebook = useAppStore((s) => s.saveLorebook);
  const deleteLorebook = useAppStore((s) => s.deleteLorebook);
  const friends = useFriends();
  const { scrolled, onScroll } = useScrolledPast(44);

  const [name, setName] = useState(existing?.name ?? '');
  const [about, setAbout] = useState(existing?.about ?? '');
  const [userRole, setUserRole] = useState(existing?.userRole ?? '');
  const [linked, setLinked] = useState<string[]>(existing?.characterIds ?? (linkTo ? [linkTo] : []));
  const [error, setError] = useState<string | null>(null);

  const heading = existing ? t('lore.edit') : t('lore.new');

  const toggle = (characterId: string) => {
    haptic.selection();
    setLinked((ids) => (ids.includes(characterId) ? ids.filter((x) => x !== characterId) : [...ids, characterId]));
  };

  const save = () => {
    const result = saveLorebook({ name, about, characterIds: linked, userRole }, existing?.id);
    if ('problem' in result) {
      haptic.error();
      return setError(t(`lore.problems.${result.problem}`, { max: limit }));
    }
    haptic.success();
    // A new book opens on its page, ready for its first entry.
    if (existing) {
      if (router.canGoBack()) router.back();
      else router.replace('/lore');
    } else router.replace({ pathname: '/lore/[id]', params: { id: result.id } });
  };

  const remove = () => {
    if (!existing) return;
    confirmAction({
      title: t('lore.deleteConfirm', { name: existing.name }),
      action: t('common.delete'),
      cancel: t('common.cancel'),
      onConfirm: () => {
        deleteLorebook(existing.id);
        // The editor opens over the book's page, which goes too.
        if (router.canDismiss()) router.dismiss(2);
        else router.replace('/lore');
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
              value={name}
              onChangeText={setName}
              placeholder={t('lore.namePlaceholder')}
              placeholderTextColor={ink.placeholder}
              selectionColor={ink.accent}
              style={styles.nameInput}
              maxLength={LORE_NAME_MAX}
              accessibilityLabel={t('lore.nameLabel')}
            />
          </InsetGroup>

          <GroupLabel>{t('lore.alwaysKnown')}</GroupLabel>
          <InsetGroup>
            <TextInput
              value={about}
              onChangeText={setAbout}
              placeholder={t('lore.aboutPlaceholder')}
              placeholderTextColor={ink.placeholder}
              selectionColor={ink.accent}
              style={styles.area}
              maxLength={LORE_ABOUT_MAX}
              multiline
              textAlignVertical="top"
              accessibilityLabel={t('lore.alwaysKnown')}
            />
            <View style={styles.countRow}>
              <Txt style={styles.count}>{`${about.length}/${LORE_ABOUT_MAX}`}</Txt>
            </View>
          </InsetGroup>
          <Txt style={styles.footer}>{t('lore.aboutHint')}</Txt>

          <GroupLabel>{t('lore.yourRole')}</GroupLabel>
          <InsetGroup>
            <TextInput
              value={userRole}
              onChangeText={setUserRole}
              placeholder={t('lore.rolePlaceholder')}
              placeholderTextColor={ink.placeholder}
              selectionColor={ink.accent}
              style={styles.roleInput}
              maxLength={LORE_ROLE_MAX}
              accessibilityLabel={t('lore.yourRole')}
            />
          </InsetGroup>

          <GroupLabel>{t('lore.whoKnows')}</GroupLabel>
          {friends.length ? (
            <InsetGroup>
              {friends.map((friend, i) => (
                <FriendRow
                  key={friend.character.id}
                  friend={friend}
                  picked={linked.includes(friend.character.id)}
                  last={i === friends.length - 1}
                  onPress={() => toggle(friend.character.id)}
                  accessibilityLabel={friend.name}
                />
              ))}
            </InsetGroup>
          ) : (
            <Txt style={styles.footer}>{t('lore.noFriends')}</Txt>
          )}
          {friends.length ? <Txt style={styles.footer}>{t('lore.whoKnowsHint')}</Txt> : null}

          {error ? <Txt style={styles.error}>{error}</Txt> : null}

          {existing ? (
            <InsetGroup style={styles.gap}>
              <Pressable onPress={remove} accessibilityRole="button" style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
                <Txt style={[styles.rowText, styles.danger]}>{t('lore.delete')}</Txt>
              </Pressable>
            </InsetGroup>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screenTitle: { marginTop: 4, marginHorizontal: inkGutter },
  first: { marginTop: 14 },
  gap: { marginTop: space.xl },
  nameInput: { ...inkFace('bodyStrong'), minHeight: 52, paddingHorizontal: 18, color: ink.text },
  roleInput: { ...inkFace('body'), minHeight: 52, paddingHorizontal: 18, color: ink.text },
  area: { ...inkFace('body'), minHeight: 100, paddingHorizontal: 18, paddingTop: 14, color: ink.text },
  countRow: { paddingHorizontal: 18, paddingBottom: 10 },
  count: { ...inkFace('footnote'), textAlign: 'right', color: ink.text3, fontVariant: ['tabular-nums'] },
  footer: { ...inkFace('footnote'), marginTop: space.sm, marginHorizontal: inkGutter + 14, color: ink.text2 },
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18 },
  rowText: { ...inkFace('body') },
  danger: { color: ink.danger },
  pressed: { backgroundColor: ink.raised },
  error: { ...inkFace('footnote'), marginTop: space.md, marginHorizontal: inkGutter + 14, color: ink.danger },
});
