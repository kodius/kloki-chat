# STOP: this repository has moved

Kloki Chat was migrated to the `kloking-core` monorepo on 2026-12-03, into `mobile/chat`
(Kloki GO is beside it in `mobile/mobile`, shared code in `mobile/packages`).
**Do not make changes here.** Work in `kloking-core/mobile/chat` and read its
`.claude/CLAUDE.md`; releases are cut from there with `scripts/deploy`.
If you were started in this folder, tell the person and switch to `kloking-core` before doing anything.

Everything below describes the app as it was at the move and is kept only as history.

---

<!-- kai:start -->
<!-- This section is managed by kai. Do not edit manually. -->
When working on project file/folder structure or organizing code in a React Native project, read `.kai/react-native-project-structure.md`.

When writing React components or hooks, read `.kai/react.md`.

When defining or working with TypeScript types, read `.kai/types.md`.

When writing React Native components, navigation, or platform-specific code, read `.kai/react-native.md`.

When building or modifying forms, form fields, or form validation in a React Native project, read `.kai/react-native-form.md`.

When building layout, composing UI structure, or spacing elements in a React Native project, read `.kai/primitives-react-native.md`.
<!-- kai:end -->

# Kloki Chat (React Native)

Kloki's chat app for Android and iOS:
an Expo / React Native rewrite of the Flutter app (kept on the `flutter` branch),
built on the same stack and conventions as Kloki GO (`../kloki-mobile`).
The plan is `plans/react-native-rewrite.md`, the why is `prd/react-native-rewrite.md`.

## Commands

```bash
pnpm install
pnpm ios / pnpm android    # native build + run (expo run)
pnpm start                 # Metro only, for an installed dev build
pnpm typecheck && pnpm lint && pnpm format:check && pnpm check:tokens && pnpm check:licenses && pnpm test
```

Run all six before every commit. After adding a dependency: `pnpm generate:licenses`.
`ios/` and `android/` are generated (`expo prebuild`) and gitignored:
native config goes in `app.json` or a config plugin in `plugins/`.
If an edit doesn't show up in the running app, Metro is serving a stale file:
restart it with `npx expo start --clear` before debugging the code.

## References

- **Kloki GO** (`../kloki-mobile`) is the reference for setup and UI:
  folder layout, `.kai` conventions, tokens, components, i18n, Honeybadger, deploy.
  Copy its patterns; don't share code with it.
- **The Flutter app** is the reference for behavior. Read it in the worktree
  `../kloki-chat-flutter` (`flutter`). `git worktree list` shows it;
  recreate with `git worktree add ../kloki-chat-flutter flutter`.
- **zulip-mobile** (`../zulip-mobile`, Zulip's archived RN app)
  is a reference for API types, event handling and their test cases.
- From both apps take **logic and test cases only**. Never copy code,
  and never bring in their technology (Redux, Flow, Dart patterns, their libraries).
- **The server** is the Kodius Zulip fork in `../zulip` (read-only).
  Zulip API types come from its `zerver/openapi/zulip.yaml`.

## Native first

Use the platform's own element wherever one exists, before building one:
the native stack header with its back button and swipe-back (never a hand-drawn header),
native tabs, native sheets and form sheets, native context menus and action sheets,
native alerts, pickers, switches, search bars, large titles, pull-to-refresh, haptics.
A custom component needs a reason the native one can't meet.
iOS is the reference for how it should feel; Android gets its own native equivalent, not an iOS imitation.

## Conventions

- Feature code in `features/<name>/`, routes in `app/` stay thin.
  See `.kai/react-native-project-structure.md`.
- Colors only through tokens: classes from `global.css`, or `useThemeColor` / `lib/tokens.ts`.
  `pnpm check:tokens` keeps the two files in sync.
  Dark mode follows the device: dark values live in the
  `@media (prefers-color-scheme: dark)` block of `global.css`.
- Strings in `lib/i18n/messages/{en,hr}.ts`; `en` is the type, `hr` must match it.
- Keep comments minimal: only context the code can't say.

## Architecture

- **Zulip API** (`lib/zulip/`). One function per endpoint in `routes/`,
  named after the API doc's slug (`registerQueue`, `getEvents`),
  taking a `ZulipApi` first. Request types come from `zulip-schema.d.ts`
  (`pnpm generate:zulip`, from `../zulip`). The spec marks no response field
  as required, so what the app reads from a response is typed by hand in
  `types.ts` and checked where it enters (`checkFields`).
  Every failure is an `ApiError` with a `kind` (network / server / zulip / malformed).
  Parameters: strings go raw, everything else as JSON (`encodeParams`);
  wrap a string the server reads as JSON in `jsonParam`.
- **Stores** (`lib/store/`). A store is a class extending `Notifier`:
  plain mutable fields, `notify()` after a change. Components read it with
  `useWatch(store)` and take values straight off it during render.
  No Redux, no React Query for server state the event queue owns.
- **`globalStore`** (`features/accounts/`): the signed-in accounts
  (list in the key-value store, API keys in the Keychain / Keystore)
  and one `UpdateMachine` per opened account.
- **`UpdateMachine` and `PerAccountStore`** (`features/account-store/`).
  The machine registers an event queue, builds the store from the snapshot,
  then long-polls and feeds each event to `store.handleEvent`.
  A lost queue or an unexpected error replaces the whole store.
  Nothing else may change a store: all server data arrives as the snapshot or an event.
  Each kind of data is a substore owned by `PerAccountStore`
  (`users`, `recentDms`, `messages`, `channels`, `unreads`, `topics`),
  built from the snapshot and fed from `handleEvent`.
  What a screen asks the server to change (join a channel, mark as read)
  goes out as a request and comes back as an event; the request's answer changes nothing.
- **Narrows** (`features/messages/helpers/narrow.ts`): a DM conversation, a topic, a channel,
  the combined feed, mentions, or starred, compared by `key`.
  The first two are *conversations* (`isConversation`): a message can be sent there,
  and settings that say "only in conversations" mean them. A topic's name is case-insensitive (`topicKey`) and may be empty
  (shown as `store.emptyTopicDisplayName`). `narrowPath` is the route of a narrow.
- **Message lists**: a screen opens a `MessageListView` for its narrow
  (`useMessageListView`) and the store hands it every message event.
  Sent messages wait in the account's `Outbox`, which outlives its stores.
  The list itself is Legend List, oldest at the top (not inverted, not FlashList:
  see the plan, Phase 3b). **A row must never change because older messages arrived**,
  or the list loses its place; `buildListItems` documents how that is kept.
- **Composing** (`features/compose/`): one `ComposeBox` for every narrow that takes messages.
  It floats over the message list on the system's glass (`GlassSurface`); the list is told its height.
  What a completion is and how its results are ranked is pure and tested
  (`features/autocomplete/model/`); the box only shows it.
- **Actions** (`store.actions`): what the user asks the server to change (react, star, mute,
  rename a topic, vote). None changes the store; the event that follows does.
  A message's actions are the `message-actions` sheet; a topic's and a channel's are `useTopicActions`.
- **Notifications** (`features/push/`): what a push says is read by `parsePushData` (pure, tested).
  Android draws its own (Notifee); iOS shows the server's. `usePush`, at the root, registers
  the token and opens the conversation on a tap. Only production realms send any,
  and simulators receive none: see the plan, Phase 12, for what is left to check on phones.
- **The upgrade from the Flutter app** (`features/upgrade/`): at launch its database is deleted
  (it holds API keys), and the sign-in screen says why the person was signed out.
  To go a few releases after the cutover, with `docs/parity.md`.
- **The launch** (`features/splash/`): `AnimatedSplash`, Kloki GO's, takes over from the native
  splash with the same picture, draws the checkmark in the logo's "o", then opens that "o"
  into a hole the app comes through. Its logo width and backgrounds repeat `app.json`'s.
- **Sharing into the app** (`features/share/`): `expo-share-intent`, on iOS through a share extension
  (target `KlokiChatShare`) that opens the app with a URL `app/+native-intent.ts` sends home.
- **Empty lists** show `EmptyState` (`components/ui/`), the Kloki web app's
  (`../kloking-core/apps/users/docs/empty-states.md`): a variant for why it is empty
  (`first-use`, `all-clear`, `no-results`, ...), a size for where it sits, a title without
  a full stop and a description. Its drawings (`empty-state-motifs.tsx`) are ported from
  the web's; where none fits use `generic`, don't draw one.
  A load that failed is one too (`error`, motif `loaderror`, the retry button as its child).
- **A choice among a few options** is `chooseOption` (`lib/native/`): iOS's action sheet,
  and on Android a list from the bottom (`OptionSheet`, mounted at the root),
  since Android's alert holds three buttons at most.
- **Settings** (`features/settings/`): the device's own choices, in `settingsStore`
  (loaded at launch, saved on change). Read with `useSettings`.
- **Message content** (`features/content/`): the server's HTML is parsed into a node tree
  (`parse-content.ts`, cached per message) and drawn natively (`message-content.tsx`)
  with plain style objects from `ContentTheme`, not class names.
  An unknown element becomes an `unimplemented` node that shows its text.
  A new kind of content is a node in `nodes.ts`, a case in the parser with a test
  (take the HTML from the Flutter app's `test/model/content_test.dart`), and a case in the renderer.
  Where a link leads is decided by `classifyLink` (pure, tested) and acted on by `useOpenLink`.
  Formulas: `katex.ts` reads KaTeX's HTML into nodes (or gives up, and the TeX source shows),
  `katex.tsx` lays them out; its header comment says how. The supported set is the Flutter app's.
  Pictures and video are in `media.tsx`; a file of the realm is fetched with the account's key
  (`sourceFor`), and a tap opens the `lightbox` route (`features/lightbox/`).
- **Routes**: an account's screens live under `app/account/[accountId]/`,
  whose layout provides the store (`usePerAccountStore`).
  `(tabs)/` is the native tab bar, each tab a stack with the native large title
  (`tabStackOptions`); every other screen is pushed on the account's stack, above the tabs.
  The bar is drawn like Kloki GO's: Lucide icons from its icon font (`lib/lucide-font.ts`),
  the person's picture in the corner of every tab leading to the menu (`MenuButton`),
  and a last tab, Kloki, that opens GO instead of a screen (`disabled` plus a `tabPress` listener),
  as GO's last tab, Chat, opens this app.
  A header button is a `HeaderAction`.
  The menu (`(sheet)/`) is a sheet over the tabs with a stack of its own, laid out as Kloki GO's
  profile: the indigo `HeroCard`, then `ListGroup`s of `ListRow`s (`components/ui/`), which
  every page of settings uses. Whatever it leads to pushes inside the sheet: the conversations are
  shared routes (`(main,sheet)/`), which the router expands into both stacks, and a link opens
  the copy in the stack it was pressed in. Kloki GO's Profil works the same way.
  Every stack passes `fadeScreenLayout` (`components/ui/screen-fade.tsx`), so a screen's content
  fades in as it opens; a list that arrives after a spinner is wrapped in `ScreenFade` itself.

### Pure modules and tests

Logic that doesn't need React Native (parsers, stores, the machine)
is written to run under plain Node, which is how it is tested:
relative imports with the `.ts` extension, no `@/` alias,
`import type` for types, no enums or constructor parameter properties.
The test goes next to the file as `*.test.ts`.
A fake server for the event queue is in `update-machine.test.ts`.
Example server data (users, snapshot, messages) is in `lib/test/example-data.ts`;
add builders there rather than writing objects out in tests.
`scripts/dev/seed-messages.mjs` fills a dev account with a long, varied conversation,
`scripts/dev/seed-channels.mjs` its channel with topics of every kind,
`scripts/dev/seed-content.mjs` one message per kind of formatting,
`scripts/dev/seed-media.mjs` pictures, a video and previewed links,
`scripts/dev/seed-math.mjs` formulas.
The dev realm is shared with real people: a script must never mention anyone
but the account itself, and should write to the DM with oneself where it can.

## App identity

Don't change these without asking:
iOS `com.kodius.klokichat` (display name "Kloki Go Chat"),
Android `konvo.kodius.com` ("Kloki Chat"),
URL schemes `kloki-chat`, `konvo`, `zulip`.
Kloki GO opens `konvo://kloki-login?realm=…&token=…`.
Versions (`version`, `ios.buildNumber`, `android.versionCode` in `app.json`)
are set by the deploy script only (`scripts/deploy`, see `docs/release.md`).

## Using Git

- **Use `@` instead of `HEAD`** —
  there may be a stray file named `HEAD`,
  which causes `fatal: ambiguous argument 'HEAD'` errors.

- **Don't use `git -C <path>` to operate on this repo** —
  it triggers a permission prompt.
  Run plain `git <subcommand>` from the repository root instead.

- **Always `git add` specific new files** —
  never use `git add -A` or `git add .`.
  The worktree can pick up stray files.
  For adding changes to all existing files, use `git add -u`.

- **Use plain single-quotes for commit messages** —
  write `git commit -m 'message'`, not heredoc `$(cat <<'EOF'...)`.
  Command substitution `$(...)` triggers a permission prompt.

  If the message itself contains a single quote,
  a single quote can be expressed inside a Bash single-quoted string
  with the five characters `'"'"'`.

- **Use `git cherry-pick` for rewriting history** —
  never use `git rebase -i`, as it
  requires an editor, which triggers permission prompts.
  Instead, use `git cherry-pick`
  (with `--no-commit` when modifications are needed)
  to replay commits.

- **Don't commit files that aren't meant for the repo** —
  reports, reviews, drafts, and other output addressed to the
  person you're working with rather than to the codebase.
  Leave these uncommitted unless explicitly asked.
  This matters most on Claude Code on the web, which pushes
  commits to GitHub automatically: a committed security review
  would go public before any human had looked at it.
