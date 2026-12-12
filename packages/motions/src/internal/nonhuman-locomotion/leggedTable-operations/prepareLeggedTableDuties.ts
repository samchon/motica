import { AutoMovieEngineKeyframeSearch } from "@automovie/engine";
import type {
  IAutoMovieGaitTable,
} from "@automovie/interface";
import type { ILeggedRefusal } from "../ILeggedRefusal";

import type { LeggedTableDuties } from "./LeggedTableDuties";
import type { ILeggedTableDutyPoint } from "./ILeggedTableDutyPoint";
import type { ILeggedTableReading } from "./ILeggedTableReading";
import { readLeggedTableGait } from "./readLeggedTableGait";

/**
 * A gait's duty factors by named pair: each row's stance over its
 * stride time, interpolated linearly at the equivalent reference speed and
 * held beyond the first and last rows. Duty factors are ratios, unchanged by
 * the height scaling and taken before tempo, as the table's spread describes
 * stride time alone.
 */
export function prepareLeggedTableDuties<Gait extends string, Effector extends string>(
  reading: ILeggedTableReading<Gait, Effector>,
  name: Gait,
): { success: true; value: LeggedTableDuties } | ILeggedRefusal {
  const rows: readonly IAutoMovieGaitTable.IRow<string>[] =
    readLeggedTableGait(reading, name).rows;
  const points: ILeggedTableDutyPoint[] = [];
  for (let index: number = 0; index < rows.length; ++index) {
    const row: IAutoMovieGaitTable.IRow<string> = rows[index]!;
    const duties: number[] = [];
    for (const pair of reading.pairs) {
      const named: number | undefined =
        row.stances !== undefined && Object.hasOwn(row.stances, pair)
          ? row.stances[pair]
          : undefined;
      const hind: number | undefined = pair === "hind" ? row.hindStance : undefined;
      const stance: number = named ?? hind ?? row.stance;
      if (!(stance > 0 && stance < row.stride))
        return {
          success: false,
          axis: `table.gaits.${name}.rows[${index}].${
            named !== undefined ? `stances.${pair}` : hind !== undefined ? "hindStance" : "stance"
          }`,
          value: stance,
          feasible: {
            kind: "range",
            minimum: 0,
            maximum: row.stride,
            unit: "s",
          },
          reason: "a stance leaves positive time for both contact and swing",
          fix: `give a contact duration above 0 and below ${row.stride} seconds`,
        };
      duties.push(stance / row.stride);
    }
    // TOWR d6c6787 (gait_generator.h) keeps durations by end effector.
    points.push({ speed: row.speed, duties });
  }
  // The first row pair whose upper row a speed does not pass; the last pair
  // when it passes them all.
  const pairAt: (at: number) => number =
    AutoMovieEngineKeyframeSearch.prepareFirstAtOrAfter(
      points.length - 2,
      (index: number): number => points[index + 1]!.speed,
    );
  const read: LeggedTableDuties = (speed: number): readonly number[] => {
    const at: number = speed / reading.scale;
    const k: number = pairAt(at);
    const low = points[k]!;
    const high = points[Math.min(k + 1, points.length - 1)]!;
    const ratio: number =
      high === low
        ? 0
        : Math.min(1, Math.max(0, (at - low.speed) / (high.speed - low.speed)));
    return low.duties.map(
      (duty: number, i: number): number =>
        (1 - ratio) * duty + ratio * high.duties[i]!,
    );
  };
  return { success: true, value: read };
}
