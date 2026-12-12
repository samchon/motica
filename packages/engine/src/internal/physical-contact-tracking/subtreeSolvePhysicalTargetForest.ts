import type { IAutoMoviePhysicalJoint } from "@automovie/interface";

/**
 * A bone and every bone below it, depth first.
 */
export function subtreeSolvePhysicalTargetForest(
  joints: readonly IAutoMoviePhysicalJoint[],
  bone: string,
): string[] | null {
  const pending: string[] = [bone];
  const seen: Set<string> = new Set();
  const ordered: string[] = [];
  while (pending.length > 0) {
    const parent = pending.pop()!;
    if (seen.has(parent)) return null;
    seen.add(parent);
    ordered.push(parent);
    for (let index = joints.length - 1; index >= 0; index--) {
      const joint = joints[index]!;
      if (joint.parent === parent) pending.push(joint.child);
    }
  }
  return ordered;
}
