import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanEffectorGoal,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanReach,
  IAutoMovieMotionHumanVariation,
  IAutoMovieVector3,
} from "@automovie/interface";

/**
 * What a goal's read needs besides the goal: the limb, the bend, the middle
 * joint's stated flexion at a middle-joint goal (degrees, `ILeg.fold`), the
 * hand shape, the hold's opening (a frozen target's reading second), the
 * contact instant (when a partner's reaction delay stops), a distance back
 * along the goal's approach (a setback's or a retreat's start), and the
 * defaults' uses it records.
 */
export interface IHumanReachTrajectoryGoal {
  side: AutoMovieHumanSide;
  goal: IAutoMovieMotionHumanEffectorGoal;
  bend?: IAutoMovieMotionHumanReach.IElbow;
  fold?: number;
  /** Displacement from the first trace point, in the aligned effector frame. */
  trace?: (t: number) => IAutoMovieVector3;
  shape: IAutoMovieMotionHumanHand.Shape;
  opening: number;
  contact: number;
  back: number;
  uses: IAutoMovieMotionHumanDefault.IUse[];
  variations: IAutoMovieMotionHumanVariation.IUse[];
}
