import { twMerge } from "tailwind-merge";

type ClassValue = string | null | undefined | false;

export const cn = (...classes: ClassValue[]): string => {
  return twMerge(classes.filter(Boolean).join(" "));
};
