# Vibe — mobile app

Expo SDK 58 + Expo Router (file-based routes in `src/app`). Runs on iOS, Android (Expo Go or a dev build) and web. Requires Node 20.19+ or 22+.

```bash
npm install
npx expo start            # scan the QR code with Expo Go; press a (Android), i (iOS) or w (web)
npx expo lint
npx expo export --platform web
```

API URL resolution (`src/lib/api.js`):

1. `EXPO_PUBLIC_API_URL` (e.g. `http://192.168.1.20:4000`) if set in `.env`.
2. Otherwise port 4000 on the host serving the Expo bundle — works for a phone on the same Wi-Fi, simulators and web.
3. Android emulator fallback: `http://10.0.2.2:4000`.

Make sure the backend is running and reachable from the device (same network, firewall open on port 4000).

Installable builds: `npx eas-cli@latest build --profile preview --platform android` (needs an Expo account).
