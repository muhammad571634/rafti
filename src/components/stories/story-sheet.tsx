import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { PORTRAITS } from '@/assets/portraits/registry';
import { InkText, NotchedChapterBar, PillButton } from '@/components/ink';
import { PressableScale, Sheet } from '@/components/ui';
import { localTemplate, localTemplateStory } from '@/i18n/content';
import { shortCount } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import type { StoryProgress } from '@/lib/story-progress';
import { NEW_BELOW, type StoryTemplate, type TemplateStats } from '@/lib/templates';
import { useAppStore } from '@/store/use-app-store';
import { avatarGradients } from '@/theme';
import { ink, inkRadius } from '@/theme/ink';

export interface StorySheetProps {
  template: StoryTemplate | null;
  stats?: TemplateStats;
  progress?: StoryProgress;
  onClose: () => void;
  onStart: (template: StoryTemplate) => void;
}

/**
 * Cinema trailer detail sheet for any of the 100 solo story templates:
 * full-bleed 3:4 artwork with Bookmark & Change Photo glass controls, trope & live bond status,
 * scene setting + incoming first-message preview bubble, 3-chapter locked/unlocked story arc,
 * character likes, and one-tap Continue / Reply or Make it yours.
 */
export function StorySheet({ template: written, stats, progress, onClose, onStart }: StorySheetProps) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const saved = useAppStore((s) => (written ? s.savedTemplates.includes(written.id) : false));
  const toggleSaved = useAppStore((s) => s.toggleSavedTemplate);

  const template = written ? localTemplate(written) : null;
  const story = written ? localTemplateStory(written.id, i18n.language) : undefined;
  const card = template?.card;
  const name = progress?.ownName || card?.name || '';
  const picture = progress?.avatarUri ?? (written ? PORTRAITS[written.id] : undefined);
  const gradient = avatarGradients[(card?.accentIndex ?? 0) % avatarGradients.length] as unknown as [string, string];
  const fill = (text: string) => text.replace(/\{\{user\}\}/g, t('community.you')).replace(/\{\{char\}\}/g, name);

  const makeOwn = () => {
    if (!template) return;
    haptic.tap();
    onClose();
    router.push({ pathname: '/create-character', params: { template: template.id } });
  };

  const replyNow = () => {
    if (!written) return;
    onClose();
    onStart(written);
  };

  const onBookmark = () => {
    if (!written) return;
    haptic.tap();
    toggleSaved(written.id);
  };

  const chats = stats?.chats ?? 0;
  const owns = stats?.owns ?? 0;
  const beats = story?.arc?.beats ?? [];
  const likes = story?.likes ?? [];

  return (
    <Sheet visible={!!template} onClose={onClose} title={name} scroll>
      {card && template && written ? (
        <View style={styles.sheet}>
          {/* Full-bleed cinema portrait banner */}
          <View style={styles.hero}>
            {picture != null ? (
              <Image
                source={picture}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
                contentPosition="top"
                cachePolicy="memory-disk"
                allowDownscaling
                transition={150}
                recyclingKey={`sheet:${written.id}`}
                accessible={false}
              />
            ) : (
              <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
            )}
            <LinearGradient
              colors={ink.photoScrim}
              locations={ink.photoScrimStops}
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            />
            <View style={styles.heroTop}>
              <View style={styles.heroPills}>
                <View style={styles.glassPill}>
                  <InkText variant="caption" color={ink.text} lines={1} maxFontSizeMultiplier={1.25}>
                    {t(`stories.tropes.${written.trope}`)}
                  </InkText>
                </View>
                {progress?.active ? (
                  <View style={[styles.glassPill, styles.activePill]}>
                    <Ionicons name="chatbubble" size={11} color={ink.accent} />
                    <InkText variant="caption" color={ink.accent} lines={1} maxFontSizeMultiplier={1.25}>
                      {progress.level > 1 ? t('closeness.level', { level: progress.level }) : t('stories.inChat')}
                    </InkText>
                  </View>
                ) : null}
              </View>
              <View style={styles.heroButtons}>
                <PressableScale
                  scaleTo={0.92}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={saved ? t('stories.savedLabel') : t('stories.save')}
                  onPress={onBookmark}
                  style={[styles.glassIcon, saved && styles.glassIconOn]}>
                  <Ionicons name={saved ? 'bookmark' : 'bookmark-outline'} size={17} color={saved ? ink.accent : ink.text} />
                </PressableScale>
                <PressableScale
                  scaleTo={0.92}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={t('createCharacter.flow.changePhoto')}
                  onPress={makeOwn}
                  style={styles.glassIcon}>
                  <Ionicons name="camera-outline" size={17} color={ink.text} />
                </PressableScale>
              </View>
            </View>

            <View style={styles.heroBottom}>
              <InkText variant="title" color={ink.text}>
                {name}
              </InkText>
              <InkText variant="subStrong" color={ink.photoLine}>
                {template.hook}
              </InkText>
              {chats >= NEW_BELOW || owns >= NEW_BELOW ? (
                <InkText variant="caption" color={ink.photoMuted}>
                  {chats >= NEW_BELOW ? t('community.chats', { count: chats }) : shortCount(chats)}
                  {owns >= NEW_BELOW ? ` · ${t('stories.owns', { count: owns })}` : ''}
                </InkText>
              ) : null}
            </View>
          </View>

          {/* Character summary */}
          {card.tagline || card.bio ? (
            <View style={styles.summary}>
              {card.tagline ? (
                <InkText variant="bodyStrong" color={ink.text}>
                  {card.tagline}
                </InkText>
              ) : null}
              {card.bio ? (
                <InkText variant="sub" color={ink.text2}>
                  {card.bio}
                </InkText>
              ) : null}
            </View>
          ) : null}

          {/* Opening scene + incoming message preview */}
          <View style={styles.card}>
            {card.scenario ? (
              <View style={styles.block}>
                <InkText variant="caption" color={ink.text3} style={styles.label}>
                  {t('community.scene')}
                </InkText>
                <InkText variant="quote" color={ink.photoLine}>
                  {fill(card.scenario)}
                </InkText>
              </View>
            ) : null}
            <View style={styles.block}>
              <InkText variant="caption" color={ink.text3} style={styles.label}>
                {t('community.firstMessage')}
              </InkText>
              <View style={styles.bubble}>
                <InkText variant="body" color={ink.text}>
                  {fill(card.greeting)}
                </InkText>
              </View>
            </View>
          </View>

          {/* 3-Chapter Story Arc preview with Onyx Chapters notched rail */}
          {beats.length > 0 ? (
            <View style={styles.card}>
              <View style={styles.chapterHeader}>
                <View style={styles.chapterHeadTop}>
                  <InkText variant="caption" color={ink.text3} style={styles.label}>
                    {t('stories.chapters')}
                  </InkText>
                  <InkText variant="caption" color={progress?.active ? ink.accent : ink.text3}>
                    {`${beats.filter((b) => Boolean(progress?.active && progress.level >= b.atLevel)).length}/${beats.length}`}
                  </InkText>
                </View>
                <NotchedChapterBar
                  total={beats.length}
                  completed={beats.filter((b) => Boolean(progress?.active && progress.level >= b.atLevel)).length}
                />
              </View>
              <View style={styles.chapters}>
                {beats.map((beat, idx) => {
                  const unlockedCount = beats.filter((b) => Boolean(progress?.active && progress.level >= b.atLevel)).length;
                  const unlocked = Boolean(progress?.active && progress.level >= beat.atLevel);
                  const isNext = !unlocked && idx === unlockedCount;
                  return (
                    <View
                      key={`${written.id}-b-${beat.atLevel}`}
                      style={[
                        styles.chapterRow,
                        isNext && styles.chapterRowNext,
                        !isNext && idx > 0 && styles.chapterBorder,
                      ]}>
                      <View style={[styles.chapterIcon, unlocked && styles.chapterIconOn]}>
                        <Ionicons
                          name={unlocked ? 'checkmark' : 'lock-closed'}
                          size={12}
                          color={unlocked ? ink.accent : isNext ? ink.text2 : ink.text3}
                        />
                      </View>
                      <InkText
                        variant="subStrong"
                        color={unlocked ? ink.text : isNext ? ink.photoLine : ink.text2}
                        style={styles.grow}
                        wordSafe>
                        {beat.title}
                      </InkText>
                      <View style={[styles.levelPill, unlocked && styles.levelPillOn]}>
                        <InkText
                          variant="caption"
                          color={unlocked ? ink.accent : ink.text3}
                          lines={1}
                          maxFontSizeMultiplier={1.2}>
                          {t('closeness.level', { level: beat.atLevel })}
                        </InkText>
                      </View>
                    </View>
                  );
                })}
              </View>
            </View>
          ) : null}

          {/* Likes pills */}
          {likes.length > 0 ? (
            <View style={styles.likesWrap}>
              {likes.map((like) => (
                <View key={like} style={styles.likePill}>
                  <Ionicons name="heart" size={11} color={ink.accent} />
                  <InkText variant="footnote" color={ink.text2} maxFontSizeMultiplier={1.35}>
                    {like}
                  </InkText>
                </View>
              ))}
            </View>
          ) : null}

          {/* Primary & secondary CTAs */}
          <View style={styles.sheetActions}>
            <PillButton
              label={`${progress?.active ? t('find.continueChat') : t('find.reply')} →`}
              onPress={replyNow}
            />
            <PillButton label={t('stories.makeOwn')} kind="secondary" onPress={makeOwn} />
          </View>
        </View>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  sheet: { gap: 14, paddingBottom: 10 },
  hero: {
    height: 292,
    borderRadius: inkRadius.card,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: ink.raised,
    justifyContent: 'space-between',
    padding: 14,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  heroPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    flex: 1,
    minWidth: 0,
  },
  glassPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: inkRadius.pill,
    backgroundColor: ink.photoGlass,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: ink.photoGlassRim,
  },
  activePill: {
    borderColor: ink.tintRim,
  },
  heroButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  glassIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: ink.photoGlass,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: ink.photoGlassRim,
  },
  glassIconOn: {
    borderColor: ink.tintRim,
  },
  heroBottom: {
    gap: 4,
  },
  summary: {
    gap: 6,
    paddingHorizontal: 2,
  },
  card: {
    borderRadius: inkRadius.row,
    borderCurve: 'continuous',
    backgroundColor: ink.elevatedCard,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: ink.edge,
    padding: 14,
    gap: 12,
  },
  block: {
    gap: 6,
  },
  label: {
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  bubble: {
    borderRadius: inkRadius.chip,
    borderCurve: 'continuous',
    backgroundColor: ink.storyBubble,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: ink.edge,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  chapters: {
    gap: 2,
  },
  chapterHeader: {
    gap: 8,
  },
  chapterHeadTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  chapterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
  },
  chapterRowNext: {
    marginHorizontal: -6,
    paddingHorizontal: 10,
    borderRadius: inkRadius.chip,
    borderCurve: 'continuous',
    backgroundColor: ink.raised,
  },
  chapterBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: ink.line,
  },
  chapterIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: ink.raised,
  },
  chapterIconOn: {
    backgroundColor: ink.tintFill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: ink.tintRim,
  },
  levelPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: inkRadius.pill,
    backgroundColor: ink.raised,
  },
  levelPillOn: {
    backgroundColor: ink.tintFill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: ink.tintRim,
  },
  likesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  likePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: inkRadius.pill,
    backgroundColor: ink.elevatedCard,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: ink.edge,
  },
  grow: { flex: 1, minWidth: 0 },
  sheetActions: { gap: 10, paddingTop: 4 },
});
