import assert from "node:assert/strict";
import { test } from "node:test";

import { fileLink, insertAtCursor, uploadPlaceholder } from "./upload-text.ts";

test("a placeholder that isn't in the text yet", () => {
  assert.equal(
    uploadPlaceholder("Uploading a.png…", ""),
    "[Uploading a.png…]()",
  );
  assert.equal(
    uploadPlaceholder("Uploading a.png…", "x [Uploading a.png…]() y"),
    "[Uploading a.png… (2)]()",
  );
});

test("a link to the file, its name without brackets", () => {
  assert.equal(
    fileLink("izvještaj [v2].pdf", "/user_uploads/2/ab/f.pdf"),
    "[izvještaj v2.pdf](/user_uploads/2/ab/f.pdf)",
  );
});

test("inserted on a line of its own", () => {
  assert.deepEqual(insertAtCursor("", 0, "[a]()"), {
    text: "[a]()\n",
    cursor: 6,
  });
  assert.deepEqual(insertAtCursor("hi there", 2, "[a]()"), {
    text: "hi\n[a]()\n there",
    cursor: 9,
  });
  assert.deepEqual(insertAtCursor("hi\n", 3, "[a]()"), {
    text: "hi\n[a]()\n",
    cursor: 9,
  });
});
