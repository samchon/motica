import type { IAutoMovieGaitTable } from "@automovie/interface";

import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";

/** Limb identities in gait-table order, starting at the reference hoof. */
export const QUADRUPED_GAIT_LIMBS: readonly IAutoMovieGaitTable.ILimb<AutoMovieArchetypeQuadrupedBody.Limb>[] = [
  { effector: "leftFore", pair: "fore", side: "left" },
  { effector: "rightFore", pair: "fore", side: "right" },
  { effector: "leftHind", pair: "hind", side: "left" },
  { effector: "rightHind", pair: "hind", side: "right" },
];
