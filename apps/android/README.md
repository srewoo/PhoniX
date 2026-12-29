# PhoniX for Android

Requirements: Android Studio (or command-line tools) with SDK 34, Java 17.

1. `npm run sync -w @phonix/android` builds the web bundle and copies it into the Android project.
2. Debug APK: `cd apps/android/android && ./gradlew assembleDebug` (output: `app/build/outputs/apk/debug/app-debug.apk`).
3. Release: create a signing key, configure `signingConfigs` in `app/build.gradle`, then `./gradlew bundleRelease` for the Play Store AAB.

Play Store notes: target the "Designed for Families" programme; declare no ads, no data collection; the app requests no permissions.
Backups are disabled so a child's progress never leaves the device: `allowBackup` and `fullBackupContent` are `false`, and `res/xml/data_extraction_rules.xml` excludes everything from cloud backup and device transfer on Android 12 and later.

Verified on an Android 14 (API 34, google_apis, arm64-v8a) emulator on 1 Dec 2026, using JDK 17 (Homebrew openjdk@17), Android SDK platform 34, build-tools 34.0.0, AGP 8.2.1 and Gradle 8.9. The debug APK (about 31 MB) installed and launched, showed onboarding, finished onboarding, opened the first Basic lesson, moved through the teaching step and answered a game question, and kept the explorer profile after a force-stop and relaunch. `dumpsys package` lists no INTERNET permission, and logcat showed no Capacitor, CSP or asset-load errors. Not verified: actual sound output (the emulator ran with `-no-audio`), the backup and device-transfer exclusions, release builds, and physical devices. Mid-lesson game progress restarts at the first question after a relaunch.

Not verified since: saving a backup or class spreadsheet now uses the Capacitor Filesystem and Share plugins (`@capacitor/filesystem`, `@capacitor/share`). They were added on 28 Dec 2026 on a machine without the Android SDK, so build the app and try both Save buttons before a release.

Build note: if `./gradlew` cannot download Gradle 8.2.1 (wrapper timeout), run any installed Gradle 8.x directly (8.9 was used) with `JAVA_HOME` set to JDK 17 and `ANDROID_HOME` set to the SDK. Build configuration was not changed.
