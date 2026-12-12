import type {
  IAutoMovieMotionTrajectory,
  IAutoMovieResult,
  IAutoMovieSpeedProfile,
} from "@automovie/interface";

import { AutoMovieEngineKeyframeSearch } from "../../../math/AutoMovieEngineKeyframeSearch";
import { prepareMotionSpeedProfile } from "../../motion-trajectory/speed-profile/prepareMotionSpeedProfile";
import type { IMotionTrajectoryPath } from "../geometry/IMotionTrajectoryPath";
import type { IMotionTrajectoryPathJoin } from "../geometry/IMotionTrajectoryPathJoin";
import type { IMotionTrajectoryPathLeg } from "../geometry/IMotionTrajectoryPathLeg";
import type { IMotionTrajectoryPathRow } from "../geometry/IMotionTrajectoryPathRow";
import { prepareMotionTrajectoryPath } from "../geometry/prepareMotionTrajectoryPath";
import { readMotionTrajectorySteepestRate } from "../geometry/readMotionTrajectorySteepestRate";
import type { IMotionTrajectoryInstant } from "./IMotionTrajectoryInstant";
import type { IMotionTrajectoryJerkState } from "./IMotionTrajectoryJerkState";
import type { IMotionTrajectoryRowState } from "./IMotionTrajectoryRowState";
import type { IMotionTrajectoryWalkedLeg } from "./IMotionTrajectoryWalkedLeg";
import type { ISmoothedMotionTrajectory } from "./ISmoothedMotionTrajectory";
import { prepareJerkedMotionTrajectory } from "./prepareJerkedMotionTrajectory";
import { prepareMotionTrajectoryRowState } from "./prepareMotionTrajectoryRowState";
import { readMotionTrajectoryLegCurvatures } from "./readMotionTrajectoryLegCurvatures";
import { readMotionTrajectoryLegErrors } from "./readMotionTrajectoryLegErrors";
import { refuseTrajectory } from "./refuseTrajectory";

/**
 * Prepare a leg trajectory from admitted geometry and a reachable speed history.
 */
export function buildMotionTrajectoryLegs(
  trajectory: IAutoMovieMotionTrajectory.ITrajectory,
): IAutoMovieMotionTrajectory.IResult {
  const errors: IAutoMovieMotionTrajectory.IError[] = readMotionTrajectoryLegErrors(trajectory);
  if (errors.length !== 0) return { success: false, value: null, errors };
  function missingRate(
    name: "acceleration" | "deceleration",
    from: number,
    to: number,
  ): IAutoMovieResult.IFailure<null, IAutoMovieMotionTrajectory.IError> {
    return refuseTrajectory(
      `trajectory.${name}`,
      undefined,
      `the trajectory goes from ${from} to ${to} m/s, which needs its ${name}`,
      `give the trajectory's ${name} in metres per second squared`,
    );
  }

  // Each leg's stretch, and the rows that lay it.
  const preparation = prepareMotionTrajectoryPath(trajectory);
  if (!preparation.success) return preparation;
  const laid: IMotionTrajectoryPath = preparation.value;
  const rows: readonly IMotionTrajectoryPathRow[] = laid.rows;
  const legs: readonly IMotionTrajectoryPathLeg[] = laid.legs;
  const length: number = laid.length;

  // The speed marks, each reachable from the one before it.
  const start: number = trajectory.time ?? 0;
  const startSpeed: number = trajectory.startSpeed ?? 0;
  const marks: readonly number[] | undefined = trajectory.speeds;
  const stretches: IAutoMovieSpeedProfile.IStretchPlan[] = [];
  const legStretch: number[] = [];
  function reach(
    from: number,
    span: number,
    axis: string,
    value: number,
    cap: number,
  ): IAutoMovieResult.IFailure<null, IAutoMovieMotionTrajectory.IError> | null {
    // A stretch entered at its cap never speeds up and one that ends at it never slows: each bound reads its rate where it is given or used, and is the entry speed where the trajectory neither gives nor needs it.
    const rises: boolean = from < cap;
    const falls: boolean = value < cap;
    const { deceleration, acceleration } = trajectory;
    if (falls && deceleration === undefined)
      return missingRate("deceleration", from, value);
    if (rises && acceleration === undefined)
      return missingRate("acceleration", from, value);
    // Braking all the way and accelerating all the way: v squared less or plus twice the rate times the span.
    const minimum: number =
      deceleration !== undefined
        ? Math.sqrt(Math.max(0, from * from - 2 * deceleration * span))
        : from;
    const reachable: number =
      acceleration !== undefined
        ? Math.sqrt(from * from + 2 * acceleration * span)
        : from;
    const maximum: number = Math.min(reachable, cap);
    if (value < minimum || value > maximum)
      return refuseTrajectory(
        `trajectory.${axis}`,
        value,
        `from ${from} m/s over ${span} m the support reaches only ${minimum} to ${maximum} m/s`,
        "give a speed the leg can reach at the trajectory's rates, or lengthen the leg",
        { kind: "range", minimum, maximum, unit: "m/s" },
      );
    return null;
  }
  if (marks === undefined) {
    const endSpeed: number = trajectory.endSpeed ?? 0;
    const failure = reach(startSpeed, length, "endSpeed", endSpeed, trajectory.cruise);
    if (failure !== null) return failure;
    stretches.push({
      kind: "distance",
      length,
      speed: endSpeed,
      cap: trajectory.cruise,
    });
  } else {
    let before: number = startSpeed;
    for (const [index, row] of legs.entries()) {
      const mark: number = marks[index]!;
      const cap: number =
        before === 0 && mark === 0
          ? trajectory.cruise
          : Math.max(before, mark);
      const failure = reach(before, row.span, `speeds[${index}]`, mark, cap);
      if (failure !== null) return failure;
      legStretch.push(stretches.length);
      stretches.push({
        kind: "distance",
        length: row.span,
        speed: mark,
        cap,
      });
      const pause: number | undefined = row.leg.pause;
      if (pause !== undefined)
        stretches.push({ kind: "seconds", duration: pause, speed: 0 });
      before = mark;
    }
  }
  const prepared =
    prepareMotionSpeedProfile({
      start,
      speed: startSpeed,
      ...(trajectory.acceleration === undefined
        ? {}
        : { acceleration: trajectory.acceleration }),
      ...(trajectory.deceleration === undefined
        ? {}
        : { deceleration: trajectory.deceleration }),
      stretches,
    });
  if (!prepared.success) return { ...prepared, value: null };
  const profile: IAutoMovieSpeedProfile.IProfile = prepared.value;

  // The instants: the trajectory's ends, then its speed changes, stops and turns.
  const instants: IMotionTrajectoryInstant[] = [
    { time: profile.start, label: "depart", departs: true },
  ];
  if (marks === undefined) {
    const only: IAutoMovieSpeedProfile.IStretch = profile.stretches[0]!;
    if (only.level > 1e-9)
      instants.push({
        time: only.start + only.up,
        label: "cruise",
        departs: false,
      });
    instants.push({
      time: only.start + only.up + Math.max(0, only.level),
      label: "brake",
      departs: false,
    });
  }

  // Leg by leg, so instants that fall on one second read in the order they happen: a leg's start, its turn, its stop.
  const curvatures: readonly number[] = readMotionTrajectoryLegCurvatures(
    rows,
    legs.length,
  );
  // Each leg with its speed mark, its stretch of the profile and its
  // greatest curvature, joined once where all three are known.
  const walked: readonly IMotionTrajectoryWalkedLeg[] = legs.map(
    (row: IMotionTrajectoryPathLeg, index: number): IMotionTrajectoryWalkedLeg => ({
      row,
      mark: marks?.[index],
      stretch: marks === undefined ? undefined : legStretch[index],
      curvature: curvatures[index]!,
    }),
  );
  const bends: IAutoMovieMotionTrajectory.IBend[] = [];
  walked.forEach(({ row, mark: held, stretch, curvature }: IMotionTrajectoryWalkedLeg, index: number): void => {
    const own: IAutoMovieSpeedProfile.IStretch | null =
      stretch === undefined ? null : profile.stretches[stretch]!;
    if (own !== null && index > 0)
      instants.push({
        time: own.start,
        label: `leg${index + 1}Start`,
        departs: false,
      });
    const begins: number = own === null ? profile.when(row.from) : own.start;
    if (row.leg.kind === "turn") {
      instants.push({
        time: begins,
        label: `turn${index + 1}Start`,
        departs: false,
      });
      instants.push({
        time: profile.when(row.from + row.span),
        label: `turn${index + 1}End`,
        departs: false,
      });
    }

    // The fastest the trajectory lets a bend be taken is its leg's top speed, named by the mark or the rate that sets it.
    const steepest: number =
      row.leg.kind === "turn" ? 1 / row.leg.radius : curvature;
    if (steepest > 0) {
      const before: number =
        marks === undefined
          ? 0
          : index === 0
            ? startSpeed
            : walked[index - 1]!.mark!;
      const mark: number = held ?? 0;
      const cruising: boolean =
        marks === undefined || (before === 0 && mark === 0);
      bends.push({
        radiusField:
          row.leg.kind === "turn"
            ? `trajectory.legs[${index}].radius`
            : row.leg.kind === "clothoid"
              ? `trajectory.legs[${index}].curvature`
              : "trajectory.transition",
        speedField: cruising
          ? "trajectory.cruise"
          : mark >= before
            ? `trajectory.speeds[${index}]`
            : index === 0
              ? "trajectory.startSpeed"
              : `trajectory.speeds[${index - 1}]`,
        radius: row.leg.kind === "turn" ? row.leg.radius : 1 / steepest,
        speed: cruising ? trajectory.cruise : Math.max(before, mark),
        time: begins,
      });
    }
    if (own !== null && held === 0 && index < legs.length - 1) {
      instants.push({
        time: own.end,
        label: `stop${index + 1}`,
        departs: false,
      });
      instants.push({
        time: profile.stretches[walked[index + 1]!.stretch!]!.start,
        label: `depart${index + 1}`,
        departs: true,
      });
    }
  });
  instants.push({ time: profile.end, label: "stop", departs: false });

  // A stretch's fastest speed: the profile's phases each hold one acceleration, so speed is monotone within a phase and its greatest on a stretch is at its ends or at a phase's start inside it.
  function speedAt(distance: number): number {
    return profile.at(profile.when(distance)).speed;
  }
  function fastest(from: number, span: number): number {
    const end: number = from + span;
    let most: number = Math.max(speedAt(from), speedAt(end));
    for (const phase of profile.phases)
      if (phase.from > from && phase.from < end)
        most = Math.max(most, profile.at(phase.start).speed);
    return most;
  }
  const legSpans: IAutoMovieMotionTrajectory.ILegSpan[] = legs.map(
    (
      row: IMotionTrajectoryPathLeg,
    ): IAutoMovieMotionTrajectory.ILegSpan => ({
      from: row.from,
      span: row.span,
      fastest: fastest(row.from, row.span),
    }),
  );
  instants.sort(
    (p: IMotionTrajectoryInstant, q: IMotionTrajectoryInstant): number => p.time - q.time,
  );
  const steps: IAutoMovieMotionTrajectory.IStep[] = laid.joins.map(
    (join: IMotionTrajectoryPathJoin): IAutoMovieMotionTrajectory.IStep => {
      const time: number = profile.when(join.distance);
      return {
        field: `trajectory.legs[${join.index}]`,
        distance: join.distance,
        time: time,
        before: join.before,
        after: join.after,
        speed: profile.at(time).speed,
      };
    },
  );
  const easements: IAutoMovieMotionTrajectory.IEasement[] = [];
  for (const row of rows)
    if (row.shape.type === "clothoid")
      easements.push({
        field: row.shape.inserted
          ? "trajectory.transition"
          : `trajectory.legs[${row.index}]`,
        from: row.from,
        span: row.span,
        curvatureRate:
          (readMotionTrajectorySteepestRate(row.shape, row.run) * row.run) /
          row.span,
        fastest: fastest(row.from, row.span),
      });

  // The seconds between which the state is smooth: phase changes and row joins, merged in order without repeats.
  const edges: number[] = [profile.start, profile.end];
  for (const phase of profile.phases) edges.push(phase.start, phase.end);
  for (const row of rows) if (row.from > 0) edges.push(profile.when(row.from));
  edges.sort((p: number, q: number): number => p - q);
  const knots: number[] = edges.filter(
    (value: number, k: number): boolean => k === 0 || value > edges[k - 1]!,
  );

  // A jerk cap averages the profile over its window: every second the plan
  // publishes is read again on the averaged motion.
  const smoothing =
    trajectory.jerk === undefined
      ? null
      : prepareJerkedMotionTrajectory(trajectory.jerk, profile, legs);
  if (smoothing?.success === false) return smoothing;
  const smoothed: ISmoothedMotionTrajectory | null = smoothing?.value ?? null;
  if (smoothed !== null) {
    for (const instant of instants) {
      const reached: number = smoothed.when(profile.at(instant.time).distance);
      // A departure from rest leaves when the trapezoid does, unless the
      // averaged motion has not yet arrived there.
      instant.time = instant.departs
        ? Math.max(instant.time, reached)
        : reached;
    }
    for (const bend of bends)
      bend.time = smoothed.when(profile.at(bend.time).distance);
    for (const step of steps) {
      step.time = smoothed.when(step.distance);
      step.speed = smoothed.at(step.time).speed;
    }
    const shifted: number[] = [
      ...knots,
      ...knots.map((value: number): number => value + smoothed.window),
    ].sort((p: number, q: number): number => p - q);
    knots.length = 0;
    shifted.forEach((value: number, k: number): void => {
      if (k === 0 || value > shifted[k - 1]!) knots.push(value);
    });
  }
  if (smoothed !== null)
    instants.sort((p: IMotionTrajectoryInstant, q: IMotionTrajectoryInstant): number => p.time - q.time);
  // The trapezoid's acceleration is constant within each phase, so only the
  // averaged profile has a jerk.
  const sampled: (t: number) => IMotionTrajectoryJerkState =
    smoothed === null
      ? (t: number): IMotionTrajectoryJerkState => ({
          ...profile.at(t),
          jerk: 0,
        })
      : (t: number): IMotionTrajectoryJerkState => smoothed.at(t);
  const locate: (distance: number) => number =
    AutoMovieEngineKeyframeSearch.prepareSegment(
      rows.length + 1,
      (index: number): number => states[index]!.from,
      "next",
    );
  const states: readonly IMotionTrajectoryRowState[] = rows.map(
    (row: IMotionTrajectoryPathRow): IMotionTrajectoryRowState => ({
      from: row.from,
      state: prepareMotionTrajectoryRowState(row),
    }),
  );
  const value: IAutoMovieMotionTrajectory.IPlan = {
    kind: "plan",
    trajectory,
    length,
    end: smoothed?.end ?? profile.end,
    peak: profile.peak,
    instants: instants.map(
      ({ time: seconds, label }: IMotionTrajectoryInstant): IAutoMovieMotionTrajectory.IPlanInstant => ({
        time: seconds,
        label,
      }),
    ),
    bends,
    legSpans,
    steps,
    easements,
    knots,
    profile: smoothed === null ? profile : null,
    when: smoothed === null ? profile.when : smoothed.when,
    at: (t: number): IAutoMovieMotionTrajectory.IState => {
      const sample: IMotionTrajectoryJerkState = sampled(t);
      return states[locate(sample.distance)]!.state(sample);
    },
  };
  return { success: true, value };
}
