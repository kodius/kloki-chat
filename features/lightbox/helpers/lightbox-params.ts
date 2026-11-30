/** What the lightbox route takes in its query, and what it reads back. */
export type LightboxParams = {
  kind: "image" | "video";
  /** Absolute. */
  src: string;
  thumbnailSrc?: string;
  width?: number | null;
  height?: number | null;
};

type Query = Record<string, string | undefined>;

export const lightboxQuery = (
  params: LightboxParams,
): Record<string, string> => {
  const query: Record<string, string> = { kind: params.kind, src: params.src };
  if (params.thumbnailSrc) query.thumb = params.thumbnailSrc;
  if (params.width && params.height) {
    query.w = String(params.width);
    query.h = String(params.height);
  }
  return query;
};

/** Null when the route was opened without what it needs. */
export const lightboxParamsFromQuery = (
  query: Query,
): LightboxParams | null => {
  if (!query.src) return null;
  if (query.kind !== "image" && query.kind !== "video") return null;
  const width = Number(query.w);
  const height = Number(query.h);
  const sized = width > 0 && height > 0;
  return {
    kind: query.kind,
    src: query.src,
    thumbnailSrc: query.thumb || undefined,
    width: sized ? width : null,
    height: sized ? height : null,
  };
};
