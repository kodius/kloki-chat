import assert from "node:assert/strict";
import { test } from "node:test";

import { SavedSnippets } from "./saved-snippets.ts";

const snippet = (id: number, title: string, content = "text") => ({
  id,
  title,
  content,
  date_created: 1_764_230_400,
});
const event = (fields: Record<string, unknown>) =>
  ({ id: 1, type: "saved_snippets", ...fields }) as never;

test("by title, whatever the case; none on a server that has none", () => {
  const store = new SavedSnippets({
    saved_snippets: [snippet(1, "zahvala"), snippet(2, "Adresa")],
  });
  assert.deepEqual(
    store.sorted().map((entry) => entry.title),
    ["Adresa", "zahvala"],
  );
  assert.deepEqual(new SavedSnippets({}).sorted(), []);
});

test("added, changed and removed by events", () => {
  const store = new SavedSnippets({ saved_snippets: [snippet(1, "a")] });
  store.handleSavedSnippetsEvent(
    event({ op: "add", saved_snippet: snippet(2, "b") }),
  );
  store.handleSavedSnippetsEvent(
    event({ op: "update", saved_snippet: snippet(1, "a", "new") }),
  );
  assert.deepEqual(
    store.sorted().map((entry) => [entry.id, entry.content]),
    [
      [1, "new"],
      [2, "text"],
    ],
  );
  store.handleSavedSnippetsEvent(event({ op: "remove", saved_snippet_id: 1 }));
  assert.deepEqual(
    store.sorted().map((entry) => entry.id),
    [2],
  );
});
