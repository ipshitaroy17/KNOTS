# KNOTS release runbook

The browser still uses `/api/videos/search`. Next.js validates the query and forwards only the normalized topic and optional page token to Render, with a service bearer token. It forwards no browser cookies or identity. Render serves `/search` and `/healthz` only. It needs neither Firebase credentials nor access to member data. If the bridge or provider fails, search returns the starter catalogue. Without either bridge setting, local Next.js uses its existing in-process search.

## Host configuration

Use the repository root for both hosts. Keep automatic production deploys paused until the release is approved. Use Node 24 on both hosts.

`vercel.json` disables Git-triggered deployments. `render.yaml` defines a free Node web service with auto-deploy off and prompts for its two secrets on first import. Importing the Blueprint can start an initial deploy, so leave it unlinked until deployment is approved. If reusing an existing Render service, check its separate Auto-Deploy and PR preview settings. [Vercel Git configuration](https://vercel.com/docs/project-configuration/git-configuration), [Render Blueprint reference](https://render.com/docs/blueprint-spec).

| Setting | Vercel | Render |
| --- | --- | --- |
| Runtime | Next.js preset, Node 24.x | Node Web Service, `NODE_VERSION` set to `24.x` |
| Install | `npm ci` | No application dependencies to install |
| Build | `npm run build` | `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --input-type=module -e "await import('./services/youtube/server.mjs')"` |
| Start | Managed by the Next.js preset. `npm start` is for a local production build. | `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON services/youtube/server.mjs` |
| Output / health check | Default Next.js output | `GET /healthz`, on the platform-provided `PORT` |

Render health checks validate configuration and do not call Google or consume YouTube quota. On an idle free service, the first request can return starter results while Render starts. Verify live results after the health check succeeds. [Vercel build settings](https://vercel.com/docs/builds/configure-a-build), [Vercel Node 24](https://vercel.com/changelog/node-js-24-lts-is-now-generally-available-for-builds-and-functions), [Render web services](https://render.com/docs/web-services), [Render Node versions](https://render.com/docs/node-version), [Render health checks](https://render.com/docs/health-checks).

### Vercel environment variable names

- Browser configuration set before building: `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`, `NEXT_PUBLIC_FIREBASE_APP_ID`, `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`. `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID` is optional.
- Server-only Firebase configuration: `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`. Use the matching project and bucket, with a service account authorized for the app's Auth, Firestore and Storage operations. Raw PEM or escaped newlines are supported by the application.
- Server-only search bridge: `YOUTUBE_SEARCH_SERVICE_URL` is the Render HTTPS origin without a path. `YOUTUBE_SEARCH_SERVICE_TOKEN` is the same generated service token on both hosts.
- Server-only feature keys: `YOUTUBE_METADATA_API_KEY` enables title and chapter lookups in the player and watch history. It is separate from the Render search key. `GEMINI_API_KEY` enables Make This generation and Coach, including transcription.
- Transactional email, when enabled: `RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_UNSUBSCRIBE_SECRET`. Verify the sender domain and the email/password verification flow if email/password signup is in the release. Google sign-in through Firebase is independent of the legacy Gmail OAuth configuration.
- Existing Gmail endpoints, only if intentionally enabled and separately verified: `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `GOOGLE_OAUTH_REDIRECT_URI`, `GMAIL_TOKEN_ENCRYPTION_KEY`. The new Inbox works without them.

### Render environment variable names

- `YOUTUBE_DATA_API_KEY` for YouTube Data API v3 search.
- `YOUTUBE_SEARCH_SERVICE_TOKEN` for Vercel-to-Render authentication.
- `NODE_VERSION` for Node 24. Render supplies `PORT`; the service binds it on `0.0.0.0`.

Store secrets in the hosts' environment settings. Keep `.env.local`, private keys, Firebase exports, and test-account media outside Git. Use environment-specific tokens and config for any approved Preview. For local development, `npm run dev` still uses `YOUTUBE_DATA_API_KEY` when both bridge settings are absent. Local production builds use `npm run build` and `npm start`.

## Firebase steps requiring approval

1. In Firebase Authentication, confirm the Google provider is enabled. Under **Authentication → Settings → Authorized domains**, add the intended Vercel hostname and custom domain, plus a stable Preview hostname if using one. Keep `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` set to the Firebase web app's authentication handler domain. Render does not participate in the browser sign-in flow. [Firebase Google sign-in](https://firebase.google.com/docs/auth/web/google-signin).
2. Compare active Firestore and Storage rules with the repository's `firestore.rules` and `storage.rules` in the Firebase console. Review both rulesets and their target database and bucket, test them in a local emulator or approved staging project, then publish the reviewed rules in each console's **Rules** tab only after approval. Verify separately that the Storage bucket has no public IAM grant or public object download tokens for app uploads. The Firebase Admin SDK bypasses client rules, so test both the app’s authorized routes and direct client access. [Rules management](https://firebase.google.com/docs/rules/manage-deploy), [Firestore server client access](https://firebase.google.com/docs/firestore/security/rules-conditions).
3. Check the existing Storage bucket and billing status without changing either. Firebase requires Blaze for Cloud Storage access. If the existing project cannot use Storage, stop the release and get approval before changing its plan. [Firebase Storage billing requirements](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024).
4. Check Firestore indexes with real preview queries. In particular, check `project_photos` (`user_id`, `project_id`, `created_at DESC`), `tutorials` (`project_id`, `review_status`, `created_at ASC`), and `pattern_steps` (`tutorial_id`, `step_number ASC`). When Firestore reports a missing index, review the suggested definition against the existing database before approving creation. Keep legacy catalogue seed and email diagnostics out of deployment commands.

## Prelaunch gates

- Run `npm run build`, `npm run typecheck`, `npm run lint`, and `npm test` in the release checkout. `npm test` selects the offline test suite. `src/scripts/test-welcome-email.mjs` is a separate live diagnostic that can write to Firebase and send email. It has legacy LOOP assertions and needs a separate decision before use.
- With two authorized Google accounts and separate browser profiles, verify sign-in, refresh, sign-out, and sign-in again on the real Vercel hostname. Verify the host-only secure session cookie. Check onboarding preference edits and explicit clears, the dashboard topic, My library resume, and the private Inbox and Settings.
- Verify Render `/healthz` and a fresh search through the Vercel browser path. Confirm live YouTube results and pagination, fallback behavior when Render is unreachable, and that direct Render `/search` rejects requests with no service credential. Run one real player and watch-history metadata check on Vercel. Review quota settings for both provider keys.
- With account A, upload a non-sensitive Make This reference, save it, reopen the project and refresh. Compare the served image with the original bytes and confirm a real `users/<uid>/make_inspiration/` Storage object, rather than a Firestore fallback. Using account B and a signed-out browser, confirm the same app image URL is denied. Check direct Firebase Storage reads as A, B and guest according to the reviewed rules. Test reattachment for an older saved project missing a photo.
- With distinct non-sensitive photos, exercise A's Community post, Seller Tools draft, published listing and archive. Confirm B can load member-shared photos only when the record allows it. Confirm `community-shared` and `listing-shared` objects are inaccessible directly to client accounts. For progress photos, confirm B cannot mint A's signed URL or delete A's object. Existing progress-photo signed URLs are one-hour bearer links, so a copied URL can be used until expiry. If strict per-request account isolation is required for those progress photos too, replace signed URLs with an authenticated response before launch.
- Verify the supported upload sizes on the actual Vercel plan before launch. Listing uploads can send three 5 MiB files in a single request, and Community, project progress and Make This can each send a 5 MiB file. Standard Vercel Functions cap requests and responses at 4.5 MB. Vercel's larger-request beta requires a project opt-in, Node runtime and 4 GB function memory, and does not raise the response cap. The original Make This photo response can itself exceed the standard cap. If previews fail near the limits, approve bounded client uploads or a separately authorized media transport before launch. [Vercel limits](https://vercel.com/docs/functions/limitations), [larger-request beta](https://vercel.com/changelog/vercel-functions-now-support-request-bodies-up-to-20mib).
- Validate live Gemini generation and Coach (including microphone transcription) if in scope. Check mobile upload, real tutorial playback and resume, cross-user media isolation, likes and replies, and the recipient’s Inbox on the preview. No checkout, payouts, shipping, DMs, follows, or push notifications are part of this release.

## Endpoints for a later split

Pure public YouTube metadata is the next candidate. Leave private watch-history records, progress, workspace materials and user settings on Vercel. If moving metadata, send only validated public video IDs and evaluate whether that indirect disclosure is acceptable for history requests.

Keep sessions, auth callbacks, server actions, community mutations, private image reads, and owner-scoped project writes on Vercel. Keep the Vercel route as the browser-facing authorization and CSRF boundary before moving any provider-only AI work. A later media upload service needs short-lived owner- and purpose-scoped grants, size and content checks, private bucket IAM, and a recovery path for partially uploaded files. Signing or forwarding a request internally never replaces checking who may read or manipulate the resource.
