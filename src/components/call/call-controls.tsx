import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import type { SFSymbol } from 'sf-symbols-typescript';

import { PressableScale, SFIcon, Txt } from '@/components/ui';
import { colors, space, systemColors } from '@/theme';
import { ink, inkFace, inkRadius } from '@/theme/ink';

/**
 * Mute, End and Speaker under a call (canvas "CallVoice" / "CallGroup", 2026-10-21): two glass
 * toggles that turn white when on, as iOS does, and the red hang-up between them. Mute closes the
 * open mic; Speaker moves their voice between the loudspeaker and the earpiece (`setCallAudio`).
 */
export function CallControls({
  muted,
  speaker,
  onMute,
  onSpeaker,
  onEnd,
  bottom,
  hidden,
}: {
  muted: boolean;
  speaker: boolean;
  onMute: () => void;
  onSpeaker: () => void;
  onEnd: () => void;
  bottom: number;
  hidden?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <View style={[styles.controls, { paddingBottom: bottom }, hidden && styles.hidden]}>
      <Toggle ios="mic.slash.fill" icon="mic-off" label={t('call.mute')} active={muted} onPress={onMute} />
      <View style={styles.control}>
        <View style={styles.slot}>
          <PressableScale
            style={styles.hangUp}
            onPress={onEnd}
            scaleTo={0.9}
            haptic
            accessibilityRole="button"
            accessibilityLabel={t('call.end')}>
            <SFIcon ios="phone.down.fill" icon="call" size={30} color={colors.onMedia} fallbackStyle={styles.hangUpGlyph} />
          </PressableScale>
        </View>
        <Txt style={styles.label}>{t('call.end')}</Txt>
      </View>
      <Toggle ios="speaker.wave.3.fill" icon="volume-high" label={t('call.speaker')} active={speaker} onPress={onSpeaker} />
    </View>
  );
}

function Toggle({
  ios,
  icon,
  label,
  active,
  onPress,
}: {
  ios: SFSymbol;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <View style={styles.control}>
      <View style={styles.slot}>
        <PressableScale
          style={[callGlass.glass, styles.toggle, active && styles.toggleOn]}
          onPress={onPress}
          scaleTo={0.9}
          accessibilityRole="switch"
          accessibilityLabel={label}
          accessibilityState={{ checked: active }}
          aria-checked={active}>
          <SFIcon ios={ios} icon={icon} size={24} color={active ? ink.onPill : colors.onMedia} />
        </PressableScale>
      </View>
      <Txt style={styles.label}>{label}</Txt>
    </View>
  );
}

/** Glass on a call's blurred portrait: a see-through white fill with a bright rim. */
export const callGlass = StyleSheet.create({
  glass: {
    backgroundColor: colors.onMediaGlass,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.onMediaHairline,
  },
  // The live line, in a glass panel above the controls (iOS Live Captions).
  caption: {
    marginHorizontal: 20,
    marginBottom: 38,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: inkRadius.card,
    borderCurve: 'continuous',
    alignItems: 'center',
    gap: 4,
  },
  captionText: { ...inkFace('body'), color: colors.onMedia, textAlign: 'center' },
  // "2 min left", centred in the top row.
  warn: { height: 32, paddingHorizontal: 14, borderRadius: inkRadius.pill, flexDirection: 'row', alignItems: 'center', gap: 6 },
  warnText: { ...inkFace('subStrong'), color: colors.onMedia, fontVariant: ['tabular-nums'] },
  top: { height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginHorizontal: space.lg },
  title: { ...inkFace('title'), color: colors.onMedia, textAlign: 'center' },
  timer: { marginTop: 4, ...inkFace('body'), color: 'rgba(255,255,255,0.72)', fontVariant: ['tabular-nums'], textAlign: 'center' },
});

const styles = StyleSheet.create({
  controls: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingHorizontal: space.xl },
  hidden: { display: 'none' },
  control: { alignItems: 'center', gap: space.sm, width: 84 },
  // Every button sits in a slot as tall as the hang-up, so the labels line up.
  slot: { height: 76, justifyContent: 'center' },
  label: { ...inkFace('footnote'), color: 'rgba(255,255,255,0.8)' },
  toggle: { width: 64, height: 64, borderRadius: inkRadius.pill, alignItems: 'center', justifyContent: 'center' },
  toggleOn: { backgroundColor: colors.onMedia },
  hangUp: {
    width: 76,
    height: 76,
    borderRadius: inkRadius.pill,
    backgroundColor: systemColors.red,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hangUpGlyph: { transform: [{ rotate: '135deg' }] },
});
