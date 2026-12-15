// "How to do it" guides for the built-in exercises: a moving 3D figure plus short steps and tips.
import { exerciseIdFromName } from '@/store/library';
import { GUIDES } from './data';
import { GUIDE_MEDIA } from './media';

export type { Guide } from './types';

/** The guide for an exercise, or undefined (e.g. for exercises people made themselves). */
export const guideFor = (exerciseId: string) => {
  const g = GUIDES[exerciseId];
  const media = GUIDE_MEDIA[exerciseId];
  return g && media ? { ...g, id: exerciseId, media } : undefined;
};

export const hasGuide = (exerciseId: string) => exerciseId in GUIDES && exerciseId in GUIDE_MEDIA;

/** The exercise id behind an "Easier" / "Harder" suggestion, when that suggestion is an exercise with its own guide. */
export const guideIdForName = (name: string) => {
  const id = exerciseIdFromName(name);
  return hasGuide(id) ? id : undefined;
};
