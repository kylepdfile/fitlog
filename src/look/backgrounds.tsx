// The photo behind the app. Each time of day has its own set of photos, and a different one
// is picked every day, so the app feels fresh. Workout pages show a gym photo instead.
// All photos are free Unsplash photos (unsplash.com/license) and ship inside the app,
// so they work without internet and use no cloud storage.
import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { useApp } from '@/store/useApp';
import { useNow } from '@/timers/useTimers';

const PHOTOS = {
  morning: [
    require('../../assets/backgrounds/morning-1.webp'),
    require('../../assets/backgrounds/morning-2.webp'),
    require('../../assets/backgrounds/morning-3.webp'),
    require('../../assets/backgrounds/morning-4.webp'),
    require('../../assets/backgrounds/morning-5.webp'),
  ],
  day: [
    require('../../assets/backgrounds/day-1.webp'),
    require('../../assets/backgrounds/day-4.webp'),
    require('../../assets/backgrounds/day-2.webp'),
    require('../../assets/backgrounds/day-7.webp'),
    require('../../assets/backgrounds/day-3.webp'),
    require('../../assets/backgrounds/day-5.webp'),
    require('../../assets/backgrounds/day-6.webp'),
    require('../../assets/backgrounds/day-8.webp'),
  ],
  evening: [
    require('../../assets/backgrounds/evening-1.webp'),
    require('../../assets/backgrounds/evening-2.webp'),
    require('../../assets/backgrounds/evening-3.webp'),
    require('../../assets/backgrounds/evening-4.webp'),
  ],
  night: [require('../../assets/backgrounds/night-1.webp'), require('../../assets/backgrounds/night-2.webp')],
  gym: [
    require('../../assets/backgrounds/gym-3.webp'),
    require('../../assets/backgrounds/gym-1.webp'),
    require('../../assets/backgrounds/gym-4.webp'),
    require('../../assets/backgrounds/gym-2.webp'),
  ],
} as const;

export type PhotoSet = keyof typeof PHOTOS;

/** Which set of photos fits this hour: morning 5–11, day 11–17, evening 17–20, night 20–5. */
export function photoSetFor(hour: number): PhotoSet {
  return hour >= 5 && hour < 11 ? 'morning' : hour >= 11 && hour < 17 ? 'day' : hour >= 17 && hour < 20 ? 'evening' : 'night';
}

/** Today's photo from a set: a new one every day, going round the whole set before repeating. */
export function photoFor(set: PhotoSet, now = Date.now()) {
  const d = new Date(now);
  const dayNumber = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);
  const list = PHOTOS[set];
  return list[dayNumber % list.length];
}

/** The photo that fills the screen behind a page (nothing when photos are switched off). */
export function PhotoBackground({ gym }: { gym?: boolean }) {
  const on = useApp(s => s.settings.photoBackgrounds !== false);
  const now = useNow(on, 60_000); // checks once a minute, so it changes at sunrise, sunset…
  if (!on) return null;
  const set: PhotoSet = gym ? 'gym' : photoSetFor(new Date(now).getHours());
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Image source={photoFor(set, now)} style={StyleSheet.absoluteFill} contentFit="cover" transition={500} />
      {/* Darkens the photo so white writing on top of it is always easy to read. */}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(8,9,12,0.5)' }]} />
    </View>
  );
}
