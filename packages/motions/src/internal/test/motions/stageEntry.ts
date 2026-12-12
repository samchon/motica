import type { IAutoMovieMotionHumanPosture } from "@automovie/interface";

/** Rest pose for testing stage admission without planning a preceding action. */
export function stageEntry(): IAutoMovieMotionHumanPosture {
  return {
    root: { x: 0, y: 0, z: 0 },
    yaw: 0,
    pitch: 0,
    roll: 0,
    joints: {},
    limbs: {},
  };
}
