/**
 * A quaternion with vector part `x`, `y`, `z` and scalar part `w`.
 *
 * Rotation inputs require unit length. A unit quaternion and its negation
 * represent the same rotation.
 */
export interface IAutoMovieQuaternion {
  x: number;
  y: number;
  z: number;
  w: number;
}
