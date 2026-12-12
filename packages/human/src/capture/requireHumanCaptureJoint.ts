import type { AutoMovieSkinJoint } from "@automovie/interface";
import type * as THREE from "three";

/**
 * Return the joint a closeup follows in the rendered instance.
 * Throw with its name if the view would miss its intended subject.
 */
export function requireHumanCaptureJoint<Joint extends AutoMovieSkinJoint>(
  joints: ReadonlyMap<Joint, THREE.Object3D> | undefined,
  bone: Joint,
): THREE.Object3D {
  const joint: THREE.Object3D | undefined = joints?.get(bone);
  if (joint === undefined)
    throw new Error(`Human capture cannot frame missing joint "${bone}".`);
  return joint;
}
