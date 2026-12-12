import type {
  AutoMovieHumanoidBone,
  AutoMovieHumanoidRegion,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedContact,
} from "@automovie/interface";

import { isHumanMissing } from "../human-performance-reading/refuseHumanMissing";

export function prepareHumanKeyedSupportContactOwner(
  context: IAutoMovieMotionHumanActionContext,
  target: IAutoMovieMotionFrameTarget,
): IAutoMovieMotionHumanPreparedContact["support"] {
  // A target laid on another follows it to the entity it names: an offset, a
  // turn, or a patch of a surface. A patch about a person's region bears on
  // that person, and one about a point or a shadow on the ground.
  if (target.type === "offset" || target.type === "turn")
    return prepareHumanKeyedSupportContactOwner(context, target.of);
  if (target.type === "surfacePatch")
    return "type" in target.of
      ? prepareHumanKeyedSupportContactOwner(context, target.of)
      : target.of.kind === "person"
        ? { kind: "person", subject: target.of.subject, type: "region", region: target.of.region }
        : { kind: "ground" };
  if (target.type !== "root" && target.type !== "site" && target.type !== "link")
    return { kind: "ground" };
  const subject: string = target.entity ?? context.subject;
  try {
    if (subject !== context.subject) context.performer(subject);
    return target.type === "site"
      ? {
          kind: "person",
          subject,
          type: "region",
          region: target.site as AutoMovieHumanoidRegion,
        }
      : {
          kind: "person",
          subject,
          type: "bone",
          bone: target.type === "link"
            ? target.link as AutoMovieHumanoidBone
            : "hips",
        };
  } catch (error: unknown) {
    if (!isHumanMissing(error, "performer", subject)) throw error;
    return target.type === "site"
      ? { kind: "prop", subject, point: target.site }
      : { kind: "prop", subject };
  }
}
