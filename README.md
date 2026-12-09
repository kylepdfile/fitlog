# FitLog

A fitness app that works on your phone and your computer. It runs in the browser and can be installed to the phone's home screen like a normal app. It also works offline.

## What it does

- **Today**: water glasses, steps, calories eaten and body weight, with your daily goals
- **Workout**: log exercises with sets, reps and weight; shows what you lifted last time; the rest timer starts by itself when you tick off a set
- **Plans**: weekly routines (a Push / Pull / Legs starter plan is included); the app remembers which day is next
- **Progress**: charts for body weight, weight lifted per week, each exercise, and steps; personal bests
- **Timer**: rest timer and an interval (HIIT) timer with beeps and vibration
- **Settings**: goals, kg or lb, your own exercises, backup and restore

Your data is saved on the device you use (in the browser). Use **Settings > Download backup** to keep a copy or move it to another device.
Steps are typed in by hand, because a web app can't read the phone's step counter.

## Files

- `index.html`: the page
- `css/app.css`: the look (all colours are at the top)
- `js/app.js`: the screens and buttons
- `js/store.js`: saving data, the exercise list and the starter plan
- `js/charts.js`: the charts
- `js/timer.js`: rest and interval timers
- `sw.js` + `manifest.webmanifest` + `icons/`: make it installable and work offline

## Run it on the computer

```
npx http-server -p 8080 -c-1
```

Then open http://localhost:8080
