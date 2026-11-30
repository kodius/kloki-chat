export type FileToUpload = {
  /** A `file://` (or `content://`) URI on the device. */
  uri: string;
  name: string;
  mimeType: string;
};

export type Upload = {
  /** Resolves with the file's path on the realm (`/user_uploads/…`). */
  done: Promise<string>;
  cancel: () => void;
};

/**
 * https://zulip.com/api/upload-file
 *
 * Sent with XMLHttpRequest, the one way here to hear how much has gone:
 * `onProgress` gets a fraction from 0 to 1.
 */
export const uploadFile = (args: {
  realmUrl: string;
  headers: Record<string, string>;
  file: FileToUpload;
  onProgress: (fraction: number) => void;
}): Upload => {
  const request = new XMLHttpRequest();
  const done = new Promise<string>((resolve, reject) => {
    request.open("POST", `${args.realmUrl}/api/v1/user_uploads`);
    for (const [name, value] of Object.entries(args.headers)) {
      request.setRequestHeader(name, value);
    }
    request.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        args.onProgress(event.loaded / event.total);
      }
    };
    request.onerror = () => reject(new Error("upload: network"));
    request.onabort = () => reject(new Error("upload: cancelled"));
    request.onload = () => {
      let json: { url?: unknown; uri?: unknown; msg?: unknown } = {};
      try {
        json = JSON.parse(request.responseText);
      } catch {
        // Not JSON: the status below says what happened.
      }
      // `uri` is the field's name on servers before Zulip 9.
      const path = json.url ?? json.uri;
      if (request.status === 200 && typeof path === "string") resolve(path);
      else {
        reject(
          new Error(
            typeof json.msg === "string" && json.msg
              ? json.msg
              : `upload: ${request.status}`,
          ),
        );
      }
    };
    const body = new FormData();
    // React Native's way of naming a file on the device in a form.
    body.append("file", {
      uri: args.file.uri,
      name: args.file.name,
      type: args.file.mimeType,
    } as unknown as Blob);
    request.send(body);
  });
  return { done, cancel: () => request.abort() };
};
