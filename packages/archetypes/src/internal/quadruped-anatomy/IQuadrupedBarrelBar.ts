import type {
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IQuadrupedBarrelSection } from "./IQuadrupedBarrelSection";

/** A posed barrel: its part's frame with the barrel its producer published. */
export interface IQuadrupedBarrelBar {
  /** The rear end's centre, model metres. */
  from: IAutoMovieVector3;

  /** The front end's centre, model metres. */
  to: IAutoMovieVector3;

  /** The axis's length between the ends' centres, metres. */
  length: number;

  /** The section, as the part's frame scales it. */
  section: IQuadrupedBarrelSection;

  /** Depth of each rounded end along the posed axis, when explicitly authored. */
  capDepth?: number;

  /** The part's frame at unit scale; its scale is in the section and length. */
  frame: IAutoMovieTransform;
}
