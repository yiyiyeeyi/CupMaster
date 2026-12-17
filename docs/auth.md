# Authentication and Local Mode

CupMaster uses Better Auth for optional email and password sign-in, plus optional Google sign-in. Next.js serves auth at `/api/auth/[...all]`. Better Auth stores users and sessions in Neon Postgres. Cloud data requests go to `/api/cloud/*` and derive ownership from the authenticated session. Signing in and signing out leave browser data intact.

## Local setup

1. Set `DATABASE_URL` to the Neon Postgres connection string in `.env.local`.
2. Set `BETTER_AUTH_SECRET` to a random secret of at least 32 bytes and set `BETTER_AUTH_URL=http://localhost:3000`.
3. Run `npm run db:migrate`. The initial SQL creates UUID auth tables and all six cloud data tables. The migration runner applies each file once and checks checksums on later runs.
4. Run `npm run dev` and open `/auth`. Signup uses the entered nickname and requires confirmation on the following screen. This phase creates an authenticated session immediately and email verification is deferred.

Credentials stay on the server. The cloud client forwards only authenticated same-origin requests. The account header detects an account switch in another tab. It never determines SQL ownership. Local Mode stays active even after copying data to the account from `/migration`.

To verify account isolation end to end, set `CUPMASTER_AUTH_TEST_URL=http://localhost:3000` with a local server running against a test Neon database and run `npm test -- src/infrastructure/cloud/cloud-isolation.integration.test.ts`. This creates two synthetic accounts and sample rows.

## Google sign-in (optional)

The `/auth` page shows "用 Google 帳號繼續" only when both `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set on the server (never `NEXT_PUBLIC_*`). Without them the page shows email sign-in only.

1. In Google Cloud Console, create an OAuth client of type "Web application".
2. Authorized JavaScript origins: `http://localhost:3000` (plus the production origin).
3. Authorized redirect URIs: `http://localhost:3000/api/auth/callback/google` (plus `<production BETTER_AUTH_URL>/api/auth/callback/google`).
4. Put the client ID and secret in `.env.local` and restart `npm run dev`.

No database migration is needed: Google accounts are stored in the existing `account` table (`providerId = 'google'`).

Account linking: if someone already signed up with email and password using the same address, Google sign-in does not merge into that account, because email addresses are not verified yet (Better Auth `requireLocalEmailVerified` default). The callback returns to `/auth?error=account_not_linked` and the page asks the person to sign in with their password. Revisit this when email verification ships.

After Google sign-in, a first-time user goes through the same nickname step as email sign-up. The Google name is only a starting value.

## Email + password through Firebase (current)

There is no own email domain yet, so Firebase Auth does the parts that need email: checking the password, sending the verification email after sign-up, and sending the password-reset email. Firebase is only the identity check. CupMaster still keeps every user, session and record in Neon through Better Auth, so moving away from Firebase later does not move any data.

How it works:

1. The browser signs in to Firebase (`src/auth/firebase-identity.ts`, Firebase state is kept in memory only).
2. It posts the Firebase ID token to `POST /api/auth/firebase/session` (Better Auth plugin in `src/lib/firebase-bridge.ts`).
3. The server checks the token against Google's public keys (issuer and audience must be this project), finds or creates the Neon `user` by email, stores the Firebase uid as an `account` row with `providerId = 'firebase'`, and sets the normal Better Auth session cookie.
4. If the email already belongs to an account (for example someone signed in with Google first), the Firebase login is linked only when Firebase says the email is verified. Otherwise the endpoint returns `ACCOUNT_NOT_LINKED` and the page asks the person to verify first.

While Firebase is configured, Better Auth's own `/sign-in/email` and `/sign-up/email` are turned off. Google sign-in still goes through Better Auth directly.

Email links (reset password, verify email) open `/auth/action`, styled like the login page, when the Firebase action URL is set as in step 5 below. Without that setting Firebase shows its own plain page, which also works.

Setup:

1. Firebase console → create a project (no billing needed).
2. Build → Authentication → Get started → Sign-in method → enable Email/Password.
3. Authentication → Settings → Authorized domains → add the production host (and `localhost` is there by default).
4. Project settings → General → add a Web app → copy `apiKey` and `projectId` into `FIREBASE_API_KEY` and `FIREBASE_PROJECT_ID` (Worker variables in production, `.env.local` locally). The API key is public by design.
5. Authentication → Templates → choose a template → edit (pencil) → Customize action URL → `<production origin>/auth/action`. Set the template language to Chinese (Taiwan).

Test the bridge against a migrated local database: `CUPMASTER_TEST_DATABASE_URL=postgres://… npm test -- src/lib/firebase-bridge.integration.test.ts`.

### Switching back to own email later

When there is an own domain: remove `FIREBASE_PROJECT_ID` / `FIREBASE_API_KEY`, set `EMAIL_PROVIDER`, `EMAIL_API_KEY`, `EMAIL_FROM` (`src/lib/email.ts`, Resend or Brevo). Better Auth passwords and reset (`/auth/action?token=…`) come back on. People who signed up through Firebase have no Better Auth password, so they use "忘記密碼" once to set one; their data is untouched.
