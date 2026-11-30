/**
 * The Flutter app this one replaces kept everything in one SQLite database,
 * API keys included. These are the files it may have left behind.
 *
 * On Android the database was in the app's files directory, which is this
 * app's document directory. On iOS it was in the app group's container, and
 * in builds before that in `Library/Application Support`.
 */
export const FLUTTER_APP_GROUP = "group.com.kodius.klokichat";

const DATABASE = "zulip.db";
/** SQLite's own files beside a database. */
const SUFFIXES = ["", "-wal", "-shm", "-journal"];

const join = (directory: string, name: string): string =>
  `${directory.replace(/\/+$/, "")}/${name}`;

export const flutterDatabaseFiles = (where: {
  platform: string;
  /** The app's document directory, as a URI. */
  documentDirectory: string;
  /** The app group's container on iOS, when the app may read it. */
  sharedContainer: string | null;
}): string[] => {
  const directories =
    where.platform === "ios"
      ? [
          ...(where.sharedContainer ? [where.sharedContainer] : []),
          join(
            where.documentDirectory.replace(/\/+$/, "").replace(/[^/]+$/, ""),
            "Library/Application Support",
          ),
        ]
      : [where.documentDirectory];
  return directories.flatMap((directory) =>
    SUFFIXES.map((suffix) => join(directory, DATABASE + suffix)),
  );
};
