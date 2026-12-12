/**
 * One joint's measured extremes and the stroke phases they occur at.
 *
 * `flexion` and `extension` are included degrees in the source's convention;
 * `flexed` and `extended` are phases in cycles from the stroke's start.
 */
export interface IEquineSwimStrokeJoint {
  /**
   * Mean maximal flexion, degrees.
   */
  flexion: number;

  /**
   * Mean maximal extension, degrees.
   */
  extension: number;

  /**
   * Phase of maximal flexion, cycles in [0, 1).
   *
   * @minimum 0
   * @exclusiveMaximum 1
   */
  flexed: number;

  /**
   * Phase of maximal extension, cycles in [0, 1).
   *
   * @minimum 0
   * @exclusiveMaximum 1
   */
  extended: number;
}
