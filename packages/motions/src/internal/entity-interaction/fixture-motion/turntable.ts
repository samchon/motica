import { refuseFixture } from "../fixtureAdmission-operations/refuseFixture";
import type { IFixtureFinding } from "../fixtureAdmission-operations/IFixtureFinding";
import { AutoMovieEngineMotionProfile } from "@automovie/engine";
import type {
  IAutoMovieMotionFixture,
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionPose,
  IAutoMovieMotionProfile,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { admitFixtureJoint } from "../fixtureAdmission-operations/admitFixtureJoint";
import { admitFixtureRange } from "../fixtureAdmission-operations/admitFixtureRange";

/**
 * Push a turntable through an angle profile and let it coast at release.
 *
 */
export function turntable<Link extends string>(
  props: IAutoMovieMotionFixture.ITurntableProps<Link>,
): IAutoMovieMotionFixture.IResult<Link> {
  const root: IAutoMovieRigidTransform = props.placement;
  const refused: IFixtureFinding | null =
    admitFixtureJoint(props.entity, props.spindle, "spindle", ["continuous"]);
  if (refused !== null) return refuseFixture(props, "turntable", props.push.start, refused);
  const prepared: ReturnType<typeof AutoMovieEngineMotionProfile.prepare> =
    AutoMovieEngineMotionProfile.prepare(props.push);
  if (!prepared.success)
    return refuseFixture(props, "turntable", props.push.start, prepared.errors.map((source): IFixtureFinding => ({
      ...source, axis: `push.${source.axis}`, source,
    })));
  const push: IAutoMovieMotionProfile.IPlan = prepared.value;
  const releasing: IFixtureFinding | null =
    admitFixtureRange(
      "release",
      props.release,
      push.start,
      push.end,
      "s",
      props.release >= push.start && props.release <= push.end,
    );
  if (releasing !== null) {
    const end: number = props.release < push.start ? push.start : push.end;
    const value: IAutoMovieMotionEntityPlan<Link> = place(
      (t: number): number => push.at(Math.min(t, end)).value,
      props.release < push.start ? [] : [{ name: "push", time: push.start }],
      end,
    );
    return refuseFixture(props, "turntable", end, releasing, value);
  }
  // The disc keeps the angle and angular speed it had when let go.
  const released: IAutoMovieMotionProfile.IState = push.at(props.release);
  function angle(t: number): number {
    return t < props.release
      ? push.at(t).value
      : released.value + released.rate * (t - props.release);
  }
  return { success: true, value: place(angle, [
    { name: "push", time: push.start },
    { name: "release", time: props.release },
  ]) };

  function place(
    at: (t: number) => number,
    instants: IAutoMovieMotionEntityPlan.IInstant[],
    end: number = Infinity,
  ): IAutoMovieMotionEntityPlan<Link> {
    return {
      entity: props.entity,
      start: -Infinity,
      end,
      pose: (t: number): IAutoMovieMotionPose<Link> => ({
        root,
        links: {},
        travels: { [props.spindle]: at(t) } as Partial<
          Record<Link, number>
        >,
      }),
      rate: (): null => null,
      cycles: [],
      instants,
    };
  }
}
