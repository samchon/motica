import type { IAutoMovieBone } from "./IAutoMovieBone";
import type { IAutoMovieHelperBone } from "./IAutoMovieHelperBone";
import type { IAutoMovieHelperDriver } from "./IAutoMovieHelperDriver";

/**
 * A normalized humanoid skeleton: the rig a pose or motion targets.
 *
 * Bone identities, hierarchy, rest transforms and declared ROM define the
 * target of pose and motion channels. Closed humanoid names support shared
 * addressing, but retargeting also needs an admitted mapping and compatible
 * rest basis; this record does not guarantee arbitrary-avatar portability.
 *
 * Generated rigs and admitted glTF, GLB or VRM imports share this shape. The
 * ingest suffix gate admits those containers; no FBX path exists.
 */
export interface IAutoMovieSkeleton {
  /** Stable id so poses, motions, and scene nodes can cite this rig. */
  id: string;

  /**
   * Nonempty unique bone records with hierarchy, rest pose and ROM. Model
   * admission requires exactly one parent-null root reaching every bone; this
   * gate does not require hips specifically.
   */
  bones: IAutoMovieBone[];

  /**
   * Helper joints a pose moves beyond the humanoid bones, such as tongue
   * segments and eyelids, each after the helper it rides. Omitted, none.
   */
  helpers?: IAutoMovieHelperBone[];

  /**
   * Pose-space drivers that add helper articulations interpolated over a
   * humanoid bone's rotation, each naming only helpers in `helpers`.
   * Omitted, none.
   */
  drivers?: IAutoMovieHelperDriver[];
}
