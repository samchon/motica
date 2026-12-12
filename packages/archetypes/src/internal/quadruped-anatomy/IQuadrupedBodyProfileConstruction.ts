/**
 * Authored rigid-bar geometry, not anatomical joint ranges or measured static
 * poses.
 */
export interface IQuadrupedBodyProfileConstruction {
  /**
   * Withers sphere radius / height, in (0, 1).
   *
   * @exclusiveMinimum 0
   * @exclusiveMaximum 1
   */
  withersRadius: number;

  /**
   * Body-length share reserved between hip and rounded rump, in (0, 1).
   *
   * @exclusiveMinimum 0
   * @exclusiveMaximum 1
   */
  pelvisRun: number;

  /**
   * Neck root's drop below back / height, in [0, back).
   */
  neckRootDrop: number;

  /**
   * Neck elevation above forward horizontal, degrees.
   */
  neckPitch: number;

  /**
   * Head axis below forward horizontal, degrees.
   */
  headPitch: number;

  /**
   * Tail down from rearward horizontal, degrees.
   */
  tailPitch: number;

  /**
   * Tail cylinder radius / height, positive.
   *
   * @exclusiveMinimum 0
   */
  tailRadius: number;

  /**
   * Tail root displacement up/rearward / barrel radius, in [0, 1].
   *
   * @minimum 0
   * @maximum 1
   */
  tailDock: number;

  /**
   * Foot inward placement / barrel radius, in [0, 1).
   *
   * @minimum 0
   * @exclusiveMaximum 1
   */
  inset: number;

  /**
   * Four initial fore directions from down, degrees, before shared
   * parent-solid neutral connection.
   */
  forePitch: readonly [number, number, number, number];

  /**
   * Four initial hind directions from down, degrees, before shared
   * parent-solid neutral connection.
   */
  hindPitch: readonly [number, number, number, number];

  /**
   * Four positive limb bar radii / height.
   */
  barRadii: readonly [number, number, number, number];
}
