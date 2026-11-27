# PRD: Kloki Chat in React Native

## Problem Statement

Kloki Chat is a Flutter app,
a fork of zulip-flutter with Kloki sign-in, theme and tabs on top.
Kloki GO, the other Kloki mobile app, is React Native / Expo.
So the team keeps two mobile stacks, two toolchains, two ways of doing
theming, i18n, push, deploy and error reporting,
and nothing written for one app can be reused in the other.
Every chat change means switching to Dart and to a codebase
that mostly belongs to upstream Zulip.

From the user's side, Kloki Chat also looks like a different product family:
its look is the zulip-flutter look restyled,
not the Kloki GO design language.

## Solution

Rewrite Kloki Chat as an Expo / React Native app
built on the same setup as Kloki GO
(Expo Router, NativeWind with the Kloki GO tokens, React Query, openapi-fetch,
hand-rolled hr/en i18n, Firebase + Notifee, Honeybadger, fastlane deploy).

It is the same store app:
the update replaces the Flutter build under the existing listings
(`com.kodius.klokichat` on iOS, `konvo.kodius.com` on Android),
once it reaches feature parity with the Flutter app.
Users sign in again after the update; with Kloki sign-in that's one tap.

The app is restyled in the Kloki GO design language,
so the two apps look like one family.

Work happens on a long-lived `rn` branch in the kloki-chat repo.
Flutter `master` stays live and takes hotfixes until the cutover.

## User Stories

### Signing in and accounts

1. As a Kloki employee, I want to sign in to chat with my Kloki account in one tap, so that I don't need a separate chat password.
2. As a Kloki GO user, I want "Open chat" in Kloki GO to sign me in to Kloki Chat without a browser, so that switching apps is seamless.
3. As a user in several companies, I want to pick which organization's chat to open, so that I can reach every company I belong to.
4. As a user in several organizations, I want to switch between signed-in accounts, so that I can follow all of them from one app.
5. As a guest or store reviewer, I want to sign in with email and password to a `*.chat.kloki.app` organization, so that I can use chat without a Kloki account.
6. As a user, I want sign-in to reject servers that aren't Kloki chat servers, so that I can't be sent to a fake one.
7. As a user, I want to log out of an account, so that it stops receiving notifications on this phone.
8. As a user upgrading from the Flutter version, I want a clear sign-in screen after the update, so that I understand why I have to sign in again.

### Home and navigation

9. As a user, I want a home screen with Inbox, Feed, Channels, Direct messages and Menu tabs, so that I can reach every part of chat in one tap.
10. As a user, I want the Inbox to list my unread conversations grouped by channel and DM, so that I can catch up quickly.
11. As a user, I want a combined feed of all messages, so that I can read everything in one stream.
12. As a user, I want a list of my subscribed channels with unread counts, so that I can see where activity is.
13. As a user, I want to browse all channels and subscribe or unsubscribe, so that I can choose what I follow.
14. As a user, I want to see the topics of a channel with unread counts, so that I can pick a conversation.
15. As a user, I want a list of recent direct-message conversations, so that I can continue private chats.
16. As a user, I want to start a new DM or group DM by picking people, so that I can message anyone in the organization.
17. As a user, I want a Menu tab with my organizations, settings, and "Open Kloki GO", so that I can reach the rest of Kloki.
18. As a user, I want mentions and starred messages views, so that I can find messages that matter to me.

### Reading messages

19. As a user, I want to read a conversation as a smooth, fast scrolling list, so that long histories feel native.
20. As a user, I want the list to open at my first unread message, or at the newest, per my setting, so that I continue where I left off.
21. As a user, I want messages marked as read as I scroll past them, unless I turned that off, so that unread counts stay accurate.
22. As a user, I want to see new messages arrive live, so that the conversation feels real-time.
23. As a user, I want to see edits, deletions, moves and reactions of others live, so that what I read is current.
24. As a user, I want to see who is typing, so that I know a reply is coming.
25. As a user, I want older messages to load as I scroll up, so that I can read the full history.
26. As a user, I want recipient headers and date separators, so that I know where and when messages were sent.

### Message content

27. As a user, I want bold, italic, strikethrough, inline code, links, headings, lists, quotes and horizontal rules rendered properly, so that formatted messages read as intended.
28. As a user, I want code blocks with syntax highlighting, so that shared code is readable.
29. As a user, I want math (KaTeX) rendered natively, inline and as blocks, so that formulas display correctly.
30. As a user, I want @-mentions, group mentions and wildcard mentions highlighted, and mentions of me emphasized, so that I notice what's addressed to me.
31. As a user, I want Unicode and custom emoji shown inline, so that messages look as the sender wrote them.
32. As a user, I want spoilers that expand on tap, so that hidden content stays hidden until I choose.
33. As a user, I want tables rendered and horizontally scrollable, so that tabular data is readable.
34. As a user, I want global times shown in my time zone, so that meeting times are unambiguous.
35. As a user, I want image previews, inline images, video previews, embedded videos and website previews, so that media is visible without leaving chat.
36. As a user, I want to open images and videos in a full-screen lightbox with zoom, so that I can see details.
37. As a user, I want polls shown and votable, and new options addable, so that I can take part in team decisions.
38. As a user, I want links to chat narrows to open inside the app, and Kloki web links to open in Kloki GO, so that each link lands in the right place.
39. As a user, I want unsupported content shown as a readable fallback, so that nothing silently disappears.

### Writing messages

40. As a user, I want to send a message to a topic or DM and see it immediately (local echo), so that sending feels instant.
41. As a user, I want a failed send kept with a retry option, so that I don't lose what I wrote.
42. As a user, I want to pick or change the topic when writing in a channel, so that my message lands in the right conversation.
43. As a user, I want autocomplete for @-mentions, user groups, wildcards, :emoji:, and #channels and topics, so that I can reference things quickly.
44. As a user, I want to attach files, photos from my library, and camera shots, so that I can share media.
45. As a user, I want to edit my own message, so that I can fix mistakes.
46. As a user, I want to insert saved snippets, so that I don't retype common replies.
47. As a user, I want others to see that I'm typing, so that conversations flow.

### Acting on messages, topics and channels

48. As a user, I want to react with emoji and pick from an emoji picker, so that I can respond quickly.
49. As a user, I want to star, copy, quote, and share a message, so that I can keep and reuse it.
50. As a user, I want to see who has read a message, so that I know it was seen.
51. As a user, I want to report an abusive message, so that moderators can act.
52. As a user, I want to mark a topic resolved or unresolved, move it, and mute or unmute topics and channels, so that I can organize and silence conversations.
53. As a user, I want to mark a topic, channel or everything as read, so that I can clear unreads in bulk.

### People

54. As a user, I want to open someone's profile with their details, custom fields, and local time, so that I know who they are.
55. As a user, I want to see who is online, so that I know who might answer.
56. As a user, I want to set my status text and emoji, so that colleagues know my availability.

### Notifications

57. As a user, I want push notifications for DMs, mentions and followed topics, so that I don't miss what's for me.
58. As an Android user, I want notifications grouped per conversation in messaging style, with the sender's avatar and the Kloki color, so that they are easy to scan.
59. As an iOS user, I want notifications to show the sender and message as the server sends them, so that I can read them at a glance.
60. As a user, I want tapping a notification to open that conversation in the right account, so that I can reply immediately.
61. As a user, I want notifications for a conversation cleared when I read it, so that my notification shade stays relevant.

### Settings

62. As a user, I want light, dark, or system theme, so that the app suits my environment.
63. As a user, I want to choose whether links open in the in-app browser, so that I control how I browse.
64. As a user, I want to set first-unread vs newest anchor and mark-read-on-scroll, so that reading behaves the way I like.
65. As a user, I want the app in Croatian or English, following my device by default, so that I read it in my language.
66. As a user, I want to see my push token and app version, so that I can help support debug problems.
67. As a user, I want some account settings to change on the server with instant feedback, so that they follow me to other devices.

### Sharing

68. As a user, I want to share text, links, images and files from other apps into a chat conversation, so that I don't have to save and re-upload them.

### Team and operations

69. As a developer, I want the chat app on the same stack and conventions as Kloki GO, so that I can move between the apps without switching toolchains.
70. As a developer, I want Zulip API calls typed from the Zulip server's own OpenAPI spec, so that mistakes are caught at compile time.
71. As a developer, I want the same deploy flow as today (build, then submit with release notes), so that releasing chat doesn't change.
72. As a developer, I want crashes and errors reported to Honeybadger, so that I can find and fix problems.
73. As a developer, I want the Flutter app to keep shipping hotfixes until the cutover, so that users aren't stuck waiting for the rewrite.

## Implementation Decisions

**Repository and branch**
- A long-lived `rn` branch in kloki-chat. On it, the Expo app lives at the repo root and the Flutter tree is removed; the Flutter code stays readable through a git worktree of `master`. *(Assumed: layout on the branch; the branch itself was the user's choice.)*
- `docs/`, `release-notes/` and the fastlane metadata carry over. Docs get rewritten for RN as features land.
- At cutover `rn` becomes the default branch. Flutter `master` is kept under an archive name.

**Stack, copied from Kloki GO**
- Expo (same SDK as GO), Expo Router, TypeScript, pnpm, NativeWind with GO's tokens and the token consistency check, React Query, openapi-fetch, react-hook-form + zod where there are forms, Honeybadger, ESLint + Prettier, `node --test` for pure helpers, and the `.kai` conventions.
- Folder conventions follow GO: thin route files, `features/<name>/…`, shared `components/ui` and `components/primitives`, `lib/`.
- Design: the Kloki GO design language (tokens, components, typography), not the current Flutter look. *(User's choice.)* There is no Figma for the chat screens yet; screens are designed by adapting GO's components. *(Assumed.)*

**Identity in the stores**
- iOS bundle `com.kodius.klokichat`, Android package `konvo.kodius.com`, same signing keys, version numbers continuing above the Flutter build (30.1.0+120).
- URL schemes `konvo`, `kloki-chat` and `zulip`, with the `kloki-login` host and its `realm` / `token` / `session` parameters unchanged, so Kloki GO and the web sign-in keep working.

**Zulip API**
- Types are generated with openapi-typescript from the Kodius Zulip fork's `zerver/openapi/zulip.yaml`, the same way GO generates from boro. Kloki-only endpoints (JWT login) that the spec lacks are typed by hand.
- Zulip expects form-encoded bodies with JSON-encoded values; the client has a serializer for that, and Basic auth with the account's email and API key.
- The minimum supported server is the Kodius fork as deployed. Feature-level compatibility branches from upstream zulip-flutter are dropped. *(Assumed: every Kloki realm runs the same fork version.)*

**Kloki API**
- Organization picker and login-token calls go to the Kloki API with GO's `schema.d.ts` approach and its auth model (Kloki session token).

**Data model**
- A per-account in-memory store fed by `register` and the long-poll event queue, with backoff and re-register on queue expiry, as in the Flutter app.
- Domain modules mirror the Flutter substores: users, channels and subscriptions, messages, unreads, topics, recent DMs, recent senders, presence, typing, emoji, user groups, saved snippets, realm settings.
- React components subscribe to slices of the store (`useSyncExternalStore`-style selectors), not to React Query. React Query is used only for plain request/response calls (Kloki API, one-off Zulip fetches like read receipts). *(Assumed; plumbing choice.)*
- Message lists are per-narrow views over the store, which fetch history and apply events, as `MessageListView` does in Flutter.
- Nothing from the server is cached on disk. Accounts and global settings persist locally; API keys and the Kloki session live in the secure store. *(Assumed.)*

**Migration**
- The Flutter Drift database is not read. Users sign in again after the update. *(User's choice.)* The first launch shows the normal sign-in screen, with a short note for upgraders. *(Assumed: the note.)*

**Message content**
- Native rendering: Zulip's HTML is parsed into a typed node tree (same node kinds as the Flutter `content.dart`), and the tree is rendered with RN components. *(User's choice.)*
- KaTeX is laid out natively from the KaTeX HTML, as the Flutter app does.
- Syntax highlighting uses the server's Pygments spans, styled with the theme.
- Unknown nodes render as a visible fallback.

**Push notifications**
- FCM through the existing Firebase project, with direct sending from the Kodius Zulip server as today. No E2EE (it is off in Flutter too). No server changes.
- Android: data messages are displayed by the app with Notifee in messaging style, grouped per conversation and cleared on read (removal messages).
- iOS: no Notification Service Extension. iOS shows the APNs alert payload the server sends. *(User's choice.)* The trade-off, accepted: no avatars and no client-side reshaping on iOS.
- Token registration stays the same: the FCM token goes to `android_gcm_reg_id` on Android and to `apns_device_token` on iOS.

**i18n**
- Croatian and English only, with the GO-style hand-rolled message files. Device locale picks one, falling back to English. *(User's choice: hr + en. Assumed: the fallback.)* The other upstream languages are dropped.

## Out of Scope

- Reading the Flutter app's database or keeping users signed in across the update.
- iOS notification reshaping (avatars, communication notifications) and E2EE push.
- Languages other than Croatian and English.
- Upstream zulip-flutter sync: after the cutover the app no longer tracks upstream.
- Server changes to the Zulip fork or boro.
- Chat inside Kloki GO; the two stay separate apps.
- A shared package or monorepo with Kloki GO. Setup is copied, not shared.
- New features the Flutter app doesn't have.
- The old Konvo listings and their "move to the new app" prompt.

## Further Notes

- Kloki Chat has now been a zulip-mobile fork in RN (Konvo), then a Flutter fork, and is going back to RN. This time it is a rewrite on Kloki's own stack, not a fork, so upstream fixes no longer come for free. The parts that are the hardest to get right natively, and where Flutter had years of upstream work, are the message list (scroll anchoring, mark-as-read) and content rendering (KaTeX especially).
- iOS and Android identifiers differ: Android is `konvo.kodius.com`, not `com.kodius.klokichat`. The cutover has to target both listings with their existing keys.
- Until the cutover, every Flutter hotfix on `master` has to be checked against the `rn` branch, so the RN app doesn't ship without it.
- zulip-mobile (Zulip's archived RN app) is a second reference next to the Flutter code: its API types, event reducers and their tests carry over well to TypeScript. Its message list and content were a WebView, so they don't.
- Kloki GO's chat handoff (`konvo://kloki-login`, `canOpenURL`, store fallback) needs no change, as long as the scheme and parameters are kept.
