import type { AutoMovieHumanoidBone } from "@automovie/interface";
import type { prepareHumanPostureLinkFrame } from "../reference-frames/prepareHumanPostureLinkFrame";

/** An instrument fixed to the player's moving body. */
export interface IVoiceMountedBinding {
  type: "mounted";
  on: AutoMovieHumanoidBone;
  place: ReturnType<typeof prepareHumanPostureLinkFrame>;
}
