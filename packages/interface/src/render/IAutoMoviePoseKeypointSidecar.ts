import type { IAutoMoviePoseKeypointFrame } from "./IAutoMoviePoseKeypointFrame";

/**
 * The per-frame pose-keypoint sidecar of one sequence render: each performing
 * actor's humanoid bone heads projected to the frame, keyed by bone name, as
 * the caption sidecar accompanies the beauty frames.
 *
 * These are bones, not the OpenPose COCO-18 joints the `pose` guide pass draws
 * (`leftShoulder` is the clavicle; there is no nose, eye, ear or finger
 * keypoint), so a host that conditions on COCO-18 reads the rendered pass. A
 * host can read the sidecar frame for frame to place, follow or check actors
 * on screen. `planPoseKeypointSidecar` builds it and
 * `AutoMovieRenderPoseKeypointSidecar.render` serializes it for the host to
 * write; this declaration does not implement that external host.
 */
export interface IAutoMoviePoseKeypointSidecar {
  /** Id of the sequence the sidecar tracks. */
  target: string;

  /** Output frames per second the frames are addressed in, the render clock. */
  fps: number;

  /** Number of output frames, `round(runtime * fps)`, and of `frames`. */
  frameCount: number;

  /** One record per output frame, in play order, `frames[i].frame === i`. */
  frames: IAutoMoviePoseKeypointFrame[];
}
