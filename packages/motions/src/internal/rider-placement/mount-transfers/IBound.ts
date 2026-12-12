import type {
  IAutoMovieAffordance,
  IAutoMovieMotionHumanPropReader,
  IAutoMoviePhysicalShape,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { Declarations } from "./Declarations";
import type { IPrepareMountMaterialSeatSeatSite } from "./IPrepareMountMaterialSeatSeatSite";
import type { IPrepareMountSeatSeat } from "./IPrepareMountSeatSeat";

/**
 * The shared material and chosen pelvis, before placing the two tread sites.
 */
export interface IBound {
  /**
   * The carrier whose posed material this provides.
   */
  readonly subject: string;

  /** The same reader that supplied the bound seat and treads. */
  readonly reader: IAutoMovieMotionHumanPropReader;

  /**
   * The exact carrier pose when the reader has a same-film snapshot.
   */
  frame: IAutoMovieRigidTransform | undefined;

  /**
   * Both named treads from the same model observation.
   */
  treads: Declarations;

  /**
   * The admitted site and actual box.
   */
  seat: IPrepareMountMaterialSeatSeatSite;

  /**
   * The declared seat's own model-local frame.
   */
  named: IAutoMovieRigidTransform;

  /**
   * All affordances in the same model observation.
   */
  affordances: readonly IAutoMovieAffordance[];

  /**
   * All actual physical components in the same model observation.
   */
  shapes: readonly IAutoMoviePhysicalShape[];

  /**
   * The prepared socket and its clear interval in the seat itself.
   */
  domain: IPrepareMountSeatSeat;

  /**
   * World goal in the mount's authored root convention.
   */
  goal: IAutoMovieVector3;
}
