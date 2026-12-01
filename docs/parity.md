# Parity with the Flutter app

What the React Native app (`rn`) does compared with the Flutter app (`master`)
it replaces, by the user stories of [the PRD](../prd/react-native-rewrite.md).
The detail of what was built and seen running is in
[the plan](../plans/react-native-rewrite.md), phase by phase.

This is the checklist of the plan's Phase 16.
The app doesn't have to match the Flutter app: where iOS has its own way, it follows iOS.
The differences listed here are known and accepted unless one turns out to be missed in use;
what has to happen before a release is the first section.
Delete this file once the Flutter app is archived.

Status: **done** was seen working on the iOS simulator against the dev realm;
**done, not seen** is built and covered by tests, but the dev setup couldn't show it.


## Not checked anywhere yet

These hold for every row below and are the first things to do before a release:

- [ ] **Android on a real phone.** One pass was made on the emulator (Pixel 9 Pro, Android 17,
  1 Dec 2026), in a development build, light and dark: the tabs, a DM, a channel and a topic,
  sending, the keyboard and the growing field, a message's actions, the emoji picker, the lightbox,
  formulas, the topic list and a topic's actions, all channels, new message, the profile, settings,
  mentions, organizations, a picture and a video uploaded from the library, a photo taken
  with the camera, a video played, Croatian, and text shared in from outside and sent.
  Still owed on a phone: a release build and the scroll measurement of Phase 3b.
- [ ] **Push notifications**, start to finish. Only production organizations send any,
  and simulators receive none. To check on two phones: delivery, the Android grouping,
  the tap opening the conversation, removal when read, the token going away on sign-out.
- [ ] **Installing over the Flutter build** on both platforms: the note on the sign-in screen,
  and the old database gone.
- [ ] **A store build** made with `scripts/deploy`. The lanes were ported from Flutter
  to Expo and never run.


## Signing in and accounts (stories 1–8)

| | Story | Status |
|---|---|---|
| 1 | Sign in through Kloki | done |
| 2 | Kloki GO's link signs in without a browser | done |
| 3 | Pick a company's chat | done, not seen: the test user has one company |
| 4 | Switch between signed-in accounts | done |
| 5 | Guest sign-in with e-mail and password | done, not seen succeeding: refusal of other servers was seen, a real guest account wasn't tried |
| 6 | Only Kloki chat servers | done |
| 7 | Log out | done |
| 8 | Note for people upgrading | done, not seen: needs an install over the Flutter build |


## Home and navigation (9–18)

All done. Not seen: pinned, private and muted channels (the dev realm has one channel).

Differences:

- [ ] **Search** by keyword isn't there. The Flutter app has none either, so nothing is lost.
- [ ] A message that gets a mention or a star while the Mentions or Starred list is open
  shows the next time the list opens.


## Reading messages (19–26)

All done. Not seen: the typing indicator between two people
(the dev realm is shared, and only the developer's own account was used).

Differences from the Flutter app:

- [ ] **Recipient and date headers don't stick** to the top while scrolling.
- [ ] **No button to jump to the newest message** after scrolling up.
- [ ] **Muted users**: their messages show like anyone's. The Flutter app hides them.
- [ ] A message moved *into* an open list shows the next time the list opens.
- [ ] A stalled connection is noticed by the poll's timeout,
  not at once on a network change.


## Message content (27–39)

All done. Not seen on screen, covered by parser tests:
group mentions, custom emoji, website previews, images in the flow of text, GIFs.

- [ ] **Formulas**: the supported set is the Flutter app's.
  Fractions, roots and some symbols show as TeX source, as they do there.
- [ ] Pinch zoom in the lightbox was built and not tried (the simulator has no second finger
  to speak of).


## Writing messages (40–47)

All done. Not seen: the camera, the file picker, sending in a group DM.

- [ ] **Saved snippets** can be inserted, not made or changed (the Flutter app can).


## Acting on messages, topics and channels (48–53)

All done. Renaming and resolving a topic were not tried on device:
in the shared channel either notifies everyone.

- [ ] **Who reacted** isn't listed on a long press of a reaction.
- [ ] **Follow / unfollow a topic** isn't offered; mute and unmute are.
- [ ] Moving a topic to *another channel* isn't offered; renaming it is.


## People (54–56)

All done. Not seen: custom profile fields (the test account has none).

- [ ] A person's **status emoji isn't shown beside their name** in lists and messages,
  only on their profile.


## Notifications (57–61)

Built; see "Not checked anywhere yet".
iOS shows what the server sends, with no service extension, as the PRD decided.


## Settings (62–67)

All done.


## Sharing (68)

- Android: done. Seen on the emulator with shared text; pictures and files weren't tried.
- iOS: a share extension (`com.kodius.klokichat.share-extension`, made by `expo-share-intent`),
  which hands what was shared to the app through the app group.
  The first store build registers its bundle id and profile by automatic signing.


## Team and operations (69–73)

| | Story | Status |
|---|---|---|
| 69 | Same stack as Kloki GO | done |
| 70 | Typed Zulip API | done: requests from the server's spec, responses by hand, since the spec marks no response field as required |
| 71 | Same deploy flow | ported, never run |
| 72 | Honeybadger | done; the production key has to be in `.env` when a store build is made |
| 73 | Flutter keeps shipping until the cutover | `master` is untouched |
