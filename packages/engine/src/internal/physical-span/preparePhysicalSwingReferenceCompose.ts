import type {
  IAutoMoviePhysicalJoint,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type { IPhysicalSwingReferenceComposeLink } from "./IPhysicalSwingReferenceComposeLink";
import { preparePhysicalSwingReferenceCompute } from "./preparePhysicalSwingReferenceCompute";

/*
 * Prepare the composing of joints outward from their parents' poses.
 * @param joints The joints, parents first.
 * @returns The composing. A joint missing a pose is left as it stands.
 */
export function preparePhysicalSwingReferenceCompose(
  joints: readonly IAutoMoviePhysicalJoint[],
): (
  poses: Readonly<Record<string, IAutoMovieRigidTransform>>,
  source: Readonly<Record<string, IAutoMovieRigidTransform>>,
) => Record<string, IAutoMovieRigidTransform> {
  const links: IPhysicalSwingReferenceComposeLink[] = joints.map(
    (joint: IAutoMoviePhysicalJoint): IPhysicalSwingReferenceComposeLink => ({
      parent: joint.parent,
      child: joint.child,
      compute: preparePhysicalSwingReferenceCompute([joint]),
    }),
  );
  return (
    poses: Readonly<Record<string, IAutoMovieRigidTransform>>,
    source: Readonly<Record<string, IAutoMovieRigidTransform>>,
  ): Record<string, IAutoMovieRigidTransform> => {
    const out: Record<string, IAutoMovieRigidTransform> = { ...poses };
    for (const { parent, child, compute } of links) {
      const above: IAutoMovieRigidTransform | undefined = out[parent];
      if (!above || !source[parent] || !source[child]) continue;
      out[child] = compute({
        base: above,
        actual: source,
        fit: source,
        share: 0,
      })[0]!;
    }
    return out;
  };
}
