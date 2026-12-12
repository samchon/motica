import type { ReadSupportGap } from "./ReadSupportGap";

/** Bind the face only when a support candidate reads it. */
export function prepareGap(prepare: () => ReadSupportGap): ReadSupportGap {
  let read: ReadSupportGap | undefined;
  return (bounds) => (read ??= prepare())(bounds);
}
