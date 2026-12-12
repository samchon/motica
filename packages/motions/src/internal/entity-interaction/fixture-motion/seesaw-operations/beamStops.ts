import type { IFixtureFinding } from "../../fixtureAdmission-operations/IFixtureFinding";
import type {
  IAutoMovieJoint,
  IAutoMovieMotionFixture,
} from "@automovie/interface";

import { admitFixtureRange } from "../../fixtureAdmission-operations/admitFixtureRange";
import { admitFixtureRevoluteJoint } from "../../fixtureAdmission-operations/admitFixtureRevoluteJoint";

/** Both ground stops must lie inside the beam's admitted rotation. */
export function beamStops<Link extends string>(
  props: IAutoMovieMotionFixture.ISeesawProps<Link>,
): IFixtureFinding | null {
  const beam: IAutoMovieJoint | undefined = props.entity.rig.bones.find(
    (bone: (typeof props.entity.rig.bones)[number]): boolean =>
      bone.bone === props.beam,
  )?.joint;
  if (beam?.type !== "revolute")
    return admitFixtureRevoluteJoint(props.entity, props.beam, "beam");
  const maximum: number = Math.max(
    0,
    Math.min(90, -beam.limit.min, beam.limit.max),
  );
  return admitFixtureRange(
    "limit",
    props.limit,
    0,
    maximum,
    "degrees",
    props.limit > 0 && props.limit < 90 && props.limit <= maximum,
  );
}
