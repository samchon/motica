import { refuseFixture } from "../fixtureAdmission-operations/refuseFixture";
import type { IFixtureFinding } from "../fixtureAdmission-operations/IFixtureFinding";
import {
  AutoMovieEngineGravity,
  AutoMovieEngineMotionCycle,
} from "@automovie/engine";
import type {
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionFixture,
  IAutoMovieMotionPose,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { admitFixtureRange } from "../fixtureAdmission-operations/admitFixtureRange";
import { admitFixtureRevoluteJoint } from "../fixtureAdmission-operations/admitFixtureRevoluteJoint";

/** Swing a pumped playground swing. */
export function swing<Link extends string>(
  props: IAutoMovieMotionFixture.ISwingProps<Link>,
): IAutoMovieMotionFixture.IResult<Link> {
  const root: IAutoMovieRigidTransform = props.placement;
  const refused: IFixtureFinding | null =
    admitFixtureRevoluteJoint(props.entity, props.hanger, "hanger") ??
    admitFixtureRange(
      "length",
      props.length,
      0,
      null,
      "m",
      props.length > 0,
    ) ??
    admitFixtureRange(
      "start",
      props.start,
      -60,
      60,
      "degrees",
      Math.abs(props.start) < 60,
    ) ??
    admitFixtureRange(
      "increment",
      props.increment,
      0,
      15,
      "degrees",
      props.increment >= 0 && props.increment < 15,
    ) ??
    admitFixtureRange(
      "pumps",
      props.pumps,
      0,
      props.halves,
      "",
      props.pumps >= 0 && props.pumps <= props.halves,
    );
  if (refused !== null) return refuseFixture(props, "swing", props.epoch, refused);
  const omega: number = Math.sqrt(
    AutoMovieEngineGravity.STANDARD / props.length,
  );
  const half: number = Math.PI / omega;
  const end: number = props.epoch + props.halves * half;
  const cycle = props.halves === 0 ? undefined : AutoMovieEngineMotionCycle.prepareFromTime({
    name: "swing", start: props.epoch, end, frequency: 1 / (2 * half),
  });
  if (cycle?.success === false)
    return refuseFixture(props, "swing", props.epoch, cycle.errors.map((source) => ({
      axis: source.axis,
      value: { epoch: props.epoch, length: props.length, halves: props.halves, observed: source.value },
      feasible: source.feasible,
      reason: source.reason,
      fix: source.fix,
      source,
    })));
  const turns: number[] = [props.start];
  for (let k: number = 0; k < props.halves; ++k) {
    const amplitude: number = Math.min(
      59,
      Math.abs(turns[k]!) + (k < props.pumps ? props.increment : 0),
    );
    turns.push(turns[k]! >= 0 ? -amplitude : amplitude);
  }
  function angle(t: number): number {
    if (props.halves === 0) return props.start;
    const localTime: number = t - props.epoch;
    const k: number = Math.max(
      0,
      Math.min(props.halves - 1, Math.floor(localTime / half)),
    );
    const tau: number = Math.max(0, Math.min(half, localTime - k * half));
    const from: number = turns[k]!;
    const to: number = turns[k + 1]!;
    return (from + to) / 2 + ((from - to) / 2) * Math.cos(omega * tau);
  }
  return {
    success: true,
    value: {
      entity: props.entity,
      start: props.epoch,
      end: end,
      pose: (t: number): IAutoMovieMotionPose<Link> => ({
        root,
        links: {},
        travels: { [props.hanger]: angle(t) } as Partial<
          Record<Link, number>
        >,
      }),
      rate: (): null => null,
      cycles: cycle === undefined ? [] : [cycle.value],
      instants: turns.slice(1).map(
        (_: number, i: number): IAutoMovieMotionEntityPlan.IInstant => ({
          name: `turn${i + 1}`,
          time: props.epoch + (i + 1) * half,
        }),
      ),
    },
  };
}
