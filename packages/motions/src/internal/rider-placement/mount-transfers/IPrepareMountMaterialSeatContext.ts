import type {
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieMotionHumanPropReader,
  IAutoMoviePhysicalShape,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IPrepareMountMaterialSeatSeatSite } from "./IPrepareMountMaterialSeatSeatSite";
import type { IPrepareMountMaterialSeatSite } from "./IPrepareMountMaterialSeatSite";
import type { IPrepareMountSeatSeat } from "./IPrepareMountSeatSeat";

/**
 * The material frame, named contacts and admitted pelvis of one mount.
 */
export interface IPrepareMountMaterialSeatContext {
  /**
   * The carrier that owns the observed material and its contacts.
   */
  readonly subject: string;

  /** The same reader that supplied the bound seat and treads. */
  readonly reader: IAutoMovieMotionHumanPropReader;

  /**
   * The carrier's world pose at the single material observation.
   */
  frame: IAutoMovieRigidTransform;

  /**
   * All observed model-local affordances.
   */
  affordances: readonly IAutoMovieAffordance[];

  /**
   * All observed model-local shapes, with independent identities.
   */
  shapes: readonly IAutoMoviePhysicalShape[];

  /**
   * The actual seat and its upper bearing frame.
   */
  seat: IPrepareMountMaterialSeatSeatSite;

  /**
   * The named iron on each foot's side.
   */
  treads: Readonly<Record<AutoMovieHumanSide, IPrepareMountMaterialSeatSite>>;

  /**
   * The certified local pelvis socket and its sagittal interval.
   */
  domain: IPrepareMountSeatSeat;

  /**
   * World goal in the mount's authored root convention.
   */
  goal: IAutoMovieVector3;
}
