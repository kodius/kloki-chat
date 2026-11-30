import assert from "node:assert/strict";
import { test } from "node:test";

import type { CustomProfileField } from "../../../lib/zulip/types.ts";
import { localTime, profileFieldValues } from "./profile-fields.ts";

const field = (
  id: number,
  type: number,
  name: string,
  rest: Partial<CustomProfileField> = {},
): CustomProfileField => ({
  id,
  type,
  name,
  order: id,
  field_data: "",
  ...rest,
});

const fields = [
  field(1, 1, "Telefon"),
  field(2, 3, "Ured", {
    field_data: JSON.stringify({
      zg: { text: "Zagreb", order: "1" },
      os: { text: "Osijek", order: "2" },
    }),
  }),
  field(3, 5, "Web"),
  field(4, 6, "Mentor"),
  field(5, 7, "GitHub", { field_data: JSON.stringify({ subtype: "github" }) }),
  field(6, 7, "Portfolio", {
    field_data: JSON.stringify({
      subtype: "custom",
      url_pattern: "https://kodius.com/tim/%(username)s",
    }),
  }),
  field(7, 8, "Zamjenice"),
  field(8, 4, "Rođendan"),
];

test("each kind of field, in the realm's order, empty ones left out", () => {
  const values = profileFieldValues([...fields].reverse(), {
    1: { value: "+385 91 000" },
    2: { value: "os" },
    3: { value: "https://kodius.com" },
    4: { value: "[11,12]" },
    5: { value: "dino" },
    6: { value: "dino d" },
    7: { value: "" },
    8: { value: "1990-05-01" },
  });
  assert.deepEqual(
    values.map((entry) => [entry.label, entry.value]),
    [
      ["Telefon", { kind: "text", text: "+385 91 000" }],
      ["Ured", { kind: "text", text: "Osijek" }],
      [
        "Web",
        { kind: "link", text: "https://kodius.com", url: "https://kodius.com" },
      ],
      ["Mentor", { kind: "users", userIds: [11, 12] }],
      [
        "GitHub",
        { kind: "link", text: "dino", url: "https://github.com/dino" },
      ],
      [
        "Portfolio",
        {
          kind: "link",
          text: "dino d",
          url: "https://kodius.com/tim/dino%20d",
        },
      ],
      ["Rođendan", { kind: "text", text: "1990-05-01" }],
    ],
  );
});

test("a value that makes no sense for its field is left out", () => {
  assert.deepEqual(
    profileFieldValues(fields, {
      2: { value: "nowhere" },
      4: { value: "not json" },
    }),
    [],
  );
  assert.deepEqual(profileFieldValues(fields, undefined), []);
  assert.deepEqual(profileFieldValues(fields, { 4: { value: "[]" } }), []);
});

test("the time in a user's zone", () => {
  const noonUtc = new Date("2026-12-01T12:00:00Z");
  assert.equal(localTime("Europe/Zagreb", "en-GB", noonUtc), "13:00");
  assert.equal(localTime("Asia/Tokyo", "en-GB", noonUtc), "21:00");
  assert.equal(localTime("", "en-GB", noonUtc), null);
  assert.equal(localTime("Not/AZone", "en-GB", noonUtc), null);
});
