import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanBodyFitTypes,
} from "@automovie/interface";

import { toHumanMotionError } from "../../../human-refusal-diagnostics/toHumanMotionError";
import type { IHeld } from "./IHeld";
import type { IHeldGroup } from "./IHeldGroup";
import type { IHeldMember } from "./IHeldMember";
import type { IObstacle } from "./IObstacle";

/**
 * Resolve each named part to its actual shapes independently of AABB order.
 */
export function bindContacts(
  scene: readonly IObstacle[],
  contacts: readonly IAutoMovieMotionHumanBodyFitTypes.IExteriorContact[],
  posed?: ReadonlySet<AutoMovieHumanoidBone>,
): IAutoMovieResult<IHeld, IAutoMovieMotionError> {
  const errors: IAutoMovieMotionError[] = [];
  const groups: IHeld["groups"] = [];
  const members: IHeld["members"] = [];
  for (const [index, declared] of contacts.entries()) {
    const names: AutoMovieHumanoidBone[] = (
      typeof declared.bone === "string" ? [declared.bone] : declared.bone
    ).filter(
      (
        value: AutoMovieHumanoidBone,
        at: number,
        list: readonly AutoMovieHumanoidBone[],
      ): boolean => list.indexOf(value) === at,
    );
    if (
      groups.some(
        (other: IHeldGroup): boolean =>
          other.subject === declared.subject &&
          other.part === declared.part &&
          other.bones.length === names.length &&
          names.every((bone: AutoMovieHumanoidBone): boolean => other.bones.includes(bone)),
      )
    )
      continue;
    const matching: IObstacle[] = scene.filter(
      (obstacle: IObstacle): boolean =>
        obstacle.subject === declared.subject &&
        obstacle.part === declared.part,
    );
    if (matching.length === 0) {
      errors.push(toHumanMotionError({
        kind: "affordance",
        axis: "exterior.contacts[" + index + "].part",
        value: declared,
        reason: "Exterior contact part " + declared.subject + "." + declared.part + " has no collider",
        fix: "name a part with a collider on the selected subject",
      }));
      continue;
    }
    if (posed !== undefined && !names.some((bone: AutoMovieHumanoidBone): boolean => posed.has(bone))) {
      errors.push(toHumanMotionError({
        kind: "affordance",
        axis: "exterior.contacts[" + index + "].bone",
        value: declared.bone,
        reason: "Exterior contact bone " + names.join(", ") + " has no posed collider",
        fix: "select a bone with a placed contact shape",
      }, undefined, matching[0]!.pose.position));
      continue;
    }
    const group: number = groups.length;
    groups.push({
      subject: declared.subject,
      part: declared.part,
      bones: names,
    });
    for (const bone of names)
      for (const obstacle of matching) {
        const member: IHeldMember | undefined = members.find(
          (known: IHeldMember): boolean =>
            known.bone === bone && known.obstacle === obstacle,
        );
        if (member === undefined)
          members.push({ bone, groups: [group], obstacle });
        else member.groups.push(group);
      }
  }
  const value: IHeld = { groups, members };
  return errors.length === 0 ? { success: true, value } : { success: false, value, errors };
}
