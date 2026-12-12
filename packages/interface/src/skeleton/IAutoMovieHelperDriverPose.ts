import type { IAutoMovieHelperPose } from "../pose/IAutoMovieHelperPose";

/**
 * One example pose of an {@link IAutoMovieHelperDriver}: the source bone's
 * clinical angles there and the helper articulations the driver adds there.
 */
export interface IAutoMovieHelperDriverPose {
  /** Example name, unique within its driver, such as `upperArm.abduction85`. */
  name: string;

  /** The source's flexion at the example, degrees. */
  flexion: number;

  /** The source's abduction at the example, degrees. */
  abduction: number;

  /** The source's twist at the example, degrees. */
  twist: number;

  /**
   * The helper articulations added at the example, at most one per helper.
   * The rest example lists none.
   */
  helpers: IAutoMovieHelperPose[];
}
