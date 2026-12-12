import type {
  IAutoMovieErrorRange,
  IAutoMovieGaitTable,
} from "@automovie/interface";

import type { ILeggedTableReading } from "./ILeggedTableReading";
import { readLeggedTableGait } from "./readLeggedTableGait";

/** A gait's inclusive speed range at the body. */
export function readLeggedTableRange<Gait extends string, Effector extends string>(
  reading: ILeggedTableReading<Gait, Effector>,
  name: Gait,
): IAutoMovieErrorRange {
  const rows: readonly IAutoMovieGaitTable.IRow<string>[] =
    readLeggedTableGait(reading, name).rows;
  return {
    kind: "range",
    minimum: rows[0]!.speed * reading.scale,
    maximum: rows[rows.length - 1]!.speed * reading.scale,
    unit: "m/s",
  };
}
