import type { AutoMovieRenderHumanCartoon } from "../../scene/AutoMovieRenderHumanCartoon";

/** Both sides of every cue action and the three jaw displacements. */
export interface ICartoonFaceChannels {
  readonly units: ReadonlyMap<
    AutoMovieRenderHumanCartoon.ActionUnit,
    AutoMovieRenderHumanCartoon.IBilateralMouthIntensity
  >;
  readonly jaw: Required<AutoMovieRenderHumanCartoon.IHeadPoseJaw>;
}
