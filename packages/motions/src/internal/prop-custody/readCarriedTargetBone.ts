import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanProp,
  IAutoMovieResult,
} from "@automovie/interface";

import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";

/**
 * The bone of this performer a target prop rides: worn on it, or mounted on a
 * prop worn on it; none for a prop in the world.
 * Parameter context: The action's context.
 * Parameter subject: The target prop.
 * An unstaged target or parent fails at the placement instant.
 */
export function readCarriedTargetBone(
  context: Pick<IAutoMovieMotionHumanActionContext, "subject" | "offset" | "prop">,
  subject: string,
): IAutoMovieResult<AutoMovieHumanoidBone | undefined, IAutoMovieMotionError, null> {
  const target: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, subject);
  if (!target.success) return target;
  const prop: IAutoMovieMotionHumanProp = target.value.prop;
  let worn: IAutoMovieMotionHumanProp["worn"] = prop.worn;
  if (worn === undefined && prop.mounted !== undefined) {
    const parent: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, prop.mounted.prop);
    if (!parent.success) return parent;
    worn = parent.value.prop.worn;
  }
  return { success: true, value: worn?.subject === context.subject ? worn.bone : undefined };
}
