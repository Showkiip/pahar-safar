# Pahar Safar mobile app

The Expo (React Native) app for trip requests. Tourists post a trip, verified tour
companies, guides, hotels and transport companies send prices, and the tourist books
the one they like. It uses the same accounts and database as the website through the
website's `/api/mobile` endpoints.

## Run it on your phone

1. Start the website (`npm run dev` in the folder above).
2. Find your computer's address on Wi-Fi (System Settings → Wi-Fi → Details, e.g. `192.168.1.20`).
3. Create `mobile/.env.local` with that address (see `.env.local.example`):

   ```
   EXPO_PUBLIC_API_URL=http://192.168.1.20:3000
   ```

4. In this folder: `npm install`, then `npx expo start`.
5. Install **Expo Go** on your phone and scan the QR code. Phone and computer must be on the same Wi-Fi.

Sign in with any website account, for example `ayesha@paharsafar.test` (tourist) or
`baltoro@paharsafar.test` (tour company), password `password123`.

## What is in the app

- **Tourists:** post a complete tour (places, what to include, hotel standard) or one
  service, see offers side by side, answer vendors' questions, and book an offer.
- **Vendors:** see new requests that fit their business, ask up to 3 questions, send or
  change a price (with a day-by-day plan for tours), and withdraw an offer.
- Sign-up, identity checks, bookings, chat and listings open the website.

The rules (who sees what, contact details blocked, limits) are the website's own: the API
calls the same code as the website's forms.

## Publishing to the stores

Point `EXPO_PUBLIC_API_URL` at the live site (https), then build with EAS:

```
npx eas-cli@latest build --platform android
npx eas-cli@latest build --platform ios
```

You need a Google Play developer account ($25 once) and an Apple developer account
($99 a year). Checks before a commit: `npx tsc --noEmit` and `npx expo lint`.
