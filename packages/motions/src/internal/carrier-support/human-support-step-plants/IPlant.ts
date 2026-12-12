import type {
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { ISurface } from "./ISurface";

/**
 * One plant of a foot on the planned walk and the support it bears on.
 */
export interface IPlant {
  /**
   * The planned window.
   */
  window: IAutoMovieMotionHumanContactWindow;

  /**
   * Whether it bears on the support arrived on rather than the one left.
   */
  arrived: boolean;

  /**
   * Its touchdown, seconds of the step.
   */
  down: number;

  /**
   * Named material frame that carries this footprint after touchdown.
   */
  surface?: ISurface;

  /**
   * How far it is slid along a surface to keep off an edge, and lifted onto a
   * moving surface it arrives on, world metres.
   */
  shift: IAutoMovieVector3;

  /**
   * The height of the fixed landing it bears on, world metres.
   */
  floor: number;
}
