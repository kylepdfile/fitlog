# FitLog

All-in-one fitness app: workouts, plans, progress, timers, water, steps, food and body weight.
Built with Expo (React Native) so one codebase runs on Android, iPhone and the web. Launching in South Africa first, then worldwide.

## Run it

```
npm install
npx expo start          # then press a (Android), w (web)
npx expo start --web    # web only
```

## Check before saving

```
npx tsc --noEmit        # type check
npx expo lint           # code checks
```

## Where things are

- `src/app/` – the screens (every file is a screen; `(tabs)` are the bottom tabs)
- `src/components/` – shared pieces (buttons, cards, charts, exercise picker, rest bar)
- `src/store/` – saved data (`useApp.ts`), types, exercise library + starter plans, stats
- `src/sync/` – accounts and cloud sync (Supabase): sign in/out, when to sync, how data is split into records
- `src/timers/` – rest timer + interval timer, sounds, keep-screen-on
- `src/i18n/` – all text (`en.ts`); add a language by copying `en.ts`
- `src/widgets/` – the Android home screen widgets, and switching them on and off from Settings
- `modules/widget-switch/` – the small piece of Android code that switches a widget on or off
- `patches/` – small fixes to packages from others, put back by themselves after every `npm install`
- `src/theme/` – colours and sizes
- `assets/` – icons, splash, timer sounds
- `supabase/migrations/` – the cloud database setup (run in order in the Supabase SQL editor)
- `docs/` – the old web prototype (still online at https://kylepdfile.github.io/fitlog/)

Weights are stored in kg and distances in km; they're converted to the user's units for display.

## Accounts and sync

An account is optional: FitLog works fully offline without one. When signed in, every change
(a workout, plan, meal, a day's water/steps, a weigh-in, settings…) is saved as its own record
in the Supabase table `records`. Each device sends its changes and fetches everything newer;
when two devices change the same thing, the newest change wins. Deletions are kept as
"tombstones" so other devices delete too. The unfinished, in-progress workout is never synced.

- Supabase project: `fitlog` (Free plan, West EU). Email confirmation is off for now (the free
  plan can't email the public yet); password reset needs a custom email sender first.
- Free-plan projects pause after a week without use; they wake up again from the dashboard.
