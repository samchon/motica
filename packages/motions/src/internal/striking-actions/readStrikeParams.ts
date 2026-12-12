import type { AutoMovieMotionHumanActionKey } from "@automovie/interface";

import type { IStrikeRow } from "./IStrikeRow";
import { STRIKE_ROWS } from "./STRIKE_ROWS";

/**
 * The parameters a placed or interrupted strike was prepared with: a named
 * row's fixed parameters over its author's, as the row spreads them, or the
 * author's alone for any other action.
 */
export function readStrikeParams(action: {
  name: AutoMovieMotionHumanActionKey;
  params: object;
}): object {
  const row: IStrikeRow | undefined = (
    STRIKE_ROWS as Partial<Record<string, IStrikeRow>>
  )[action.name];
  return row === undefined ? action.params : { ...action.params, ...row.params };
}
