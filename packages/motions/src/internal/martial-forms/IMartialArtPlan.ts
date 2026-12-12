import type { IAutoMovieMotionHumanActionPlan } from "@automovie/interface";

import type { IMartialArtArms } from "./IMartialArtArms";

/** A form's support and trunk, and the places its arms reach over them. */
export interface IMartialArtPlan {
  /** The plan of every channel but the arms. */
  plan: IAutoMovieMotionHumanActionPlan;

  /** The arms' blocking; none when the arms hang, as in the horse stance. */
  arms?: IMartialArtArms;
}
