import type { IAutoMovieMotionLegged } from "@automovie/interface";

/** The internal footfall plan before its public validation envelope is built. */
export interface ILeggedPlanAdmitted<Gait extends string = string, Effector extends string = string> {
  success: true;
  value: IAutoMovieMotionLegged.IPlan<Gait, Effector>;
}
