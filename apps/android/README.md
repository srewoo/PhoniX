# PhoniX for Android

Requirements: Android Studio (or command-line tools) with SDK 34, Java 17.

1. `npm run sync -w @phonix/android` builds the web bundle and copies it into the Android project.
2. Debug APK: `cd apps/android/android && ./gradlew assembleDebug` (output: `app/build/outputs/apk/debug/app-debug.apk`).
3. Release: create a signing key, configure `signingConfigs` in `app/build.gradle`, then `./gradlew bundleRelease` for the Play Store AAB.

Play Store notes: target the "Designed for Families" programme; declare no ads, no data collection; the app requests no permissions.
Backups are disabled so a child's progress never leaves the device: `allowBackup` and `fullBackupContent` are `false`, and `res/xml/data_extraction_rules.xml` excludes everything from cloud backup and device transfer on Android 12 and later.

Not verified on device: no APK has been built or run on a device or emulator in this environment. Run the emulator smoke test (spec section 13) before release.
