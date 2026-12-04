# AGENTS.md — Suwexa Mobile App

Expo (SDK 58) + React Native 0.88 + React 19.3 patient app for the Suwexa
medical system. NativeWind (Tailwind via `className`) + Redux Toolkit. Talks to
the same backend API as the web app. This file is the working contract for any
agent editing this project.

## Commands

- Start Metro: `npm start` (`expo start`). `--lan` for a physical phone on the
  same Wi-Fi (no Expo login needed); `--tunnel` needs `npx expo login` + the
  same account in Expo Go. `--clear` after any `.env` change (see below).
- iOS / Android dev client: `npm run ios` / `npm run android`.
- Typecheck (there is no separate test suite): `npm run typecheck` (`tsc`).
- Format: `npm run format`.
- Health check: `npx expo-doctor` (should be 20/20).

Before done: `npm run typecheck` clean, `npx expo-doctor` passes.

## Running on a physical phone (common task)

1. Phone and PC on the **same Wi-Fi**.
2. `mobile-suwexa/.env` →
   `EXPO_PUBLIC_API_URL=http://<PC-LAN-IP>:<port>/api/v1`
   NOT `localhost` (= the phone itself) and NOT `10.0.2.2` (Android emulator
   only). Find the PC's Wi-Fi IPv4 with `ipconfig` (ignore WSL's 172.x adapter).
3. **`EXPO_PUBLIC_` vars are inlined at build time** → after editing `.env`,
   restart with `npx expo start --clear`. A fast refresh does NOT pick it up.
4. Windows Firewall must allow inbound TCP on the backend port
   (`New-NetFirewallRule … -LocalPort <port> -Action Allow`, needs admin).
5. The **backend** must be running and reachable — and for testing it should be
   a LOCAL backend with `OTP_PROVIDER=console` (OTP prints to the terminal), NOT
   the production one (its `.env` = PROD Supabase, may send real SMS).

Diagnose "can't reach backend" / "OTP send failed": open
`http://<PC-IP>:<port>/api/v1/health` in the **phone's browser**. Fails →
network / firewall / wrong URL, not an app bug.

## Expo SDK

Keep the project SDK matching the Expo Go on the test device — Expo Go runs only
its own SDK. Upgrade with `npx expo install expo@^<N>` then
`npx expo install --fix` (aligns react-native, react, and every `expo-*`
package). Install native modules with `npx expo install <pkg>` (SDK-matched
versions), never a bare `npm install`.

RN 0.88 / React 19.3 note: component ref generics are instance types now — use
`ComponentRef<typeof TextInput>` / `ComponentRef<typeof ScrollView>`, not the
component type.

## Styling — NativeWind + brand match

- Tailwind classes via `className`. Config: `tailwind.config.js` (NativeWind
  preset), base styles in `global.css`.
- **Colors match the web system** (one product). Brand is the teal "video"
  palette: `main-green-500` = `#198079` (NOT a bright grass green). Use
  `main-green-*` / `primary` / `brand` classes, not hardcoded hex. If you need a
  literal, it's `#198079`.
- **Glass surfaces**: `components/ui/GlassCard.tsx` matches the web `.glass-card`
  — iOS uses `expo-blur` BlurView (native frosted glass); Android falls back to
  `bg-white/90` (no live backdrop blur on Android). Glass needs a tinted/gradient
  backdrop to read as glass (e.g. the login screen's `expo-linear-gradient` teal
  wash).
- Shared UI primitives live in `components/ui/` (Button, Field, Blocks,
  Typography, StepLayout) and `components/common/`. Prefer them.

## API & auth

- `src/services/PatientClient.ts` — axios client, `baseURL` from
  `process.env.EXPO_PUBLIC_API_URL`.
- Patient portal auth is **SMS OTP**, no refresh-token flow. Endpoints:
  `/patient-auth/otp/request` · `/otp/resend` · `/otp/verify` · `check-phone` ·
  `select-account` · `profile/complete`.
- OTP failures surface as toasts in `screens/login/LoginScreen.tsx`.

## Structure

- `src/screens/` — `login/` (phone → OTP → select-account/clinic → profile),
  `dashboard/`.
- `src/components/` — `ui/` (primitives) and `common/`.
- `src/store/` — Redux Toolkit; secure token storage middleware.
- `src/i18n/` — the app is localized (keep new strings translatable).
- `docs/` — feature specs/plans (e.g. `docs/medication-reminders.feature.md`).
  Read the relevant spec before building that feature.

## Before you finish

- `npm run typecheck` clean, `npx expo-doctor` passes, `npm run format`.
- Changes aren't verified on a device from CI — if a change is visual or native,
  say it needs a real-device check and let the user run it.
