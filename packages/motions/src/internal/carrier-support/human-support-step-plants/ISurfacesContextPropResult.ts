import type {
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

/** The result of `ISurfacesContext.prop`. */
export interface ISurfacesContextPropResult {
  prop: Pick<IAutoMovieMotionHumanProp, "affordances">;
  frame(
    seconds: number,
  ): Pick<IAutoMovieRigidTransform, "position" | "rotation">;
  /**
   * Optional displayed material frame of an articulated surface.
   */
  prepareSite?: IAutoMovieMotionHumanPropReader["prepareSite"];
}
