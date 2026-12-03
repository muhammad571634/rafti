import { levelForIntimacy } from '../mock/user';
import type { Character, Conversation, Relationship } from '@/types';

import { isGroupStoryMember } from './find-discovery';
import type { StoryTemplate } from './templates';

export type StoryStatusFilter = 'all' | 'active' | 'saved';

export interface StoryProgress {
  characterId: string;
  conversationId?: string;
  /** Custom name when the user made the story their own in Create. */
  ownName?: string;
  /** User-chosen photo URI (either from Make it yours or friend settings). */
  avatarUri?: string;
  /** Current closeness level (1..N) once a relationship exists. */
  level: number;
  /** True when the user has an open chat with this story friend. */
  active: boolean;
}

/**
 * Single O(N) pass building an O(1) lookup from story template id to the user's live friend state.
 * Matches `addTemplateCharacter` precedence: a user-customized copy (`handle !== '@stories'`)
 * wins over a quick-start `@stories` copy for name, photo, and bond progress.
 */
export function buildStoryProgressMap(
  characters: readonly Pick<Character, 'id' | 'name' | 'handle' | 'avatarUri' | 'fromTemplate' | 'isOfficial'>[],
  conversations: readonly Pick<Conversation, 'id' | 'characterId'>[],
  relationships: Readonly<Record<string, Pick<Relationship, 'intimacy' | 'level'> | undefined>>,
): Map<string, StoryProgress> {
  const chatByChar = new Map<string, string>();
  for (let i = 0; i < conversations.length; i++) {
    const conv = conversations[i];
    if (!chatByChar.has(conv.characterId)) chatByChar.set(conv.characterId, conv.id);
  }

  const byTemplate = new Map<string, { hi?: (typeof characters)[number]; own?: (typeof characters)[number] }>();
  for (let i = 0; i < characters.length; i++) {
    const c = characters[i];
    if (!c.fromTemplate || c.isOfficial || isGroupStoryMember(c)) continue;
    let entry = byTemplate.get(c.fromTemplate);
    if (!entry) {
      entry = {};
      byTemplate.set(c.fromTemplate, entry);
    }
    if (c.handle === '@stories') {
      if (!entry.hi) entry.hi = c;
    } else {
      // Latest customized copy wins, matching `useOwnStoryFriend` / `addTemplateCharacter`.
      entry.own = c;
    }
  }

  const result = new Map<string, StoryProgress>();
  for (const [templateId, entry] of byTemplate) {
    const primary = entry.own ?? entry.hi;
    if (!primary) continue;
    const convId = chatByChar.get(primary.id) ?? (entry.hi ? chatByChar.get(entry.hi.id) : undefined);
    const rel = relationships[primary.id] ?? (entry.hi ? relationships[entry.hi.id] : undefined);
    const level = rel ? levelForIntimacy(rel.intimacy).level : 0;
    result.set(templateId, {
      characterId: primary.id,
      conversationId: convId,
      ownName: entry.own?.name,
      avatarUri: primary.avatarUri ?? entry.hi?.avatarUri,
      level,
      active: Boolean(convId),
    });
  }
  return result;
}

const normalize = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '');

export interface FilterStoryOptions {
  query?: string;
  status?: StoryStatusFilter;
  savedIds?: ReadonlySet<string>;
  progressMap?: ReadonlyMap<string, StoryProgress>;
  localize?: (template: StoryTemplate) => StoryTemplate;
}

/**
 * Pure filter for the 100 story templates across status (`all` / `active` / `saved`) and a free-text
 * query matching localized name, hook, tagline, bio, relation, or tags.
 */
export function filterStoryTemplates(
  items: readonly StoryTemplate[],
  { query = '', status = 'all', savedIds, progressMap, localize }: FilterStoryOptions,
): StoryTemplate[] {
  const tokens = normalize(query.trim()).split(/\s+/).filter(Boolean);
  return items.filter((item) => {
    if (status === 'saved' && !savedIds?.has(item.id)) return false;
    if (status === 'active' && !progressMap?.get(item.id)?.active) return false;
    if (tokens.length === 0) return true;
    const local = localize ? localize(item) : item;
    const ownName = progressMap?.get(item.id)?.ownName ?? '';
    const haystack = normalize(
      [
        ownName,
        local.card.name,
        item.card.name,
        local.hook,
        local.card.tagline ?? '',
        local.card.bio ?? '',
        local.card.relation ?? '',
        local.card.scenario ?? '',
        local.card.greeting ?? '',
        ...(local.card.tags ?? []),
      ].join(' '),
    );
    return tokens.every((tok) => haystack.includes(tok));
  });
}
