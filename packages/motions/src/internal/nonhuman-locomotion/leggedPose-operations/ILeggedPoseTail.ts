import type { IAutoMovieQuaternion, IAutoMovieVector3 } from "@automovie/interface";

/** The tail, an unbranched chain of links, prepared once. */
export interface ILeggedPoseTail<Link extends string> {
  /** The chain's links, root to tip: the named link and its only children. */
  links: readonly Link[];
  /** The link the chain hangs from. */
  parent: Link;
  /** The root link's joint at rest in its parent's frame. */
  root: IAutoMovieVector3;
  /**
   * Each link's rest rotation in the root link's frame, root to tip; the
   * root's is the identity.
   */
  rests: readonly IAutoMovieQuaternion[];
  /**
   * Each segment's far end at rest in the parent's frame, root to tip: the
   * next link's joint, or the last link's far end.
   */
  tips: readonly IAutoMovieVector3[];
  /** Each segment's pendulum frequency, hertz, root to tip. */
  frequencies: readonly number[];
  /** The admitted local articulation of each link at a requested rotation. */
  project: readonly ((rotation: IAutoMovieQuaternion) => IAutoMovieQuaternion)[];
}
