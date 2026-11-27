import assert from "node:assert/strict";
import { test } from "node:test";

import { pluralCategory } from "./plural.ts";

test("croatian plural categories", () => {
  assert.equal(pluralCategory(1), "one");
  assert.equal(pluralCategory(21), "one");
  assert.equal(pluralCategory(11), "many");
  assert.equal(pluralCategory(3), "few");
  assert.equal(pluralCategory(13), "many");
  assert.equal(pluralCategory(5), "many");
});
