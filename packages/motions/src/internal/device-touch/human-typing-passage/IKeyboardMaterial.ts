import type { IAutoMoviePhysicalShape, IAutoMovieRigidTransform } from "@automovie/interface";

/** One placement for a keyboard's rows and its articulated cover. */
export interface IKeyboardMaterial {
  frame: IAutoMovieRigidTransform;
  covers: readonly IAutoMoviePhysicalShape[];
}
