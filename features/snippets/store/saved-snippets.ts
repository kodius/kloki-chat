import type {
  InitialSnapshot,
  SavedSnippet,
  ZulipEvent,
} from "../../../lib/zulip/types.ts";

/** The user's saved snippets: texts kept to be put into messages again. */
export class SavedSnippets {
  private readonly snippets = new Map<number, SavedSnippet>();

  constructor(snapshot: Pick<InitialSnapshot, "saved_snippets">) {
    for (const snippet of snapshot.saved_snippets ?? []) {
      this.snippets.set(snippet.id, snippet);
    }
  }

  /** By title. */
  sorted(): SavedSnippet[] {
    return [...this.snippets.values()].sort((a, b) =>
      a.title.toLowerCase().localeCompare(b.title.toLowerCase()),
    );
  }

  /** https://zulip.com/api/get-events#saved_snippets-add (-update, -remove) */
  handleSavedSnippetsEvent(event: ZulipEvent): void {
    if (event.op === "remove") {
      this.snippets.delete(event.saved_snippet_id as number);
      return;
    }
    if (event.op !== "add" && event.op !== "update") return;
    const snippet = event.saved_snippet as SavedSnippet | undefined;
    if (snippet && typeof snippet.id === "number") {
      this.snippets.set(snippet.id, snippet);
    }
  }
}
