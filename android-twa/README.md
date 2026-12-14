# Arena Android TWA (Target API 36 / Android 16)

This folder contains the Google Play-ready **Trusted Web Activity (TWA)** wrapper for Arena.

## Configuration Before Building `.aab`
1. Deploy the Next.js app over **HTTPS** (Phase 6, e.g., Vercel).
2. Replace `YOUR_DOMAIN.vercel.app` in:
   - `twa-manifest.json`
   - `app/build.gradle`
3. Create your upload keystore (`keytool -genkey -v ...`) and put your SHA-256 fingerprint into:
   - `arena/public/.well-known/assetlinks.json`
   - `arena/android-twa/app/build.gradle`
4. Build the Google Play `.aab` using Android Studio or Bubblewrap (`npx @bubblewrap/cli build`) once Java JDK 17+ and Android SDK 36 are installed.
