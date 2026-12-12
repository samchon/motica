import { AutoMovieEngineGravity } from "@automovie/engine";
import type {
  IAutoMovieErrorRange,
  IAutoMovieGaitTable,
} from "@automovie/interface";

import type { ILeggedTableReading } from "./ILeggedTableReading";
import { readLeggedTableGait } from "./readLeggedTableGait";
import { readLeggedTableRange } from "./readLeggedTableRange";

/**
 * The speed at which a gait is changed into from the one below it in the
 * table's order, by its rule: on the Froude number of the hip height, a
 * reference animal's speed scaled by the mass ratio, a stated speed scaled
 * with the table, or the middle of the two gaits' common range.
 */
export function readLeggedTablePoint<Gait extends string, Effector extends string>(
  reading: ILeggedTableReading<Gait, Effector>,
  low: Gait,
  high: Gait,
): number {
  const rule: IAutoMovieGaitTable.IChange = readLeggedTableGait(
    reading,
    high,
  ).change!;
  if (rule.type === "froude")
    return Math.sqrt(
      rule.froude * AutoMovieEngineGravity.STANDARD * reading.hip,
    );
  if (rule.type === "mass")
    return rule.speed * (reading.mass! / rule.mass) ** rule.exponent;
  if (rule.type === "speed") return rule.speed * reading.scale;
  const a: IAutoMovieErrorRange = readLeggedTableRange(reading, low);
  const b: IAutoMovieErrorRange = readLeggedTableRange(reading, high);
  return (
    (Math.max(a.minimum!, b.minimum!) + Math.min(a.maximum!, b.maximum!)) / 2
  );
}
