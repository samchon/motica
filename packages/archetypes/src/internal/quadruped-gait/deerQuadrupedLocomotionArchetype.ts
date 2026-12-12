import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import type { AutoMovieArchetypeQuadrupedLocomotion } from "../../animals/AutoMovieArchetypeQuadrupedLocomotion";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { DEER_GAIT_TABLE } from "./DEER_GAIT_TABLE";
import { DEER_ROTARY_PHASES } from "./DEER_ROTARY_PHASES";
import { DEER_TROT_PHASES } from "./DEER_TROT_PHASES";
import { admitQuadrupedLocomotionArchetype } from "./admitQuadrupedLocomotionArchetype";
import { authoredQuadrupedLocomotion } from "./authoredQuadrupedLocomotion";

/** Adds an authored diagonal trot, rotary gallop or both above the sika walk. */
export function deerQuadrupedLocomotionArchetype(
  params: AutoMovieArchetypeQuadrupedLocomotion.IDeer,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeQuadrupedGait.ITable> {
  const walk: AutoMovieArchetypeQuadrupedGait.IGait = DEER_GAIT_TABLE.gaits.walk!;
  const order: AutoMovieArchetypeQuadrupedGait.Gait[] = ["walk"];
  const gaits: Partial<
    Record<
      AutoMovieArchetypeQuadrupedGait.Gait,
      AutoMovieArchetypeQuadrupedGait.IGait
    >
  > = { walk };
  if (params.trot !== undefined) {
    const trot: ReturnType<typeof authoredQuadrupedLocomotion> =
      authoredQuadrupedLocomotion(params.trot, DEER_TROT_PHASES, walk, "trot");
    if (!trot.success) return trot;
    order.push("trot");
    gaits.trot = trot.value;
  }
  if (params.gallop !== undefined) {
    const gallop: ReturnType<typeof authoredQuadrupedLocomotion> =
      authoredQuadrupedLocomotion(params.gallop, DEER_ROTARY_PHASES, walk, "gallop");
    if (!gallop.success) return gallop;
    order.push("gallop");
    gaits.gallop = gallop.value;
  }
  return admitQuadrupedLocomotionArchetype({
    ...DEER_GAIT_TABLE,
    order,
    gaits,
  });
}
