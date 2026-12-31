// Settings > Home screen widgets: every way that switching a widget on or off can go.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addWidget, removeWidget, type Phone } from '@/widgets/switchFlow';

type Setup = {
  onHome?: number; // how many of this widget are on the home screen already
  off?: boolean; // the widget was switched off before
  slow?: number; // ms before the phone knows a widget that was just switched on again
  popUp?: number | 'never' | 'refused'; // ms before the pop-up opens, never, or the phone says no straight away
  answer?: 'add' | 'cancel';
  thinks?: number; // ms the person looks at the pop-up
  late?: number; // ms after the pop-up before the phone reports the widget
  stays?: boolean; // the phone doesn't take a widget away when it's switched off
  noSwitch?: boolean; // this phone can't switch widgets at all
};

/** A pretend phone with its own clock, so the tests don't have to wait. */
function pretend(s: Setup = {}) {
  let now = 0;
  let front = true;
  let known = !s.off;
  let count = s.onHome ?? 0;
  const listeners = new Set<() => void>();
  const plan: [at: number, what: () => void][] = [];
  const later = (ms: number, what: () => void) => plan.push([now + ms, what]);
  const log: string[] = [];
  const phone: Phone = {
    setOn: async (_name, on) => {
      if (s.noSwitch) throw new Error('no switch');
      log.push(on ? 'on' : 'off');
      if (on && !known) later(s.slow ?? 0, () => (known = true));
      if (!on) {
        known = false;
        if (!s.stays) later(500, () => (count = 0));
      }
    },
    ask: async () => {
      if (!known) throw new Error('E_WIDGET_NOT_FOUND');
      log.push('ask');
      if (s.popUp === 'refused') return false;
      if (s.popUp === 'never') return true;
      later(s.popUp ?? 300, () => {
        front = false;
        listeners.forEach(fn => fn());
        later(s.thinks ?? 2000, () => {
          front = true;
          if (s.answer !== 'cancel') later(s.late ?? 0, () => count++);
        });
      });
      return true;
    },
    count: async () => (known ? count : 0),
    inFront: () => front,
    onCovered: fn => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    wait: async ms => {
      now += ms;
      for (let next = plan.findIndex(([at]) => at <= now); next >= 0; next = plan.findIndex(([at]) => at <= now)) plan.splice(next, 1)[0][1]();
    },
  };
  return { phone, log, time: () => now, listening: () => listeners.size };
}

test('switch on: pop-up, tap Add, it is there', async () => {
  const p = pretend({ answer: 'add' });
  assert.equal(await addWidget(p.phone, 'Water'), 'added');
  assert.deepEqual(p.log, ['on', 'ask'], 'the pop-up is asked for once');
  assert.equal(p.listening(), 0, 'stops listening afterwards');
});

test('switch on, then Cancel: the switch goes back within about a second', async () => {
  const p = pretend({ answer: 'cancel', popUp: 300, thinks: 2000 });
  assert.equal(await addWidget(p.phone, 'Water'), 'cancelled');
  assert.ok(p.time() <= 300 + 2000 + 1500, `took ${p.time()} ms`);
});

test('looking at the pop-up for ten minutes is fine', async () => {
  assert.equal(await addWidget(pretend({ thinks: 600_000 }).phone, 'Water'), 'added');
});

test('a widget that was switched off before: waits until the phone knows it again', async () => {
  const p = pretend({ off: true, slow: 1500 });
  assert.equal(await addWidget(p.phone, 'Water'), 'added');
  assert.deepEqual(p.log, ['on', 'ask']);
});

test('slow phones: the pop-up takes 3 seconds, or the widget is reported a bit later', async () => {
  assert.equal(await addWidget(pretend({ popUp: 3000 }).phone, 'Water'), 'added');
  assert.equal(await addWidget(pretend({ late: 800 }).phone, 'Water'), 'added');
});

test('no pop-up: explains how to add it by hand, within a few seconds', async () => {
  for (const s of [{ popUp: 'never' }, { popUp: 'refused' }, { noSwitch: true }, { off: true, slow: 99_999 }] as Setup[]) {
    const p = pretend(s);
    assert.equal(await addWidget(p.phone, 'Water'), 'help', JSON.stringify(s));
    assert.ok(p.time() <= 5000, `took ${p.time()} ms`);
    assert.equal(p.listening(), 0);
  }
});

test('one is on the home screen already: Cancel is still a cancel, Add still an add', async () => {
  assert.equal(await addWidget(pretend({ onHome: 1, answer: 'cancel' }).phone, 'Water'), 'cancelled');
  assert.equal(await addWidget(pretend({ onHome: 1 }).phone, 'Water'), 'added');
});

test('switch off: gone, also when there were two; otherwise says it did not work', async () => {
  assert.equal(await removeWidget(pretend({ onHome: 1 }).phone, 'Today'), true);
  assert.equal(await removeWidget(pretend({ onHome: 2 }).phone, 'Today'), true);
  assert.equal(await removeWidget(pretend({ onHome: 1, noSwitch: true }).phone, 'Today'), false);
});
