import {
  AutoMovieSkinJoint,
  IAutoMovieMeshSkin,
  IAutoMovieSkinRollHelper,
  type IAutoMovieViolationAppendRangeSink,
} from "@automovie/interface";

import { validateSkinInfluences } from "./validateSkinInfluences";

/**
 * Require declared unique joints (humanoid bones or declared roll helpers)
 * and the four-influence packing `validateSkinInfluences` judges.
 *
 * J joints and I influences are scanned linearly; one joint seen set shares
 * duplicate lookup for this skin, and current buffers are not cached.
 */
export function validateMeshSkin(
  skin: IAutoMovieMeshSkin,
  vertexCount: number,
  path: string,
  boneNames: ReadonlySet<string>,
  collector: IAutoMovieViolationAppendRangeSink,
): void {
  const helperNames: Set<string> = new Set<string>();
  const helpers: readonly IAutoMovieSkinRollHelper[] = skin.rollHelpers ?? [];
  for (let i: number = 0; i < helpers.length; ++i) {
    const helper: IAutoMovieSkinRollHelper = helpers[i]!;
    const hp: string = `${path}.rollHelpers[${i}]`;
    if (boneNames.has(helper.name))
      collector.push(
        "type",
        `${hp}.name`,
        `roll helper "${helper.name}" collides with a skeleton bone`,
        helper.name,
      );
    if (helperNames.has(helper.name))
      collector.push(
        "type",
        `${hp}.name`,
        `roll helper "${helper.name}" is duplicated`,
        helper.name,
      );
    helperNames.add(helper.name);
    if (!boneNames.has(helper.parent))
      collector.push(
        "type",
        `${hp}.parent`,
        `roll helper parent "${helper.parent}" is not a bone of this model's skeleton`,
        helper.parent,
      );
    if (!boneNames.has(helper.source))
      collector.push(
        "type",
        `${hp}.source`,
        `roll helper source "${helper.source}" is not a bone of this model's skeleton`,
        helper.source,
      );
    collector.range(`${hp}.weight`, helper.weight, -1, 1, "roll helper weight");
  }

  const seen: Set<string> = new Set<string>();
  for (let i: number = 0; i < skin.joints.length; ++i) {
    const joint: AutoMovieSkinJoint = skin.joints[i]!;
    if (!boneNames.has(joint) && !helperNames.has(joint))
      collector.push(
        "type",
        `${path}.joints[${i}]`,
        `skin joint "${joint}" is not a bone of this model's skeleton`,
        joint,
      );
    if (seen.has(joint))
      collector.push(
        "type",
        `${path}.joints[${i}]`,
        `skin joint "${joint}" is duplicated`,
        joint,
      );
    seen.add(joint);
  }

  validateSkinInfluences(
    skin,
    skin.joints.length,
    vertexCount,
    path,
    collector,
  );
}
