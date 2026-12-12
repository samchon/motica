import type {
  AutoMovieSkinJoint,
  IAutoMovieHelperBone,
  IAutoMovieHelperDriver,
} from "@automovie/interface";

import type { HumanBodySegmentName } from "./HumanBodySegmentName";
import type { IHumanBodySegment } from "./IHumanBodySegment";

/** A Human's body helpers, their pose-space drivers and their skin's share. */
export interface IHumanBodyRig {
  /** The helpers, parents before children, both sides. */
  helpers: IAutoMovieHelperBone[];

  /** The pose-space drivers, both sides. */
  drivers: IAutoMovieHelperDriver[];

  /** Each side's segments. */
  segments: Record<"left" | "right", Record<HumanBodySegmentName, IHumanBodySegment>>;

  /**
   * Share a point's weights on the families' bones among their members, in
   * place: the other joints keep theirs.
   *
   * @param point The point at rest, metres.
   * @param weights The point's weights by joint, changed in place.
   */
  share(
    point: readonly [number, number, number],
    weights: Map<AutoMovieSkinJoint, number>,
  ): void;
}
