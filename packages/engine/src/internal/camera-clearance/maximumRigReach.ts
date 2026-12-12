import {
  AutoMovieHumanoidBone,
  IAutoMovieModel,
  IAutoMovieSkinRollHelper,
  type IAutoMovieConstraintError,
  type IAutoMovieResult,
} from "@automovie/interface";

import { overflowsBinary64 } from "../binary64/overflowsBinary64";

/**
 * Longest root-to-bone translation sum over the bones geometry rides.
 */
export function maximumRigReach(
  model: IAutoMovieModel,
): IAutoMovieResult<number, IAutoMovieConstraintError, null> {
  const skeleton: IAutoMovieModel["skeleton"] = model.skeleton;
  if (skeleton === null) return { success: true, value: 0 };
  const skeletonId: string = skeleton.id;
  type Bone = (typeof skeleton.bones)[number];
  const bones: Map<Bone["bone"], Bone> = new Map(
    skeleton.bones.map((bone: Bone): [Bone["bone"], Bone] => [bone.bone, bone]),
  );
  const reaches: Map<Bone["bone"], number | null> = new Map();
  const errors: IAutoMovieConstraintError[] = [];
  function overflow(path: string, bone: string, reach: number): void {
    errors.push({
      domain: "constraint", kind: "range", severity: "error",
      path, value: { bone, reach }, expected: "A representable root-to-bone chain length in metres",
      reason: `camera clearance rig "${skeletonId}" chain to bone "${bone}" overflows`,
      fix: "Reduce the accumulated distance along this rig chain.",
    });
  }
  function resolve(name: Bone["bone"]): number | null {
    const cached: number | null | undefined = reaches.get(name);
    if (cached !== undefined) return cached;
    const bone: Bone = bones.get(name)!;
    const step: number = Math.hypot(
      bone.rest.translation.x,
      bone.rest.translation.y,
      bone.rest.translation.z,
    );
    const parent: number | null = bone.parent === null ? 0 : resolve(bone.parent);
    let reach: number | null = parent === null ? null : step + parent;
    if (overflowsBinary64(step) || (reach !== null && overflowsBinary64(reach))) {
      overflow(`$input.skeleton.bones[${skeleton!.bones.indexOf(bone)}].rest.translation`, name, reach ?? step);
      reach = null;
    }
    reaches.set(name, reach);
    return reach;
  }
  let reach: number = 0;
  for (const [partIndex, part] of model.parts.entries()) {
    if (part.attachedBone !== null) {
      const attached: number | null = resolve(part.attachedBone);
      if (attached !== null) reach = Math.max(reach, attached);
    } else if (part.geometry.type === "mesh" && part.geometry.mesh.skin !== null) {
      const skin = part.geometry.mesh.skin;
      const helpers: Map<string, IAutoMovieSkinRollHelper> = new Map(
        (skin.rollHelpers ?? []).map(
          (helper: IAutoMovieSkinRollHelper): [string, IAutoMovieSkinRollHelper] => [
            helper.name,
            helper,
          ],
        ),
      );
      for (const joint of skin.joints) {
        const helper: IAutoMovieSkinRollHelper | undefined = helpers.get(joint);
        if (helper !== undefined) {
          const step: number = Math.hypot(
            helper.rest.translation.x,
            helper.rest.translation.y,
            helper.rest.translation.z,
          );
          const parent: number | null = resolve(helper.parent);
          const helperReach: number | null = parent === null ? null : step + parent;
          if (overflowsBinary64(step) || (helperReach !== null && overflowsBinary64(helperReach)))
            overflow(`$input.parts[${partIndex}].geometry.mesh.skin.rollHelpers[${skin.rollHelpers!.indexOf(helper)}].rest.translation`, joint, helperReach ?? step);
          else if (helperReach !== null) reach = Math.max(reach, helperReach);
        } else {
          const jointReach: number | null = resolve(joint as AutoMovieHumanoidBone);
          if (jointReach !== null) reach = Math.max(reach, jointReach);
        }
      }
    }
  }
  return errors.length === 0
    ? { success: true, value: reach }
    : { success: false, value: null, errors };
}
