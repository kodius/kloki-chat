# Plan: Kloki Chat in React Native

> Source PRD: prd/react-native-rewrite.md

## Architectural decisions

Durable decisions that apply across all phases:

- **Branch**: long-lived `rn` in kloki-chat, with the Expo app at the repo root. The Flutter code is read through a git worktree of `master`. Every Flutter hotfix on `master` is checked against `rn`.
- **Stack**: same as Kloki GO. Expo Router, TypeScript, pnpm, NativeWind with GO's tokens, React Query, openapi-fetch, Honeybadger, ESLint + Prettier, `node --test`, `.kai` conventions.
- **App identity**: iOS `com.kodius.klokichat`, Android `konvo.kodius.com`, existing signing keys, build numbers above 120. Schemes `konvo`, `kloki-chat`, `zulip`. Sign-in link `konvo://kloki-login?realm&token[&session]`.
- **Routes** (Expo Router):
  - `(auth)`: sign-in, add account (guest password), organization picker.
  - `(tabs)`: inbox, feed, channels, dms, menu.
  - Stack screens: narrow (channel / topic / DM / mentions / starred / combined), channel topics, all channels, profile, settings, lightbox, new DM, share target.
  - Route params carry `accountId` plus the narrow, so notifications and links can address any account.
- **Zulip API**: types from the Kodius Zulip fork's `zerver/openapi/zulip.yaml` via openapi-typescript. Form-encoded bodies with JSON-encoded values. Basic auth with email + API key. Kloki-only endpoints are typed by hand.
- **Kloki API**: GO's generated `schema.d.ts` approach, for profiles, switch-profile and the chat login token.
- **Key models**:
  - `Account` (realm URL, realm name and icon, user ID, email, API key, server version and feature level), with persistence in local storage and the API key in the secure store.
  - `GlobalSettings` (theme, browser, first-unread anchor, mark-read-on-scroll, language, Kloki session).
  - A per-account store built from `register` and kept current by the event queue, split into domain modules. Components subscribe through selectors.
  - `MessageListView` per narrow.
  - A content node tree parsed from Zulip HTML.
- **Data flow**:
  - Server data is never written to disk.
  - React Query only for request/response calls, never for state the event queue owns.
- **Push**:
  - FCM token registered through `android_gcm_reg_id` on Android and `apns_device_token` on iOS.
  - Android displays notifications itself with Notifee. iOS shows the server's alert payload, with no NSE.
- **Native first** (asked for on 2026-11-27): as many native elements as possible. The native stack header with its back button and swipe-back, native tabs, sheets, context menus, alerts, pickers and search bars; a custom component only where the native one can't do the job. Applies to every phase, and to the screens already built (the conversation screen's hand-drawn header is to be replaced by the native one).
- **i18n**: hr + en, hand-rolled as in GO.
- **References**: Flutter `master` (worktree) is the reference for behavior and UI logic. zulip-mobile (`github.com/zulip/zulip-mobile`, archived RN app, clone to `../zulip-mobile`) is the reference for JS-side API types (`src/api/`, Flow → TS), event reducers and their tests, and narrow/unread logic. Its message list was a WebView, so it is not a reference for list rendering or content. From both references only logic and test cases carry over: no code is copied, and none of zulip-mobile's technology (Redux, Flow, its folder structure, its libraries) is brought in. Everything is written fresh on the GO stack.

---

## Phase 1: App shell on the branch

**User stories**: 69, 72, 73
**Model**: Opus 5.5

### What to build

Create the `rn` branch with an Expo app at the root, set up the way Kloki GO is: tokens, theme provider, fonts, i18n, Honeybadger, lint and format, typecheck, helper tests, dev/prod app config with the dev icon.
Keep the real bundle ID and package name, and register the URL schemes.
The app launches on both platforms to an empty, themed sign-in screen in hr or en.
Write a short doc on running it and on reading the Flutter reference through a worktree.

### Acceptance criteria

- [x] App builds and launches on an iOS simulator and an Android emulator with the production identifiers. On Android it installs as an update over the Flutter build (same package, same debug key).
- [x] `typecheck`, `lint`, `format:check`, `check:tokens` and `test` all pass.
- [x] Light and dark theme follow the device, switching live. The UI language follows the device locale (hr / en).
  Two fixes were needed. On iOS, `plugins/with-key-window-appearance` makes RN read the real appearance under the scene lifecycle. On both platforms, a patch to react-native-css passes `inlineVariables: false` from `metro.config.ts` to its compiler, which otherwise baked every `--color-*` token into its light hex at build time. Verified on iOS and Android.
- [ ] A thrown test error shows up in Honeybadger from a release build.
  **Open**: needs a Kloki Chat project in Honeybadger and its key in `.env` / `.env.production`.
- [x] Opening `konvo://kloki-login?...` launches the app (iOS and Android).

---

## Phase 2: Kloki sign-in to a live account

**User stories**: 1, 2, 6, 8, 70
**Model**: Fable 5.2

### What to build

This is the end-to-end tracer.
"Sign in through Kloki" opens the Kloki web auth. The `konvo://kloki-login` redirect, or Kloki GO's link, is handled by posting the JWT to the realm's JWT login.
The realm is checked against the Kloki allow-list. The account is stored, and the app registers an event queue.
A placeholder home shows the realm name, my name, and a live connection state.
Generate the Zulip API types and build the API client with its serializer, auth and error handling.

### Acceptance criteria

- [x] Signing in from the app's button, and from Kloki GO's "Open chat", both land on the placeholder home, signed in. (Against dev. The link with a fresh token: iOS and Android. The full browser sign-in, session included: iOS only so far.)
- [x] Non-Kloki realms in the link are rejected with an error, before any request.
- [x] The account survives an app restart, and the API key is in the secure store.
- [x] The event queue polls, retries with backoff, and re-registers after queue expiry; a debug view shows the events. (Live polling seen on device; retry, expiry and revoked-key paths are covered by tests against a fake server.)
- [ ] The sign-in screen tells upgraders why they need to sign in again.
  **Moved to Phase 16.** Knowing someone upgraded means finding the Flutter database, which on iOS sits in the app group container. That check belongs with deleting that database (it holds the old API keys), at the cutover.

### Decisions made here

- Responses are typed by hand (`lib/zulip/types.ts`): the server's OpenAPI file marks no response field as required. The generated types cover requests.
- The JWT sign-in uses `expo/fetch` with `redirect: "manual"`; no native module was needed.
- Stores are mutable classes with a version counter (`Notifier` + `useWatch`), not immutable state.
- Per-account screens are under `/account/[accountId]/`.
- `EXPO_PUBLIC_KLOKI_WEB_HOST` picks Kloki's web for the browser sign-in (production when unset).
- Not done yet: aborting a stalled poll on a network change (the Flutter app does, through a connectivity monitor). The poll's timeout covers it meanwhile, more slowly.

---

## Phase 3: DM list and a DM conversation

**User stories**: 15, 19, 22, 25, 26, 40, 41
**Model**: Opus 5.5

### What to build

The first chat slice, with plain paragraphs only:

- The DMs tab lists recent conversations, updated live.
- Opening one shows its message list, with history fetched on scroll-up, sender and date headers, and new messages arriving live.
- The compose box sends with local echo. A failed send stays visible with a retry option.

This phase builds the per-account store modules (users, messages, recent DMs) and the narrow-based message list view.

### Acceptance criteria

- [x] Recent DMs update live when a message arrives from any client. (Seen with a sent message and a bot's reply; a message from another device on its own not tried yet.)
- [x] Scrolling up loads older messages without the list jumping. (Covered by tests; on device the conversations tried had under 100 messages, so all came in the first fetch.)
- [x] A sent message appears immediately and becomes the server copy without a flicker.
- [x] A send that fails offline can be retried. (Covered by tests; not tried offline on device.)
- [x] Helper tests cover the store's handling of the message and DM events.

### Decisions made here

- The outbox lives per account in the global store, outliving the account's stores, so a failed message survives a lost event queue. A message the server took but whose event never came is dropped with the old store: the new store fetches it.
- A local copy shows at once (the Flutter app waits 500 ms before showing one). Sending, failed and retry are on the message row.
- Message lists are opened by the screen and closed with it (`MessageStore.openView`); every open list gets each message event.
- Message text is plain until Phase 6 (`htmlToText`).
- The conversation screen draws its own header, so the keyboard handling (`react-native-keyboard-controller`) needs no offset.
- Until the tabs exist, the account opens on the DM list; the event log moved to a debug screen behind the bug icon.

---

## Phase 3b: Spike — message list at scale

**User stories**: 19, 20, 21 (risk check, no new user-facing scope)
**Model**: Fable 5.2

### What to build

A time-boxed spike (about a week) on the riskiest part, before building breadth:
a narrow with 500+ real messages, rendered with a first cut of the content parser (paragraphs, inline formatting, mentions, emoji, code blocks, images),
opening at the first unread, loading older and newer messages at both ends, and marking messages read as they scroll past.
Compare list implementations (FlashList vs. FlatList, inverted vs. not) and pick one.
Ends with a go / no-go note in the plan.

### Acceptance criteria

- [ ] On a low-end Android phone, scrolling through 500+ mixed messages holds ~60 fps without blank cells.
  **Not measured.** The Android emulator on the dev Mac stalled under load every time, release build included, and there was no phone attached. What was seen: on the iOS simulator, in a *development* build, the on-screen meter (`EXPO_PUBLIC_PERF_HUD=1`) read 59–60 fps on the JS thread, 0–1 frames dropped per two seconds, in the screenshots taken while and after flinging through 600 mixed messages. That is a handful of samples, not a recording. A release build on a real low-end Android is the one check still owed; do it before Phase 6 leans on the renderer.
- [x] Opening at the first unread lands on it without a visible jump, and loading older messages keeps the scroll position. (iOS, Legend List: the three opens tried all landed on the marker, and two prepends of 100 messages measured 0.0 and 0.3 pt of movement. A third run did not finish.)
- [x] Mark-as-read fires for the messages that were on screen. (iOS, checked against the server: the four on screen became read, the fifth did not.) Changed on purpose from "exactly": a message seen also marks every loaded one above it, because marking only what settled left 47 unread behind a fast fling to the end.
- [x] Decision recorded, below.

### Outcome: go, with Legend List

**Native content rendering stays the plan.** The parser and renderer written for the spike draw paragraphs, inline formatting, links, mentions, emoji, code blocks with highlighting, quotes, lists, headings, tables and image previews natively, and scroll smoothly in the conditions that could be tested.

**The list is Legend List (`@legendapp/list`), not FlashList.** Oldest at the top, not inverted.
- FlashList v2 did not keep the scroll position when older messages were prepended near the screen: the content moved by 27 to 177 pt in most runs. The cause is in the library: after a data change it ignores scroll events for 100 ms, and a second correction in that window is computed from a stale offset, so it starts tracking the wrong row. A patch for that one spot was tried and was not enough.
- Legend List, same test, same rows: 0.0–0.3 pt. It is pure JS (no native module), opens at an index, fetches at both ends, and pins to the end for new messages.
- The inverted `FlatList` of Phase 3 was not a candidate: it cannot open in the middle of a list of rows of unknown height.

**Rules the list depends on** (in `buildListItems` and `message-list.tsx`):
- A row never changes because older messages arrived. No date row above the first loaded message until it is known to be the conversation's first; the message that was first when a batch came in keeps showing its sender.
- The header above the messages has a fixed height, spinner or not.
- Content is drawn with plain style objects from one theme per screen, not class names, and parsed once per message (`content-cache.ts`).

**How it was measured**, to repeat it: `scripts/dev/seed-messages.mjs` fills the dev test account's DM-with-self (600 varied messages, the last 150 unread; `reset-unread` and `unread` modes restore and report the unread state). The position test slowed the fetch of older messages down, took a screenshot before and after the batch landed, and compared them row by row.

**Left for later**
- The low-end Android measurement, above.
- Once, during the tests, the app showed the sign-in screen while its account was still in storage; a relaunch showed it signed in. Not reproduced. Watch for it.
- Uploaded images are fetched with the account's `Authorization` header; the server's temporary-URL route would be cleaner (Phase 7).

---

## Phase 4: Channels and topics

**User stories**: 12, 13, 14, 42
**Model**: Opus 5.5

### What to build

- The Channels tab lists subscriptions with unread counts and colors.
- A channel's topic list leads to a topic narrow and the channel narrow.
- An all-channels page subscribes and unsubscribes.
- Compose in a channel has a topic field.

### Acceptance criteria

- [x] Subscriptions, topics and counts update live from events.
- [x] Sending in a channel narrow asks for a topic. Sending in a topic narrow goes to that topic.
- [x] Subscribing or unsubscribing from the all-channels page updates the Channels tab.

### Decisions made here

- **The tab bar started here**, not in Phase 5: native tabs (`NativeTabs`) with Channels and Direct messages, SF Symbols on iOS and Material icons on Android. Each tab is a stack of its own with the native large title. Screens pushed from a tab go on the account's stack, above the tab bar. Phase 5 adds Inbox, Feed and Menu.
- **The unreads model was built here** too, because the channel and topic counts need it: topics and DMs from `unread_msgs`, kept by `message`, `update_message_flags`, `update_message` (moves, mentions) and `delete_message`. Phase 5 builds the Inbox and bulk mark-as-read on it.
- **Routes**: a channel's messages are `channel/[channelId]`, one topic's are the same route with `?topic=` (a topic's name can be empty or hold a slash, so it can't be a path segment). `channel/[channelId]/topics` is the topic list, `all-channels` the page to join and leave.
- **As in the Flutter app**, tapping a channel opens all its messages, with a header button to its topics; the topic list has one back to the channel's messages. In a channel's list each run of a topic has a row naming it, which opens the topic.
- **A channel's list leaves out its muted topics.** Fetching goes on from where the last batch ended, not from the last message shown, so a batch of only muted messages can't stall it.
- **The topic field**: required when the realm says so (`realm_mandatory_topics`); otherwise empty means the realm's "general chat" topic. It keeps its value after a send. Topic autocomplete comes with Phase 9.
- **Header buttons** are native bar buttons with SF Symbols on iOS (`Stack.Toolbar`). On Android that API needs Jetpack Compose from `@expo/ui`, so there the button is an icon in the native header's right slot.
- **Joining and leaving** is a native switch per channel. Leaving a private channel asks first, since coming back needs an invitation.
- After sending, the list scrolls to its end.

### Not checked

- **Android**: the tabs, headers and screens of this phase were only run on the iOS simulator (the emulator on this Mac stalls). To be run on a real phone with the Phase 3b measurement.
- **Several channels, a pinned and a private one, a muted channel**: the dev realm has one channel and the test account may not create more. Those paths are covered by tests of the store, not seen on screen.
- Moving and deleting messages don't change an open message list yet (Phase 10); the counts and the topic list do follow.

---

## Phase 5: Unreads, inbox and the other narrows

**User stories**: 9, 10, 11, 18, 20, 21, 53
**Model**: Opus 5.5

### What to build

- The unreads model is built from register and kept current by events.
- The Inbox tab groups unread DMs and channel topics.
- The Feed tab shows the combined feed, plus mentions and starred narrows.
- The message list opens at the first unread or the newest, per setting, and marks messages read as they scroll past, unless that is turned off.
- Bulk mark-as-read works for a topic, a channel, or everything.
- The tab bar is complete, in GO style, with Menu as a placeholder.

### Acceptance criteria

- [x] Unread counts match the web client on the same account. (Checked against the server: the counts shown were the ones seeded and the ones `is:unread` returns, muted topic left out. Not compared side by side with the web app.)
- [x] Reading on another device clears unreads here, live. (Marked a topic read through the API; the Inbox and the tab badge dropped at once.)
- [x] The first-unread anchor lands on the right message in a long topic. (180 messages, the last 50 unread: opened with the marker above the 131st.)
- [x] Mark-as-read on scroll can be turned off.

### Decisions made here

- **Tabs**: Inbox (the account's home), Feed, Channels, DMs, Menu. Inbox and DMs carry a badge with their unread count.
- **Three more narrows**: combined feed, mentions, starred. None has a compose box. Their lists name the conversation above each run of messages (channel and topic, or the DM's people), and that row opens the conversation.
- **The combined feed leaves out what is muted**: muted topics, and muted channels except their unmuted or followed topics. Mentions and starred show everything they match.
- **Two settings, as in the Flutter app**, each "always / only in conversations / never", default "only in conversations": open at the first unread message, and mark as read on scroll. A conversation is a topic or a DM; a channel's list, the feed, mentions and starred are not. They are kept on the device (`settings` in the key-value store) and changed from the Menu tab until Phase 14 gives settings a screen of their own.
- **Mark all as read** is a button at the end of a list that has unread messages. It works in batches of 1000 through `messages/flags/narrow` with `is:unread` added. A view across conversations asks first.
- **The Inbox** folds a channel's topics under its row. Which channels are folded is kept only while the screen lives.
- **Menu** holds the account, Mentions, Starred, the two settings, connection details and sign out. It is a placeholder in content, not in place: Phases 13 and 14 fill it.

### Not checked

- **Starred** has nothing to show: starring a message comes with Phase 10.
- **A flag changing on a message doesn't add it to an open Mentions or Starred list**; it shows the next time the list opens.
- **Android**, as in Phase 4.

---

## Phase 6: Rich content I (text formatting)

**User stories**: 27, 28, 30, 31, 32, 33, 34, 38, 39
**Model**: Fable 5.2

### What to build

- An HTML-to-node-tree parser covering the Flutter app's block and inline node kinds.
- Native renderers for the text-side nodes: paragraphs, headings, lists, quotes, rules, strong/em/del, inline code, code blocks with Pygments spans, mentions (self-mention highlighted), Unicode and custom emoji, spoilers, tables, global times, and links.
- Link handling: internal narrow links open in the app, Kloki web links go to Kloki GO, other links open per the browser setting.
- Unknown nodes render as a visible fallback.

### Acceptance criteria

- [x] Parser tests use HTML fixtures taken from the Flutter app's content test cases. (The HTML of its mention, emoji, time, link, audio, math, list, spoiler, code block, table and rule cases; the expectations are written for this app's nodes.)
- [x] A test message using each construct renders correctly in light and dark. (`scripts/dev/seed-content.mjs` sends them to the DM with oneself; looked at on the iOS simulator in both themes.)
- [x] A link to a narrow opens that narrow. A kloki.app link opens Kloki GO, or the store if GO isn't installed. (With GO installed it opened GO. Without it the link opens in the browser, not the store: see below.)
- [ ] A list of a few hundred formatted messages scrolls without dropped frames on a mid-range Android phone. **Not measured**, as in Phase 3b: it needs a real phone.

### Decisions made here

- **White space follows HTML**: a line break in the server's HTML is a space, only `<br>` breaks a line, and inline content found where blocks are expected (a list item's text) becomes a paragraph.
- **More lenient than the Flutter parser** where it gave up on a whole block: a code block with highlighted lines or a token type not known is still drawn as code, its known tokens colored.
- **Mentions**: one of the reader, or a wildcard, has a background; others are only colored. Whether the reader is in a mentioned group isn't looked at yet (user groups come with Phase 11).
- **Math is its TeX source in code style** until Phase 8 draws it. The parser already tells inline from display math, and splits a paragraph around display formulas.
- **Audio is a link to the file**, as in the Flutter app.
- **Links**: one into the realm's own `#narrow/…` opens that narrow in the app, at the message it names (`near`, `with`). The old channel-by-name and `pm-with` forms are read too. A `kloki.app` / `dev.kloki.app` link is handed to the system, which opens Kloki GO when installed (GO claims those links) and the browser otherwise; this is what the Flutter app does, and the plan's "or the store" is dropped for it. Other web links open per a new setting (in-app browser by default, or the browser app), changed from the Menu.
- **A message list can open at a given message** (`?near=` on the route). It shows no marker there yet.
- **`--card` got a dark value** in `global.css`: Kloki GO has none, and the compose box and buttons were white in the dark theme.

### Not checked

- **Group mentions and custom realm emoji on screen**: the dev realm has neither; both are covered by parser tests.
- **A link to an uploaded file** opens as a web link, which asks the browser to sign in. Phase 7 gives it the temporary URL the server issues.
- Once, opening a conversation right after about 250 API requests from the seed scripts, the first fetch failed and "Try again" loaded it. Message fetches don't wait out a rate limit by themselves.

---

## Phase 7: Rich content II (media)

**User stories**: 35, 36
**Model**: Opus 5.5

### What to build

- Image previews and preview lists, inline images, inline and embedded video, and website previews.
- Authenticated loading of realm-hosted media.
- A full-screen lightbox with pinch zoom for images and playback for video.

### Acceptance criteria

- [x] Images uploaded to the realm load with auth. Thumbnails are used where the server provides them. (The list draws the server's thumbnail; the lightbox loads the original, showing the thumbnail until it has it.)
- [x] The lightbox opens from the tapped image, zooms, and closes with a swipe. (Double-tap zoom and the swipe were driven on the simulator. **Pinch was not**: nothing here can make a two-finger gesture. It sets the same scale the double tap does.)
- [x] Video plays in the lightbox. (An uploaded video, fetched with the account's key, in the platform's own player.)

### Decisions made here

- **Previews in a row are one list**: a single image is drawn large, in its own shape (held to a strip if very wide or tall); several are square tiles that wrap.
- **An image whose thumbnail the server is still making** is a placeholder with a spinner; the message event that follows brings the picture.
- **Video**: one uploaded to the realm is a dark frame with a play button, since the server sends no picture of it, and plays full screen. One on another site (YouTube, Vimeo) is its picture, and a tap follows the link, to that site's app or the browser.
- **Website previews** are a picture, title and description beside a bar, leading to the page.
- **The lightbox is a route** (`lightbox`, a transparent modal that fades in), taking what to show in its query. It has only a close button; sharing, saving and copying come with the message actions of Phase 10.
- **Zoom is written here** (pinch, double tap, drag while zoomed, drag away to close) on Gesture Handler and Reanimated: neither platform has a zoomable image view to use, and iOS's zooming scroll view has no Android counterpart.
- **A link to an uploaded file** asks the server for its short-lived public URL and opens that as a web page, so the browser needs no sign-in.
- `expo-video` was added, which needs a new native build.
- The entry route now waits for the accounts to be loaded. The sign-in screen that showed twice for a signed-in user (Phase 3b, and here) was Fast Refresh replacing the account store with an empty one while files were being saved; it can't happen in a release build, but the route no longer depends on that.

### Not checked

- **Website previews and images in the flow of the text on screen**: the dev realm made neither from the test messages (link previews look to be off there). Both are covered by parser tests with the Flutter app's HTML.
- **Animated images** (GIFs): none was sent.
- **Android**, as before. The lightbox's gestures in a modal are the part most likely to differ there.

---

## Phase 8: Math (KaTeX)

**User stories**: 29
**Model**: Fable 5.2

### What to build

Native layout of KaTeX HTML for inline and block math, as the Flutter app does: struts, vlists, negative margins, and KaTeX fonts.
Unsupported constructs fall back to the TeX source.

### Acceptance criteria

- [x] The KaTeX fixtures from the Flutter tests render visually close to the web. (All 18 parse, checked in tests against their HTML. The same formulas were sent on dev and looked at on the iOS simulator, light and dark: sizes, big delimiters, superscripts and subscripts, a raised box, the KaTeX and LaTeX logos, colors, font families, spacing. Not compared pixel by pixel with the web.)
- [x] Unsupported math shows its source, not a blank or a crash.

### Decisions made here

- **The supported set is the Flutter app's**: font classes, sizes, big delimiters, operator symbols, spacing, struts, vlists (superscripts, subscripts, raised boxes), negative margins, colors, null delimiters. Anything else in a formula makes the whole formula fall back to its TeX source; nothing is drawn half right. Not drawn, as in the Flutter app: **fractions, roots, `\neq` and other overlaid symbols, operators with limits, matrices**.
- **Layout is flex rows aligned on the text baseline.** A strut is an empty view whose bottom is the baseline, with its depth as a bottom margin. A vlist is a strut for its own extent beside its rows, each hung from the baseline by KaTeX's own offset; a row is given a real height that a negative margin takes back, because a row of no height drew nothing.
- **Glyphs keep their font's own line height**: with KaTeX's 1.2 forced on them, the large delimiter fonts lost their baseline.
- **Inline math is a view inside the text**, pushed down by the formula's depth, since a view in text stands on the baseline.
- The KaTeX fonts (20 files, MIT) are in `assets/fonts/katex/` and registered natively, so this needed a new native build.

### Not checked

- **Android**: how a view sits inside text, and font matching by family, weight and style, are the parts that may differ there.
- Very tall inline formulas may touch the line above; none of the supported constructs is tall enough to show it.

---

## Phase 9: Composing beyond plain text

**User stories**: 24, 43, 44, 45, 46, 47
**Model**: Opus 5.5

### What to build

- Autocomplete for @-users, groups and wildcards, :emoji:, and #channels and topics, ranked as in Flutter.
- Attachments from files, the photo library and the camera, with upload progress.
- Edit-message mode.
- A saved-snippets picker.
- Typing notifications, both sent and shown.

### Acceptance criteria

- [x] Each autocomplete type inserts correct Zulip markdown. (A user, an emoji and a channel were completed on the simulator and sent: `@**Dino Đanić** :tada: #**opći**`, which the server rendered as a mention, an emoji and a channel link. Groups, wildcards, silent mentions, a shared name and a channel name the syntax can't hold are covered by tests of the same code.)
- [x] Uploading a large photo shows progress, and the message links the file. (A photo from the simulator's library was uploaded and sent; the link took the placeholder's place and the picture showed. The upload was too fast there to see the bar move: **progress wasn't seen on a slow connection**.)
- [x] Editing a message updates it in place for everyone. (Edited on the simulator; the server had the new text and the row changed where it stood, marked "edited". Seen on this client only.)
- [ ] Typing shows on the other device within a second and stops after the timeout. **Not checked**: it takes two accounts in one conversation, and there is one test account. The timing rules, both for what is sent and for what is shown, are covered by tests with a fake clock.

### Decisions made here

- **One compose box** (`features/compose/`) for every narrow that takes messages. It owns the text, the topic field, completions, uploads, snippets, typing notices and edit mode; the screen tells it only where messages go.
- **Completions** show in a list above the box as the text is typed, without taking the keyboard. What counts as being in the middle of a mention, an emoji or a channel link follows the Flutter app's rules, written without Unicode property escapes (the JS engine can't be counted on for them), so a few exotic punctuation marks differ.
- **Ranking of users**: how well the name matches, then, in a channel, who wrote last in the topic and in the channel, then who the user last wrote with in DMs, people before bots, then by name; a match on the e-mail alone comes last. "Who wrote last" is read from the messages on screen, not from a record kept of the whole channel as in the Flutter app.
- **The topic field** suggests the channel's topics once it has focus.
- **Emoji names** come from the server's emoji data file, fetched the first time an emoji is completed; the realm's own emoji and `:zulip:` are there at once.
- **Uploads** go by XMLHttpRequest, for the progress. A placeholder link stands in the text until the file's own link takes its place; a file over the realm's limit is refused before it is sent.
- **Editing** puts the message's Markdown in the box and gives back what was being written when the edit ends. Until Phase 10 brings the full list of actions, a long press on one's own message offers only "Edit message".
- **Saved snippets** can be picked and inserted; making and changing them is left to the web app for now.
- **Open lists follow edits, moves and deletions** from the event queue. A message moved *into* an open list isn't fetched; it shows the next time the list opens.
- The compose input's height is set by hand: on iOS it grew with its text but didn't shrink back when emptied.
- `expo-image-picker` and `expo-document-picker` were added, which needs a new native build.

### Not checked

- **The camera** (the simulator has none) and **the file picker**.
- **User groups and custom emoji in the list**: the dev realm has neither.
- **Android**, as before.

---

## Phase 10: Message, topic and channel actions

**User stories**: 23, 37, 48, 49, 50, 51, 52
**Model**: Opus 5.5

### What to build

- A message action sheet in GO's bottom-sheet style: react (with an emoji picker), star, copy, quote, share, edit, read receipts, and report.
- Topic actions: resolve/unresolve, move, mute/unmute, mark read.
- Channel actions: mute, mark read.
- Live handling of edits, deletions, moves and reactions from other clients.
- Polls: render, vote, and add options.

### Acceptance criteria

- [x] Every action makes the right API call, and its effect shows live on another client. (Done on the simulator, each seen to take effect through the event that came back: a reaction from the quick row and one from the picker, a star, quote and reply, read receipts, marking a topic read. **Not done on a device**: copy, share, mark unread from here, edit from the sheet, report, muting a topic or a channel. **Never seen on a second client**: there is one test account.)
- [ ] Moving a topic updates open message lists and unreads correctly. **Not done on a device**: renaming or resolving a topic posts a notice to everyone in the channel, and the only channel on dev is shared. Covered by tests: the unreads follow a move, an open list drops what left it, and a list of a topic that was renamed whole follows it to its new name.
- [x] A poll vote from the web updates the poll here, live. (A vote cast here came back as an event and was counted, which is the path a vote from the web takes too. Not cast from the web itself.)

### Decisions made here

- **A message's actions are a native sheet** (a route presented as a form sheet, with a grabber and two heights), opened by a long press. On top a row of the six popular emoji and a "more" button; below, the actions as a list. The plan's "GO's bottom-sheet style" gave way to the native-first rule.
- **The emoji picker** is a modal with the native search bar, listing every emoji in the server's order.
- **Topic and channel actions** are the platform's action sheet on a long press of a topic or a channel wherever one is listed (topic list, Inbox, Channels tab, the rows naming a conversation in a message list). Renaming a topic is a small modal with one field.
- **Resolving** is renaming: a check mark in front of the name, as the server understands it.
- **Reactions** show under the message as chips; a tap adds one's own or takes it back. Nothing is changed locally: the chip changes when the event comes.
- **Polls** are drawn from the message's submessages each time, so an event only has to add one. A vote, a taken-back vote and a new option are submessages sent to the server's `submessage` endpoint, which isn't in its API documentation.
- **The sheet talks to the conversation under it** (edit this, quote that) through `composeRequests`, addressed by narrow.
- **Reporting** offers four of the server's reasons; "other", which needs a written description, is left out for now.
- `expo-clipboard` was added, which needs a new native build.

### Not checked

- **Deleting a message** isn't offered (the Flutter app doesn't either).
- **Android**, as before; the form sheet and the search bar in a modal are the parts most likely to differ.

---

## Phase 11: People

**User stories**: 16, 54, 55, 56
**Model**: Opus 5.5

### What to build

- Profile screens with custom profile fields and local time.
- Presence dots.
- A set-status screen for text and emoji.
- A new-DM sheet that picks one or more people.

### Acceptance criteria

- [x] Presence and status changes made on the web show here, live. (A status set from this app came back as a `user_status` event and showed on the profile, then was cleared the same way; presence showed "Active now" from the server's answer to the app's own ping. Neither was changed from the web or by another user.)
- [ ] A new group DM opens the right narrow and sends. **Opening was checked** (people picked, the conversation opened under the right title); **sending wasn't**: everyone else on the dev realm is a real person. Which narrow a set of people makes, and that a message sent to it goes to all of them, is covered by tests.

### Decisions made here

- **Presence is asked for, not listened for**: every ping interval, while the app is in front, one request says this user is active and brings back everyone's last-seen times; the `presence` events are not used. As in the Flutter app. A dot on a photo is green for active, a ring for idle, absent for away.
- **A profile** is a screen under the account (`user/[userId]`): photo with presence, name, status, role, local time, e-mail, the realm's custom profile fields (text, choice, date, link, people, external account, pronouns), and a button to the DM. One's own has "Set a status" too. It opens from a sender's photo in a message list, and from the Menu.
- **Setting a status** is a modal: text, an emoji found by name, and seven ready-made ones; "Clear" when one is set.
- **A new DM** is a modal with the native search bar and a list of people to tick; the picked names and "Open" sit above the list, since iOS puts a modal's search bar at the bottom and hides the header while it is in use.
- **Not shown yet**: a status beside a name in lists and message rows; who is in a user group on a mention.

### Not checked

- **Custom profile fields on screen**: the test account has none; their reading is covered by tests.
- **Android**, as before.

---

## Phase 12: Push notifications

**User stories**: 57, 58, 59, 60, 61
**Model**: Opus 5.5

### What to build

- The FCM token is registered per account on sign-in and unregistered on logout.
- Android: Notifee messaging-style notifications per conversation, with the avatar, the Kloki color and the channel setup, and removal when a conversation is read.
- iOS: the server's alert payload, shown as is.
- Tapping a notification on either platform opens the right account and narrow, from a cold start too.

### Acceptance criteria

- [ ] A DM sent from the web to a production account shows on both platforms. **Not checked.**
- [ ] On Android, several messages in one topic group into one notification. Reading the topic on the web clears it. **Not checked.**
- [ ] A tap opens the conversation from a killed app, on both platforms. **Not checked.**
- [ ] After logout, the account gets no more notifications. **Not checked.**

None of the four can be checked from here: only production realms send notifications, a simulator doesn't receive them, and the test credentials are for dev only. What was checked: the app builds and runs with Firebase and Notifee on the iOS simulator, asks for permission, and gets an FCM token from the `konvo-fb886` project (it shows in Settings), so the Firebase configuration is right. How a push's data is read, which account and conversation it belongs to, and what groups and names a notification are covered by tests, with the payload shapes taken from the server's code.

**To check on real phones, signed in to a production organization**: the four criteria above, on an iPhone and an Android phone.

### Decisions made here

- **Firebase 25 and Notifee**, as Kloki GO has them (Firebase 27 wants every pod built as a dynamic framework). The Firebase configuration files are generated from the values the Flutter app had in `lib/firebase_options.dart`: same project, same two apps.
- **One token for all accounts**: every signed-in account's server is given this device's FCM token (on iOS through the APNs-token endpoint, as the Kloki server expects). Which token each account was last given is kept on the device, so a start that changes nothing sends nothing. An account being removed is unregistered first, while its key still works.
- **Android draws its own notifications** from the server's data: one per conversation, in the system's messaging style, growing as messages come, grouped per account; a "remove" from the server takes read messages out and cancels a notification left empty. The messages a notification shows are kept in the notification itself, since nothing else outlives the app.
- **iOS shows what the server sent**, with no extension, as decided in the PRD.
- **A tap** opens the conversation at the message, in the account the push was for, whether the app was closed, in the background or in front.
- The app's entry is now `index.js`: the handler for pushes that arrive while the app is closed has to be registered before the router starts.

---

## Phase 13: Organizations and accounts

**User stories**: 3, 4, 5, 7, 17
**Model**: Opus 5.5

### What to build

- The organization picker through the Kloki API (profiles, then switch-profile, then login token), reusing an existing account or adding a new one.
- An account switcher.
- Logout, which clears the Kloki session when the last account goes.
- Guest email/password sign-in, limited to Kloki realms.
- The Menu tab: Organizations, Settings, and "Open Kloki GO" with a store fallback.

### Acceptance criteria

- [ ] A user in two companies can add both and switch between them, and each keeps its own event queue. **Not checked**: the test account is in one company, and Kloki lists it no other. Built: the Organizations screen lists the accounts on the device and the person's Kloki companies; a tap on a company switches the Kloki session to it, gets a chat token, and signs in (or goes to the account already there). Each account has its own event queue since Phase 2.
- [x] Guest sign-in works on a `*.chat.kloki.app` realm and is refused elsewhere. (Refusing was checked on the simulator and in tests: anything but a Kloki chat address is turned down before any request. **Signing in as a guest wasn't**: there is no guest account to try.)
- [x] "Open Kloki GO" opens GO, or its store page when GO isn't installed. (Opening GO was seen in Phase 6, through a link; the Menu's button uses GO's own scheme and falls back to the store page. The fallback wasn't seen: GO is installed on the simulator.)

### Decisions made here

- **Organizations** is a screen under the account, reached from the Menu. Signing out of one organization is a long press there; the Menu's "Sign out" signs out of the current one.
- **Guest sign-in** is a modal over wherever it was asked for (the sign-in screen, or Organizations): organization, e-mail, password. The organization may be typed as a short name, a host or a URL.
- **Kloki's API** host is `EXPO_PUBLIC_KLOKI_API_HOST`, production when unset, like the web host.

---

## Phase 14: Settings

**User stories**: 62, 63, 64, 65, 66, 67
**Model**: Opus 5.5

### What to build

- A settings screen: theme, in-app browser, first-unread anchor, mark-read-on-scroll, language, push token (tap to copy), app version and licenses.
- Server-side settings with local echo, where the Flutter app has them.

### Acceptance criteria

- [x] Each setting persists across restarts and changes behavior right away. (Theme and language were changed on the simulator, took effect at once and were still there after a restart. The two reading settings and the browser one were checked in Phases 5 and 6.)
- [x] Server-side settings roll back with an error if the request fails. (Covered by tests of the rule; the one such setting, invisible mode, wasn't switched on the device, as it would hide the test account from the others on the shared realm.)

### Decisions made here

- **Settings** is a screen under the account, reached from the Menu: theme (as the device, light, dark), language, the two reading settings, where links open, the notification token (tap to copy), the version (tap to copy), licenses, connection details.
- **The theme** is applied natively (`Appearance.setColorScheme`), so the system's own parts (headers, tab bar, sheets, alerts) follow it too.
- **Licenses** are the direct dependencies with the license each declares, plus the fonts; the list is generated (`pnpm generate:licenses`).
- **Server-side settings**: the Flutter app has one, invisible mode, on one's own profile. It is here too, with the same behavior: the switch moves at once, and goes back with a message if the server refuses.

---

## Phase 15: Sharing into chat

**User stories**: 68
**Model**: Opus 5.5

### What to build

- Receiving shared text, links, images and files from other apps on Android and iOS.
- Choosing the account and conversation, then sending with the upload.

### Acceptance criteria

- [ ] Sharing a photo from the gallery into a topic sends it with the photo attached, on both platforms. **Android: built, not run** (no Android device or working emulator here). **iOS: not built**, see below. What was run, on the iOS simulator with shared text put in by hand: the screens that pick where it goes, sending, and landing in the conversation.
- [x] With several accounts, the user picks the account first. (Built: with one account the step is skipped, which is what was seen; the list for several wasn't, with one test account.)

### Decisions made here

- **Android only, for now, as in the Flutter app**, which takes shares on Android and has no iOS share extension. An iOS extension is a second app target with its own bundle id, provisioning profile and app group in the Apple developer account: a change to the store app's identity, **to be decided by Dino** before it is built. The library used (`expo-share-intent`) can make it; it is switched off (`disableIOS`).
- **The flow**: what was shared (text, a link, files) is held until sent or cancelled; pick the account if there are several; pick a channel (then its topic, with the channel's topics offered) or a DM conversation; add or change the text; send. Files are uploaded first, one after another, and the message links them. Then the conversation opens, over the account's home.
- A file larger than the realm takes is refused before anything is uploaded.

---

## Phase 16: Parity check and store cutover

**User stories**: 71, 73
**Model**: Opus 5.5

### What to build

- A parity pass against the Flutter app, screen by screen, with gaps fixed or explicitly waived.
- Deploy tooling (fastlane lanes, the deploy script, release notes) carried over from GO and the current chat app.
- Signing with the existing keys, and a version above the Flutter build.
- The upgrade from the Flutter build: find its database (`zulip.db`; on iOS in the app group container `group.com.kodius.klokichat`), delete it, since it holds the old API keys, and when one was found, tell the person on the sign-in screen why they need to sign in again.
- A TestFlight and Play internal round, then a staged rollout.
- After the rollout, `rn` becomes the default branch and Flutter `master` is archived.

### Acceptance criteria

- [ ] The parity checklist is complete, and any waived item is approved. (Written: `docs/parity.md`. Its open items wait for a decision each: fix or waive.)
- [ ] The build installs as an update over the Flutter app on both platforms, the user lands on sign-in with the note for upgraders, and sign-in works. The Flutter database is gone afterwards. (Built. On the simulator a database file put where the Flutter app kept it was deleted at launch; an install over a real Flutter build, and the note on screen, were not tried.)
- [ ] Deploy runs end to end: build, then submit with release notes. (Ported, never run.)
- [ ] Honeybadger shows no new crash class during the staged rollout before going to 100%.
- [ ] The default branch is switched and the docs describe the RN app. (The docs do; the branch is not switched.)

### Decisions made here

- **The upgrade** (`features/upgrade/`): at every launch the app looks where the Flutter app kept `zulip.db` (Android: the files directory; iOS: the app group's container, and `Library/Application Support` for older builds) and deletes it with SQLite's files beside it. Having found one is remembered until someone signs in, and the sign-in screen says why they were signed out. The iOS app group `group.com.kodius.klokichat` is the one that file was in.
- **Deploy** keeps the Flutter app's flow, lanes and release notes; only the build changed. The version and one build number per platform live in `app.json`, written in place by the lanes; a build is `expo prebuild --clean` and then `build_app` or Gradle. The lanes set the production hosts themselves, since `.env` on a developer's machine points at dev.
- **The Android keystore** is named in `fastlane/.env` (`ANDROID_KEYSTORE_*`) and must live outside `android/`, which is generated now. The Flutter build read `android/release-keystore.properties`.
- **The parity pass** was made from the code and from what each phase saw running, not as a fresh walk through both apps on two phones. `docs/parity.md` says so and lists what such a walk has to cover first.

- **The differences from the Flutter app are accepted** (Dino, 30 Nov 2026): the app follows iOS where iOS has its own way, and need not match Flutter.
- **The compose box floats over the messages** on the system's glass (iOS 26; a plain card elsewhere): a round button for attachments and snippets, the field, and a round button that is the camera while nothing is written and Send once something is. The field's height comes from a hidden copy of its text.
- **Sharing into the app on iOS** is `expo-share-intent`'s share extension, `com.kodius.klokichat.share-extension`, in the app group the app already had. Sharing a link from Safari was seen reaching the share screen on the simulator.
- **The Android keystore** settings were copied from the Flutter app's properties file into `fastlane/.env`; the keystore itself was already outside the repo.

### Left for a person

- A release build through `scripts/deploy`, a TestFlight and Play internal round, the staged rollout.
- Everything under "Not checked anywhere yet" in `docs/parity.md`: Android, push on real phones, the install over the Flutter build.
- The production Honeybadger key in `.env` for store builds.
- Switching the default branch to `rn` and archiving `master`.
