import {
  AutoMovieEngineMotionConveyor,
  AutoMovieEngineMotionCycle,
} from "@automovie/engine";
import type {
  IAutoMovieMotionConveyor,
  IAutoMovieMotionError,
  IAutoMovieMotionFixture,
  IAutoMovieMotionPose,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { holdEntityPlan } from "../../nonhuman-transport/holdEntityPlan";
import type { IFixtureFinding } from "../fixtureAdmission-operations/IFixtureFinding";
import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";
import { admitFixturePrismaticJoint } from "../fixtureAdmission-operations/admitFixturePrismaticJoint";
import { admitFixtureRating } from "../fixtureAdmission-operations/admitFixtureRating";
import { refuseFixture } from "../fixtureAdmission-operations/refuseFixture";
import type { IRailReader } from "./conveyor-operations/IRailReader";
import { prepareRail } from "./conveyor-operations/prepareRail";
import { prepareTread } from "./conveyor-operations/prepareTread";

/** Run a conveyor at its rated speed. */
export function conveyor<Link extends string>(
  props: IAutoMovieMotionFixture.IConveyorProps<Link>,
): IAutoMovieMotionFixture.IConveyorResult<Link> {
  const refused: IFixtureFinding | null =
    admitFixturePrismaticJoint(props.entity, props.band, "band") ??
    admitFixtureRating(props);
  if (refused !== null) return reject(refused);
  const names: string[] = [];
  for (const rail of props.rails ?? []) {
    if (!names.includes(rail.name)) {
      names.push(rail.name);
      continue;
    }
    return reject({
      axis: "rails",
      value: rail.name,
      feasible: null,
      reason: `two rails are named ${rail.name}`,
      fix: "name each rail once",
    });
  }
  const clock = AutoMovieEngineMotionCycle.prepareFromTime({
    name: "tread", start: props.epoch, frequency: props.speed / props.pitch,
  });
  if (!clock.success)
    return reject(clock.errors.map((source) => ({
      axis: source.axis,
      value: { epoch: props.epoch, speed: props.speed, pitch: props.pitch, observed: source.value },
      feasible: source.feasible,
      reason: source.reason,
      fix: source.fix,
      source,
    })));
  const velocity: number = props.direction * props.speed;
  function travel(t: number): number {
    return velocity * (t - props.epoch);
  }
  const band: IAutoMovieMotionConveyor.IResult =
    AutoMovieEngineMotionConveyor.prepare({
      path: props.path,
      travel,
      orientation: { type: "level" },
    });
  if (!band.success)
    return {
      ...band,
      value: { plan: holdEntityPlan(props.entity, props.placement, props.epoch), band: null },
      errors: band.errors.map((error) => ({
        ...error, location: {
          subject: props.entity.id, filmTime: props.epoch, point: props.placement.position, ...error.location,
        },
      })),
    };
  const prepared = band.value;
  const root: IAutoMovieRigidTransform = props.placement;
  const tread: IAutoMovieMotionFixture.IConveyorBand["tread"] = prepareTread(
    props.placement,
    prepared,
  );
  const readers: IRailReader[] = (props.rails ?? []).map(
    (rail: IAutoMovieMotionFixture.IRail): IRailReader => ({
      name: rail.name,
      read: prepareRail(props.placement, prepared, rail),
    }),
  );
  const value: IAutoMovieMotionFixture.IConveyor<Link> = {
    plan: {
      entity: props.entity,
      start: -Infinity,
      end: Infinity,
      pose: (t: number): IAutoMovieMotionPose<Link> => ({
        root,
        links: {},
        travels: { [props.band]: travel(t) } as Partial<Record<Link, number>>,
      }),
      rate: (): null => null,
      cycles: [clock.value],
      instants: [],
    },
    band: {
      tread,
      rail: (name: string): ReturnType<IAutoMovieMotionFixture.IConveyorBand["rail"]> => {
        const rail: IRailReader | undefined = readers.find(
          (one: IRailReader): boolean => one.name === name,
        );
        if (rail === undefined)
          return { success: false, value: null, errors: [toHumanMotionError({
            kind: "affordance", axis: "rail", value: name, performer: props.entity.id, act: "conveyor",
            feasible: { kind: "alternatives", values: names },
            reason: `the conveyor has no rail ${name}`, fix: "name one of the conveyor's declared rails",
          }, props.epoch, props.placement.position)] };
        return { success: true, value: rail.read };
      },
    },
  };
  return { ...band, value };

  function reject(
    finding: IFixtureFinding | readonly IFixtureFinding[],
  ): IAutoMovieResult.IFailure<IAutoMovieMotionFixture.IConveyor<Link>, IAutoMovieMotionError> {
    const result = refuseFixture(props, "conveyor", props.epoch, finding);
    return { ...result, value: { plan: result.value, band: null } };
  }
}
