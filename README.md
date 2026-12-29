# RepRise

RepRise is a gym-only Android app: guided workouts with 3D exercise demos, a HYROX 5-day plan with a 12-week schedule, GPS runs with laps, steps, body weight and progress. It is built from the Vyora code base with Capacitor and can import a Vyora backup (gym data only).

App ID `com.reprise.app`. It installs next to Vyora and keeps its own data.

## Get the APK (no computer setup needed)
1. Push or upload changes to `main`.
2. **Actions → Build RepRise APK** runs: it checks every script, runs the behaviour tests, then builds.
3. When it's green, open **Releases** on your phone, download `RepRise.apk` and install it.

If a test fails, the build stops before an APK is made. Open the failed run to see which check broke.

## Run it on a computer
Needs Node 22, Java 21 and Android SDK (for the APK), and Google Chrome (for tests).
```
npm ci                 # install exactly the locked versions
npm test               # script syntax + behaviour tests in headless Chrome
npx cap sync android   # copy www/ into the Android project
cd android && ./gradlew assembleRelease
```
Preview the web part: serve `www/` (for example `python3 -m http.server` inside `www`) and open `index.html` in Chrome.

## Where things are
| Part | Files |
| --- | --- |
| RepRise screens: Home, Exercises, Progress summary, plan, first run | `www/gym.js`, `www/gym.css` |
| Colours (light and dark) | top of `www/gym.css`: named roles such as `--g-brand`, `--g-meter`, `--g-run`. Change the brand colour there |
| Shared app core: storage, navigation, GPS runs (`Route`), backups, settings | `www/app.js` |
| Guided workout player, templates (HYROX plan `hx-*`), exercise swaps | `www/coach.js` |
| Exercise names, demos, 3D map | `www/moves.js`, `www/ex3d.js`, `www/vendor/ex3d/` |
| Offline cache | `www/sw.js` (bump `CACHE` each release) |
| Native parts: steps, GPS service, widgets, app lock | `android/app/src/main/java/com/kranthi/workouts/` |
| Tests | `scripts/check-syntax.mjs`, `tests/smoke.mjs` |

`www/money.js` and `www/life.js` are Vyora modules. RepRise hides them, but backup and settings code still calls into them, so don't remove their script tags without moving that shared code out first.

## Data and privacy
Everything stays on the phone (browser storage plus app files). Nothing is sent to a server. Network use: 3D exercise files from a pinned GitHub release (cached after first use), OpenStreetMap tiles on the run screen, and Google Fonts.

Backups are one JSON file (optionally password-encrypted) that you save yourself. RepRise reads Vyora backups (`app: "vyora"`) and takes only workouts, plan, programs, saved workouts, body weight, steps and health. Before anything changes, every record is checked; a damaged file is refused. If saving fails halfway, the restore is undone.

## Release checklist
1. Bump `versionName` in `android/app/build.gradle`, `APP_VERSION` in `www/app.js` and `CACHE` in `www/sw.js`.
2. Add a `CHANGELOG.md` entry.
3. Push, wait for a green build, install on a phone and run the device checks below.

## Device checks (not covered by the automated tests)
First run (fresh, cancelled import, bad file, good import) · workout pause/resume/swap/finish · app killed mid-workout · GPS run with screen off, minimise, laps, finish · 200% font size and TalkBack · Reduce motion in Profile · offline first 3D demo · update over an older install.

## Signing
The release signing key currently lives in this repository. Keep the repository private, and move the key and passwords into GitHub Actions secrets when you set up proper distribution.
