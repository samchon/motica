import type { IAutoMovieGaitTable } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { nonnegativeQuadrupedLocomotion } from "./nonnegativeQuadrupedLocomotion";
import { positiveQuadrupedLocomotion } from "./positiveQuadrupedLocomotion";
import { refuseQuadrupedLocomotion } from "./refuseQuadrupedLocomotion";

/**
 * Admit every positive SI clock and copy rows without a caller-owned
 * reference.
 */
export function admitQuadrupedGaitRows(
  rows: readonly IAutoMovieGaitTable.IRow[],
  axis: string,
): AutoMovieArchetype.IAdmission<IAutoMovieGaitTable.IRow[]> {
  if (rows.length === 0)
    return refuseQuadrupedLocomotion(axis, rows, "supply a nonempty speed-ordered row table");
  let previous: number = 0;
  const value: IAutoMovieGaitTable.IRow[] = [];
  for (const [index, row] of rows.entries()) {
    const at: string = `${axis}[${index}]`;
    const invalid: ReturnType<typeof refuseQuadrupedLocomotion> | null =
      positiveQuadrupedLocomotion(row.speed, `${at}.speed`) ??
      positiveQuadrupedLocomotion(row.stride, `${at}.stride`) ??
      positiveQuadrupedLocomotion(row.stance, `${at}.stance`) ??
      nonnegativeQuadrupedLocomotion(row.deviation, `${at}.deviation`);
    if (invalid !== null) return invalid;
    if (row.speed <= previous)
      return refuseQuadrupedLocomotion(`${at}.speed`, row.speed, "increase row speeds strictly");
    if (row.stance >= row.stride || row.deviation >= row.stride)
      return refuseQuadrupedLocomotion(at, row, "keep stance and stride spread below the positive period");
    if (row.hindStance !== undefined) {
      const contact: ReturnType<typeof positiveQuadrupedLocomotion> =
        positiveQuadrupedLocomotion(row.hindStance, `${at}.hindStance`);
      if (contact !== null) return contact;
      if (row.hindStance >= row.stride)
        return refuseQuadrupedLocomotion(
          `${at}.hindStance`,
          row.hindStance,
          "leave a positive hind swing below the stride period",
        );
    }
    for (const pair of ["fore", "hind"] as const) {
      const stance: number | undefined = row.stances?.[pair];
      if (stance !== undefined && !(stance > 0 && stance < row.stride))
        return refuseQuadrupedLocomotion(
          `${at}.stances.${pair}`,
          stance,
          `give a contact duration above 0 and below ${row.stride} seconds`,
        );
    }
    previous = row.speed;
    value.push({
      speed: row.speed,
      stride: row.stride,
      deviation: row.deviation,
      stance: row.stance,
      ...(row.hindStance === undefined ? {} : { hindStance: row.hindStance }),
      ...(row.stances === undefined ? {} : { stances: { ...row.stances } }),
    });
  }
  return { success: true, value };
}
