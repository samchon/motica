import type { AutoMovieCliInspectTypes } from "../../inspect/AutoMovieCliInspectTypes";

/** Encode inspector request pairs in their existing order. */
export function formatInspectorUrl(
  base: string,
  values: readonly AutoMovieCliInspectTypes.QueryPair[],
): string {
  const query: string = new URLSearchParams(
    values.map(([key, value]: readonly [string, string]): [string, string] => [
      key,
      value,
    ]),
  ).toString();
  return query === "" ? base : `${base}?${query}`;
}
