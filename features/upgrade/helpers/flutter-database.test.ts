import assert from "node:assert/strict";
import { test } from "node:test";

import { flutterDatabaseFiles } from "./flutter-database.ts";

test("Android: the database and SQLite's files beside it, in the files directory", () => {
  assert.deepEqual(
    flutterDatabaseFiles({
      platform: "android",
      documentDirectory: "file:///data/user/0/konvo.kodius.com/files/",
      sharedContainer: null,
    }),
    [
      "file:///data/user/0/konvo.kodius.com/files/zulip.db",
      "file:///data/user/0/konvo.kodius.com/files/zulip.db-wal",
      "file:///data/user/0/konvo.kodius.com/files/zulip.db-shm",
      "file:///data/user/0/konvo.kodius.com/files/zulip.db-journal",
    ],
  );
});

test("iOS: the app group's container and the older place in Application Support", () => {
  const files = flutterDatabaseFiles({
    platform: "ios",
    documentDirectory: "file:///var/mobile/App/ABC/Documents/",
    sharedContainer: "file:///var/mobile/Shared/AppGroup/XYZ/",
  });
  assert.equal(files.length, 8);
  assert.equal(files[0], "file:///var/mobile/Shared/AppGroup/XYZ/zulip.db");
  assert.equal(
    files[4],
    "file:///var/mobile/App/ABC/Library/Application Support/zulip.db",
  );
});

test("iOS without the container still looks in Application Support", () => {
  const files = flutterDatabaseFiles({
    platform: "ios",
    documentDirectory: "file:///var/mobile/App/ABC/Documents",
    sharedContainer: null,
  });
  assert.equal(files.length, 4);
  assert.equal(
    files[0],
    "file:///var/mobile/App/ABC/Library/Application Support/zulip.db",
  );
});
