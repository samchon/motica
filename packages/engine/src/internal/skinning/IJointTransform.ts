import type {
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

export interface IJointTransform {
  /*
   * Rotation of `P R^-1`.
   */
  rotation: IAutoMovieQuaternion;

  /*
   * Translation of `P R^-1`, metres.
   */
  translation: IAutoMovieVector3;

  /*
   * Dual part `0.5 (t, 0) q` of the transform's dual quaternion.
   */
  dual: IAutoMovieQuaternion;

  /*
   * Whether the joint scales its skin; when false, `stretch` and `offset` are
   * stale.
   */
  scaled: boolean;

  /*
   * The bind-space scale `R diag(s) R^-1` about the joint's rest frame,
   * row-major, applied before the rigid transform.
   */
  stretch: Float64Array;

  /*
   * The bind-space scale's offset `o - R diag(s) R^-1 o` for the joint's rest
   * origin `o`, metres.
   */
  offset: IAutoMovieVector3;
}
