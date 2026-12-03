import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import type { TFunction } from 'i18next';
import { StyleSheet, View } from 'react-native';

import { PressableScale, type ModuleKey } from '@/components/ui';
import type { WidgetAttention } from '@/lib/widget-stacks';
import { moduleColors, moduleGlass, moduleTints } from '@/theme';
import { inkRadius, inkWidget } from '@/theme/ink';
import type { WidgetKind } from '@/types';

import { WidgetFaceBody, WidgetFaceControls, type WidgetButton, type WidgetFace } from './widget-archetypes';

export type { WidgetButton, WidgetFace };

/** The Today tile a widget stands in for; Bond has none. */
export const WIDGET_MODULE: Record<WidgetKind, ModuleKey | null> = {
  calls: 'calls',
  diary: 'diary',
  date: 'date',
  sleep: 'sleep',
  gifts: 'gifts',
  store: 'store',
  photos: 'photo',
  radio: 'radio',
  board: 'board',
  contacts: 'contacts',
  bond: null,
};

const LABEL_KEY: Record<WidgetKind, string> = {
  calls: 'home.short.calls',
  diary: 'home.short.diary',
  date: 'home.short.dating',
  sleep: 'home.short.bedtime',
  gifts: 'home.short.gifts',
  store: 'home.short.store',
  photos: 'home.short.photo',
  radio: 'home.short.radio',
  board: 'home.short.board',
  contacts: 'home.short.contacts',
  bond: 'home.widget.bond',
};

/** A widget's name, as the gallery and VoiceOver say it. */
export const widgetLabel = (kind: WidgetKind, t: TFunction) => t(LABEL_KEY[kind]);

/** Near square, as an iOS small widget, so a plan's or a note's words fit whole (owner, 2026-11-05). */
export const WIDGET_HEIGHT = 172;

/** What one widget renders and reports to its Smart Stack. */
export interface WidgetModel {
  kind: WidgetKind;
  label: string;
  face: WidgetFace;
  onPress: () => void;
  /** How much it wants to be seen in its stack: `now` turns a smart stack to it, `dot` marks its page dot. */
  attention?: WidgetAttention;
  /** Continuous relevance score (0–100, Apple TimelineEntryRelevance model) for ranking within a stack. */
  score?: number;
  /** Which moment a `now` is about (this missed call, this plan, tonight's ring): a swipe away holds for it alone. */
  moment?: string;
}

/**
 * One Smart Widget card in Ink Night+ stained glass (or full-bleed photography for Photos).
 * Interactive controls render in `WidgetFaceControls` as siblings of the card's `PressableScale`
 * so buttons are never nested on Web, iOS, or Android.
 */
export function WidgetView({
  model,
  height = WIDGET_HEIGHT,
  preview,
  editing,
  onPress,
  onLongPress,
}: {
  model: WidgetModel;
  height?: number;
  preview?: boolean;
  editing?: boolean;
  /** Replaces the widget's own tap (edit mode: open the stack sheet for this slot). */
  onPress?: () => void;
  onLongPress?: () => void;
}) {
  const key = WIDGET_MODULE[model.kind] ?? 'bond';
  const tone = moduleColors[key];
  const onPhoto = model.face.kind === 'photo' && model.face.photo != null;
  const tint = moduleTints[key] ?? moduleTints.bond;
  const glass = !onPhoto && moduleGlass ? (moduleGlass[key] ?? moduleGlass.bond) : null;
  const inert = preview || editing || !!onPress;

  return (
    <View
      style={[
        styles.card,
        !onPhoto && { backgroundColor: glass ? 'transparent' : tint },
        glass && { borderWidth: StyleSheet.hairlineWidth, borderColor: glass.rim },
        { height },
      ]}>
      {glass ? (
        <>
          <LinearGradient colors={[glass.from, glass.to]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} pointerEvents="none" />
          <View style={styles.topSheen} pointerEvents="none" />
        </>
      ) : null}
      {onPhoto && model.face.kind === 'photo' ? (
        <>
          <LinearGradient colors={tone} start={{ x: 0, y: 0 }} end={{ x: 0.4, y: 1 }} style={StyleSheet.absoluteFill} />
          <Image source={model.face.photo} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top" transition={150} />
          <LinearGradient colors={inkWidget.photoScrim} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill} />
        </>
      ) : null}
      {preview ? (
        <View style={styles.fill}>
          <WidgetFaceBody face={model.face} />
        </View>
      ) : (
        <PressableScale
          scaleTo={0.985}
          accessibilityRole="button"
          accessibilityLabel={model.label}
          onPress={onPress ?? model.onPress}
          onLongPress={onLongPress}
          delayLongPress={350}
          style={styles.fill}>
          <WidgetFaceBody face={model.face} />
        </PressableScale>
      )}
      <WidgetFaceControls face={model.face} inert={inert} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: inkRadius.card, borderCurve: 'continuous', overflow: 'hidden' },
  topSheen: {
    position: 'absolute',
    top: 0,
    left: 16,
    right: 16,
    height: StyleSheet.hairlineWidth,
    backgroundColor: inkWidget.topSheen,
    zIndex: 1,
  },
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, padding: 13 },
});
