import type { IFixtureFinding } from "./IFixtureFinding";

/**
 * A refusal of a value outside its feasible range, or null when it lies in it.
 */
export function admitFixtureRange(
  axis: string,
  value: number,
  minimum: number | null,
  maximum: number | null,
  unit: string,
  admitted: boolean,
): IFixtureFinding | null {
  if (admitted) return null;
  return {
    axis,
    value,
    feasible: {
      kind: "range",
      minimum: minimum === -Infinity ? null : minimum,
      maximum,
      unit,
    },
    reason: `${axis} ${value} ${unit} lies outside its feasible range`,
    fix: `give ${axis} within its feasible range`,
  };
}
