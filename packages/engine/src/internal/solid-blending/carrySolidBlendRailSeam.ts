import { solidCycleFoot } from "../solid-cycle/solidCycleFoot";
import { CARRY_SOLID_BLEND_RAIL_TURN } from "./CARRY_SOLID_BLEND_RAIL_TURN";
import type { CarrySolidBlendRailV2 } from "./CarrySolidBlendRailV2";
import type { ICarrySolidBlendRailChart } from "./ICarrySolidBlendRailChart";
import type { ISolidBlendRailSeam } from "./ISolidBlendRailSeam";

/**
 * Both faces enter their neighbour at the same registered clock. The owner's
 * foot uses the original registered columns even after a later cut has
 * subdivided one of its cycle segments.
 */
export function carrySolidBlendRailSeam(
  rail: ICarrySolidBlendRailChart,
  period: number,
  station: number,
  count: number,
): ISolidBlendRailSeam {
  const step: number = CARRY_SOLID_BLEND_RAIL_TURN / count;
  const columns: CarrySolidBlendRailV2[] = Array.from(
    { length: count },
    (_, k) => rail.at(step * k).p,
  );
  return {
    band: {
      count,
      across: (_, c) => {
        const [u, v]: CarrySolidBlendRailV2 = rail.at(c).p;
        return { success: true, value: { u, v } };
      },
    },
    owner: {
      count,
      across: (u, v) => {
        const foot = solidCycleFoot(
          { chart: columns },
          u,
          v,
          period,
        );
        return {
          success: true,
          value: { u: station, v: step * (foot.segment + foot.share) },
        };
      },
    },
  };
}
