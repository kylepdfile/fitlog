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
  /** Calls back each time something covers the app, like the phone's pop-up. Returns a way to stop. */
  onCovered(fn: () => void): () => void;
  wait(ms: number): Promise<void>;
};

const STEP = 150;

/** Checks again and again until it's true, or the time is up. */
async function until(phone: Phone, ms: number, check: () => boolean | Promise<boolean>) {
  for (let t = 0; ; t += STEP) {
    if (await check()) return true;
    if (t >= ms) return false;
    await phone.wait(STEP);
  }
}

/** 'help': the phone never showed its pop-up, so the person has to add the widget by hand. */
export type Added = 'added' | 'cancelled' | 'help';

export async function addWidget(phone: Phone, name: string): Promise<Added> {
  let covered = false;
  const stop = phone.onCovered(() => (covered = true));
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
    if (!(await until(phone, 4000, async () => covered || (await isThere())))) return 'help';
    // The pop-up is open: wait for as long as it takes, then see if the widget was added. Phones add it
    // before the pop-up closes, so a short look is enough, and after Cancel the switch goes back quickly.
    await until(phone, Infinity, () => phone.inFront());
    return (await until(phone, 1000, isThere)) ? 'added' : 'cancelled';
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
