import { refuseFixture } from "../fixtureAdmission-operations/refuseFixture";
import type { IFixtureFinding } from "../fixtureAdmission-operations/IFixtureFinding";
import {
  AutoMovieEngineKeyframeSearch,
  AutoMovieEngineMotionProfile,
} from "@automovie/engine";
import type {
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionFixture,
  IAutoMovieMotionPose,
  IAutoMovieMotionProfile,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { admitFixtureLanding } from "../fixtureAdmission-operations/admitFixtureLanding";
import { admitFixturePrismaticJoint } from "../fixtureAdmission-operations/admitFixturePrismaticJoint";
import { admitFixtureRange } from "../fixtureAdmission-operations/admitFixtureRange";
import { admitFixtureSlide } from "../fixtureAdmission-operations/admitFixtureSlide";
import type { IDoorMove } from "./elevator-operations/IDoorMove";
import { prepareDoorShare } from "./elevator-operations/prepareDoorShare";

/** Ride an elevator through its trips. */
export function elevator<Link extends string>(
  props: IAutoMovieMotionFixture.IElevatorProps<Link>,
): IAutoMovieMotionFixture.IResult<Link> {
  const root: IAutoMovieRigidTransform = props.placement;
  const caps: IFixtureFinding | null =
    admitFixturePrismaticJoint(props.entity, props.car, "car") ??
    admitFixtureRange(
      "rated.speed",
      props.rated.speed,
      0,
      null,
      "m/s",
      props.rated.speed > 0,
    ) ??
    admitFixtureRange(
      "rated.acceleration",
      props.rated.acceleration,
      0,
      null,
      "m/s^2",
      props.rated.acceleration > 0,
    ) ??
    admitFixtureRange(
      "rated.jerk",
      props.rated.jerk,
      0,
      null,
      "m/s^3",
      props.rated.jerk > 0,
    ) ??
    admitFixtureRange(
      "doorTime",
      props.doorDuration,
      0,
      null,
      "s",
      props.doorDuration > 0,
    ) ??
    admitFixtureLanding("landing", props.landing, props.landings.length);
  const first: number = props.trips[0]?.start ?? 0;
  if (caps !== null) return refuseFixture(props, "elevator", first, caps);
  const initialHeight: number = props.landings[props.landing]!;
  for (const [i, door] of (props.doors ?? []).entries()) {
    const refused: IFixtureFinding | null =
      admitFixtureSlide(props.entity, door.link, `doors[${i}].link`);
    if (refused !== null) return refuseFixture(props, "elevator", first, refused);
  }
  // Plan the trips in order: each car move and its two door moves.
  const moves: IAutoMovieMotionProfile.IPlan[] = [];
  const doors: IDoorMove[] = [];
  const instants: IAutoMovieMotionEntityPlan.IInstant[] = [];
  let at: number = props.landing;
  let ready: number = -Infinity;
  let failure: IFixtureFinding | readonly IFixtureFinding[] | null = null;
  let refusalTime: number = first;
  for (const [i, trip] of props.trips.entries()) {
    const refused: IFixtureFinding | null =
      admitFixtureLanding(
        `trips[${i}].to`,
        trip.to,
        props.landings.length,
      ) ??
      admitFixtureRange(
        `trips[${i}].start`,
        trip.start,
        ready,
        null,
        "s",
        trip.start >= ready,
      );
    if (refused !== null) {
      failure = refused;
      refusalTime = trip.start;
      break;
    }
    const depart: number = trip.start + props.doorDuration;
    const planned: ReturnType<typeof AutoMovieEngineMotionProfile.prepare> =
      AutoMovieEngineMotionProfile.prepare({
        type: "jerk-limited",
        from: props.landings[at]!,
        to: props.landings[trip.to]!,
        start: depart,
        rate: props.rated.speed,
        acceleration: props.rated.acceleration,
        jerk: props.rated.jerk,
      });
    if (!planned.success) {
      failure = planned.errors.map((source): IFixtureFinding => ({
        ...source, axis: `trips[${i}].${source.axis}`, source,
      }));
      refusalTime = depart;
      break;
    }
    const move: IAutoMovieMotionProfile.IPlan = planned.value;
    moves.push(move);
    doors.push(
      { start: trip.start, opening: false },
      { start: move.end, opening: true },
    );
    const k: number = i + 1;
    instants.push(
      { name: `shut${k}`, time: trip.start },
      { name: `depart${k}`, time: depart },
      { name: `arrive${k}`, time: move.end },
      { name: `open${k}`, time: move.end + props.doorDuration },
    );
    at = trip.to;
    ready = move.end + props.doorDuration;
  }
  const driving: ReturnType<
    typeof AutoMovieEngineKeyframeSearch.prepareFirstAfter
  > = AutoMovieEngineKeyframeSearch.prepareFirstAfter(
    moves.length,
    (index: number): number => moves[index]!.start,
  );
  const shutting: ReturnType<
    typeof AutoMovieEngineKeyframeSearch.prepareFirstAfter
  > = AutoMovieEngineKeyframeSearch.prepareFirstAfter(
    doors.length,
    (index: number): number => doors[index]!.start,
  );
  function car(t: number): number {
    return moves[driving(t) - 1]?.at(t).value ?? initialHeight;
  }
  const doorShare: (start: number, t: number) => number = prepareDoorShare(
    props.doorDuration,
  );
  function door(t: number): number {
    const move: IDoorMove | undefined = doors[shutting(t) - 1];
    if (move === undefined) return 0;
    const share: number = doorShare(move.start, t);
    return move.opening ? share : 1 - share;
  }
  const value: IAutoMovieMotionEntityPlan<Link> = {
      entity: props.entity,
      start: props.trips[0]?.start ?? -Infinity,
      end: moves.length > 0 ? ready : failure === null ? -Infinity : first,
      pose: (t: number): IAutoMovieMotionPose<Link> => {
        const travels: Partial<Record<Link, number>> = {};
        travels[props.car] = car(t);
        const share: number = door(t);
        for (const each of props.doors ?? [])
          travels[each.link] = share * each.open;
        return { root, links: {}, travels };
      },
      rate: (): null => null,
      cycles: [],
      instants,
  };
  return failure === null ? { success: true, value } : refuseFixture(props, "elevator", refusalTime, failure, value);
}
