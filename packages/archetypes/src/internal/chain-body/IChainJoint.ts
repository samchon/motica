import type { IAutoMovieVector3 } from "@automovie/interface";

/** One hinge of a chain body. */
export interface IChainJoint<Id extends string> {
  /** The hinge's affordance id, the link's id once lowered. */
  id: Id;

  /** The joint, model metres. */
  at: IAutoMovieVector3;

  /** The parts of the link behind the joint. */
  parts: readonly string[];
}
