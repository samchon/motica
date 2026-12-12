import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetypeQuadrupedEquipment } from "../../animals/AutoMovieArchetypeQuadrupedEquipment";
import type { IQuadrupedEquipmentBearingStation } from "./IQuadrupedEquipmentBearingStation";
import type { IQuadrupedEquipmentPlan } from "./IQuadrupedEquipmentPlan";
import { joinQuadrupedEquipmentBearing } from "./joinQuadrupedEquipmentBearing";
import { stationQuadrupedEquipmentBearing } from "./stationQuadrupedEquipmentBearing";

/**
 * Seat one longitudinal rail on the closed upper flank and join both frame
 * ends.
 * @param plan The current atomic equipment preflight.
 * @param rig The barrel's axis height and oval section, metres.
 * @param pack Already admitted authored pack dimensions and axial fit.
 * @param side The existing side identity used by the frame's real parts.
 * @param rail The corresponding existing upper frame rail's midpoint.
 * @param color Display color without a material-physics inference.
 */
export function packQuadrupedEquipmentBearing(
  plan: IQuadrupedEquipmentPlan,
  rig: Pick<AutoMovieArchetypeQuadrupedBody.IRig, "back" | "barrel">,
  pack: Pick<AutoMovieArchetypeQuadrupedEquipment.IPack, "length" | "railRadius" | "clearance">,
  side: "left" | "right",
  rail: IAutoMovieVector3,
  color: string,
): boolean {
  const centre: IAutoMovieVector3 = {
    x: 0,
    y: rig.back - rig.barrel.halfDepth,
    z: 0,
  };
  const outward: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    rail,
    centre,
  );
  const station: IQuadrupedEquipmentBearingStation | null = stationQuadrupedEquipmentBearing(
    plan,
    rig.barrel,
    outward,
    pack.railRadius,
  );
  if (station === null) return false;
  const at: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    AutoMovieEngineVector3.add(centre, station.point),
    AutoMovieEngineVector3.scale(station.normal, pack.railRadius),
  );
  if (!plan.rod(
    `pack-${side}-bearing`,
    pack.railRadius,
    { ...at, z: -pack.length / 2 },
    { ...at, z: pack.length / 2 },
    color,
    pack.clearance,
  )) return false;
  for (const end of [-1, 1] as const)
    if (!joinQuadrupedEquipmentBearing(
      plan,
      `pack-${side}-bearing-link-${end}`,
      pack.railRadius,
      { ...at, z: (end * pack.length) / 2 },
      { ...rail, z: (end * pack.length) / 2 },
      color,
      pack.clearance,
    )) return false;
  return true;
}
