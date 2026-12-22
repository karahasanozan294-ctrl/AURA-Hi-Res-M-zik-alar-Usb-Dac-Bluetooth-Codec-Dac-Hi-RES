# Android APK signing

The Android build workflow requires a private signing keystore. Never commit
the keystore or put it in the APK; the APK contains the public signing
certificate, while the private key is used only during the build.

Add these repository Actions secrets before running the Android workflow:

- `ANDROID_KEYSTORE_BASE64`: base64-encoded PKCS12 keystore
- `ANDROID_KEYSTORE_PASSWORD`: keystore password
- `ANDROID_KEY_ALIAS`: key alias in the keystore
- `ANDROID_KEY_PASSWORD`: private key password

Create a new keystore locally, for example:

```sh
keytool -genkeypair -v \
  -keystore aura-release.p12 \
  -storetype PKCS12 \
  -alias aura-release \
  -keyalg RSA \
  -keysize 2048 \
  -validity 10000
base64 aura-release.p12 | tr -d '\r\n'
```

Use the base64 output and the chosen passwords and alias to populate the
secrets under **Settings → Secrets and variables → Actions**. Do not paste
secret values into source files, workflow logs, issues, or pull requests. The
workflow intentionally fails without all four secrets; it does not generate
or use a public fallback key.

The previously committed debug keystore must be considered compromised. A new
signing key will not match APKs signed with that old key, so Android will not
install the new APK as an in-place update over those installations. Users may
need to uninstall the old app before installing the newly signed APK. If the
app is distributed through Google Play, use Play App Signing and follow its
key-upgrade process instead of replacing the app-signing key without a
migration plan.
