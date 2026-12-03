import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BOARD_STYLES, boardStyle, Stationery } from '@/components/board/stationery';
import { InkIconButton, InkNavBar } from '@/components/ink';
import { PaywallSheet } from '@/components/paywall-sheet';
import { CharacterAvatar, glassStyle, InsetGroup, PressableScale, Screen, SFIcon, Sheet, ShellIcon, Txt } from '@/components/ui';
import { shortName } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { shellCosts } from '@/mock';
import { displayName, useAppStore } from '@/store/use-app-store';
import { fonts, paperRoom, space } from '@/theme';
import { ink as inkTokens, inkFace, inkGutter, inkPeachGlass, inkRadius } from '@/theme/ink';
import type { BoardStyleId } from '@/types';

const MAX_LENGTH = 300;
const THUMB_W = 52;
const THUMB_H = 62;

/**
 * Write a note for one friend on a paper of your choice and pin it to the board.
 * They find it a moment later and answer in chat.
 */
export default function BoardWriteScreen() {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams<{ characterId?: string }>();

  const characters = useAppStore((s) => s.characters);
  const relationships = useAppStore((s) => s.relationships);
  const conversations = useAppStore((s) => s.conversations);
  const postBoardNote = useAppStore((s) => s.postBoardNote);

  // Anyone the user already talks to can receive a note.
  const friends = useMemo(
    () => characters.filter((c) => relationships[c.id] && conversations.some((v) => v.characterId === c.id)),
    [characters, relationships, conversations],
  );

  const [toId, setToId] = useState(params.characterId ?? friends[0]?.id);
  const [style, setStyle] = useState<BoardStyleId>('cloud');
  const [text, setText] = useState('');
  const [picking, setPicking] = useState(false);
  const [paywall, setPaywall] = useState<number | null>(null);

  const to = characters.find((c) => c.id === toId);
  const paperInk = boardStyle(style);
  const paperW = Math.min(width - inkGutter * 2, 420);
  const paperH = Math.round(paperW * 1.12);

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/board'));

  const post = () => {
    if (!to) return;
    const result = postBoardNote(to.id, text, style);
    if (result === 'noShells') return setPaywall(shellCosts.boardNote);
    // Straight to their chat: the answer comes there in a few seconds, so the user sees what
    // the note set going (owner, 2026-11-07: every chain shows what happens next).
    if (result === 'ok') {
      haptic.success();
      const conversation = useAppStore.getState().conversations.find((c) => c.characterId === to.id);
      if (conversation) router.replace({ pathname: '/chat/[id]', params: { id: conversation.id } });
      else leave();
    }
  };

  const ready = !!text.trim() && !!to;

  return (
    // iOS Mail's New Message (approved prototype `UsBoard.dc.html`): × / title / Post in the bar,
    // a "To:" row, the paper, and the papers to choose from. Paper stays paper.
    <Screen background={paperRoom}>
      <InkNavBar
        back={false}
        left={<InkIconButton icon="close" size={20} accessibilityLabel={t('common.close')} onPress={leave} />}
        title={t('board.newNote')}
        alwaysShowTitle
        right={
          <PressableScale
            scaleTo={0.92}
            disabled={!ready}
            onPress={post}
            accessibilityRole="button"
            accessibilityState={{ disabled: !ready }}
            accessibilityLabel={`${t('board.post')}, ${shellCosts.boardNote} ${t('common.shells')}`}
            style={[styles.post, ready ? styles.postOn : glassStyle]}>
            {ready ? <LinearGradient colors={inkPeachGlass.ctaFill} style={StyleSheet.absoluteFill} pointerEvents="none" /> : null}
            <Txt style={styles.postText} color={ready ? inkPeachGlass.ctaText : inkTokens.text3}>
              {t('board.post')}
            </Txt>
            <ShellIcon size={15} tintColor={ready ? inkPeachGlass.ctaText : inkTokens.text3} />
            <Txt style={[styles.postText, styles.tabular]} color={ready ? inkPeachGlass.ctaText : inkTokens.text3}>
              {shellCosts.boardNote}
            </Txt>
          </PressableScale>
        }
      />

      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + space.xl }]} keyboardShouldPersistTaps="handled">
          <InsetGroup style={styles.toGroup}>
            <Pressable
              style={({ pressed }) => [styles.toRow, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={`${t('board.to')} ${to ? shortName(displayName(to, relationships[to.id])) : ''}, ${t('board.changeRecipient')}`}
              onPress={() => setPicking(true)}>
              <Txt style={styles.toLabel}>{t('board.to')}</Txt>
              {to ? (
                <View style={styles.toChip}>
                  <CharacterAvatar character={to} size={24} />
                  <Txt style={styles.toName} color={inkPeachGlass.text} lines={1}>
                    {shortName(displayName(to, relationships[to.id]))}
                  </Txt>
                </View>
              ) : null}
              <View style={styles.flex} />
              <SFIcon icon="chevron-forward" size={14} color={inkTokens.text3} />
            </Pressable>
          </InsetGroup>

          <View style={styles.paper}>
            <Stationery id={style} width={paperW} height={paperH}>
              <TextInput
                value={text}
                onChangeText={setText}
                placeholder={t('board.placeholder')}
                placeholderTextColor={paperInk.muted}
                maxLength={MAX_LENGTH}
                multiline
                textAlignVertical="top"
                accessibilityLabel={t('board.placeholder')}
                style={[styles.input, { color: paperInk.ink }]}
              />

              <View style={styles.foot}>
                <PressableScale scaleTo={0.94} hitSlop={8} disabled={!text} onPress={() => setText('')}>
                  <Txt variant="small" color={paperInk.muted} style={styles.clear}>
                    {t('board.clear')}
                  </Txt>
                </PressableScale>
                <Txt variant="caption" color={paperInk.muted} style={styles.tabular}>
                  {text.length}/{MAX_LENGTH}
                </Txt>
              </View>
            </Stationery>
          </View>

          <Txt style={styles.sectionLabel}>{t('board.paper')}</Txt>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.thumbs}>
            {BOARD_STYLES.map(({ id }) => {
              const active = id === style;
              return (
                <PressableScale
                  key={id}
                  scaleTo={0.94}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={t(`board.style.${id}`)}
                  style={[styles.thumb, active && styles.thumbActive]}
                  onPress={() => {
                    if (id !== style) haptic.selection();
                    setStyle(id);
                  }}>
                  <Stationery id={id} width={THUMB_W} height={THUMB_H} />
                </PressableScale>
              );
            })}
          </ScrollView>
        </ScrollView>
      </KeyboardAvoidingView>

      <Sheet visible={picking} onClose={() => setPicking(false)} title={t('board.to')} scroll>
        <View style={styles.people}>
          {friends.map((c, i) => {
            const on = c.id === toId;
            return (
              <Pressable
                key={c.id}
                style={({ pressed }) => [styles.person, pressed && styles.pressed]}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                onPress={() => {
                  haptic.selection();
                  setToId(c.id);
                  setPicking(false);
                }}>
                <CharacterAvatar character={c} size={36} />
                <View style={[styles.personBody, i < friends.length - 1 && styles.line]}>
                  <Txt style={[styles.personName, on && styles.personNameOn]} lines={1}>
                    {displayName(c, relationships[c.id])}
                  </Txt>
                  {on ? <SFIcon icon="checkmark" weight="semibold" size={18} color={inkTokens.accent} /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      </Sheet>

      <PaywallSheet need={paywall} onClose={() => setPaywall(null)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  tabular: { fontVariant: ['tabular-nums'] },
  post: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 16,
    borderRadius: inkRadius.pill,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  postOn: { borderWidth: 1, borderColor: inkPeachGlass.ctaRim },
  postText: { ...inkFace('subStrong') },
  scroll: { paddingTop: space.sm },
  toGroup: { marginBottom: space.lg },
  toRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: space.sm + 2, paddingHorizontal: 18 },
  pressed: { backgroundColor: inkTokens.raised },
  toLabel: { ...inkFace('body'), color: inkTokens.text2 },
  toChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 30,
    paddingLeft: 3,
    paddingRight: space.md,
    borderRadius: inkRadius.pill,
    borderCurve: 'continuous',
    backgroundColor: inkPeachGlass.flat,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: inkPeachGlass.rim,
  },
  toName: { ...inkFace('subStrong'), flexShrink: 1 },
  paper: { alignItems: 'center' },
  input: { flex: 1, fontSize: 17, lineHeight: 26, fontFamily: fonts.body },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  clear: { textDecorationLine: 'underline' },
  sectionLabel: {
    marginTop: 22,
    marginBottom: space.sm,
    marginHorizontal: inkGutter + 14,
    ...inkFace('caption'),
    color: inkTokens.text2,
    textTransform: 'uppercase',
  },
  thumbs: { gap: 14, paddingHorizontal: inkGutter + 4, paddingVertical: 6 },
  // The chosen paper: a peach ring with a gap of the ground, as on the Us story ring.
  thumb: { borderRadius: 12, borderCurve: 'continuous', padding: 2, borderWidth: 2.5, borderColor: 'transparent' },
  thumbActive: { borderColor: inkTokens.accent },
  people: {
    borderRadius: inkRadius.field,
    borderCurve: 'continuous',
    backgroundColor: inkTokens.elevatedCard,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: inkTokens.edge,
    overflow: 'hidden',
  },
  person: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingLeft: 16 },
  personBody: { flex: 1, minHeight: 54, flexDirection: 'row', alignItems: 'center', paddingRight: 16 },
  line: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: inkTokens.line },
  personName: { flex: 1, ...inkFace('body'), color: inkTokens.text },
  personNameOn: { ...inkFace('bodyStrong'), color: inkTokens.accent },
});
