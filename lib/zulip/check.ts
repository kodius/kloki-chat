import { ApiError } from "./api-error.ts";

type FieldType = "string" | "number" | "boolean" | "array" | "object";

/**
 * Checks that a response has the fields this app is about to rely on, and
 * says which one is missing when it doesn't: the difference between a
 * "malformed response" report that names the field and an
 * `undefined is not an object` three screens later.
 */
export const checkFields = <T>(
  routeName: string,
  json: Record<string, unknown>,
  fields: { [K in keyof T]: FieldType },
): T => {
  for (const [name, type] of Object.entries(fields)) {
    const value = json[name];
    const ok =
      type === "array"
        ? Array.isArray(value)
        : typeof value === type && value !== null;
    if (!ok) {
      throw new ApiError({
        kind: "malformed",
        routeName,
        httpStatus: 200,
        message: `response field \`${name}\` is not a ${type}`,
      });
    }
  }
  return json as T;
};
