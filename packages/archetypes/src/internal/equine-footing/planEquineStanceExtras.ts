import { ownsEquineComfortRows } from "../equine-animation-data/ownsEquineComfortRows";
import { planEquineComfortRows } from "../equine-animation-data/planEquineComfortRows";
import { planEquineEncounterRows } from "../equine-animation-data/planEquineEncounterRows";
import type { IEquineBodyPosePrepared } from "../equine-body-placement/IEquineBodyPosePrepared";
import type { EquineStanceExtrasRow } from "./EquineStanceExtrasRow";
import type { IEquineStanceRowsPlan } from "./IEquineStanceRowsPlan";
import type { IEquineStanceRowsState } from "./IEquineStanceRowsState";

/**
 * Plan one row from a state through its family.
 * @param body The prepared solver.
 * @param start The state it starts from.
 * @param cue The row.
 * @returns Its plan.
 */
export function planEquineStanceExtras<Id extends string, D extends string>(
  body: IEquineBodyPosePrepared<Id, D>,
  start: IEquineStanceRowsState,
  cue: EquineStanceExtrasRow,
): IEquineStanceRowsPlan {
  if (ownsEquineComfortRows(cue)) return planEquineComfortRows(body, start, cue);
  return planEquineEncounterRows(body, start, cue);
}
