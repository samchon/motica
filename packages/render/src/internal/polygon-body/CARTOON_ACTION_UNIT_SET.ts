import { CARTOON_ACTION_UNITS } from "./CARTOON_ACTION_UNITS";

/** Lookup for action names supplied by the face builder's callers. */
export const CARTOON_ACTION_UNIT_SET: ReadonlySet<string> = new Set(
  CARTOON_ACTION_UNITS,
);
