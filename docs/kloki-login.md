# Signing in with Kloki

Kloki's chat runs on a Zulip server
with one realm per company, at `https://<slug>.chat.kloki.app`
(dev `https://<slug>.chat.dev.kloki.app`).
People don't have a chat password:
their accounts come from Kloki, and they sign in through it.

The code is in `features/kloki-login/`.
The protocol is the Flutter app's, unchanged
(`lib/widgets/login.dart` on `master`).

## The first screen

The sign-in screen (`features/auth/components/sign-in-screen.tsx`)
asks for nothing:

* **Sign in through Kloki** (`beginWebSignIn` in `helpers/web-sign-in.ts`)
  opens Kloki's `<web host>/app/auth/chat?kloki_chat_otp=<pad>`
  in the in-app browser.
  The web host is `EXPO_PUBLIC_KLOKI_WEB_HOST`, `https://kloki.app` when unset.
  Kloki signs the person in if needed;
  then its `/api/chat-app-handoff` asks boro for the token
  of the company active in Kloki (`POST /api/chat/login-token`
  without `realm`) and redirects to
  `konvo://kloki-login?realm=…&token=…&session=…`:
  Kloki GO's sign-in link (below), plus the Kloki session
  (Kloki's own 30-day auth token), sealed with the pad.
  The app opens the session (`openKlokiSession`;
  the web's `sealForApp` seals it the same way), keeps it
  (`globalStore.klokiSession`, in the Keychain / Keystore,
  cleared when the last account is removed),
  and signs in with the token as from Kloki GO.
  A session in a link the app didn't ask for is ignored.

Not built yet (plan, Phase 13):
guest sign-in with a password, picking another organization,
and switching between companies with the Kloki session.

## From Kloki GO, without typing

Kloki GO opens the chat with a link like

```
konvo://kloki-login?realm=https://slug.chat.kloki.app&token=<jwt>
```

where the token is the 60-second JWT
Kloki issues for one realm and one person
(`POST /api/chat/login-token`).
The link lands on the `kloki-login` route
(`components/kloki-login-screen.tsx`), on a cold start
and with the app running, and `signInWithLink` handles it:

* The realm must be HTTPS on `<slug>.chat.kloki.app`
  or `<slug>.chat.dev.kloki.app` (`allowedRealm` in
  `helpers/kloki-login-link.ts`); any other link is refused
  before any request, so the token never goes to another server.
* With an account here already on that realm, for the token's e-mail,
  the app just goes to it, and the token goes unused.
* Otherwise it fetches the realm's server settings,
  makes a one-time pad, and posts the token and pad to
  `/accounts/login/jwt/` on the realm without following the redirect
  (`postKlokiJwtLogin`, which needs `expo/fetch` for that:
  React Native's `fetch` always follows redirects).
  The redirect's `zulip://login?…` carries the API key,
  XORed with the pad (`helpers/web-auth-payload.ts`).
  No browser and no sign-in page are shown.
* If any of that fails (an expired token, the server unreachable),
  the screen offers *Sign in here* and
  *Back to Kloki GO* (`klokimobile://`).

To try it on a simulator, get a token from Kloki
and open the link within a minute.
On dev, with the test account, that is two requests:

```bash
T=$(curl -s -X POST https://dev-api.kloki.app/api/sessions/v2/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"<dev account>","token":"<dev code>"}' | jq -r .auth_token)
curl -s -X POST https://dev-api.kloki.app/api/chat/login-token \
  -H 'Content-Type: application/json' -H "Authorization: Bearer $T" \
  -d '{"source":"go"}'
# → { "token": "…", "realm_url": "https://slug.chat.dev.kloki.app", … }

xcrun simctl openurl booted \
  'konvo://kloki-login?realm=https://slug.chat.dev.kloki.app&token=…'
adb shell am start -a android.intent.action.VIEW \
  -d 'konvo://kloki-login?realm=https://slug.chat.dev.kloki.app&token=…'
```

## Scheme

The app opens sign-in links under two schemes:
`kloki-chat://kloki-login?…`, the name to use from now on,
and `konvo://kloki-login?…`, the scheme of Konvo, the app before the Flutter one.
Both are in `scheme` in `app.json`,
and `KLOKI_LOGIN_SCHEMES` in `helpers/kloki-login-link.ts` accepts both.

`konvo://` stays until nothing sends it any more:
Kloki GO versions that only know `konvo://`,
and Kloki web's `/api/chat-app-handoff`, which redirects to `konvo://`.
Order of the move:

1. This app registers both (done in the Flutter app, 2026-11-13).
2. Kloki GO asks for `kloki-chat://` first and falls back to `konvo://`,
   and declares both in its query lists.
   The web handoff switches to `kloki-chat://`.
3. **When releasing a new Kloki Chat, check whether `konvo://` can go:**
   only once every Kloki GO in use is past step 2.
   Then drop it here (`app.json`, `KLOKI_LOGIN_SCHEMES`) and in Kloki GO.

The `zulip` scheme is registered too, as in the Flutter app,
for a browser sign-in's `zulip://login` redirect.
Nothing uses it yet.

## Tests

The link, the redirect payload and the session seal are tested
next to their helpers (`features/kloki-login/helpers/*.test.ts`).
The server side is tested in the Kloki fork of Zulip
(`test_kloki_jwt_from_konvo_*` in `zerver/tests/test_auth_backends.py`).
