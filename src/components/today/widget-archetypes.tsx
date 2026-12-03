import type { Ionicons as IoniconsSet } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';
import type { SFSymbol } from 'sf-symbols-typescript';

import { InkText } from '@/components/ink';
import { CharacterAvatar, PressableScale, SFIcon, ShellIcon } from '@/components/ui';
import { colors, systemColors } from '@/theme';
import { ink as inkTokens, inkPeachGlass, inkRadius, inkType, inkWidget } from '@/theme/ink';
import type { Character } from '@/types';

export interface WidgetGlyph {
  ios: SFSymbol;
  icon: keyof typeof IoniconsSet.glyphMap;
}

export interface WidgetButton {
  glyph: WidgetGlyph;
  label: string;
  onPress: () => void;
  tone?: 'go' | 'peach' | 'photo';
}

export type WidgetFace =
  | {
      kind: 'clock';
      statusText: string;
      statusTone: 'violet' | 'muted';
      clock: string;
      unit?: string;
      dimmed?: boolean;
      days?: { label: string; on: boolean }[];
      nextRow?: { face?: Character; text: string };
      footerFace?: Character;
      footerText: string;
      toggle?: { value: boolean; label: string; onToggle: () => void };
      cornerButton?: WidgetButton;
    }
  | {
      kind: 'ticket';
      kickerText: string;
      kickerTone?: 'green' | 'peach' | 'plain';
      liveDot?: boolean;
      topFace?: Character;
      topButton?: WidgetButton;
      ticketColors: readonly [string, string];
      ticketIcon: WidgetGlyph;
      ticketTopLeft?: string;
      ticketTopRight?: string;
      ticketTitle: string;
      ticketChip?: string;
      footerFace?: Character;
      footerText: string;
    }
  | {
      kind: 'contact';
      person?: Character;
      missed?: boolean;
      title: string;
      subtitle: string;
      actions?: { glyph: WidgetGlyph; label: string; tone?: 'go'; onPress: () => void }[];
    }
  | {
      kind: 'wallet';
      brandTag: string;
      balance: string;
      subIcon?: WidgetGlyph;
      subText: string;
      subTone?: 'peach' | 'danger' | 'muted';
      historyLabel: string;
      onHistory: () => void;
      addLabel: string;
      onAdd: () => void;
    }
  | {
      kind: 'streak';
      title: string;
      heroReward?: string;
      heroShell?: boolean;
      daysTaken: number;
      todayIndex: number;
      todayDone: boolean;
      cta: { label: string; done?: boolean; onPress: () => void };
    }
  | {
      kind: 'media';
      badgeText: string;
      badgeTone: 'green' | 'peach' | 'plain';
      liveDot?: boolean;
      cover?: string | number;
      coverIcon?: { fill: string; glyph: WidgetGlyph };
      title: string;
      by: string;
      playing: boolean;
      progress: number;
      elapsedText: string;
      totalText: string;
      playLabel: string;
      onTogglePlay?: () => void;
      emptyAction?: { label: string; glyph: WidgetGlyph; onPress: () => void };
    }
  | {
      kind: 'quote';
      tone: 'diary' | 'board';
      kickerText: string;
      kickerPillTone?: 'peach' | 'cyan';
      kickerIcon: WidgetGlyph;
      figure?: string;
      unit?: string;
      quote?: string;
      footerFaces: Character[];
      footerText: string;
      topButton: WidgetButton;
    }
  | {
      kind: 'gauge';
      label: string;
      friend?: Character;
      figure: string;
      unit: string;
      progress: number;
      accentColor: string;
      hint: string;
      topButton?: WidgetButton;
    }
  | {
      kind: 'photo';
      photo?: string | number;
      pillText: string;
      topButton: WidgetButton;
    }
  | {
      kind: 'cluster';
      faces: Character[];
      figure: string;
      unit: string;
      chips: { glyph: WidgetGlyph; text: string }[];
      topButton: WidgetButton;
    };

const QUOTE_SIZES = [15, 14, 13, 12] as const;
const BTN = 30;
/** Trailing safe margin so middle content never touches Smart Stack page dots or alert dots. */
const DOT_SAFE = 12;

/** Renders the non-interactive visual body of any Smart Widget archetype (inside the card pressable). */
export function WidgetFaceBody({ face }: { face: WidgetFace }) {
  switch (face.kind) {
    case 'clock':
      return (
        <View style={styles.colBetween}>
          <View style={[styles.headRow, face.toggle && styles.reserveToggle]}>
            <StatusPill
              text={face.statusText}
              tone={face.statusTone === 'violet' ? 'violet' : 'muted'}
              icon={{ ios: 'alarm', icon: 'alarm-outline' }}
            />
          </View>

          <View style={[styles.clockCenter, styles.dotSafe]}>
            <View style={styles.figureRow}>
              <InkText
                variant="figureLarge"
                color={inkTokens.text}
                lines={1}
                style={[styles.clockNum, face.dimmed && styles.dimmed]}>
                {face.clock}
              </InkText>
              {face.unit ? (
                <InkText variant="caption" color={inkWidget.sub} lines={1} style={face.dimmed ? styles.dimmed : undefined}>
                  {face.unit}
                </InkText>
              ) : null}
            </View>
            {face.days ? (
              <View style={styles.weekRow}>
                {face.days.map((d, i) => (
                  <View key={i} style={[styles.weekDot, d.on && styles.weekDotOn]}>
                    <InkText
                      variant="tag"
                      color={d.on ? inkWidget.weekOnText : inkTokens.text3}
                      maxFontSizeMultiplier={1.15}
                      style={styles.weekText}>
                      {d.label}
                    </InkText>
                  </View>
                ))}
              </View>
            ) : face.nextRow ? (
              <View style={styles.whoRow}>
                {face.nextRow.face ? <CharacterAvatar character={face.nextRow.face} size={15} /> : null}
                <InkText variant="tag" color={inkWidget.sub} lines={1} style={styles.flexText}>
                  {face.nextRow.text}
                </InkText>
              </View>
            ) : null}
          </View>

          <View style={[styles.footRow, face.cornerButton && styles.reserveBtn]}>
            <View style={styles.whoRow}>
              {face.footerFace ? <CharacterAvatar character={face.footerFace} size={18} /> : null}
              <InkText variant="footnoteStrong" color={inkWidget.sub} lines={1} style={styles.flexText}>
                {face.footerText}
              </InkText>
            </View>
          </View>
        </View>
      );

    case 'ticket':
      return (
        <View style={styles.colBetween}>
          <View style={[styles.headRowTall, face.topButton && styles.reserveBtn]}>
            {face.kickerTone && face.kickerTone !== 'plain' ? (
              <StatusPill text={face.kickerText} tone={face.kickerTone} liveDot={face.liveDot} />
            ) : (
              <View style={styles.kickerRow}>
                <SFIcon ios="heart.fill" icon="heart" size={13} color={inkWidget.kicker} />
                <InkText variant="caption" color={inkWidget.kicker} lines={1} style={styles.flexText}>
                  {face.kickerText}
                </InkText>
              </View>
            )}
            {face.topFace && !face.topButton ? (
              <CharacterAvatar character={face.topFace} size={22} ring ringColor={colors.white} />
            ) : null}
          </View>

          <View style={[styles.ticketCard, styles.ticketSafe]}>
            <LinearGradient
              colors={face.ticketColors}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <View style={styles.ticketTop}>
              <View style={styles.ticketTopLeft}>
                <SFIcon ios={face.ticketIcon.ios} icon={face.ticketIcon.icon} size={13} color={colors.white} />
                {face.ticketTopLeft ? (
                  <InkText variant="tag" color={inkWidget.subOnPhoto} lines={1} style={styles.flexText}>
                    {face.ticketTopLeft}
                  </InkText>
                ) : null}
              </View>
              {face.ticketTopRight ? (
                <InkText variant="tag" color={inkWidget.subOnPhoto} lines={1} style={styles.tabular}>
                  {face.ticketTopRight}
                </InkText>
              ) : null}
            </View>
            <InkText variant="subStrong" color={colors.white} lines={2} style={styles.ticketTitle}>
              {face.ticketTitle}
            </InkText>
            {face.ticketChip ? (
              <View style={styles.ticketChip}>
                <InkText variant="tag" color={colors.white} lines={1} maxFontSizeMultiplier={1.2}>
                  {face.ticketChip}
                </InkText>
              </View>
            ) : null}
          </View>

          <View style={styles.whoRow}>
            {face.footerFace ? <CharacterAvatar character={face.footerFace} size={18} /> : null}
            <InkText variant="footnoteStrong" color={inkWidget.sub} lines={1} style={styles.flexText}>
              {face.footerText}
            </InkText>
          </View>
        </View>
      );

    case 'contact':
      return (
        <View style={[styles.contactCol, face.actions?.length ? styles.reserveBottomDock : undefined]}>
          {face.person ? (
            <View>
              <CharacterAvatar character={face.person} size={46} ring ringColor={colors.white} />
              <View style={[styles.callDot, face.missed && styles.missedDot]}>
                <SFIcon ios="phone.fill" icon="call" size={10} color={colors.white} />
              </View>
            </View>
          ) : (
            <SFIcon ios="phone.fill" icon="call" size={28} color={inkTokens.text} />
          )}
          <InkText variant="bodyStrong" color={inkTokens.text} lines={1} style={styles.contactName}>
            {face.title}
          </InkText>
          <InkText
            variant="footnoteStrong"
            color={face.missed ? inkWidget.callMissedSub : inkWidget.sub}
            lines={1}
            style={styles.tabular}>
            {face.subtitle}
          </InkText>
        </View>
      );

    case 'wallet':
      return (
        <View style={[styles.colBetween, styles.reserveBottomDock]}>
          <View style={[styles.miniWallet, styles.ticketSafe]}>
            <LinearGradient
              colors={inkWidget.walletGrad}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <View style={styles.walletTop}>
              <InkText variant="tag" color={inkWidget.subOnPhoto} lines={1} style={styles.walletBrand}>
                {face.brandTag}
              </InkText>
              <ShellIcon size={16} />
            </View>
            <InkText variant="figure" color={inkWidget.walletBal} lines={1} style={styles.tabular}>
              {face.balance}
            </InkText>
            <View style={styles.walletSubRow}>
              {face.subIcon ? (
                <SFIcon
                  ios={face.subIcon.ios}
                  icon={face.subIcon.icon}
                  size={11}
                  color={
                    face.subTone === 'danger'
                      ? inkWidget.callMissedSub
                      : face.subTone === 'peach'
                        ? inkTokens.accent
                        : inkWidget.sub
                  }
                />
              ) : null}
              <InkText
                variant="tag"
                color={
                  face.subTone === 'danger'
                    ? inkWidget.callMissedSub
                    : face.subTone === 'peach'
                      ? inkTokens.accent
                      : inkWidget.sub
                }
                lines={1}
                style={[styles.tabular, styles.flexText]}>
                {face.subText}
              </InkText>
            </View>
          </View>
        </View>
      );

    case 'streak':
      return (
        <View style={[styles.colBetween, styles.reserveBottomDock]}>
          <View style={styles.headRow}>
            <View style={styles.kickerRow}>
              <SFIcon ios="gift" icon="gift-outline" size={14} color={inkWidget.kicker} />
              <InkText variant="caption" color={inkWidget.kicker} lines={1} style={styles.flexText}>
                {face.title}
              </InkText>
            </View>
          </View>

          <View style={[styles.streakMid, styles.dotSafe]}>
            {face.heroReward ? (
              <View style={styles.rewardHero}>
                <InkText variant="figure" color={inkTokens.text} lines={1} style={styles.tabular}>
                  {face.heroReward}
                </InkText>
                {face.heroShell !== false ? <ShellIcon size={20} /> : null}
              </View>
            ) : null}
            <View style={styles.streakRow}>
              {Array.from({ length: 7 }, (_, i) => {
                const done = i < face.daysTaken || (i === face.todayIndex && face.todayDone);
                const isToday = i === face.todayIndex && !done;
                return (
                  <View key={i} style={[styles.streakCap, done && styles.streakDone, isToday && styles.streakToday]}>
                    {done ? (
                      <SFIcon ios="checkmark" icon="checkmark" size={10} color={inkWidget.pillGreenText} weight="bold" />
                    ) : (
                      <InkText
                        variant="tag"
                        color={isToday ? inkPeachGlass.textBright : inkTokens.text3}
                        maxFontSizeMultiplier={1.15}
                        style={styles.weekText}>
                        {i + 1}
                      </InkText>
                    )}
                  </View>
                );
              })}
            </View>
          </View>
        </View>
      );

    case 'media':
      return (
        <View style={[styles.colBetween, styles.reserveBottomDock]}>
          <View style={styles.headRow}>
            {face.badgeTone === 'plain' ? (
              <View style={styles.kickerRow}>
                <SFIcon ios="mic.fill" icon="mic-outline" size={14} color={inkWidget.kicker} />
                <InkText variant="caption" color={inkWidget.kicker} lines={1} style={styles.flexText}>
                  {face.badgeText}
                </InkText>
              </View>
            ) : (
              <StatusPill text={face.badgeText} tone={face.badgeTone} liveDot={face.liveDot} />
            )}
          </View>

          <View style={[styles.mediaMid, styles.dotSafe]}>
            {face.cover ? (
              <Image source={face.cover} style={styles.mediaCover} contentFit="cover" transition={120} />
            ) : face.coverIcon ? (
              <View style={[styles.mediaCover, styles.mediaIconTile, { backgroundColor: face.coverIcon.fill }]}>
                <SFIcon ios={face.coverIcon.glyph.ios} icon={face.coverIcon.glyph.icon} size={22} color={colors.white} />
              </View>
            ) : null}
            <View style={styles.flexText}>
              <InkText variant="subStrong" color={inkTokens.text} lines={2} style={styles.mediaTitle}>
                {face.title}
              </InkText>
              {face.by ? (
                <InkText variant="tag" color={inkWidget.sub} lines={1} style={styles.mediaBy}>
                  {face.by}
                </InkText>
              ) : null}
            </View>
          </View>
        </View>
      );

    case 'quote':
      return (
        <View style={styles.colBetween}>
          <View style={[styles.headRowTall, styles.reserveBtn]}>
            {face.kickerPillTone ? (
              <StatusPill text={face.kickerText} tone={face.kickerPillTone} icon={face.kickerIcon} />
            ) : (
              <View style={styles.kickerRow}>
                <SFIcon ios={face.kickerIcon.ios} icon={face.kickerIcon.icon} size={14} color={inkWidget.kicker} />
                <InkText variant="caption" color={inkWidget.kicker} lines={1} style={styles.flexText}>
                  {face.kickerText}
                </InkText>
              </View>
            )}
          </View>

          <View style={[styles.quoteMid, styles.dotSafe]}>
            {face.figure ? (
              <View style={styles.figureRow}>
                <InkText variant="figureLarge" color={inkTokens.text} lines={1} style={styles.serifNum}>
                  {face.figure}
                </InkText>
                {face.unit ? (
                  <InkText variant="subStrong" color={inkWidget.sub} lines={1} style={styles.flexText}>
                    {face.unit}
                  </InkText>
                ) : null}
              </View>
            ) : face.quote ? (
              <FitText
                key={face.quote}
                text={face.quote}
                lines={3}
                sizes={QUOTE_SIZES}
                style={face.tone === 'diary' ? inkType.quote : inkType.subStrong}
                color={inkTokens.text}
              />
            ) : null}
          </View>

          <View style={styles.whoRow}>
            {face.footerFaces.length > 0 ? (
              <View style={styles.clusterRow}>
                {face.footerFaces.slice(0, 2).map((c, i) => (
                  <CharacterAvatar key={c.id} character={c} size={18} style={i > 0 && styles.overlapSm} />
                ))}
              </View>
            ) : null}
            <InkText variant="footnoteStrong" color={inkWidget.sub} lines={1} style={styles.flexText}>
              {face.footerText}
            </InkText>
          </View>
        </View>
      );

    case 'gauge':
      return (
        <View style={styles.colBetween}>
          <View style={[styles.headRowTall, face.topButton && styles.reserveBtn]}>
            <View style={styles.kickerRow}>
              <SFIcon ios="trophy" icon="trophy-outline" size={14} color={inkWidget.kicker} />
              <InkText variant="caption" color={inkWidget.kicker} lines={1} style={styles.flexText}>
                {face.label}
              </InkText>
            </View>
            {face.friend ? (
              <CharacterAvatar character={face.friend} size={22} ring ringColor={colors.white} />
            ) : null}
          </View>

          <View style={styles.dotSafe}>
            <View style={styles.figureRow}>
              <InkText variant="figureLarge" color={inkTokens.text} lines={1}>
                {face.figure}
              </InkText>
              <InkText variant="subStrong" color={inkWidget.sub} lines={1}>
                {face.unit}
              </InkText>
            </View>
            <View style={styles.chunkyTrack}>
              <View
                style={[
                  styles.chunkyFill,
                  {
                    width: `${Math.round(Math.max(0.08, Math.min(1, face.progress)) * 100)}%`,
                    backgroundColor: face.accentColor,
                  },
                ]}
              />
            </View>
            <InkText variant="footnoteStrong" color={inkWidget.sub} lines={1} style={styles.tabular}>
              {face.hint}
            </InkText>
          </View>
        </View>
      );

    case 'photo':
      return (
        <View style={styles.photoBody}>
          <View style={styles.photoPill}>
            <SFIcon ios="sparkles" icon="sparkles" size={12} color={inkTokens.accent} />
            <InkText variant="footnoteStrong" color={colors.white} lines={1} style={styles.flexText}>
              {face.pillText}
            </InkText>
          </View>
        </View>
      );

    case 'cluster':
      return (
        <View style={styles.colBetween}>
          <View style={[styles.headRowTall, styles.reserveBtn]}>
            {face.faces.length > 0 ? (
              <View style={styles.clusterRow}>
                {face.faces.slice(0, 3).map((c, i) => (
                  <CharacterAvatar key={c.id} character={c} size={26} ring ringColor={colors.white} style={i > 0 && styles.overlapMd} />
                ))}
              </View>
            ) : (
              <SFIcon ios="person.2" icon="people-outline" size={20} color={inkTokens.text} />
            )}
          </View>

          <View style={[styles.figureRow, styles.dotSafe]}>
            <InkText variant="figureLarge" color={inkTokens.text} lines={1}>
              {face.figure}
            </InkText>
            <InkText variant="subStrong" color={inkWidget.sub} lines={1}>
              {face.unit}
            </InkText>
          </View>

          <View style={styles.chipRow}>
            {face.chips.map((ch, i) => (
              <View key={i} style={styles.statChip}>
                <SFIcon ios={ch.glyph.ios} icon={ch.glyph.icon} size={11} color={inkTokens.accent} />
                <InkText variant="tag" color={inkTokens.text} lines={1} maxFontSizeMultiplier={1.15} style={styles.tabular}>
                  {ch.text}
                </InkText>
              </View>
            ))}
          </View>
        </View>
      );
  }
}

/**
 * Renders ONLY the interactive inline controls as siblings of the card's pressable (never nested
 * buttons, so iOS, Android, and Web all route touches cleanly).
 */
export function WidgetFaceControls({ face, inert }: { face: WidgetFace; inert: boolean }) {
  const mode = inert ? 'none' : 'box-none';

  switch (face.kind) {
    case 'clock':
      return (
        <>
          {face.toggle ? (
            <View style={styles.topRight} pointerEvents={mode}>
              <PressableScale
                scaleTo={0.9}
                hitSlop={8}
                accessibilityRole="switch"
                accessibilityState={{ checked: face.toggle.value }}
                accessibilityLabel={face.toggle.label}
                onPress={face.toggle.onToggle}
                style={[styles.togglePill, face.toggle.value && styles.togglePillOn]}>
                <View style={styles.toggleKnob} />
              </PressableScale>
            </View>
          ) : null}
          {face.cornerButton ? (
            <View style={styles.bottomRight} pointerEvents={mode}>
              <RoundControl button={face.cornerButton} />
            </View>
          ) : null}
        </>
      );

    case 'ticket':
      return face.topButton ? (
        <View style={styles.topRight} pointerEvents={mode}>
          <RoundControl button={face.topButton} />
        </View>
      ) : null;

    case 'contact':
      return face.actions?.length ? (
        <View style={styles.bottomDock} pointerEvents={mode}>
          <View style={styles.dualRow}>
            {face.actions.map((a) => (
              <PressableScale
                key={a.label}
                scaleTo={0.9}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={a.label}
                onPress={a.onPress}
                style={[styles.actPill, a.tone === 'go' && styles.actPillGo]}>
                <SFIcon ios={a.glyph.ios} icon={a.glyph.icon} size={17} color={a.tone === 'go' ? inkWidget.callGoInk : colors.white} />
              </PressableScale>
            ))}
          </View>
        </View>
      ) : null;

    case 'wallet':
      return (
        <View style={styles.bottomDock} pointerEvents={mode}>
          <View style={styles.walletDock}>
            <PressableScale
              scaleTo={0.92}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={face.historyLabel}
              onPress={face.onHistory}
              style={styles.historyPill}>
              <SFIcon ios="clock.arrow.circlepath" icon="time-outline" size={16} color={inkTokens.text} />
            </PressableScale>
            <PressableScale
              scaleTo={0.92}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={face.addLabel}
              onPress={face.onAdd}
              style={styles.topUpPill}>
              <SFIcon ios="plus" icon="add" size={18} color={inkPeachGlass.ctaText} weight="semibold" />
            </PressableScale>
          </View>
        </View>
      );

    case 'streak':
      return (
        <View style={styles.bottomDock} pointerEvents={mode}>
          <PressableScale
            scaleTo={0.94}
            accessibilityRole="button"
            accessibilityLabel={face.cta.label}
            onPress={face.cta.onPress}
            style={[styles.ctaPill, face.cta.done && styles.ctaPillDone]}>
            {!face.cta.done ? <SFIcon ios="sparkles" icon="sparkles" size={12} color={inkPeachGlass.ctaText} /> : null}
            <InkText
              variant="caption"
              color={face.cta.done ? inkWidget.pillGreenText : inkPeachGlass.ctaText}
              lines={1}
              maxFontSizeMultiplier={1.2}>
              {face.cta.label}
            </InkText>
          </PressableScale>
        </View>
      );

    case 'media':
      return (
        <View style={styles.bottomDock} pointerEvents={mode}>
          {face.onTogglePlay ? (
            <View style={styles.playerDock}>
              <PressableScale
                scaleTo={0.88}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={face.playLabel}
                onPress={face.onTogglePlay}
                style={styles.playCircle}>
                <SFIcon
                  ios={face.playing ? 'pause.fill' : 'play.fill'}
                  icon={face.playing ? 'pause' : 'play'}
                  size={13}
                  color={inkWidget.playerPlayInk}
                />
              </PressableScale>
              <View style={styles.scrubCol}>
                <View style={styles.scrubTrack}>
                  <View
                    style={[
                      styles.scrubFill,
                      { width: `${Math.round(Math.max(0, Math.min(1, face.progress)) * 100)}%` },
                    ]}
                  />
                </View>
                <View style={styles.scrubTimes}>
                  <InkText variant="tag" color={inkWidget.sub} maxFontSizeMultiplier={1.1} style={styles.timeMini}>
                    {face.elapsedText}
                  </InkText>
                  <InkText variant="tag" color={inkWidget.sub} maxFontSizeMultiplier={1.1} style={styles.timeMini}>
                    {face.totalText}
                  </InkText>
                </View>
              </View>
            </View>
          ) : face.emptyAction ? (
            <PressableScale
              scaleTo={0.94}
              accessibilityRole="button"
              accessibilityLabel={face.emptyAction.label}
              onPress={face.emptyAction.onPress}
              style={styles.ghostPill}>
              <SFIcon ios={face.emptyAction.glyph.ios} icon={face.emptyAction.glyph.icon} size={14} color={colors.white} />
            </PressableScale>
          ) : null}
        </View>
      );

    case 'quote':
    case 'photo':
    case 'cluster':
      return (
        <View style={styles.topRight} pointerEvents={mode}>
          <RoundControl button={face.topButton} />
        </View>
      );

    case 'gauge':
      return face.topButton ? (
        <View style={styles.topRight} pointerEvents={mode}>
          <RoundControl button={face.topButton} />
        </View>
      ) : null;
  }
}

function StatusPill({
  text,
  tone,
  icon,
  liveDot,
}: {
  text: string;
  tone: 'violet' | 'cyan' | 'peach' | 'green' | 'muted';
  icon?: WidgetGlyph;
  liveDot?: boolean;
}) {
  const pillStyle =
    tone === 'violet'
      ? styles.pillViolet
      : tone === 'cyan'
        ? styles.pillCyan
        : tone === 'peach'
          ? styles.pillPeach
          : tone === 'green'
            ? styles.pillGreen
            : styles.pillMuted;
  const textColor =
    tone === 'violet'
      ? inkWidget.pillVioletText
      : tone === 'cyan'
        ? inkWidget.pillCyanText
        : tone === 'peach'
          ? inkTokens.accent
          : tone === 'green'
            ? inkWidget.pillGreenText
            : inkWidget.sub;
  return (
    <View style={[styles.statusPill, pillStyle]}>
      {liveDot ? <View style={styles.liveDot} /> : null}
      {icon ? <SFIcon ios={icon.ios} icon={icon.icon} size={11} color={textColor} /> : null}
      <InkText variant="tag" color={textColor} lines={1} maxFontSizeMultiplier={1.2} style={styles.tabular}>
        {text}
      </InkText>
    </View>
  );
}

function RoundControl({ button }: { button: WidgetButton }) {
  const glyphColor =
    button.tone === 'peach'
      ? inkPeachGlass.ctaText
      : button.tone === 'go'
        ? colors.white
        : inkTokens.text;
  return (
    <PressableScale
      scaleTo={0.88}
      hitSlop={7}
      accessibilityRole="button"
      accessibilityLabel={button.label}
      onPress={button.onPress}
      style={[
        styles.roundBtn,
        button.tone === 'peach' && styles.roundBtnPeach,
        button.tone === 'go' && styles.roundBtnGo,
        button.tone === 'photo' && styles.roundBtnPhoto,
      ]}>
      <SFIcon ios={button.glyph.ios} icon={button.glyph.icon} size={15} color={glyphColor} weight="medium" />
    </PressableScale>
  );
}

/** Steps font size down cleanly to fit within `lines` without Android `adjustsFontSizeToFit` shrinking bugs. */
function FitText({
  text,
  lines,
  sizes,
  style,
  color,
}: {
  text: string;
  lines: number;
  sizes: readonly number[];
  style: StyleProp<TextStyle>;
  color: string;
}) {
  const [step, setStep] = useState(0);
  const last = sizes.length - 1;
  const size = sizes[Math.min(step, last)];
  const fit = { fontSize: size, lineHeight: Math.round(size * 1.26) };
  return (
    <View>
      <InkText style={[style, fit]} color={color} lines={lines}>
        {text}
      </InkText>
      {step < last ? (
        <InkText
          style={[style, fit, styles.twin]}
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          onTextLayout={(e) => {
            if (e.nativeEvent.lines.length > lines) setStep((s) => (s === step ? Math.min(s + 1, last) : s));
          }}>
          {text}
        </InkText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  colBetween: { flex: 1, justifyContent: 'space-between' },
  headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  headRowTall: { minHeight: BTN, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  reserveBtn: { paddingRight: BTN + 6 },
  reserveToggle: { paddingRight: 44 },
  reserveBottomDock: { paddingBottom: 38 },
  dotSafe: { paddingRight: DOT_SAFE },
  ticketSafe: { marginRight: 6 },
  kickerRow: { flexDirection: 'row', alignItems: 'center', gap: 5, flex: 1, minWidth: 0 },
  whoRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, minWidth: 0 },
  footRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  flexText: { flexShrink: 1, minWidth: 0 },
  tabular: { fontVariant: ['tabular-nums'] },
  figureRow: { flexDirection: 'row', alignItems: 'baseline', gap: 5 },
  dimmed: { opacity: 0.42 },

  // Status pills
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: inkRadius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    flexShrink: 1,
  },
  pillMuted: { backgroundColor: inkWidget.pillBg, borderColor: inkWidget.pillRim },
  pillViolet: { backgroundColor: inkWidget.pillVioletBg, borderColor: inkWidget.pillVioletRim },
  pillCyan: { backgroundColor: inkWidget.pillCyanBg, borderColor: inkWidget.pillCyanRim },
  pillPeach: { backgroundColor: inkWidget.pillPeachBg, borderColor: inkWidget.pillPeachRim },
  pillGreen: { backgroundColor: inkWidget.pillGreenBg, borderColor: inkWidget.pillGreenRim },
  liveDot: { width: 6, height: 6, borderRadius: inkRadius.pill, backgroundColor: systemColors.green },

  // Clock archetype (Sleep)
  clockCenter: { gap: 5 },
  clockNum: { fontSize: 36, lineHeight: 40, letterSpacing: -1.1 },
  weekRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  weekDot: {
    width: 16,
    height: 16,
    borderRadius: inkRadius.pill,
    backgroundColor: inkWidget.weekOffBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekDotOn: { backgroundColor: inkWidget.weekOnBg },
  weekText: { fontSize: 9.5, lineHeight: 11, fontWeight: '700' },
  togglePill: {
    width: 40,
    height: 24,
    borderRadius: inkRadius.pill,
    backgroundColor: inkWidget.toggleOffBg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: inkWidget.pillRim,
    padding: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  togglePillOn: { backgroundColor: inkWidget.toggleOnBg, justifyContent: 'flex-end' },
  toggleKnob: { width: 18, height: 18, borderRadius: 9, backgroundColor: colors.white },

  // Ticket archetype (Date / Plans)
  ticketCard: {
    borderRadius: 16,
    borderCurve: 'continuous',
    paddingHorizontal: 10,
    paddingVertical: 8,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: inkWidget.ticketRim,
    gap: 3,
  },
  ticketTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 },
  ticketTopLeft: { flexDirection: 'row', alignItems: 'center', gap: 4, flex: 1, minWidth: 0 },
  ticketTitle: { lineHeight: 18 },
  ticketChip: {
    alignSelf: 'flex-start',
    marginTop: 2,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: inkRadius.pill,
    backgroundColor: inkWidget.ticketChipBg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: inkWidget.ticketRim,
  },

  // Contact archetype (Calls) — pure iconic Apple glass pills
  contactCol: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  contactName: { marginTop: 3 },
  callDot: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 18,
    height: 18,
    borderRadius: inkRadius.pill,
    borderWidth: 2,
    borderColor: colors.white,
    backgroundColor: systemColors.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  missedDot: { backgroundColor: systemColors.red },
  dualRow: { flexDirection: 'row', gap: 8 },
  actPill: {
    flex: 1,
    height: 34,
    borderRadius: inkRadius.pill,
    borderCurve: 'continuous',
    backgroundColor: inkWidget.buttonBg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: inkWidget.buttonRim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actPillGo: { backgroundColor: systemColors.green, borderColor: inkWidget.buttonOnPhotoRim },

  // Wallet archetype (Store) — mini embossed card + iconic dual dock
  miniWallet: {
    flex: 1,
    justifyContent: 'space-between',
    borderRadius: 16,
    borderCurve: 'continuous',
    paddingHorizontal: 11,
    paddingVertical: 10,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: inkWidget.walletRim,
  },
  walletTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  walletBrand: { letterSpacing: 0.6, fontWeight: '700' },
  walletSubRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  walletDock: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  historyPill: {
    flex: 1,
    height: 32,
    borderRadius: inkRadius.pill,
    borderCurve: 'continuous',
    backgroundColor: inkWidget.buttonBg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: inkWidget.buttonRim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topUpPill: {
    flex: 1,
    height: 32,
    borderRadius: inkRadius.pill,
    borderCurve: 'continuous',
    backgroundColor: inkPeachGlass.ctaSolid,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: inkPeachGlass.ctaRim,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Streak archetype (Gifts) — hero reward + 7-day capsules cleanly balanced
  streakMid: { gap: 8 },
  rewardHero: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  streakRow: { flexDirection: 'row', gap: 3 },
  streakCap: {
    flex: 1,
    height: 22,
    borderRadius: 7,
    borderCurve: 'continuous',
    backgroundColor: inkWidget.streakBg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: inkWidget.pillRim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  streakDone: { backgroundColor: inkWidget.streakDoneBg, borderColor: inkWidget.streakDoneRim },
  streakToday: { backgroundColor: inkWidget.streakTodayBg, borderColor: inkTokens.accent },
  ctaPill: {
    height: 32,
    borderRadius: inkRadius.pill,
    borderCurve: 'continuous',
    backgroundColor: inkPeachGlass.ctaSolid,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: inkPeachGlass.ctaRim,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 10,
  },
  ctaPillDone: { backgroundColor: inkWidget.streakDoneBg, borderColor: inkWidget.streakDoneRim },

  // Media archetype (Radio)
  mediaMid: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  mediaCover: {
    width: 46,
    height: 46,
    borderRadius: 12,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: inkWidget.ticketRim,
  },
  mediaIconTile: { alignItems: 'center', justifyContent: 'center' },
  mediaTitle: { fontSize: 13.5, lineHeight: 17 },
  mediaBy: { marginTop: 2 },
  playerDock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: inkWidget.playerDockBg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: inkWidget.pillRim,
    borderRadius: inkRadius.pill,
    paddingLeft: 4,
    paddingRight: 10,
    paddingVertical: 4,
  },
  playCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrubCol: { flex: 1, gap: 3 },
  scrubTrack: { height: 4, borderRadius: inkRadius.pill, backgroundColor: inkWidget.playerTrackBg, overflow: 'hidden' },
  scrubFill: { height: 4, borderRadius: inkRadius.pill, backgroundColor: inkWidget.radioBar },
  scrubTimes: { flexDirection: 'row', justifyContent: 'space-between' },
  timeMini: { fontSize: 9.5, lineHeight: 11, fontVariant: ['tabular-nums'] },
  ghostPill: {
    height: 32,
    borderRadius: inkRadius.pill,
    borderCurve: 'continuous',
    backgroundColor: inkWidget.buttonBg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: inkWidget.buttonRim,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Quote (Diary / Board)
  quoteMid: { flex: 1, justifyContent: 'center', paddingVertical: 4 },
  serifNum: { fontFamily: inkType.display.fontFamily },
  twin: { position: 'absolute', top: 0, left: 0, right: 0, opacity: 0 },

  // Gauge (Bond)
  chunkyTrack: {
    height: 11,
    borderRadius: inkRadius.pill,
    backgroundColor: inkWidget.trackBg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: inkWidget.pillRim,
    padding: 2,
    marginTop: 7,
    marginBottom: 6,
    overflow: 'hidden',
  },
  chunkyFill: { height: '100%', borderRadius: inkRadius.pill },

  // Photo
  photoBody: { flex: 1, justifyContent: 'flex-end' },
  photoPill: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: inkRadius.pill,
    backgroundColor: inkWidget.photoPillBg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: inkWidget.photoPillRim,
  },

  // Cluster (Contacts)
  clusterRow: { flexDirection: 'row', alignItems: 'center' },
  overlapSm: { marginLeft: -6 },
  overlapMd: { marginLeft: -8 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  statChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: inkRadius.pill,
    backgroundColor: inkWidget.pillBg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: inkWidget.pillRim,
  },

  // Overlay positioning (sibling to card pressable)
  topRight: { position: 'absolute', top: 12, right: 12 },
  bottomRight: { position: 'absolute', bottom: 12, right: 12 },
  bottomDock: { position: 'absolute', left: 12, right: 12, bottom: 12 },
  roundBtn: {
    width: BTN,
    height: BTN,
    borderRadius: inkRadius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: inkWidget.buttonBg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: inkWidget.buttonRim,
  },
  roundBtnPeach: { backgroundColor: inkPeachGlass.ctaSolid, borderColor: inkPeachGlass.ctaRim },
  roundBtnGo: { backgroundColor: systemColors.green, borderColor: inkWidget.buttonOnPhotoRim },
  roundBtnPhoto: { backgroundColor: inkWidget.buttonOnPhotoBg, borderColor: inkWidget.buttonOnPhotoRim },
});
