import {
  AutoMovieEngineKeyframeSearch,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieArchetypeError,
  IAutoMovieResult,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetypeEquineLunge } from "../../animals/AutoMovieArchetypeEquineLunge";
import type { AutoMovieArchetypeEquineStanceCue } from "../../animals/AutoMovieArchetypeEquineStanceCue";
import { AutoMovieArchetypeEquineStance } from "../../animals/AutoMovieArchetypeEquineStance";
import { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import type { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { admitQuadrupedRecord } from "../quadruped-placement/admitQuadrupedRecord";
import { ZERO } from "../world-axes/ZERO";
import type { IEquineLungeSegment } from "./IEquineLungeSegment";
import { endpointEquineLunge } from "./endpointEquineLunge";
import { halfTrackEquineLunge } from "./halfTrackEquineLunge";
import { headingEquineLunge } from "./headingEquineLunge";
import { refuseEquineLunge } from "./refuseEquineLunge";

/** Plan the lunge. */
export function rideEquineLungeArchetype<Id extends string, D extends string>(
  animal: AutoMovieArchetype<
    Id,
    D | AutoMovieArchetypeQuadrupedBody.Dimension
  >,
  params: AutoMovieArchetypeEquineLunge.IParams,
): IAutoMovieResult<
  AutoMovieArchetypeRide.IRide<Id, D | AutoMovieArchetypeQuadrupedBody.Dimension>,
  IAutoMovieArchetypeError,
  AutoMovieArchetypeRide.IRide<Id, D | AutoMovieArchetypeQuadrupedBody.Dimension> | null
> {
  type Ride = AutoMovieArchetypeRide.IRide<
    Id,
    D | AutoMovieArchetypeQuadrupedBody.Dimension
  >;
  const { centre, radius, bearing, reins, acceleration, turn, face } = params;
  const warnings: IAutoMovieArchetypeError[] = [];
  const errors: IAutoMovieArchetypeError[] = [];
  if (
    radius <= 0 ||
    acceleration <= 0 ||
    turn <= 0 ||
    face < 0 ||
    reins.length === 0 ||
    reins.some((rein: AutoMovieArchetypeEquineLunge.IRein): boolean => rein.work.length === 0)
  )
    errors.push(refuseEquineLunge(
      animal.archetype,
      "params",
      params,
      "a lunge needs a positive radius, acceleration and turn, a nonnegative face and reins with works",
    ));
  reins.forEach((rein: AutoMovieArchetypeEquineLunge.IRein, k: number): void => {
    if (k > 0 && reins[k - 1]!.side === rein.side)
      errors.push(refuseEquineLunge(
        animal.archetype,
        `reins[${k}].side`,
        rein.side,
        "consecutive reins change sides",
      ));
  });
  const record: ReturnType<typeof admitQuadrupedRecord> = admitQuadrupedRecord(animal);
  if (!record.success) return { ...record, errors: [...errors, ...record.errors] };
  if (errors.length !== 0) return { success: false, value: null, errors };
  const species: AutoMovieArchetypeQuadruped.ISpecies = record.value.species;
  const withers: number | undefined = animal.dimensions.withersHeight;
  const half: number = halfTrackEquineLunge(animal.parts);

  // Each work's speed, admitted against the circle.
  const speeds: number[][] = reins.map((rein: AutoMovieArchetypeEquineLunge.IRein, k: number): number[] =>
    rein.work.map((work: AutoMovieArchetypeEquineLunge.IWork, w: number): number => {
      const measured = AutoMovieArchetypeQuadrupedGait.range(species, work.gait, withers);
      warnings.push(...(measured.warnings ?? []));
      if (!measured.success) {
        errors.push(...measured.errors);
        return 0;
      }
      const range: AutoMovieArchetypeQuadrupedGait.IRangeResult = measured.value;
      const speed: number = work.speed ?? (range.minimum + range.maximum) / 2;
      if (work.laps <= 0 || speed < range.minimum || speed > range.maximum) {
        errors.push(refuseEquineLunge(
          animal.archetype,
          `reins[${k}].work[${w}]`,
          work,
          `a work takes positive laps at a speed within the ${work.gait}'s admitted ${range.minimum} to ${range.maximum} m/s`,
        ));
        return speed;
      }
      const least: number = Math.max(
        speed > range.minimum
          ? (half * speed) / (speed - range.minimum)
          : Infinity,
        range.maximum > speed
          ? (half * speed) / (range.maximum - speed)
          : Infinity,
      );
      if (radius < least)
        errors.push(createArchetypeError({
          kind: "parameter",
          archetype: animal.archetype,
          axis: "radius",
          path: "$input.radius",
          value: radius,
          feasible: {
            kind: "range",
            minimum: least,
            maximum: Infinity,
            unit: "m",
          },
          reason: `on a ${radius} m circle at ${speed} m/s the inside or outside hooves would leave the ${work.gait}'s admitted speeds`,
          fix: "Widen the circle, or take the work at a speed nearer the middle of its gait.",
        }));
      return speed;
    }),
  );
  if (errors.length !== 0) return { success: false, value: null, errors, warnings };

  const segments: IEquineLungeSegment<
    Id,
    D | AutoMovieArchetypeQuadrupedBody.Dimension
  >[] = [];
  let start: AutoMovieArchetypeQuadruped.IRideTrajectory["start"] = {
    x: centre.x + radius * Math.sin((bearing * Math.PI) / 180),
    z: centre.z + radius * Math.cos((bearing * Math.PI) / 180),
    heading: bearing + (reins[0]!.side === "left" ? 90 : -90),
  };
  let film: number = 0;
  const faces: AutoMovieArchetypeRide.IRideInstant[] = [];
  for (const [k, rein] of reins.entries()) {
    const sign: number = rein.side === "left" ? 1 : -1;
    function arc(length: number): number {
      return (sign * length * 180) / (Math.PI * radius);
    }
    const legs: AutoMovieArchetypeQuadruped.IRideLeg[] = [];
    const marks: number[] = [];
    let speed: number = 0;
    let cursor: number = 0;
    function shift(to: number): void {
      if (to === speed) return;
      const needed: number = Math.abs(to * to - speed * speed) / (2 * acceleration);
      // Cumulative arc-length subtraction in the trajectory planner rounds at
      // the scale of `cursor + needed`; add binary64 slack so the braking or
      // acceleration turn always reaches `to`.
      const length: number =
        needed + 64 * Number.EPSILON * Math.max(needed, cursor + needed);
      legs.push({
        kind: "turn",
        radius,
        angle: arc(length),
      });
      marks.push(to);
      speed = to;
      cursor += length;
    }
    rein.work.forEach((work: AutoMovieArchetypeEquineLunge.IWork, w: number): void => {
      shift(speeds[k]![w]!);
      legs.push({
        kind: "turn",
        radius,
        angle: sign * 360 * work.laps,
        gait: work.gait,
      });
      marks.push(speed);
      cursor += 2 * Math.PI * radius * work.laps;
    });
    shift(0);
    const ridden = AutoMovieArchetypeQuadruped.ride(animal, {
      start,
      time: film,
      cruise: Math.max(...speeds[k]!),
      acceleration,
      deceleration: acceleration,
      startSpeed: 0,
      startFromStanding: true,
      leanIn: true,
      legs,
      speeds: marks,
    });
    warnings.push(...(ridden.warnings ?? []));
    if (!ridden.success) {
      errors.push(...ridden.errors);
      break;
    }
    const going: Ride = ridden.value;
    const halt: number = going.duration;
    const last: boolean = k === reins.length - 1;
    const settle: number = turn / 4;
    const cues: AutoMovieArchetypeEquineStanceCue.ISpin[] = [
      {
        kind: "spin",
        about: "centre",
        degrees: 90 * sign,
        from: halt,
        entry: turn,
        hold: face,
        exit: settle,
      },
    ];
    if (!last)
      cues.push({
        kind: "spin",
        about: "centre",
        degrees: 90 * sign,
        from: halt + turn + face + settle,
        entry: turn,
        hold: 0,
        exit: settle,
      });
    const stance = AutoMovieArchetypeEquineStance.after(animal, going, cues);
    warnings.push(...(stance.warnings ?? []));
    segments.push({ from: film, ride: stance.value });
    if (stance.value.duration >= halt + turn)
      faces.push({ time: halt + turn, label: `rein${k + 1}:face` });
    if (!stance.success) {
      errors.push(...stance.errors);
      film = stance.value.duration;
      break;
    }
    film = cues.at(-1)!.from + turn + cues.at(-1)!.hold + settle;
    if (last) break;

    // Two turns on the centre carry the root through the hooves' middle to its far side.
    const stopped: AutoMovieArchetypeRide.ISample<
      Id,
      D | AutoMovieArchetypeQuadrupedBody.Dimension
    > = going.at(halt);
    const middle: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
      AutoMovieArchetypeQuadrupedBody.LIMBS.reduce(
        (
          sum: IAutoMovieVector3,
          limb: AutoMovieArchetypeQuadrupedBody.Limb,
        ): IAutoMovieVector3 =>
          AutoMovieEngineVector3.add(
            sum,
            endpointEquineLunge(stopped.archetype.parts, limb),
          ),
        ZERO,
      ),
      1 / AutoMovieArchetypeQuadrupedBody.LIMBS.length,
    );
    const root: IAutoMovieVector3 = AutoMovieArchetypeFrame.compose(
      stopped.placement,
      AutoMovieArchetypeFrame.upright({
        x: 2 * middle.x,
        y: 0,
        z: 2 * middle.z,
      }),
    ).translation;
    start = {
      x: root.x,
      z: root.z,
      heading: headingEquineLunge(stopped.placement) + 180,
    };
  }
  if (segments.length === 0) return { success: false, value: null, errors, warnings };

  const total: number = film;
  const nextRein: (t: number) => number =
    AutoMovieEngineKeyframeSearch.prepareFirstAfter(
      segments.length,
      (index: number): number => segments[index]!.from,
    );
  function find(t: number): Ride {
    return segments[Math.max(0, nextRein(t) - 1)]!.ride;
  }
  function at(
    seconds: number,
  ): AutoMovieArchetypeRide.ISample<
    Id,
    D | AutoMovieArchetypeQuadrupedBody.Dimension
  > {
    return find(seconds).at(Math.min(seconds, total));
  }
  const instants: AutoMovieArchetypeRide.IRideInstant[] = segments
    .flatMap(
      (
        segment: IEquineLungeSegment<Id, D | AutoMovieArchetypeQuadrupedBody.Dimension>,
        k: number,
      ): AutoMovieArchetypeRide.IRideInstant[] =>
        segment.ride.instants
          .filter(
            (instant: AutoMovieArchetypeRide.IRideInstant): boolean =>
              instant.time >= segment.from &&
              (k === segments.length - 1 ||
                instant.time < segments[k + 1]!.from),
          )
          .map(
            (instant: AutoMovieArchetypeRide.IRideInstant): AutoMovieArchetypeRide.IRideInstant => ({
              ...instant,
              label: `rein${k + 1}:${instant.label}`,
            }),
          ),
    )
    .concat(faces)
    .sort((p: AutoMovieArchetypeRide.IRideInstant, q: AutoMovieArchetypeRide.IRideInstant): number => p.time - q.time);
  const first: Ride = segments[0]!.ride;
  const value: Ride = {
    plan: {
      ...first.plan,
      end: total,
      at: (seconds: number): AutoMovieArchetypeTrajectory.IState =>
        find(seconds).plan.at(seconds),
    },
    duration: total,
    instants,
    at,
    frame: (id: Id, seconds: number): IAutoMovieTransform => {
      const sample: AutoMovieArchetypeRide.ISample<
        Id,
        D | AutoMovieArchetypeQuadrupedBody.Dimension
      > = at(seconds);
      return AutoMovieArchetypeFrame.compose(
        sample.placement,
        sample.archetype.affordance(id).frame,
      );
    },
  };
  return errors.length === 0
    ? { success: true, value, warnings }
    : { success: false, value, errors, warnings };
}
