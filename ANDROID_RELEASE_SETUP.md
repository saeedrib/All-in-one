# Android release signing and forced updates

## One-time GitHub setup

The Android signing key is private and must never be committed to this repository or pasted into a chat.

Create a long-lived Android release keystore and keep a secure offline backup. Add these four values under GitHub repository Settings → Secrets and variables → Actions → New repository secret:

- ANDROID_KEYSTORE_BASE64 — the keystore file encoded as Base64
- ANDROID_KEY_ALIAS — the key alias inside the keystore
- ANDROID_KEYSTORE_PASSWORD — the keystore password
- ANDROID_KEY_PASSWORD — the key password

Use the same keystore for every future public APK. Losing it can prevent updates from installing over existing copies.

## Publishing a release

After the secrets are configured, create and push a version tag such as `v1.0.1`. The Android release workflow builds and signs `AllInOne.apk`, then publishes it at:

https://github.com/saeedrib/All-in-one/releases/latest/download/AllInOne.apk

The normal debug APK workflow is for testing only; do not distribute it as the public update APK.

## Enforcing a minimum version

Edit `public/app-version.json` after the signed release exists:

- Set `latestVersion` to the newest published app version.
- Set `minSupportedVersion` to the oldest version still allowed to use the app.
- Keep `downloadUrl` pointed at the stable latest-release APK URL.

The native app checks this file at launch, when it returns to the foreground, and every 15 minutes. If the installed version is below `minSupportedVersion`, a blocking update screen appears. Android still requires the user to approve installation; apps cannot silently install APK updates themselves.

The website/PWA is not blocked by this native-app gate. A temporary network failure does not lock users out.
