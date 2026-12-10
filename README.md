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
- `src/timers/` – rest timer + interval timer, sounds, keep-screen-on
- `src/i18n/` – all text (`en.ts`); add a language by copying `en.ts`
- `src/theme/` – colours and sizes
- `assets/` – icons, splash, timer sounds
- `docs/` – the old web prototype (still online at https://kylepdfile.github.io/fitlog/)

Weights are stored in kg and distances in km; they're converted to the user's units for display.
