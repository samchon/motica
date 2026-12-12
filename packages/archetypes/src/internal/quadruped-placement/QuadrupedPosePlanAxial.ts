import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { QuadrupedScapulaBone } from "../quadruped-anatomy/QuadrupedScapulaBone";

/**
 * The existing axial bones whose carriage is independent of the solved limbs.
 */
export type QuadrupedPosePlanAxial = Extract<
  AutoMovieArchetypeQuadrupedBody.Bone,
  | "trunk"
  | "hindquarters"
  | "neck"
  | "head"
  | "tail"
  | "tailMiddle"
  | "tailTip"
  | QuadrupedScapulaBone
>;
