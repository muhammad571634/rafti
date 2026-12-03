import type { Message } from '@/types';

import { isGroupStoryMember } from './find-discovery';
import { templateById, type Trope } from './templates';

export const STORY_STARTER_COUNT = 3;

export type StoryStarterKey = `stories.starters.${Trope}.${0 | 1 | 2}`;

/**
 * Returns the three localized reply-starter keys for a solo story template character,
 * matched to their trope so the user can jump straight into the opening tension in one tap.
 */
export function storyStarterKeys(fromTemplate: string | undefined): StoryStarterKey[] {
  if (!fromTemplate || isGroupStoryMember({ fromTemplate })) return [];
  const template = templateById(fromTemplate);
  if (!template) return [];
  const trope = template.trope;
  return [
    `stories.starters.${trope}.0`,
    `stories.starters.${trope}.1`,
    `stories.starters.${trope}.2`,
  ];
}

/**
 * Pure visibility guard: show first-message reply starters ONLY on a solo story template's
 * opening screen before the user has sent their first message, while idle (not typing/editing/replying).
 */
export function shouldShowStoryStarters(params: {
  fromTemplate?: string;
  messages: readonly Pick<Message, 'author'>[];
  typing: boolean;
  editing: boolean;
  replying: boolean;
}): boolean {
  const { fromTemplate, messages, typing, editing, replying } = params;
  if (typing || editing || replying) return false;
  if (storyStarterKeys(fromTemplate).length === 0) return false;
  if (messages.length === 0) return false;
  for (let i = 0; i < messages.length; i++) {
    if (messages[i].author === 'me') return false;
  }
  return true;
}
