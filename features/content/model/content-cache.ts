import type { BlockNode } from "./nodes.ts";
import { parseContent } from "./parse-content.ts";

const MAX_ENTRIES = 2000;

const cache = new Map<number, { html: string; nodes: BlockNode[] }>();

/**
 * A message's parsed content, parsed once per version of its HTML.
 *
 * Rows are recycled and re-rendered constantly while scrolling; parsing is
 * the one expensive step, so it must not be repeated.
 */
export const parsedContent = (messageId: number, html: string): BlockNode[] => {
  const cached = cache.get(messageId);
  if (cached && cached.html === html) return cached.nodes;
  const nodes = parseContent(html);
  if (cache.size >= MAX_ENTRIES) {
    // Oldest first: a Map keeps insertion order.
    for (const key of cache.keys()) {
      cache.delete(key);
      if (cache.size < MAX_ENTRIES * 0.9) break;
    }
  }
  cache.set(messageId, { html, nodes });
  return nodes;
};
