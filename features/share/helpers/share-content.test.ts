import assert from "node:assert/strict";
import { test } from "node:test";

import { sharedContentFrom, sharedMessageContent } from "./share-content.ts";

test("text, a link, or files, each named", () => {
  assert.deepEqual(sharedContentFrom({ text: "  Pogledaj ovo  " }), {
    text: "Pogledaj ovo",
    files: [],
  });
  assert.deepEqual(
    sharedContentFrom({ webUrl: "https://kodius.com" })?.text,
    "https://kodius.com",
  );
  assert.deepEqual(
    sharedContentFrom({
      files: [
        {
          path: "file:///tmp/IMG_1.jpg",
          fileName: "IMG_1.jpg",
          mimeType: "image/jpeg",
          size: 2048,
        },
        { path: "file:///tmp/moj%20dokument.pdf", mimeType: "application/pdf" },
        { path: "content://media/42", fileName: "", mimeType: "video/mp4" },
        { path: "content://media/", mimeType: "" },
      ],
    })?.files,
    [
      {
        uri: "file:///tmp/IMG_1.jpg",
        name: "IMG_1.jpg",
        mimeType: "image/jpeg",
        size: 2048,
      },
      {
        uri: "file:///tmp/moj%20dokument.pdf",
        name: "moj dokument.pdf",
        mimeType: "application/pdf",
        size: null,
      },
      {
        uri: "content://media/42",
        name: "42",
        mimeType: "video/mp4",
        size: null,
      },
      {
        uri: "content://media/",
        name: "file-4.octet-stream",
        mimeType: "application/octet-stream",
        size: null,
      },
    ],
  );
});

test("nothing shared is nothing", () => {
  assert.equal(sharedContentFrom({}), null);
  assert.equal(sharedContentFrom({ text: "  ", files: [] }), null);
  assert.equal(sharedContentFrom({ files: [{ path: "" }] }), null);
});

test("the message: the text, then the files' links", () => {
  assert.equal(
    sharedMessageContent(" Evo slika ", [
      "[a.jpg](/user_uploads/1/a.jpg)",
      "[b.jpg](/user_uploads/1/b.jpg)",
    ]),
    "Evo slika\n[a.jpg](/user_uploads/1/a.jpg)\n[b.jpg](/user_uploads/1/b.jpg)",
  );
  assert.equal(sharedMessageContent("", ["[a.jpg](/x)"]), "[a.jpg](/x)");
  assert.equal(sharedMessageContent("samo tekst", []), "samo tekst");
});
