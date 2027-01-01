// The steps for putting a widget on the home screen and taking it off again, without any phone code,
// so they can be tested. The real phone is plugged in by homeScreen.ts.

export type Phone = {
  /** Off: the phone removes the widget and forgets it. On: the phone knows the widget again. */
  setOn(name: string, on: boolean): Promise<void>;
  /** Asks the phone to show its own "Add to home screen" pop-up. Fails while the phone doesn't know the widget yet. */
  ask(name: string): Promise<boolean>;
  /** How many of this widget are on the home screen. */
  count(name: string): Promise<number>;
  /** Is the app in front (nothing on top of it)? */
  inFront(): boolean;
  /** Calls back each time something covers the app, like the phone's pop-up (false), or is gone again (true). Returns a way to stop. */
  onFront(fn: (front: boolean) => void): () => void;
  /** The time, in ms. */
  now(): number;
  wait(ms: number): Promise<void>;
};

const STEP = 150;
/** Nobody can answer a pop-up this fast: the phone said no by itself. */
const TOO_FAST = 400;

/** Checks again and again until it's true, or the time is up. */
async function until(phone: Phone, ms: number, check: () => boolean | Promise<boolean>) {
  for (let t = 0; ; t += STEP) {
    if (await check()) return true;
    if (t >= ms) return false;
    await phone.wait(STEP);
  }
}

/** 'help': the phone never showed its pop-up or didn't allow it, so the person has to do something first. */
export type Added = 'added' | 'cancelled' | 'help';

export async function addWidget(phone: Phone, name: string): Promise<Added> {
  // How many times something covered the app, and for how long altogether.
  let covers = 0;
  let coveredMs = 0;
  let since: number | null = null;
  const stop = phone.onFront(front => {
    if (!front && since === null) {
      covers++;
      since = phone.now();
    } else if (front && since !== null) {
      coveredMs += phone.now() - since;
      since = null;
    }
  });
  try {
    const before = await phone.count(name);
    const isThere = async () => (await phone.count(name)) > before;
    await phone.setOn(name, true);
    // A widget that was off takes a moment to be known again, so keep asking for a few seconds.
    let shown = false;
    const asked = await until(phone, 3000, async () => {
      try {
        shown = await phone.ask(name);
        return true;
      } catch {
        return false;
      }
    });
    if (!asked || !shown) return 'help';
    if (!(await until(phone, 4000, async () => covers > 0 || (await isThere())))) return 'help';
    // The pop-up is open: wait for as long as it takes, then see if the widget was added. Phones add it
    // before the pop-up closes, so a short look is enough, and after Cancel the switch goes back quickly.
    // A second pop-up can follow right after the first (a Xiaomi asks for permission): wait for that one too.
    let seen: number;
    do {
      await until(phone, Infinity, () => phone.inFront());
      seen = covers;
      await until(phone, 1000, async () => covers > seen || (await isThere()));
      if (await isThere()) return 'added';
    } while (covers > seen);
    return coveredMs < TOO_FAST ? 'help' : 'cancelled';
  } catch {
    return 'help';
  } finally {
    stop();
  }
}

/** True once the widget is gone from the home screen. */
export async function removeWidget(phone: Phone, name: string): Promise<boolean> {
  try {
    await phone.setOn(name, false);
    return await until(phone, 3000, async () => (await phone.count(name)) === 0);
  } catch {
    return false;
  }
}
