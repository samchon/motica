import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import type { IHumanMaterialContactFace } from "../geometry/IHumanMaterialContactFace";
import type { IHumanMaterialContactSite } from "../geometry/IHumanMaterialContactSite";

export interface IHumanPreparedMaterialContactSite
  extends IHumanMaterialContactSite {
  /** The frame sampled together with the perimeter at its opening key. */
  opening(): IHumanMaterialContactFace;
  /** Keep a realized face and the articulation findings at its opening key. */
  openingResult(): IAutoMovieResult<IHumanMaterialContactFace, IAutoMovieMotionError, IHumanMaterialContactFace | null>;
}
