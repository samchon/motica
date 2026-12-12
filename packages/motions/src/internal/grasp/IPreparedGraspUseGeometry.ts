import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionHumanGraspUse,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

/**
 * The setup a presented key is built from.
 */
export interface IPreparedGraspUseGeometry {
  type: "presented";

  /**
   * The request's context.
   */
  context: IAutoMovieMotionHumanGraspUse.IPresentedProps["context"];

  /**
   * The held prop's reader.
   */
  held: IAutoMovieMotionHumanPropReader;

  /**
   * The prop frame at grasp closure, in world metres and unit rotation.
   */
  world: IAutoMovieRigidTransform;

  /**
   * The working-point affordance.
   */
  tip: IAutoMovieAffordance;

  /**
   * The region's point on the entry body, world metres; absent ahead of the
   * body.
   */
  site: IAutoMovieVector3 | undefined;

  /**
   * The shortest turn of the tool's line onto the asked line; a candidate
   * wrist's rotation turned by it is the laid hand.
   */
  turn: IAutoMovieQuaternion;

  /**
   * The grip socket's place ahead of the body (`HumanGraspUse.place`), world
   * metres.
   */
  ahead: IAutoMovieVector3;

  /**
   * The grip socket's offset from the wrist in hand axes, metres.
   */
  socket: IAutoMovieVector3;

  /**
   * Rotations by degrees about the asked line, or the surface's normal for an
   * `along` use.
   */
  roll: ReturnType<typeof AutoMovieEngineQuaternion.prepareAxisAngle>;
}
