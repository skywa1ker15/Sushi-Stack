# Sushi Stack

A 3D tower-stacking game for Android. Sushi slides in from alternating sides of a corner-on camera; tap to drop it and build the tallest criss-cross tower you can.

- 60 levels across 10 worlds on a progression map, plus Endless mode and a daily challenge
- Level twists (wind, turbo, no guide, gold rush) and three boosters: Slow-mo, Shield, Magnet
- Lucky wheel (free daily spin plus tickets), 19 achievements, world-completion rewards
- Customisation: 6 serving boards and 5 drop trails
- 30 kawaii clay-style 3D sushi rolls with animated faces (21 unlocked by progress, 9 bought with coins)
- Material 3 Expressive UI (Android 16 style): navigation bar, wavy progress, shape-morphing buttons, bottom sheets
- 5 colour themes unlocked with stars, plus a Material You theme from the phone's wallpaper colours (Android 12+)
- Daily missions with a bonus chest, chef rank ladder (XP), win streaks, fever mode with double coins
- A modelled 3D environment and its own music mood for each world
- Physically based rendering: studio reflections, grain-textured rice, wet-look fish, soft shadows, bloom, tilt-shift depth blur and colour grading, with an automatic quality step-down on slow devices and a settings switch
- Perfect-drop combos, lucky golden pieces, life regeneration, 3-star ratings
- Coins, daily gift streak, paid continue, roll shop
- Synthesised music and sound effects, star/heart particles, fever mode, screen flashes and shake, haptics
- Fully offline: no ads, no accounts, no network permission, no data collection

## Layout

| Path | What |
| --- | --- |
| `web/` | The game (three.js, plain JS/CSS). Entry: `web/src/main.js`; models in `models.js`, worlds in `env.js`, themes in `themes.js`, missions and rank in `meta.js` |
| `android/` | Android wrapper: a full-screen WebView serving the bundled game from APK assets |
| `tools/build.mjs` | Bundles `web/` into `android/app/src/main/assets/www` |
| `tools/test.mjs` | End-to-end test in headless Chromium; also captures store screenshots and icons |
| `store/` | Play Store listing text, icon, feature graphic, screenshots, last test report |

## Build

Requires Node 22+, JDK 17+, and the Android SDK (platform 36, build-tools 36) with `ANDROID_HOME` set or `android/local.properties` pointing at it.

```bash
npm install
```

```bash
npm run apk
```

Outputs: `android/app/build/outputs/apk/release/app-release.apk` and `android/app/build/outputs/bundle/release/app-release.aab`.

### Signing

Release signing reads `keystore.properties` in the repo root (git-ignored):

```
storeFile=keystore/sushi-stack-upload.jks
storePassword=...
keyAlias=upload
keyPassword=...
```

Without that file the release build is produced unsigned. Keep the keystore and its password backed up: every update must be signed with the same upload key.

## Test

```bash
npm run build
```

```bash
npm test
```

Needs Playwright with Chromium available on the machine. `ICONS_ONLY=1 npm test` regenerates only the launcher icons and feature graphic.

## Releasing an update

Bump `versionCode` and `versionName` in `android/app/build.gradle` (and `VERSION` in `web/src/main.js`), rebuild, and upload the new `.aab` to Play Console.
