import type {
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetypeQuadrupedFooting } from "../../animals/AutoMovieArchetypeQuadrupedFooting";
import type { prepareQuadrupedFootingClip } from "./prepareQuadrupedFootingClip";

/**
 * An admitted support plane with its upward normal, the frame that levels it
 * and its prepared clearance query.
 */
export interface IQuadrupedFootingSurface {
  /** The authored plane. */
  plane: AutoMovieArchetypeQuadrupedFooting.IPlane;

  /** Its upward unit normal. */
  normal: IAutoMovieVector3;

  /** The frame that turns the plane level about its origin. */
  frame: IAutoMovieTransform;

  /** The plane's clearance query for one part's solid. */
  clearance: NonNullable<ReturnType<typeof prepareQuadrupedFootingClip>["value"]>;
}
