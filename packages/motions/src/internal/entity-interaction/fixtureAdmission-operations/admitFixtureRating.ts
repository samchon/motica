import type { IFixtureFinding } from "./IFixtureFinding";
import type { IAutoMovieMotionFixture } from "@automovie/interface";

import { admitFixtureRange } from "./admitFixtureRange";

/*
 * The refusals the fixture laws owe before they plan: EN 115-1's conveyor
 * bounds, a value outside its range, a landing outside the landings, and a
 * link the rig lacks or of the wrong joint type.
 */
/**
 * EN 115-1's bounds on a conveyor's incline and rated speed.
 */
export function admitFixtureRating<Link extends string>(
  props: IAutoMovieMotionFixture.IConveyorProps<Link>,
): IFixtureFinding | null {
  const steepest: number = props.kind === "escalator" ? 35 : 12;
  const incline: IFixtureFinding | null = admitFixtureRange(
    "incline",
    props.incline,
    0,
    steepest,
    "degrees",
    props.incline >= 0 && props.incline <= steepest,
  );
  if (incline !== null) return incline;
  const fastest: number =
    props.kind === "escalator" && props.incline > 30 ? 0.5 : 0.75;
  return (
    admitFixtureRange(
      "speed",
      props.speed,
      0,
      fastest,
      "m/s",
      props.speed > 0 && props.speed <= fastest,
    ) ?? admitFixtureRange("pitch", props.pitch, 0, null, "m", props.pitch > 0)
  );
}
