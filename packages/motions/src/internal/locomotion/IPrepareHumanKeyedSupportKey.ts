import type {
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanTurnHumanPosture,
  IAutoMovieVector3,
} from "@automovie/interface";

export interface IPrepareHumanKeyedSupportKey {
  time: number;
  type: "stop" | "pass";
  posture: IAutoMovieMotionHumanPosture;
  /** The posture's root as the root track keys it, turned once. */
  root: IAutoMovieMotionHumanTurnHumanPosture.ITurned;
  /**
   * The root's place and rate on a flight's arc, keyed at that rate in place
   * of the posture's root; the posture's root at its key type when absent.
   */
  flown?: {
    position: IAutoMovieVector3;
    velocity: IAutoMovieVector3;
  };
  /** Whether the key places the root alone, as a flight's apex does. */
  rootOnly?: boolean;

  /**
   * Whether the key lies inside a flight, where it poses the joints and the
   * root's turn and the flight's take-off, apex and landing place the root.
   */
  aloft?: boolean;
}
