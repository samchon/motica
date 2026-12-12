import { IAutoMovieScene, IAutoMovieSubjectBox } from "@automovie/interface";

/**
 * A staged node with its measured bound.
 */
export interface IMeasuredObstacle {
  /**
   * The staged node.
   */
  node: IAutoMovieScene["nodes"][number];

  /** Position of the node in the staged scene. */
  nodeIndex: number;

  /**
   * World box of a node nothing animates, fixed for the whole shot.
   */
  bounds: IAutoMovieSubjectBox | null;

  /**
   * Model-space radius holding the model in any pose, for a moving node.
   */
  radius: number;
}
