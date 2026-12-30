# RepRise changelog

## 1.3 · Rest screen layout + timed sled
- "What you did" row: weight and reps are two equal columns, each with −, the number and +, always inside the card; labels sit over their numbers. Fits 360 px phones.
- 3D demo is bigger during work and rest (about twice the old rest size) and scales with screen height; the enlarge button's icon is now visible in light mode.
- Rest screen: "Swap" sits in the +15 s / Skip rest row, and "How hard?" is one row of four equal buttons, so the log card and effort row stay above the controls.
- Sled Push and Sled Pull are timed (seconds), like Farmer Carry: HYROX plan sets are 4 × 30 s (about 25 m); the simulation uses 60 s. Any sled, carry, drag, wall sit, dead hang or hold you add yourself defaults to seconds.
- If a missing sled is swapped for lunges or rows, those go back to reps.

## 1.2 · Warm-ups and cool-downs that fit the workout
- Cool-down was the same four stretches for almost every workout (it only checked "legs or upper body"). Now it stretches the 5 muscles each workout worked hardest, counted from your sets; run days add calves, hamstrings and hip flexors. It picks from 40+ stretches, with 3D demos where available.
- Warm-up now matches the workout too: pulse raiser, mobility for the muscles you'll use, and it ends by rehearsing the first lift with body weight (e.g. Bodyweight Squat before Squat).
- The same workout always gets the same warm-up and cool-down, so the preview matches the session. Time estimates use the real list length.

## 1.1 · Blue design + reliability fixes from the audit
- New blue look from the RepRise sample: light by default, dark navy option, blue RR logo (app icon, splash and header), colours as named roles in gym.css.
- Home: one "Today's workout" card with Start, a stats row (streak, sessions this month, minutes this week), a weekly-goal ring, "Your week" list, the plan, then more training. Four-tab dock (no extra centre button).
- Progress: workouts this week vs last week, active minutes per day, total training time, weeks-in-a-row streak, recent personal records.
- Swapping an exercise mid-workout now saves the exercise you actually did (and which one was planned); the saved workout template is never changed.
- Workouts save active time (pauses and time the app was closed don't count) and total time separately.
- GPS runs: started from a planned run, they count for that day (run + core sessions show as part done until the core is logged). A run started from elsewhere on a run day asks once whether to link it.
- GPS runs: laps, HYROX station and run type survive minimising and app restarts; a run that couldn't be saved is kept as a draft with Retry and Share, and saved on next start; Finish can't be tapped twice.
- HYROX plan: lighter weeks (4, 8, 12) really give 2 sets per lift, one round less and shorter runs; missing sled, wall ball or sandbag is really swapped. You see the changes and can pick the full workout. After week 12: "Start a new 12 weeks".
- First run: Start fresh is first; Import from Vyora only counts when the import worked (cancel or a bad file keeps you on the first step).
- Backups: every record is checked before anything changes, photo paths are limited to the app's photo folders, files over 400 MB are refused before reading, and a restore that can't fully save is undone.
- Accessibility: follows the phone's font size up to 200% (timer digits keep their size), bigger filter chips, the app's Reduce motion setting now also calms the 3D player.
- Clean-up: duplicate PDF library removed, full-screen alarm and background-location permissions removed (not used in RepRise), widget names and permission checks reworded for RepRise.
- Tests: `npm test` checks every script and runs 18 behaviour tests in headless Chrome; the GitHub build runs them before making the APK. Fixed the Android test that checked the wrong app ID.
- Offline cache: app files are network-first, so updates always load.

## 1.0 (from Vyora 8.3)
- First RepRise release: gym-only app with its own name, gold RR icon and app ID (com.reprise.app); installs next to Vyora.
- Restore a Vyora backup (gym data only), first-run setup (race date, 5 km time, equipment), 12-week HYROX plan, run laps with HYROX station prompts, 1-5 effort rating, small 3D tile with tap-to-enlarge in live workouts.
