import assert from "node:assert/strict";
import { test } from "node:test";

import { encodeParams, jsonParam } from "./encode-params.ts";

test("strings raw, everything else as JSON, nothing for undefined", () => {
  const encoded = encodeParams({
    queue_id: "1:23",
    last_event_id: -1,
    dont_block: true,
    client_capabilities: { empty_topic_name: true },
    narrow: [{ operator: "dm", operand: [1, 2] }],
    skipped: undefined,
    alsoSkipped: null,
  });
  assert.deepEqual(Object.fromEntries(encoded), {
    queue_id: "1:23",
    last_event_id: "-1",
    dont_block: "true",
    client_capabilities: '{"empty_topic_name":true}',
    narrow: '[{"operator":"dm","operand":[1,2]}]',
  });
});

test("quote a string marked as JSON", () => {
  const encoded = encodeParams({ idle_queue_timeout: jsonParam("mobile") });
  assert.equal(encoded.get("idle_queue_timeout"), '"mobile"');
});
