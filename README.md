# RepRise

RepRise is a gym-only Android app: workouts with 3D exercise demos, a HYROX 5-day plan and 12-week plan, timers, programs, GPS runs with laps, steps, body weight and progress. It is built from the Vyora code and can restore a Vyora backup (workouts, plan, history, body weight, steps and health; Money and Life stay in Vyora).

RepRise installs next to Vyora (its own app ID, com.reprise.app) and keeps its own data.

## Get the APK
1. Upload everything in this folder to the repo (GitHub takes 100 files per upload, so do it in two parts: first everything except `android`, then the `android` folder).
2. Open the **Actions** tab. **Build RepRise APK** runs by itself (about 5 minutes).
   - If Actions shows no workflow, the hidden `.github` folder was skipped. Use **Add file → Create new file**, name it `.github/workflows/build-apk.yml` and paste that file's contents.
3. When it shows a green tick, open **Releases** on your phone, download **RepRise.apk** and install it.
4. On first open tap **Restore my Vyora backup** and pick your Vyora backup file.
