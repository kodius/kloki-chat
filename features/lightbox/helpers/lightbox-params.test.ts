import assert from "node:assert/strict";
import { test } from "node:test";

import { lightboxParamsFromQuery, lightboxQuery } from "./lightbox-params.ts";

test("round-trip through the query", () => {
  const image = {
    kind: "image" as const,
    src: "https://kodius.chat.kloki.app/user_uploads/2/ab/a b.png?x=1&y=2",
    thumbnailSrc:
      "https://kodius.chat.kloki.app/user_uploads/thumbnail/2/ab/a.png/840x560.webp",
    width: 1200,
    height: 800,
  };
  assert.deepEqual(lightboxParamsFromQuery(lightboxQuery(image)), image);
  assert.deepEqual(
    lightboxParamsFromQuery(
      lightboxQuery({ kind: "video", src: "https://x/v.mp4" }),
    ),
    {
      kind: "video",
      src: "https://x/v.mp4",
      thumbnailSrc: undefined,
      width: null,
      height: null,
    },
  );
});

test("nothing to show without a source or a kind", () => {
  assert.equal(lightboxParamsFromQuery({ kind: "image" }), null);
  assert.equal(lightboxParamsFromQuery({ src: "https://x/a.png" }), null);
  assert.equal(
    lightboxParamsFromQuery({ kind: "pdf", src: "https://x/a" }),
    null,
  );
});
