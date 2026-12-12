import type {
  IAutoMovieMotionHumanHand,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IFootPose } from "./IFootPose";
import type { IFootwearLean } from "./IFootwearLean";

/**
 * One knee flexion and hip side angle's footing, shared by the leans tried on
 * it.
 */
export interface IFooting {
  rolledWrist?: IAutoMovieMotionHumanHand.IWrist;

  /**
   * The foot flat where it wears the footwear.
   */
  worn: IFootPose;

  /**
   * The foot raised by a share of the hover's lift and turned heel up by a
   * share of its turn.
   */
  hover: (lifted: number, heelUp: number) => IFootPose;

  /** The raised foot at full clearance. */
  hovered: IFootPose;

  /**
   * The knee's bend hint, world metres.
   */
  bend: IAutoMovieVector3;

  /**
   * The footwear's frame on the floor where the foot wears it.
   */
  placed: IAutoMovieRigidTransform;

  /**
   * The footwear's frame before it slides under the foot.
   */
  beside: IAutoMovieRigidTransform;

  /**
   * The hip flexion available with both lower-limb targets.
   */
  pelvisRoom: number;

  /** The trunk's side bend that puts the working arm outside the bent leg. */
  sideBend: (pitch: number) => number;

  /** Supported leans for both wrist sites or, when needed, each site. */
  common: IFootwearLean;
  separate: { seated: IFootwearLean; beside: IFootwearLean } | undefined;
}
