import {
  AMBER,
  BLUE,
  DANGER,
  NEUTRAL,
  ORANGE,
  PRIMARY,
  SUCCESS,
  VIOLET,
} from "@/lib/tokens";

// Initials-avatar colour and label, shared by every surface that shows a person:
// the attendance board, the team-availability list, the absences gantt. Lives in
// lib/ rather than inside a feature so a shared UI component can reach it
// without importing across feature boundaries.
//
// Twelve grounds, and every one of them a stop. They were twelve hand-mixed
// hexes — a brick, a mustard, a teal — which is a second palette living beside
// the first, and on a screen full of faces it is the palette you see most of.
//
// The count is unchanged; the choosing rule is not. Eight Kloki hues cannot fill
// twelve slots, so four of them appear twice at different depths, and every stop
// here is deep enough to carry white initials — 4.80:1 at worst, on
// `danger-600`.
const AVATAR_BG_COLORS = [
  PRIMARY[600],
  PRIMARY[800],
  BLUE[900],
  SUCCESS[900],
  ORANGE[800],
  AMBER[700],
  DANGER[600],
  DANGER[700],
  VIOLET[600],
  VIOLET[800],
  NEUTRAL[500],
  NEUTRAL[600],
];

// Hashed from the name, never from the id, so the same person keeps the same
// colour across payloads that key users differently.
export const getAvatarBg = (name: string): string => {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  return AVATAR_BG_COLORS[Math.abs(hash) % AVATAR_BG_COLORS.length]!;
};

export const buildInitials = (firstName: string, lastName: string): string =>
  `${firstName[0] ?? ""}${lastName[0] ?? ""}`.toUpperCase();

// For payloads that carry only a joined name (the attendance entries list sends
// `user_full_name`). Takes the first and last word so a middle name or a second
// surname does not push the surname initial out.
export const initialsFromFullName = (fullName: string): string => {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "";
  const first = parts[0]![0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1]![0] ?? "") : "";
  return `${first}${last}`.toUpperCase();
};
