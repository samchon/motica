import type { AutoMovieEnginePhysics } from "@automovie/engine";
import type { IAutoMovieMotionHumanContactWindow, IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import type { IHumanMaterialContactFace } from "./IHumanMaterialContactFace";

/**
 * A named finite feature whose geometry moves rigidly with its site.
 */
export interface IHumanMaterialContactSite {
  /**
   * Support frame that receives the contact.
   */
  support: IAutoMovieMotionHumanContactWindow.ISupport;
  /**
   * Bind the fixed outline for a consumer that measures shape contact.
   */
  prepareContact(): ReturnType<
    typeof AutoMovieEnginePhysics.preparePhysicalShapeFaceContact
  >;
  /**
   * The face's origin, rotation and fixed finite perimeter at `t`.
   */
  at(t: number): IAutoMovieResult<IHumanMaterialContactFace, IAutoMovieMotionError, IHumanMaterialContactFace | null>;
}
