// Cloud sync: sends this device's changes and fetches changes made on other devices.
//
// How it works, in short:
// - Every change in the store gets a time stamp and is marked "dirty" (see touch/tomb in useApp.ts).
// - push: send dirty records to the server. The server keeps whichever version is newest and
//   hands back the ones where it already had something newer, which we then take.
// - pull: fetch every record the server stored since the last pull ("cursor"), and apply the
//   ones that are newer than what this device has.
import type { Session } from '@supabase/supabase-js';
import { create } from 'zustand';

import { useApp, type RemoteRecord } from '@/store/useApp';
import { readKey } from './keys';
import { supabase } from './supabase';

export type SyncStatus = 'idle' | 'syncing' | 'offline' | 'error';
export type SyncResult = 'ok' | 'signedOut' | 'offline' | 'error';

/** Sign-in state and sync progress (not saved; rebuilt on every start). */
export const useSync = create<{ session: Session | null; ready: boolean; status: SyncStatus; error?: string }>(() => ({
  session: null,
  ready: false,
  status: 'idle',
}));

const PUSH_BATCH = 200;
const PULL_PAGE = 500;
// Look this far back on every pull, in case a save that started earlier finished a little later.
const PULL_OVERLAP_MS = 10_000;

export function isNetworkError(e: unknown) {
  const msg = String((e as { message?: string })?.message ?? e);
  return /network|fetch|timed? ?out|offline|connection/i.test(msg);
}

let running: Promise<SyncResult> | null = null;
let again = false;

/** Sync now. If a sync is already running, another one follows straight after it. */
export function syncNow(): Promise<SyncResult> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    let result: SyncResult;
    do {
      again = false;
      result = await syncOnce();
    } while (again && result === 'ok');
    return result;
  })().finally(() => {
    running = null;
  });
  return running;
}

async function syncOnce(): Promise<SyncResult> {
  const user = useSync.getState().session?.user;
  if (!user) return 'signedOut';
  const app = useApp.getState();
  if (app.sync.userId !== user.id) {
    // Data that belongs to a different account must never be mixed in.
    if (app.sync.userId) app.clearLocal();
    useApp.getState().setSyncMeta({ userId: user.id, cursor: null });
  }
  useSync.setState({ status: 'syncing' });
  try {
    await push();
    await pull();
    useApp.getState().setSyncMeta({ lastSync: Date.now() });
    useSync.setState({ status: 'idle', error: undefined });
    return 'ok';
  } catch (e) {
    const offline = isNetworkError(e);
    useSync.setState({ status: offline ? 'offline' : 'error', error: String((e as { message?: string })?.message ?? e) });
    return offline ? 'offline' : 'error';
  }
}

async function push() {
  for (let round = 0; round < 100; round++) {
    const state = useApp.getState();
    const { stamps, tombs, dirty } = state.sync;
    const keys = Object.keys(dirty).slice(0, PUSH_BATCH);
    if (!keys.length) return;

    const items: { key: string; data: unknown; updated_at: number; deleted: boolean }[] = [];
    const sent: Record<string, number> = {};
    for (const key of keys) {
      const stampAt = stamps[key] ?? 0;
      const tombAt = tombs[key] ?? 0;
      sent[key] = Math.max(stampAt, tombAt);
      if (tombAt > stampAt) {
        items.push({ key, data: null, updated_at: tombAt, deleted: true });
        continue;
      }
      const value = readKey(state, key);
      if (value === undefined || !stampAt) continue; // nothing to send; just stop tracking it
      items.push({ key, data: value, updated_at: stampAt, deleted: false });
    }

    if (items.length) {
      const { data, error } = await supabase.rpc('push_records', { items });
      if (error) throw error;
      // The server already had these at the same time or newer: use its version.
      useApp.getState().applyRemote((data ?? []) as RemoteRecord[], true);
    }
    useApp.getState().markSent(sent);
  }
}

/** Server times have 6 decimals ("…21.812007+00:00"); not every phone's JavaScript can read that, so cut to 3. */
const toMs = (iso: string) => Date.parse(iso.replace(/(\.\d{3})\d+/, '$1'));

// Values inside a PostgREST filter must be quoted because keys and times contain ':' and '.'.
const quote = (v: string) => `"${v.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

async function pull() {
  const start = useApp.getState().sync.cursor;
  let afterAt = start ? new Date(toMs(start) - PULL_OVERLAP_MS).toISOString() : null;
  let afterKey = '';
  let newest = start;
  for (let page = 0; page < 1000; page++) {
    let q = supabase
      .from('records')
      .select('key,data,updated_at,deleted,server_at')
      .order('server_at', { ascending: true })
      .order('key', { ascending: true })
      .limit(PULL_PAGE);
    if (afterAt) q = q.or(`server_at.gt.${quote(afterAt)},and(server_at.eq.${quote(afterAt)},key.gt.${quote(afterKey)})`);
    const { data, error } = await q;
    if (error) throw error;
    if (!data?.length) break;
    useApp.getState().applyRemote(data as (RemoteRecord & { server_at: string })[]);
    const last = data[data.length - 1] as { key: string; server_at: string };
    afterAt = last.server_at;
    afterKey = last.key;
    if (!newest || toMs(last.server_at) >= toMs(newest)) newest = last.server_at;
    if (data.length < PULL_PAGE) break;
  }
  if (newest && newest !== start) useApp.getState().setSyncMeta({ cursor: newest });
}

/** True when some changes on this device haven't reached the cloud yet. */
export const hasUnsent = () => Object.keys(useApp.getState().sync.dirty).length > 0;
