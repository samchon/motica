import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanBalance,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { prepareGroundedBalance } from "../../../balance-reading/prepareGroundedBalance";
import { prepareStandingLegs } from "../../../foot-support/prepareStandingLegs";
import type { IFoot as IBraceBodyFoot } from "./IFoot";

/**
 * What a brace plan reads its body posture from.
 */
export interface IScope {
  /**
   * The body.
   */
  body: IAutoMovieMotionHumanBody;

  /**
   * The brace's seconds.
   */
  end: number;

  /**
   * The entry heading, degrees.
   */
  yaw: number;

  /**
   * The entry root.
   */
  start: IAutoMovieVector3;

  /**
   * The set root.
   */
  goal: IAutoMovieVector3;

  /**
   * The relaxed upright joints.
   */
  relaxed: IAutoMovieMotionHumanPosture["joints"];

  /**
   * The trunk's lean into the force, degrees.
   */
  lean: number;

  /**
   * The share of the lean along the heading.
   */
  bearing: number;

  /**
   * A foot's ankle and plant at a second.
   * Parameter side: The foot.
   * Parameter t: Seconds.
   * Returns: The ankle and whether it is planted.
   */
  footAt: Record<AutoMovieHumanSide, (t: number) => IBraceBodyFoot>;

  /**
   * The legs' goals on a root (`stand.prepareLegs`).
   */
  legsAt: ReturnType<ReturnType<typeof prepareStandingLegs>>;

  /**
   * The grounded balance's adjustment.
   */
  adjust: NonNullable<ReturnType<typeof prepareGroundedBalance>["value"]>;

  /**
   * The grounded balance's window.
   */
  window: IAutoMovieMotionHumanBalance.Window;

  /**
   * When the stepping foot leaves and lands, seconds.
   */
  swing: { readonly start: number; readonly end: number };

  /**
   * The foot that steps back.
   */
  back: AutoMovieHumanSide;
}
