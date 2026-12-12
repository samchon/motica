import type {
  AutoMovieSkinJoint,
  IAutoMovieExpressionJoint,
  IAutoMovieHelperBone,
  IAutoMovieHumanTongueMotion,
} from "@automovie/interface";

/** A Human's tongue helpers, their motions and their weights. */
export interface IHumanTongueRig {
  /** The tongue helpers under `jaw`, each after its parent. */
  helpers: IAutoMovieHelperBone[];

  /** Each tongue pose field's motions of the helpers. */
  motions: IAutoMovieHumanTongueMotion[];

  /** ARKit `tongueOut`'s motions of the helpers. */
  expressionJoints: IAutoMovieExpressionJoint[];

  /**
   * The weights a rest point of the tongue carries.
   *
   * @param point The point, metres.
   * @returns Each joint with a positive weight and its weight, unnormalized.
   */
  weigh(point: readonly number[]): Map<AutoMovieSkinJoint, number>;
}
