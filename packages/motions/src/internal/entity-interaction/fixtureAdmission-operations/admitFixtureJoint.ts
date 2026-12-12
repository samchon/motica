import type { IFixtureFinding } from "./IFixtureFinding";
import type { IAutoMovieMotionFixture } from "@automovie/interface";

/**
 * A link the rig lacks, or whose joint is not one of the types its role takes.
 */
export function admitFixtureJoint<Link extends string>(
  entity: IAutoMovieMotionFixture.IConveyorProps<Link>["entity"],
  link: Link,
  axis: string,
  types: readonly string[],
): IFixtureFinding | null {
  const type: string | undefined = entity.rig.bones.find(
    (bone: (typeof entity.rig.bones)[number]): boolean => bone.bone === link,
  )?.joint.type;
  if (type !== undefined && types.includes(type)) return null;
  return {
    axis,
    value: link,
    feasible: null,
    reason:
      type === undefined
        ? `the fixture's rig has no link ${link}`
        : `the link ${link} is a ${type} joint, not ${types.join(" or ")}`,
    fix: `name a ${types.join(" or ")} link of the fixture's rig`,
  };
}
