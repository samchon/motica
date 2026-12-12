import { refuseFixture } from "../fixtureAdmission-operations/refuseFixture";
import type { IFixtureFinding } from "../fixtureAdmission-operations/IFixtureFinding";
import type { IAutoMovieMotionFixture } from "@automovie/interface";

import type { AutoMovieMotionFixture } from "../../../entity/AutoMovieMotionFixture";
import { admitFixtureRange } from "../fixtureAdmission-operations/admitFixtureRange";
import { swing } from "./swing";

/**
 * Sway a loaded hammock about its fixed anchor line without pumping.
 *
 * @see {@link swing} for the pendulum's clock and angle reader.
 * @see {@link https://github.com/google-deepmind/dm_control/blob/9a220fc061bdd180eaf318b02b2b27afeeebbab1/dm_control/suite/pendulum.xml#L16-L20 | dm_control's gravity-loaded hinge, Apache-2.0}
 */
export function hammock<Link extends string>(
  props: AutoMovieMotionFixture.IHammock<Link>,
): IAutoMovieMotionFixture.IResult<Link> {
  const refusal: IFixtureFinding | null =
    admitFixtureRange(
      "start",
      props.start,
      -15,
      15,
      "degrees",
      props.start >= -15 && props.start <= 15,
    ) ??
    admitFixtureRange(
      "halves",
      props.halves,
      0,
      null,
      "",
      Number.isSafeInteger(props.halves) && props.halves >= 0,
    );
  if (refusal !== null) return refuseFixture(props, "hammock", props.epoch, refusal);
  const sway: IAutoMovieMotionFixture.IResult<Link> = swing({ ...props, pumps: 0, increment: 0 });
  return sway.success ? sway : { ...sway, errors: sway.errors.map((error) => ({ ...error, act: "hammock" })) };
}
