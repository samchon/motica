import type { SceneTrack } from "@automovie/gallery";

/** A figure's pose input: one placement per bone, in its group's order. */
export interface IScenePose {
  /** The placements, rewritten in place at each seek. */
  posed: SceneTrack.IPlacement[];
}
