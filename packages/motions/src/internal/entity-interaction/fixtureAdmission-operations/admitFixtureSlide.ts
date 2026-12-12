import type { IFixtureFinding } from "./IFixtureFinding";
import type { IAutoMovieMotionFixture } from "@automovie/interface";

import { admitFixtureJoint } from "./admitFixtureJoint";

export function admitFixtureSlide<Link extends string>(
  entity: IAutoMovieMotionFixture.IConveyorProps<Link>["entity"],
  link: Link,
  axis: string,
): IFixtureFinding | null {
  return admitFixtureJoint(entity, link, axis, ["prismatic", "revolute"]);
}
