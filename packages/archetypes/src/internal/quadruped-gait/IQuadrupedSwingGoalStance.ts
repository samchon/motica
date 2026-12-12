import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { IQuadrupedSwingGoalSwing } from "./IQuadrupedSwingGoalSwing";
import type { QuadrupedHoofTrackTarget } from "./QuadrupedHoofTrackTarget";

/**
 * One prepared stance with its following swing, if any.
 */
export interface IQuadrupedSwingGoalStance {
  phase: number;
  liftOff: number;
  planted: AutoMovieArchetype.IAdmission<QuadrupedHoofTrackTarget>;
  swing: IQuadrupedSwingGoalSwing | undefined;
}
