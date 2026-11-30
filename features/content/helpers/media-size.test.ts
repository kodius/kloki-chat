import assert from "node:assert/strict";
import { test } from "node:test";

import { fitInBox } from "./media-size.ts";

const box = { maxWidth: 260, maxHeight: 200 };

test("a wide picture fills the width, a tall one the height", () => {
  assert.deepEqual(fitInBox({ width: 6000, height: 4000 }, box), {
    width: 260,
    height: 173,
  });
  assert.deepEqual(fitInBox({ width: 1000, height: 2000 }, box), {
    width: 100,
    height: 200,
  });
});

test("an unknown size is taken for 4:3", () => {
  assert.deepEqual(fitInBox({ width: null, height: null }, box), {
    width: 260,
    height: 195,
  });
});

test("a small picture stays small, but not too small to tap", () => {
  assert.deepEqual(fitInBox({ width: 64, height: 64 }, box), {
    width: 64,
    height: 64,
  });
  assert.deepEqual(fitInBox({ width: 8, height: 8 }, box), {
    width: 48,
    height: 48,
  });
  assert.deepEqual(
    fitInBox({ width: 64, height: 64 }, box, { enlarge: true }),
    {
      width: 200,
      height: 200,
    },
  );
});

test("a panorama or a receipt is held to a strip", () => {
  assert.deepEqual(fitInBox({ width: 10000, height: 100 }, box), {
    width: 260,
    height: 65,
  });
  assert.deepEqual(fitInBox({ width: 100, height: 10000 }, box), {
    width: 80,
    height: 200,
  });
});
