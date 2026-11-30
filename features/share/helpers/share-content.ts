/** What another app handed over to be sent into the chat. */
export type SharedContent = {
  text: string;
  files: SharedFile[];
};

export type SharedFile = {
  uri: string;
  name: string;
  mimeType: string;
  /** In bytes; null when the other app didn't say. */
  size: number | null;
};

type Incoming = {
  text?: string | null;
  webUrl?: string | null;
  files?:
    | {
        path: string;
        fileName?: string | null;
        mimeType?: string | null;
        size?: number | null;
      }[]
    | null;
};

/**
 * What was shared, as this app keeps it; null when there is nothing in it.
 * A file without a name is called after its kind.
 */
export const sharedContentFrom = (incoming: Incoming): SharedContent | null => {
  const text = (incoming.text ?? incoming.webUrl ?? "").trim();
  const files: SharedFile[] = (incoming.files ?? [])
    .filter((file) => file.path)
    .map((file, index) => {
      const mimeType = file.mimeType || "application/octet-stream";
      const fromPath = decodeSafe(file.path.split("/").pop() ?? "");
      const extension = mimeType.split("/").pop() ?? "bin";
      return {
        uri: file.path,
        name:
          file.fileName?.trim() || fromPath || `file-${index + 1}.${extension}`,
        mimeType,
        size: typeof file.size === "number" ? file.size : null,
      };
    });
  return text === "" && files.length === 0 ? null : { text, files };
};

const decodeSafe = (value: string): string => {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
};

/** The message to send: what was written, then a link to each uploaded file. */
export const sharedMessageContent = (
  text: string,
  fileLinks: string[],
): string =>
  [text.trim(), ...fileLinks].filter((part) => part !== "").join("\n");
