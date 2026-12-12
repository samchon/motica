import type {
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPosture,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type { IWardrobeFootprint } from "./IWardrobeFootprint";

/**
 * A planned passage of the foot.
 */
export interface IWardrobeFootPassage {
  /**
   * The plan, the working hand left to its caller.
   */
  plan: IAutoMovieMotionHumanActionPlan;

  /**
   * The posture with the foot flat where it wears the footwear, the trunk
   * leaned. The full-lean samples share this posture's authored joints.
   */
  worn: IAutoMovieMotionHumanPosture;

  /** Read the fixed full-lean posture while the shoe slides under the hover. */
  hovered?: () => IAutoMovieMotionHumanPosture;

  /** The action second between the heel's turn and the toe's vertical travel. */
  transition: number;

  /** Wrist reach available beyond the required supported key reach. */
  reachReserve: number;

  /** The fitted shoe transfers above the floor. */
  raised: boolean;

  /** World height of the floor underneath the exchange, in metres. */
  groundY: number;

  /**
   * The footwear's frame on the floor where the foot wears it.
   */
  placed: IAutoMovieRigidTransform;

  /** The selected seated wrist when a round pull takes a different turn. */
  rolledWrist?: IAutoMovieMotionHumanHand.IWrist;

  /**
   * The footwear's frame on the floor beside the foot, where it slides in
   * from or out to.
   */
  beside: IAutoMovieRigidTransform;

  /**
   * Read the leaned foot's collider bounds in the footwear's placed frame
   * once the caller needs to admit the opening.
   */
  footprint: () => IWardrobeFootprint;
}
