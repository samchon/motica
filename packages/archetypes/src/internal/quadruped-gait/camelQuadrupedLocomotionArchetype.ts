import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import type { AutoMovieArchetypeQuadrupedLocomotion } from "../../animals/AutoMovieArchetypeQuadrupedLocomotion";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { CAMEL_GAIT_TABLE } from "./CAMEL_GAIT_TABLE";
import { CAMEL_PACE_PHASES } from "./CAMEL_PACE_PHASES";
import { admitQuadrupedLocomotionArchetype } from "./admitQuadrupedLocomotionArchetype";
import { authoredQuadrupedLocomotion } from "./authoredQuadrupedLocomotion";

/** Adds authored running-pace clocks above the measured camel walk. */
export function camelQuadrupedLocomotionArchetype(
  params: AutoMovieArchetypeQuadrupedLocomotion.ICamel,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeQuadrupedGait.ITable> {
  const walk: AutoMovieArchetypeQuadrupedGait.IGait = CAMEL_GAIT_TABLE.gaits.walk!;
  const pace: ReturnType<typeof authoredQuadrupedLocomotion> =
    authoredQuadrupedLocomotion(params.pace, CAMEL_PACE_PHASES, walk, "pace");
  if (!pace.success) return pace;
  return admitQuadrupedLocomotionArchetype({
    ...CAMEL_GAIT_TABLE,
    order: ["walk", "pace"],
    gaits: { walk, pace: pace.value },
  });
}
