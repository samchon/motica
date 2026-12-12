import { solidCycleShift } from "../solid-cycle/solidCycleShift";
import { periodicConstructionPortField } from "../construction-port/periodicConstructionPortField";
import { CARRY_SOLID_BLEND_RAIL_TURN } from "./CARRY_SOLID_BLEND_RAIL_TURN";
import type { CarrySolidBlendRailV2 } from "./CarrySolidBlendRailV2";
import type { ICarrySolidBlendRailChart } from "./ICarrySolidBlendRailChart";
import type { ICarrySolidBlendRailCurve } from "./ICarrySolidBlendRailCurve";
import { carrySolidBlendRailInterval } from "./carrySolidBlendRailInterval";

/** The chart curve and its linear phase advance in the band's clock. */
export function prepareBlendRailChart(
  points: readonly CarrySolidBlendRailV2[],
  period: number | undefined,
): ICarrySolidBlendRailChart {
  const u = periodicConstructionPortField(points.map(([station]) => station));
  const unwrapped: number[] = [points[0]![1]];
  for (const [, phase] of points.slice(1))
    unwrapped.push(
      solidCycleShift(phase, unwrapped.at(-1)!, period),
    );
  const frequency: number =
    period === undefined
      ? 0
      : (period * Math.round((unwrapped.at(-1)! - unwrapped[0]!) / period)) /
        CARRY_SOLID_BLEND_RAIL_TURN;
  const v = periodicConstructionPortField(
    unwrapped.map(
      (phase, k) => phase - (frequency * CARRY_SOLID_BLEND_RAIL_TURN * k) / points.length,
    ),
  );
  return {
    u,
    at: (c: number): ICarrySolidBlendRailCurve => {
      const [s, s1, s2] = u.at(c);
      const [p, p1, p2] = v.at(c);
      return {
        p: [s, p + frequency * c],
        d1: [s1, p1 + frequency],
        d2: [s2, p2],
      };
    },
    jerk: (c: number): CarrySolidBlendRailV2 => {
      const step: number = CARRY_SOLID_BLEND_RAIL_TURN / points.length;
      const index: number = carrySolidBlendRailInterval(c, points.length);
      const from: number = step * (index + 0.25);
      const to: number = step * (index + 0.75);
      // The second derivative is linear in each periodic cubic interval.
      return [
        (2 * (u.at(to)[2] - u.at(from)[2])) / step,
        (2 * (v.at(to)[2] - v.at(from)[2])) / step,
      ];
    },
  };
}
