// Runs in the background of the whole app: moves the timers along, plays the beeps,
// vibrates, and keeps the screen on while a timer is running.
import { setAudioModeAsync, useAudioPlayer, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

import { cancelRestAlert, scheduleRestAlert } from './restAlert';
import { useTimers, type TimerSound } from './useTimers';

function KeepAwake() {
  useKeepAwake('fitlog-timer');
  return null;
}

function play(p: AudioPlayer) {
  try {
    p.seekTo(0);
    p.play();
  } catch {
    // sound isn't available (e.g. the browser hasn't allowed audio yet), that's fine
  }
}

function buzz(sound: TimerSound) {
  if (Platform.OS === 'web') return;
  if (sound === 'done') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  else if (sound === 'work') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
  else if (sound === 'rest') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
}

export function TimerEngine() {
  const tick = useAudioPlayer(require('../../assets/sounds/tick.wav'));
  const work = useAudioPlayer(require('../../assets/sounds/work.wav'));
  const rest = useAudioPlayer(require('../../assets/sounds/rest.wav'));
  const done = useAudioPlayer(require('../../assets/sounds/done.wav'));
  const active = useTimers(s => s.rest.endAt > 0 || s.interval.running);
  const restEnd = useTimers(s => (s.rest.finishedAt ? 0 : s.rest.endAt));

  // Buzz in the pocket when the rest is over (moves along with −15 s / +15 s, gone when skipped).
  // A rest that simply ran out keeps its alert: the phone may still be about to show it.
  const alertFor = useRef(0);
  useEffect(() => {
    if (restEnd > Date.now()) {
      alertFor.current = restEnd;
      void scheduleRestAlert(restEnd);
    } else if (!restEnd && alertFor.current > Date.now() + 1500) {
      alertFor.current = 0;
      void cancelRestAlert(); // skipped or stopped early
    }
  }, [restEnd]);

  useEffect(() => {
    // Beeps mix with the user's music instead of stopping it.
    setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'mixWithOthers' }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!active) return;
    const players = { tick, work, rest, done };
    const t = setInterval(() => {
      const sounds = useTimers.getState().tick();
      for (const s of sounds) {
        play(players[s]);
        buzz(s);
      }
    }, 100);
    return () => clearInterval(t);
  }, [active, tick, work, rest, done]);

  return active ? <KeepAwake /> : null;
}
