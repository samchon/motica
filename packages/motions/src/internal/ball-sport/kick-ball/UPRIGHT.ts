import type { IAutoMovieMotionFrameTarget } from "@automovie/interface";

/** A world frame whose +Z is world up: the roll guide of a level aim. */
export const UPRIGHT: IAutoMovieMotionFrameTarget = {
  type: "world",
  transform: {
    position: { x: 0, y: 0, z: 0 },
    rotation: { x: -Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 },
  },
};
