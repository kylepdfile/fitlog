// Rest timer (between sets) and interval timer (work / rest rounds).
// Times are worked out from the clock, so they stay correct even if the phone slows the app down.
import { useEffect, useState } from 'react';
import { create } from 'zustand';

export type Phase = { kind: 'prep' | 'work' | 'rest'; sec: number; round?: number };
export type TimerSound = 'tick' | 'work' | 'rest' | 'done';

interface TimerState {
  rest: { endAt: number; total: number; finishedAt: number };
  interval: {
    running: boolean;
    paused: boolean;
    finished: boolean;
    phases: Phase[];
    index: number;
    rounds: number;
    phaseEnd: number;
    pausedLeft: number;
    lastWhole: number;
  };
  startRest: (sec: number) => void;
  addRest: (sec: number) => void;
  stopRest: () => void;
  startInterval: (cfg: { work: number; rest: number; rounds: number; prep?: number }) => void;
  togglePause: () => void;
  stopInterval: () => void;
  /** Called a few times a second by the TimerEngine. Returns sounds to play. */
  tick: () => TimerSound[];
}

const idleInterval = { running: false, paused: false, finished: false, phases: [], index: 0, rounds: 0, phaseEnd: 0, pausedLeft: 0, lastWhole: -1 };

export const useTimers = create<TimerState>((set, get) => ({
  rest: { endAt: 0, total: 0, finishedAt: 0 },
  interval: idleInterval,

  startRest: sec => set({ rest: { endAt: Date.now() + sec * 1000, total: sec, finishedAt: 0 } }),
  addRest: sec => {
    const r = get().rest;
    if (!r.endAt) return;
    const endAt = r.endAt + sec * 1000;
    if (endAt <= Date.now()) set({ rest: { endAt: 0, total: 0, finishedAt: 0 } });
    else set({ rest: { endAt, total: Math.max(1, r.total + sec), finishedAt: 0 } });
  },
  stopRest: () => set({ rest: { endAt: 0, total: 0, finishedAt: 0 } }),

  startInterval: ({ work, rest, rounds, prep = 5 }) => {
    const phases: Phase[] = [];
    if (prep > 0) phases.push({ kind: 'prep', sec: prep });
    for (let r = 1; r <= rounds; r++) {
      phases.push({ kind: 'work', sec: work, round: r });
      if (rest > 0 && r < rounds) phases.push({ kind: 'rest', sec: rest, round: r });
    }
    set({ interval: { ...idleInterval, running: true, phases, rounds, phaseEnd: Date.now() + phases[0].sec * 1000 } });
  },
  togglePause: () => {
    const iv = get().interval;
    if (!iv.running) return;
    if (iv.paused) set({ interval: { ...iv, paused: false, phaseEnd: Date.now() + iv.pausedLeft } });
    else set({ interval: { ...iv, paused: true, pausedLeft: iv.phaseEnd - Date.now() } });
  },
  stopInterval: () => set({ interval: idleInterval }),

  tick: () => {
    const sounds: TimerSound[] = [];
    const now = Date.now();
    const { rest, interval: iv } = get();

    if (rest.endAt) {
      if (now >= rest.endAt && !rest.finishedAt) {
        sounds.push('done');
        set({ rest: { ...rest, finishedAt: now } });
      } else if (rest.finishedAt && now - rest.finishedAt > 6000) {
        set({ rest: { endAt: 0, total: 0, finishedAt: 0 } }); // hide a few seconds after rest is over
      }
    }

    if (iv.running && !iv.paused) {
      const left = (iv.phaseEnd - now) / 1000;
      const whole = Math.ceil(left);
      let next = iv;
      if (whole !== iv.lastWhole) {
        if (whole >= 1 && whole <= 3) sounds.push('tick');
        next = { ...next, lastWhole: whole };
      }
      if (left <= 0) {
        const index = iv.index + 1;
        if (index >= iv.phases.length) {
          sounds.push('done');
          set({ interval: { ...idleInterval, finished: true } });
          return sounds;
        }
        const p = iv.phases[index];
        sounds.push(p.kind === 'work' ? 'work' : 'rest');
        next = { ...next, index, phaseEnd: now + p.sec * 1000, lastWhole: -1 };
      }
      if (next !== iv) set({ interval: next });
    }
    return sounds;
  },
}));

export const intervalLeft = (iv: TimerState['interval']) =>
  !iv.running ? 0 : iv.paused ? iv.pausedLeft / 1000 : (iv.phaseEnd - Date.now()) / 1000;

/** Re-renders the calling component every `ms` while `active` is true, and returns the current time. */
export function useNow(active: boolean, ms = 250) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [active, ms]);
  return now;
}
