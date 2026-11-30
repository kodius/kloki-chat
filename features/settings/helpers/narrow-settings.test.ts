import assert from "node:assert/strict";
import { test } from "node:test";

import {
  channelNarrow,
  COMBINED_NARROW,
  dmNarrow,
  MENTIONS_NARROW,
  topicNarrow,
} from "../../messages/helpers/narrow.ts";
import {
  appliesToNarrow,
  DEFAULT_SETTINGS,
  parseSettings,
} from "./narrow-settings.ts";

test("`conversations` means a topic or a DM, not a view across them", () => {
  assert.equal(appliesToNarrow("conversations", topicNarrow(5, "a")), true);
  assert.equal(appliesToNarrow("conversations", dmNarrow([11], 7)), true);
  assert.equal(appliesToNarrow("conversations", channelNarrow(5)), false);
  assert.equal(appliesToNarrow("conversations", COMBINED_NARROW), false);
  assert.equal(appliesToNarrow("conversations", MENTIONS_NARROW), false);
});

test("`always` and `never` don't look at the narrow", () => {
  assert.equal(appliesToNarrow("always", COMBINED_NARROW), true);
  assert.equal(appliesToNarrow("never", topicNarrow(5, "a")), false);
});

test("stored settings, with defaults for what is missing or unknown", () => {
  assert.deepEqual(parseSettings(null), DEFAULT_SETTINGS);
  assert.deepEqual(parseSettings("not json"), DEFAULT_SETTINGS);
  assert.deepEqual(parseSettings('"a string"'), DEFAULT_SETTINGS);
  assert.deepEqual(
    parseSettings(
      '{"markReadOnScroll":"never","visitFirstUnread":"sometimes","browser":"external","theme":"dark"}',
    ),
    {
      theme: "dark",
      visitFirstUnread: "conversations",
      markReadOnScroll: "never",
      browser: "external",
    },
  );
});
