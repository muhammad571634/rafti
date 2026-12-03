import type { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { type ReactNode, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View, type ViewInstance } from 'react-native';

import { useBackToClose } from '@/components/chat/message-menu';
import { SFIcon, Txt } from '@/components/ui';
import { previewFor } from '@/store/use-app-store';
import { colors, shadows, space } from '@/theme';
import { useReduceTransparency } from '@/theme/a11y';
import { ink } from '@/theme/ink';
import type { Message } from '@/types';

/** The chat the menu is open for, as the Chats tab knows it. */
export interface ChatMenuTarget {
  name: string;
  subtitle: string;
  avatar: ReactNode;
  /** Groups cannot be pinned yet, so they get no Pin item. */
  canPin: boolean;
  pinned: boolean;
  muted: boolean;
  unread: boolean;
}

export interface ChatMenuProps {
  /** null hides the menu. */
  target: ChatMenuTarget | null;
  /** The last few lines of the chat, oldest first. */
  messages: Message[];
  onClose: () => void;
  onPin: () => void;
  onToggleRead: () => void;
  onMute: () => void;
  onDelete: () => void;
  /** The Chats screen's BlurTargetView: what the menu blurs on Android. */
  blurTarget: RefObject<ViewInstance | null>;
}

/**
 * A long press on a chat (canvas `ChatsMenu.dc.html`), as an iOS context menu: the list blurs,
 * the chat's last lines show in a card, and under it a short menu (HIG Context menus: few items,
 * at most three groups, the destructive one last and red). Every item is also a swipe action,
 * as HIG asks. It appears at once (owner: popups appear instantly); a tap outside closes it.
 */
export function ChatMenu({ target, messages, onClose, onPin, onToggleRead, onMute, onDelete, blurTarget }: ChatMenuProps) {
  const { t } = useTranslation();
  const solid = useReduceTransparency();
  useBackToClose(!!target, onClose);
  if (!target) return null;
  const run = (action: () => void) => () => {
    onClose();
    action();
  };

  return (
    <View style={styles.overlay}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel={t('common.close')}>
        {solid ? null : (
          <BlurView
            intensity={28}
            tint="dark"
            blurMethod="dimezisBlurView"
            blurReductionFactor={2}
            blurTarget={blurTarget}
            style={StyleSheet.absoluteFill}
          />
        )}
        <View style={[styles.dim, solid && styles.dimSolid]} />
      </Pressable>

      <View style={styles.stack} pointerEvents="box-none">
        <View style={styles.preview}>
          <View style={styles.head}>
            {target.avatar}
            <View style={styles.flex}>
              <Txt style={styles.name} lines={1}>
                {target.name}
              </Txt>
              <Txt style={styles.subtitle} lines={1}>
                {target.subtitle}
              </Txt>
            </View>
          </View>
          <View style={styles.lines}>
            {messages.map((m) => {
              const mine = m.author === 'me';
              return (
                <View key={m.id} style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
                  <Txt style={[styles.bubbleText, mine && styles.mineText]} lines={3}>
                    {previewFor(m)}
                  </Txt>
                </View>
              );
            })}
          </View>
        </View>

        <View style={styles.menu} accessibilityRole="menu">
          {target.canPin ? (
            <MenuRow label={target.pinned ? t('chatList.unpin') : t('chatList.pin')} icon="pin-outline" onPress={run(onPin)} />
          ) : null}
          <MenuRow
            label={target.unread ? t('chatList.markRead') : t('chatList.markUnread')}
            icon={target.unread ? 'chatbubble-outline' : 'chatbubble-ellipses-outline'}
            line={target.canPin}
            onPress={run(onToggleRead)}
          />
          <MenuRow
            label={target.muted ? t('chatList.unmute') : t('chatList.mute')}
            icon={target.muted ? 'notifications-outline' : 'notifications-off-outline'}
            line
            onPress={run(onMute)}
          />
          <View style={styles.gap} />
          <MenuRow label={t('common.delete')} icon="trash-outline" danger onPress={run(onDelete)} />
        </View>
      </View>
    </View>
  );
}

function MenuRow({
  label,
  icon,
  danger,
  line,
  onPress,
}: {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  danger?: boolean;
  line?: boolean;
  onPress: () => void;
}) {
  const tint = danger ? colors.danger : colors.text;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="menuitem"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.row, line && styles.rowLine, pressed && styles.rowPressed]}>
      <Txt style={styles.rowText} color={tint} lines={2}>
        {label}
      </Txt>
      <SFIcon icon={icon} size={19} color={tint} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, zIndex: 10 },
  dim: { ...StyleSheet.absoluteFill, backgroundColor: colors.scrim },
  dimSolid: { backgroundColor: colors.overlay },
  stack: { flex: 1, justifyContent: 'center', paddingHorizontal: space.lg, gap: 18 },
  flex: { flex: 1, minWidth: 0 },
  preview: {
    borderRadius: 26,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: ink.elevated,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: ink.elevatedRim,
    ...shadows.raised,
  },
  head: {
    height: 60,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: ink.line,
  },
  name: { fontSize: 16, fontWeight: '600', color: colors.text },
  subtitle: { fontSize: 12, color: ink.text2 },
  lines: { padding: 14, gap: 6 },
  bubble: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 18 },
  // The preview shows your bubble as the chat does.
  mine: { alignSelf: 'flex-end', maxWidth: '72%', backgroundColor: colors.bubbleSelf },
  // Their reply bubble on the elevated card surface.
  theirs: { alignSelf: 'flex-start', maxWidth: '76%', backgroundColor: ink.elevatedCard },
  bubbleText: { fontSize: 16, lineHeight: 21, color: colors.text },
  mineText: { color: colors.bubbleSelfText },
  menu: {
    width: 250,
    borderRadius: 22,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: ink.elevated,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: ink.elevatedRim,
  },
  row: {
    minHeight: 48,
    paddingVertical: 10,
    paddingHorizontal: space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
  },
  rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: ink.line },
  rowPressed: { backgroundColor: ink.tintFill },
  rowText: { flexShrink: 1, fontSize: 17, letterSpacing: -0.4 },
  // The destructive group sits apart, as iOS separates menu groups.
  gap: { height: 8, backgroundColor: colors.scrim },
});
