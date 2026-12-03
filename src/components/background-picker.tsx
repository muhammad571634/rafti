import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Picture } from '@/components/chat/chat-ground';
import { InkNavBar, InkSegmented, InkText } from '@/components/ink';
import { glassStyle, PressableScale, Screen, SFIcon, Txt, useScrolledPast } from '@/components/ui';
import { haptic } from '@/lib/haptics';
import { backgroundsById, chatArtBackgrounds, chatArtBackgroundsById, chatBackgrounds, CREAM_BG, PORTRAIT_BG } from '@/mock';
import { colors as phoneColors, gradients, gradientStops, night, space } from '@/theme';
import { ink, inkFace, inkGutter, inkPeachGlass, inkRadius } from '@/theme/ink';

// Always dark: it dresses a chat, and every chat is dark.
const { colors } = night;

type BackgroundCollection = 'classic' | 'art';
type BackgroundOption = (typeof chatBackgrounds)[number] | (typeof chatArtBackgrounds)[number];

const COLUMNS = 3;
const GAP = 10;

/**
 * Chat wallpaper picker in Apple HIG Ink Night+: sticky scroll-edge nav bar, editorial display
 * title, live chat-bubble preview card, dedicated character portrait row, InkSegmented Classic/Art
 * switch, and 3-column continuous-corner wallpaper tiles with native SF Symbol checkmarks.
 */
export function BackgroundPicker({
  savedId,
  onPick,
  portrait,
  name = '',
}: {
  savedId?: string;
  onPick: (backgroundId: string) => void;
  portrait?: Picture;
  /** Theirs, under the portrait row's title. */
  name?: string;
}) {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const { scrolled, onScroll } = useScrolledPast(44);

  const fallback = CREAM_BG;
  const known = (id: string) => (id === PORTRAIT_BG ? !!portrait : !!(backgroundsById[id] || chatArtBackgroundsById[id]));
  const savedBackgroundId = savedId ?? fallback;
  const backgroundId = known(savedBackgroundId) ? savedBackgroundId : fallback;
  const onPortrait = backgroundId === PORTRAIT_BG ? portrait : undefined;
  const [collection, setCollection] = useState<BackgroundCollection>(() =>
    chatArtBackgroundsById[backgroundId] ? 'art' : 'classic',
  );
  const tileWidth = (width - inkGutter * 2 - GAP * (COLUMNS - 1)) / COLUMNS;
  const previewHeight = Math.min(200, Math.max(156, width * 0.45));
  const selectedArt = chatArtBackgroundsById[backgroundId];
  const selectedClassic = backgroundsById[backgroundId] ?? backgroundsById[CREAM_BG];
  const data: BackgroundOption[] = collection === 'art' ? [...chatArtBackgrounds] : chatBackgrounds;
  const tabs: { value: BackgroundCollection; label: string }[] = [
    { value: 'classic', label: t('background.collections.classic') },
    { value: 'art', label: t('background.collections.art') },
  ];

  const pick = (id: string) => {
    haptic.selection();
    onPick(id);
  };

  return (
    <Screen night background={ink.ground}>
      <InkNavBar title={t('background.title')} scrolled={scrolled} />
      <FlatList
        key={collection}
        data={data}
        numColumns={COLUMNS}
        keyExtractor={(background) => background.id}
        onScroll={onScroll}
        scrollEventThrottle={16}
        columnWrapperStyle={styles.row}
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + space.huge }]}
        showsVerticalScrollIndicator={false}
        initialNumToRender={COLUMNS * 3}
        // The title, preview and Classic / Art switch scroll away with the tiles.
        ListHeaderComponent={
          <View style={styles.head}>
            <InkText variant="display" accessibilityRole="header" style={styles.screenTitle}>
              {t('background.title')}
            </InkText>

            <View style={[styles.preview, { height: previewHeight }]} accessibilityLabel={t('background.preview')}>
              {onPortrait ? (
                <>
                  <Image source={onPortrait.source} contentFit="cover" contentPosition={onPortrait.position} style={StyleSheet.absoluteFill} />
                  <LinearGradient colors={gradients.pictureScrim} locations={gradientStops.pictureScrim} style={StyleSheet.absoluteFill} />
                </>
              ) : selectedArt ? (
                <>
                  <Image source={selectedArt.image} contentFit="cover" style={StyleSheet.absoluteFill} />
                  {/* As the chat draws a picture: shaded, dark glass bubbles and field (`chat-ground.tsx`). */}
                  <LinearGradient colors={gradients.pictureScrim} locations={gradientStops.pictureScrim} style={StyleSheet.absoluteFill} />
                </>
              ) : (
                <LinearGradient colors={selectedClassic.colors} style={StyleSheet.absoluteFill} />
              )}
              <View pointerEvents="none" style={[styles.previewBubble, styles.previewTheirs, styles.previewTheirsOnPicture]} />
              <View pointerEvents="none" style={[styles.previewBubble, styles.previewMine]} />
              <View pointerEvents="none" style={[glassStyle, styles.previewField, styles.previewFieldOnPicture]} />
            </View>

            {portrait ? (
              // Their own picture, the default: a row of its own, not a wallpaper tile.
              <PressableScale
                scaleTo={0.98}
                onPress={() => pick(PORTRAIT_BG)}
                accessibilityRole="button"
                accessibilityLabel={[t('background.portrait'), name].filter(Boolean).join(', ')}
                accessibilityState={{ selected: !!onPortrait }}
                style={[styles.portraitRow, onPortrait && styles.portraitRowOn]}>
                <Image source={portrait.source} contentFit="cover" contentPosition={portrait.position} style={styles.portraitThumb} />
                <View style={styles.portraitCopy}>
                  <Txt style={styles.portraitTitle} lines={2}>
                    {t('background.portrait')}
                  </Txt>
                  {name ? (
                    <Txt style={styles.portraitName} lines={1}>
                      {name}
                    </Txt>
                  ) : null}
                </View>
                {onPortrait ? (
                  <View style={styles.portraitCheck}>
                    <SFIcon icon="checkmark" weight="bold" size={14} color={inkPeachGlass.ctaText} />
                  </View>
                ) : null}
              </PressableScale>
            ) : null}

            <View style={styles.segment}>
              <InkSegmented
                options={tabs}
                value={collection}
                onChange={(next) => {
                  if (next !== collection) haptic.selection();
                  setCollection(next);
                }}
              />
            </View>
          </View>
        }
        renderItem={({ item }) => {
          const art = 'image' in item;
          const selected = backgroundId === item.id;
          const label = art ? t(`background.artItems.${item.nameKey}`) : t(`background.${item.nameKey}`);

          return (
            <PressableScale
              style={{ width: tileWidth }}
              scaleTo={0.97}
              accessibilityRole="button"
              accessibilityLabel={label}
              accessibilityState={{ selected }}
              onPress={() => pick(item.id)}>
              <View style={[styles.tile, { height: tileWidth * 1.4 }]}>
                {art ? (
                  <Image source={item.image} contentFit="cover" style={StyleSheet.absoluteFill} />
                ) : (
                  <LinearGradient colors={item.colors} style={StyleSheet.absoluteFill} />
                )}
                <View pointerEvents="none" style={[styles.tileBorder, selected && styles.tileBorderSelected]} />
                {selected ? (
                  <View style={styles.check}>
                    <SFIcon icon="checkmark" weight="bold" size={14} color={inkPeachGlass.ctaText} />
                  </View>
                ) : null}
              </View>
              <Txt style={[styles.tileName, selected && styles.tileNameOn]} center lines={2}>
                {label}
              </Txt>
            </PressableScale>
          );
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenTitle: { marginTop: 4, marginHorizontal: inkGutter },
  preview: {
    marginTop: space.md,
    marginHorizontal: inkGutter,
    borderRadius: inkRadius.card,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: ink.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: ink.edge,
  },
  // The chat's own bubble colours and tails, so the preview reads like the chat.
  previewBubble: { position: 'absolute', height: 34, borderRadius: 17 },
  previewTheirs: { left: space.md, top: 22, width: '58%', backgroundColor: colors.bubbleOther, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.bubbleOtherRim, borderBottomLeftRadius: 5 },
  // The user's bubble keeps the phone's tone in the chat (`MessageBubble`), so the preview does too.
  previewMine: { right: space.md, top: 64, width: '46%', backgroundColor: phoneColors.bubbleSelf, borderBottomRightRadius: 5 },
  previewField: { position: 'absolute', left: space.md, right: space.md, bottom: space.md, height: 32, borderRadius: 16 },
  previewTheirsOnPicture: { backgroundColor: colors.onMediaBubble, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.onMediaHairline },
  previewFieldOnPicture: { backgroundColor: colors.onMediaField, borderColor: colors.onMediaHairline },
  // Their picture's own row (a Settings-style select row): thumbnail, title, name, the check when chosen.
  portraitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    marginTop: space.md,
    marginHorizontal: inkGutter,
    padding: 10,
    paddingRight: 16,
    borderRadius: inkRadius.card,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: ink.edge,
    backgroundColor: ink.card,
  },
  portraitRowOn: { borderWidth: 1.5, borderColor: ink.accent },
  portraitThumb: { width: 46, height: 60, borderRadius: 14, borderCurve: 'continuous', backgroundColor: ink.raised },
  portraitCopy: { flex: 1, minWidth: 0, gap: 2 },
  portraitTitle: { ...inkFace('bodyStrong'), color: ink.text },
  portraitName: { ...inkFace('footnote'), color: ink.text2 },
  portraitCheck: {
    width: 24,
    height: 24,
    borderRadius: inkRadius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: inkPeachGlass.ctaSolid,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: inkPeachGlass.ctaRim,
  },
  segment: { marginTop: space.md, marginHorizontal: inkGutter },
  scroll: { paddingHorizontal: inkGutter },
  // The header spans the screen; the list's gutter is pulled back for it.
  head: { marginHorizontal: -inkGutter, marginBottom: space.lg },
  row: { gap: GAP, marginBottom: space.md },
  tile: { borderRadius: inkRadius.field, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: ink.card },
  tileBorder: {
    ...StyleSheet.absoluteFill,
    borderRadius: inkRadius.field,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: ink.edge,
  },
  tileBorderSelected: { borderWidth: 2.5, borderColor: ink.accent },
  check: {
    position: 'absolute',
    right: space.sm,
    bottom: space.sm,
    width: 24,
    height: 24,
    borderRadius: inkRadius.pill,
    backgroundColor: inkPeachGlass.ctaSolid,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: inkPeachGlass.ctaRim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileName: { marginTop: 6, ...inkFace('caption'), color: ink.text2 },
  tileNameOn: { color: ink.accent },
});
