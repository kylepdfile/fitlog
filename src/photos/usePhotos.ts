// Before-and-after photos. They are kept only on this phone: not synced, not in backups, never uploaded.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { dayKey, uid } from '@/lib/util';

export type Pose = 'front' | 'side' | 'back';
export const POSES: Pose[] = ['front', 'side', 'back'];

export interface Photo {
  id: string;
  date: string; // YYYY-MM-DD
  pose: Pose;
  uri: string;
  at: number;
}

interface PhotoState {
  photos: Photo[];
  /** Saves a photo the camera just took. One photo per pose per day: a new one replaces today's. */
  add: (pose: Pose, takenUri: string) => Promise<void>;
  remove: (id: string) => void;
}

const folder = () => new Directory(Paths.document, 'progress-photos');

function deleteFile(uri: string) {
  if (Platform.OS === 'web') return;
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    // already gone
  }
}

export const usePhotos = create<PhotoState>()(
  persist(
    (set, get) => ({
      photos: [],
      add: async (pose, takenUri) => {
        const id = uid();
        let uri = takenUri;
        if (Platform.OS !== 'web') {
          const dir = folder();
          if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
          const dest = new File(dir, `${id}.jpg`);
          new File(takenUri).move(dest);
          uri = dest.uri;
        }
        const date = dayKey();
        const old = get().photos.filter(p => p.date === date && p.pose === pose);
        for (const p of old) deleteFile(p.uri);
        set(s => ({ photos: [...s.photos.filter(p => !old.includes(p)), { id, date, pose, uri, at: Date.now() }].sort((a, b) => a.at - b.at) }));
      },
      remove: id => {
        const p = get().photos.find(x => x.id === id);
        if (p) deleteFile(p.uri);
        set(s => ({ photos: s.photos.filter(x => x.id !== id) }));
      },
    }),
    { name: 'fitlog-photos', storage: createJSONStorage(() => AsyncStorage) },
  ),
);
