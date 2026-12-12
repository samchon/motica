import type { IAutoMovieMeshMorphTarget } from "@automovie/interface";

/**
 * The names and drivers of a mesh's pose-driven morph targets, in target
 * order, which a built mesh records for `applyPose`. Names and drivers only:
 * `Object3D.clone` copies userData through JSON, and the delta buffers already
 * live in the geometry.
 */
export function listDrivenMorphTargets(
  targets: readonly IAutoMovieMeshMorphTarget[] | undefined,
): Pick<IAutoMovieMeshMorphTarget, "name" | "driver">[] {
  return (targets ?? [])
    .filter(
      (target: IAutoMovieMeshMorphTarget): boolean =>
        target.driver !== undefined && target.driver !== null,
    )
    .map(
      (
        target: IAutoMovieMeshMorphTarget,
      ): Pick<IAutoMovieMeshMorphTarget, "name" | "driver"> => ({
        name: target.name,
        driver: target.driver,
      }),
    );
}
