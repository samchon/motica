import type { AutoMovieHumanoidBone } from "@automovie/interface";

/** One region the whole-body close-ups frame. */
export interface IHumanCaptureBodyRegion {
  /** Short region identifier. */
  readonly name: string;

  /** The bone whose posed origin the camera frames. */
  readonly centre: AutoMovieHumanoidBone;

  /** Distance from the framed origin to the camera, metres. */
  readonly distance: number;

  /** The poses that move any of these bones are framed here. */
  readonly bones: readonly AutoMovieHumanoidBone[];

  /** Names of the `HUMAN_CAPTURE_BODY_VIEWS` each pose is drawn from. */
  readonly views: readonly string[];
}
