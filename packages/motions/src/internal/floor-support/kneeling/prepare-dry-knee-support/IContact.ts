import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanPoseBones } from "../../../body-kinematics/IHumanPoseBones";
import type {
  IHumanMaterialContactSite,
} from "../../../material-contact/geometry/IHumanMaterialContactSite";
import type { Measure } from "./Measure";

/**
 * One declared window, prepared to measure its displayed support.
 */
export interface IContact {
  /**
   * The admitted support's frame.
   */
  window: IAutoMovieMotionHumanContactWindow;
  /**
   * The side bearing.
   */
  side: AutoMovieHumanSide;
  /**
   * Window bounds on the action clock.
   */
  start: number;
  end: number;
  /** Place this shin on the caller's resolved pose. */
  bones: IHumanPoseBones;
  /** Read the displayed clearance in the prepared support frame. */
  sample(bones: IAutoMovieResolvedBones): Measure | undefined;
  /**
   * Return the copied point in world metres.
   */
  world(point: IAutoMovieVector3): IAutoMovieVector3;
  /**
   * World-Y normal component used by the pelvis correction.
   */
  up: number;
  /**
   * Optional moving finite support.
   */
  site?: IHumanMaterialContactSite;
  /** The material frame already measured at the opening. */
  origin?: IAutoMovieRigidTransform;
}
