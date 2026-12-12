import { AutoMovieEngineQuaternion } from "@automovie/engine";

import type { AutoMovieArchetypeEscalator } from "../../architecture/AutoMovieArchetypeEscalator";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import { ESCALATOR_PITCH } from "./ESCALATOR_PITCH";
import { ESCALATOR_RAIL_OFFSET } from "./ESCALATOR_RAIL_OFFSET";

/** Derive the step band from an escalator's recorded dimensions. */
export function profileEscalatorArchetype(
  escalator: Pick<AutoMovieArchetype<AutoMovieArchetypeEscalator.Affordance, AutoMovieArchetypeEscalator.Dimension>, "dimensions">,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeEscalator.IProfile> {
  const d: Readonly<Partial<Record<AutoMovieArchetypeEscalator.Dimension, number>>> =
    escalator.dimensions;
  const angle: number = d.incline! * AutoMovieEngineQuaternion.DEG2RAD;
  const curves: number =
    (d.lowerRadius! + d.upperRadius!) * (1 - Math.cos(angle));
  const straight: number = (d.rise! - curves) / Math.sin(angle);
  if (straight <= 0)
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype: "escalator",
      axis: "rise",
      value: d.rise!,
      feasible: { kind: "range", minimum: curves, maximum: null, unit: "m" },
      reason:
        "the rise does not leave a straight run between the transition curves",
      fix: "give a rise above the two transitions' combined height",
    });
  const flat: number = d.level! * ESCALATOR_PITCH;
  return {
    success: true,
    value: {
      pitch: ESCALATOR_PITCH,
      angle,
      flat,
      lower: d.lowerRadius!,
      upper: d.upperRadius!,
      straight,
      length: 2 * flat + (d.lowerRadius! + d.upperRadius!) * angle + straight,
      rise: d.rise!,
      speed: d.speed!,
      handrail: d.handrail!,
      rail: d.width! / 2 + ESCALATOR_RAIL_OFFSET,
    },
  };
}
