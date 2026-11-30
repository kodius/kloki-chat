# Releasing Kloki Chat

This is the Kloki release process for the App Store and Google Play.

Everything goes through `scripts/deploy`, which wraps fastlane
(`fastlane/Fastfile`).
It asks what to do, which platform, and which version, then runs the lanes.


Before every release, check [kloki-login.md, "Scheme"](kloki-login.md#scheme):
the old `konvo://` sign-in scheme is waiting to be dropped.


## Build, test, Submit

There is one build, with no environments:
every build talks to the production Kloki servers.
"Internal" and "production" are the same binary,
handed to different people.

| | **Build** puts it on | **Submit** sends the same build to |
|---|---|---|
| iOS | TestFlight (internal testers) | App Store review |
| Android | Play **internal** track | Play **production** |

Nothing a Build uploads is public.
Submit promotes the exact build that was tested,
and it is the step that uploads the What's New text,
from `release-notes/<version>/`.
See [release-notes/README.md](../release-notes/README.md).

Both stores release on their own once review approves the build.


## Store apps

| | iOS | Android |
|---|---|---|
| Store name | Kloki Chat – Team Chat | Kloki Chat |
| ID | `com.kodius.klokichat`, Apple ID 6833812526 | `konvo.kodius.com` |
| Account | Kodius d.o.o., team `N53842DU2C` | Kodius Play Console |

The two IDs differ: fastlane has `IOS_APP_ID` and `ANDROID_APP_ID`.
Android kept Konvo's Play listing.
iOS moved to a new public app in November 2026:
Konvo's App Store app (`konvo.kodius.com`) was a private Custom App,
which Apple does not make public.
The iOS app group is `group.com.kodius.klokichat`.
The share extension (`com.kodius.klokichat.share-extension`) hands what was shared
to the app through it, and the Flutter app's database, deleted at the first launch, was there
(`features/upgrade/`).

Kloki GO links to the App Store app by
`EXPO_PUBLIC_KONVO_APP_STORE_ID` in kloki-mobile.


## Push notifications

See [push-notifications.md](push-notifications.md).


## Moving iOS to the new app: remaining steps

Done: bundle ID, app group, fastlane;
the Firebase iOS app for `com.kodius.klokichat`
(project renamed `kloki-chat`, still `konvo-fb886`),
whose App ID is in `kFirebaseOptionsIos`,
with the APNs key uploaded;
and the App Store ID in kloki-mobile.
Still to do, on the Mac:

1. `scripts/deploy` → iOS → Build.
   Automatic signing registers `com.kodius.klokichat.NotificationService`
   and the app group.
   The version waiting in App Store Connect is 28.1.6.
2. On a real iPhone, from TestFlight:
   the token in Settings is an FCM token (`…:APA91b…`), not hex,
   and a message from another account shows a notification.
3. Before the first Submit, App Review needs, for a public chat app:
   a demo account, reporting content and blocking users (guideline 1.2),
   and deleting the account in the app (5.1.1(v)).
   The review notes should say that it is a B2B app for many companies,
   the companion of Kloki GO.
4. Take `konvo.kodius.com` off sale once users have moved.

Then delete this section.


## One-time setup

1. `brew install fastlane`
2. Copy `fastlane/.env.example` to `fastlane/.env` and fill it in.
   The file says where each value comes from.
   The App Store Connect key and Play service account
   can be the same ones kloki-mobile uses.
   Keep the `.p8` and the JSON key outside the repo.
3. For Android, the upload keystore: its path, passwords and alias
   go in `fastlane/.env` (`ANDROID_KEYSTORE_*`).
   Keep the keystore outside `android/`:
   that folder is generated, and every build deletes it.
   Neither is in the repo; ask whoever does releases.
4. For iOS, be signed in to the Kodius team in Xcode,
   so automatic signing can create the distribution profiles.


## What a build does

- reads the last build number off the store, adds 1, and writes it to `app.json`
  (`ios.buildNumber` or `android.versionCode`), with the `version`
- `pnpm install`, then `expo prebuild --clean` for that platform,
  which regenerates `ios/` or `android/` from `app.json`
- fastlane's `build_app`, or Gradle's `bundleRelease`,
  with the production servers set whatever `.env` says
- uploads the IPA to TestFlight, or the AAB to the internal track
- tags the commit it built from (`v30.1.0-ios.121`) and pushes the tag;
  Submit adds `v30.1.0` on that commit

Commit the `app.json` the lane changed, as `version: 30.1.0`.

Apple takes 10 to 20 minutes to process an iOS build
before internal testers get it.

The Honeybadger key is the one thing a build takes from the repo's `.env`
(`EXPO_PUBLIC_HONEYBADGER_API_KEY`). Without it the app runs, and reports no crashes.


## Versions

`version` in `app.json` is what the stores print.
The script offers the next one rather than asking you to type it,
and refuses anything below the current value.
The build numbers are never typed, and each platform has its own.
Don't edit any of the three by hand.


## Review notes

Both stores sign in with a review account.
Its sign-in steps are in App Store Connect's *App Review Information*
and in Play Console's *App content → Sign in details*.
Keep them matching what the app's first screen shows:
tap *Guest sign-in*, then log in with the email and password.
The organization is `https://kodius.chat.kloki.app/`.

Screenshots and the rest of the listing are not touched by the lanes;
see [store-screenshots.md](store-screenshots.md).


## By hand

If fastlane can't be used, set the version and build number in `app.json`
(both stores reject a build number they've already seen), then:

```bash
export EXPO_PUBLIC_ENVIRONMENT=production
export EXPO_PUBLIC_KLOKI_WEB_HOST=https://kloki.app
export EXPO_PUBLIC_KLOKI_API_HOST=https://api.kloki.app

npx expo prebuild --platform android --clean
(cd android && ./gradlew bundleRelease \
  -PANDROID_KEYSTORE_PATH=… -PANDROID_KEYSTORE_PASSWORD=… \
  -PANDROID_KEY_ALIAS=… -PANDROID_KEY_PASSWORD=…)

npx expo prebuild --platform ios --clean
open ios/KlokiChat.xcworkspace   # Product → Archive, then the Organizer
```

The bundle is `android/app/build/outputs/bundle/release/app-release.aab`.


## The first React Native release

It installs over the Flutter app as an ordinary update,
and everyone has to sign in once more: nothing of the old app's data is carried over.
At its first launch the app deletes the Flutter database (it holds the old API keys)
and says on the sign-in screen why (`features/upgrade/`).
What the two apps do differently is listed in [parity.md](parity.md).
Delete this section a few releases later, with `features/upgrade/`.
