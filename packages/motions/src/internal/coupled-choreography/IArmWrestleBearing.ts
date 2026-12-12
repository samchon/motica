import type {
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieResolvedBones,
} from "@automovie/interface";

import type { IHumanPreparedMaterialContactSite } from "../material-contact/site/IHumanPreparedMaterialContactSite";

/** The admitted dry elbow bearing and its displayed material reader. */
export interface IArmWrestleBearing {
  support: IHumanPreparedMaterialContactSite["support"];
  material: IAutoMovieMotionHumanContactWindow.IMaterial;
  read(bones: IAutoMovieResolvedBones): IAutoMovieMotionHumanContactWindow.IMaterial | undefined;
}
