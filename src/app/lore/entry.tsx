import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Pill } from '@/components/create/quick-create';
import { InkGlassPill, InkNavBar, InkText } from '@/components/ink';
import { GroupLabel } from '@/components/plans/store-look';
import { InsetGroup, Screen, Txt, useScrolledPast } from '@/components/ui';
import { perkLimit } from '@/economy/perks';
import { confirmAction } from '@/lib/confirm';
import { haptic } from '@/lib/haptics';
import { LORE_KINDS, LORE_NAME_MAX, LORE_TEXT_MAX } from '@/lib/lorebook';
import { useAppStore } from '@/store/use-app-store';
import { space } from '@/theme';
import { ink, inkFace, inkGutter } from '@/theme/ink';
import type { LoreKind } from '@/types';

/**
 * Write or edit one entry of a world book of the user's: what it is (person, place …), its name,
 * other words that call it up, and what is true about it. `?book=` is the book, `?id=` edits.
 */
export default function LoreEntryScreen() {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ book: string; id?: string }>();
  const bookId = Array.isArray(params.book) ? params.book[0] : params.book;
  const editId = Array.isArray(params.id) ? params.id[0] : params.id;
  const existing = useAppStore((s) => s.lorebooks.find((b) => b.id === bookId)?.entries.find((e) => e.id === editId));
  const limit = useAppStore((s) => perkLimit('loreEntries', s.wallet.subscription, Date.now()));
  const saveLoreEntry = useAppStore((s) => s.saveLoreEntry);
  const deleteLoreEntry = useAppStore((s) => s.deleteLoreEntry);
  const { scrolled, onScroll } = useScrolledPast(44);

  const [kind, setKind] = useState<LoreKind>(existing?.kind ?? 'place');
  const [name, setName] = useState(existing?.name ?? '');
  const [keywords, setKeywords] = useState(existing?.keywords.join(', ') ?? '');
  const [text, setText] = useState(existing?.text ?? '');
  const [error, setError] = useState<string | null>(null);

  const heading = existing ? t('lore.editEntry') : t('lore.newEntry');
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/lore'));

  const save = () => {
    if (!bookId) return;
    const result = saveLoreEntry(bookId, { kind, name, keywords: [keywords], text }, existing?.id);
    if ('problem' in result) {
      haptic.error();
      return setError(t(`lore.entryProblems.${result.problem}`, { max: limit }));
    }
    haptic.success();
    leave();
  };

  const remove = () => {
    if (!existing || !bookId) return;
    confirmAction({
      title: t('lore.deleteEntryConfirm', { name: existing.name }),
      action: t('common.delete'),
      cancel: t('common.cancel'),
      onConfirm: () => {
        deleteLoreEntry(bookId, existing.id);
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

          <GroupLabel>{t('lore.kindLabel')}</GroupLabel>
          <View style={styles.pills}>
            {LORE_KINDS.map((k) => (
              <Pill
                key={k}
                label={t(`lore.kind.${k}`)}
                active={kind === k}
                onPress={() => {
                  haptic.selection();
                  setKind(k);
                }}
              />
            ))}
          </View>

          <InsetGroup style={styles.first}>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder={t('lore.entryNamePlaceholder')}
              placeholderTextColor={ink.placeholder}
              selectionColor={ink.accent}
              style={styles.nameInput}
              maxLength={LORE_NAME_MAX}
              accessibilityLabel={t('lore.nameLabel')}
            />
            <View style={styles.line} />
            <TextInput
              value={keywords}
              onChangeText={setKeywords}
              placeholder={t('lore.keywordsPlaceholder')}
              placeholderTextColor={ink.placeholder}
              selectionColor={ink.accent}
              style={styles.input}
              autoCapitalize="none"
              accessibilityLabel={t('lore.keywordsLabel')}
            />
          </InsetGroup>
          <Txt style={styles.footer}>{t('lore.keywordsHint')}</Txt>

          <GroupLabel>{t('lore.textLabel')}</GroupLabel>
          <InsetGroup>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder={t('lore.textPlaceholder')}
              placeholderTextColor={ink.placeholder}
              selectionColor={ink.accent}
              style={styles.area}
              maxLength={LORE_TEXT_MAX}
              multiline
              textAlignVertical="top"
              accessibilityLabel={t('lore.textLabel')}
            />
            <View style={styles.countRow}>
              <Txt style={styles.count}>{`${text.length}/${LORE_TEXT_MAX}`}</Txt>
            </View>
          </InsetGroup>

          {error ? <Txt style={styles.error}>{error}</Txt> : null}

          {existing ? (
            <InsetGroup style={styles.gap}>
              <Pressable onPress={remove} accessibilityRole="button" style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
                <Txt style={[styles.rowText, styles.danger]}>{t('lore.deleteEntry')}</Txt>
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
  first: { marginTop: space.xl },
  gap: { marginTop: space.xl },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginHorizontal: inkGutter },
  nameInput: { ...inkFace('bodyStrong'), minHeight: 52, paddingHorizontal: 18, color: ink.text },
  input: { ...inkFace('body'), minHeight: 52, paddingHorizontal: 18, color: ink.text },
  line: { marginLeft: 18, height: StyleSheet.hairlineWidth, backgroundColor: ink.line },
  area: { ...inkFace('body'), minHeight: 136, paddingHorizontal: 18, paddingTop: 14, color: ink.text },
  countRow: { paddingHorizontal: 18, paddingBottom: 10 },
  count: { ...inkFace('footnote'), textAlign: 'right', color: ink.text3, fontVariant: ['tabular-nums'] },
  footer: { ...inkFace('footnote'), marginTop: space.sm, marginHorizontal: inkGutter + 14, color: ink.text2 },
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18 },
  rowText: { ...inkFace('body') },
  danger: { color: ink.danger },
  pressed: { backgroundColor: ink.raised },
  error: { ...inkFace('footnote'), marginTop: space.md, marginHorizontal: inkGutter + 14, color: ink.danger },
});
