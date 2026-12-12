import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineHingedArmSwivel,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionHumanArmAngles,
  IAutoMovieMotionHumanArmPlanned,
  IAutoMoviePose,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanArmObservationSite } from "../arm-observation/prepareHumanArmObservationSite";
import { prepareHumanArmAnglesAngles } from "../arm-placement/prepareHumanArmAnglesAngles";
import type { ISite as IHumanArmTrajectoryModelSite } from "../arm-trajectory/human-arm-trajectory-model/ISite";
import type { IArm as IHumanArmTrajectoryArm } from "../arm-trajectory/human-arm-trajectory/IArm";
import type { IProblem as IHumanArmTrajectoryProblem } from "../arm-trajectory/human-arm-trajectory/IProblem";
import { humanArmRideGripped } from "../arm-trajectory/humanArmRideGripped";
import { prepareHumanArmRideRiding } from "../arm-trajectory/prepareHumanArmRideRiding";
import { prepareHumanAdaptiveKnots } from "../posture-curves/prepareHumanAdaptiveKnots";
import { FORWARD } from "../reference-frames/FORWARD";
import { UP } from "../reference-frames/UP";
import type { IHumanArmPlannedProblemReaders } from "./IHumanArmPlannedProblemReaders";
import type { IHumanArmPlannedProblemScope } from "./IHumanArmPlannedProblemScope";
import { prepareProjectHumanLimb } from "./prepareProjectHumanLimb";

/**
 * The trajectory problem of an arms' plan
 * (`AutoMovieMotionHumanArmPlanned.planned`): the reach and return take
 * stations from probe travel, and the hold takes adaptive stations from the
 * moving task frame. Each authored knot and hold boundary is a station;
 * and the problem over any waypoints, each arm's site read once per instant, a
 * site on a segment of another arm of the group riding that arm. Read from the
 * plan's body, span, arms, readings, borrowed reader and spacing.
 * Parameter scope: What the plan builds its problem from.
 * Returns: The waypoints' cut and the problem, at each arm's own fit at the
 * hold's start where one is given: the optimiser's seed's first start, fitted
 * only once the laid trajectory is refused, since an admitted trajectory reads
 * no guess.
 */
export function motionHumanArmPlannedProblem(
  scope: IHumanArmPlannedProblemScope,
): IHumanArmPlannedProblemReaders {
  const {
    body,
    span,
    carries,
    at,
    aimed,
    base,
    holding,
    travel,
    spacing,
  }: IHumanArmPlannedProblemScope = scope;

  function spaced(start: number, end: number, sign: -1 | 1): number[] {
    if (end <= start) return [];
    const length = travel(sign)(sign === 1 ? end : start);
    return cut(start, end, Math.max(2, Math.ceil(length / spacing)));
  }
  const arms: readonly IArm[] = carries.map(
    (c: IAutoMovieMotionHumanArmPlanned.IPlanned, a: number): IArm => ({
      carry: c,
      goal: aimed(a),
      held: holding(c),
      site: prepareHumanArmObservationSite(body, c),
      angles: prepareHumanArmAnglesAngles(c.side),
    }),
  );
  // The instants strictly inside a hold where its holding arms' sites need a
  // knot: AutoKnots on every holding arm's goal point, millimetres, to the
  // narrowest of their sites' discs, the allowance each hand has about its
  // site (AutoMovieMotionHumanArmObservation).
  const disc: number =
    1000 *
    Math.max(AutoMovieEngineFilmTolerance.REFINEMENT, Math.min(
      ...carries.map(
        (c: IAutoMovieMotionHumanArmPlanned.IPlanned): number =>
          c.disc ?? AutoMovieEngineFilmTolerance.SELF,
      ),
    ));
  const limbLength = body.measure.upperArm + body.measure.forearm + body.measure.hand;
  const hand = 1000 * body.measure.hand;
  function moving(start: number, end: number, requiredTimes: readonly number[]): readonly number[] {
    return prepareHumanAdaptiveKnots({
      start,
      end,
      evaluate: (t: number): number[] =>
        arms.flatMap(({ goal, site }: IArm): number[] => {
          const { point, rotation } = site(at(t).pose, goal(t));
          const up: IAutoMovieVector3 = rotation === undefined ? UP : AutoMovieEngineQuaternion.rotateVector(rotation, UP);
          const ahead: IAutoMovieVector3 = rotation === undefined ? FORWARD : AutoMovieEngineQuaternion.rotateVector(rotation, FORWARD);
          return [
            1000 * point.x, 1000 * point.y, 1000 * point.z,
            hand * up.x, hand * up.y, hand * up.z,
            hand * ahead.x, hand * ahead.y, hand * ahead.z,
          ];
        }),
      tolerance: {
        kind: "absolute",
        absolute: disc,
      },
      requiredTimes,
      finest: (end - start) * AutoMovieEngineFilmTolerance.REFINEMENT / limbLength,
    }).times;
  }
  // Reuse the physical stations for the analytic lay and any repair.
  let stations: number[] | undefined;
  function waypoints(): number[] {
    if (stations !== undefined) return stations;
    const own: number[] = [...(span.knots ?? [])];
    for (const c of carries)
      if (c.span !== undefined) own.push(c.span.ready, c.span.relax);
    const times: number[] = [
      ...spaced(span.start, span.ready, 1),
      ...spaced(span.relax, span.end, -1),
      span.ready,
      span.relax,
      span.end,
    ];
    // AutoKnots selects the hold's additional stations from its world
    // target frame (Vitenti et al. 2024, arXiv:2412.13423). The frame
    // can turn or translate while its authored local coordinates stay fixed.
    if (span.relax > span.ready)
      for (const t of moving(span.ready, span.relax, own.filter((t) => span.ready < t && t < span.relax)))
        if (!times.some((u: number): boolean => Math.abs(u - t) < 1e-9))
          times.push(t);
    // An arm's own hold begins and ends on waypoints of its own, and every
    // instant that carries a pose constraint (`ISpan.knots`) is a waypoint,
    // as trajopt imposes a pose term at a timestep (github.com/joschu/
    // trajopt, `src/trajopt/problem_description.cpp`; Schulman et al. 2014,
    // section VII-B).
    for (const t of own)
      if (
        t > span.start &&
        t < span.end &&
        !times.some((u: number): boolean => Math.abs(u - t) < 1e-9)
      )
        times.push(t);
    stations = [...new Set(times)].sort((a: number, b: number): number => a - b);
    return stations;
  }

  // Where the trajectory ends as an arm's hold begins and its law gives the seed
  // of its own fit of the hold's first goal (`IPlanned.hold`), the arm there
  // is that fit, placed on the seed (swivel, branch and forearm twist the
  // law's): the arm the law shows from that instant, which the trajectory must
  // meet as a boundary condition, not solve afresh on the site alone.
  function prepareEnd({
    carry: c,
    goal,
    held,
    angles,
  }: IArm): (t: number) => IAutoMovieMotionHumanArmAngles.IAngles | undefined {
    const hold: IAutoMovieMotionHumanArmPlanned.IPlanned["hold"] = c.hold;
    if (hold === undefined) return (): undefined => undefined;
    const ready: number = (c.span ?? span).ready;
    const limb: "leftArm" | "rightArm" =
      c.side === "left" ? "leftArm" : "rightArm";
    const sides: readonly AutoMovieHumanSide[] = ["left", "right"];
    const fit: ReturnType<typeof prepareProjectHumanLimb> = prepareProjectHumanLimb(
      body,
      limb,
    );
    const near: Parameters<ReturnType<typeof prepareProjectHumanLimb>>[4] = {
      ...hold,
      tolerance: AutoMovieEngineHingedArmSwivel.RESOLUTION,
      prescribed: true,
    };
    return (
      t: number,
    ): IAutoMovieMotionHumanArmAngles.IAngles | undefined => {
      if (Math.abs(t - span.end) > 1e-9 || !held(t) || ready < t - 1e-9)
        return undefined;
      return angles(fit(at(t).pose, goal(t), sides, undefined, near).pose);
    };
  }

  // The site where an arm's goal puts it at an instant, on the hold.
  function prepareLocated(
    arm: IArm,
  ): (t: number) => IHumanArmTrajectoryModelSite | undefined {
    const { carry: c, goal, held, site }: IArm = arm;
    const on: IAutoMovieMotionHumanArmPlanned.IPlanned["on"] = c.on;
    const rider: number =
      on === undefined
        ? -1
        : arms.findIndex(
            (o: IArm): boolean => o !== arm && on.startsWith(o.carry.side),
          );
    const lead: IArm | undefined = arms[rider];
    if (on === undefined || lead === undefined)
      return (t: number): IHumanArmTrajectoryModelSite | undefined =>
        held(t) ? site(at(t).pose, goal(t)) : undefined;
    const riding: ReturnType<typeof prepareHumanArmRideRiding> =
      prepareHumanArmRideRiding(body, lead.carry.side, on);
    // A grip on an object both hands hold rides the lead hand's own site, the
    // hand as the plan puts it there: a closed chain through the plan, not
    // the hand as posed when it is read.
    const gripped: boolean = c.grasp !== undefined && on.endsWith("Hand");
    return (t: number): IHumanArmTrajectoryModelSite | undefined => {
      if (!held(t)) return undefined;
      const pose: IAutoMoviePose = at(t).pose;
      const own: IHumanArmTrajectoryModelSite = site(pose, goal(t));
      if (gripped) {
        const taken: IHumanArmTrajectoryModelSite = lead.site(
          pose,
          lead.goal(t),
        );
        if (taken.rotation !== undefined)
          return {
            ...own,
            on: { ...humanArmRideGripped(taken, own), arm: rider },
          };
      }
      return {
        ...own,
        on: { ...riding(pose, own.point, own.rotation), arm: rider },
      };
    };
  }
  const placed: readonly IPlaced[] = arms.map(
    (arm: IArm): IPlaced => ({
      carry: arm.carry,
      end: prepareEnd(arm),
      located: prepareLocated(arm),
    }),
  );
  const material: Pick<IHumanArmTrajectoryProblem, "material"> = carries.some(
    (arm) => arm.on !== undefined,
  )
    ? { material: { at: base, bones: carries.map((arm) => arm.on) } }
    : {};
  const weight: IHumanArmTrajectoryProblem["ratio"] = carries[0]!.weight;
  return {
    waypoints,
    problem: (
      times: readonly number[],
      guesses?: readonly IAutoMovieMotionHumanArmAngles.IAngles[],
    ): IHumanArmTrajectoryProblem => ({
      body,
      times,
      ...material,
      ratio: weight,
      arms: placed.map(
        (
          { carry: c, end, located }: IPlaced,
          a: number,
        ): IHumanArmTrajectoryArm => {
          const last: IAutoMovieMotionHumanArmAngles.IAngles | undefined =
            times.length < 2 ? undefined : end(times[times.length - 1]!);
          return {
            side: c.side,
            rest: c.rest,
            ...(c.back === undefined ? {} : { back: c.back }),
            ...(last === undefined ? {} : { end: last }),
            ...(c.rests === undefined ? {} : { rests: c.rests }),
            ...(c.grasp === undefined ? {} : { grasp: c.grasp }),
            ...(c.held === undefined ? {} : { held: c.held }),
            sites: times.map((t: number) => located(t)),
            ...(guesses === undefined ? {} : { guess: guesses[a]! }),
          };
        },
      ),
      bases: times.map((t: number) => base(t)),
    }),
  };
}

/**
 * An interval cut into pieces, each piece's start.
 */
function cut(start: number, end: number, pieces: number): number[] {
  const times: number[] = [];
  for (let i: number = 0; i < pieces; ++i)
    times.push(start + ((end - start) * i) / pieces);
  return times;
}

/**
 * One planned arm's readers.
 */
interface IArm {
  /**
   * The arm.
   */
  carry: IAutoMovieMotionHumanArmPlanned.IPlanned;

  /**
   * Its goal.
   */
  goal: (t: number) => IAutoMovieHumanLimbGoal;

  /**
   * Whether it holds.
   */
  held: (t: number) => boolean;

  /**
   * Its goal's site.
   */
  site: ReturnType<typeof prepareHumanArmObservationSite>;

  /**
   * Its angles in a pose.
   */
  angles: ReturnType<typeof prepareHumanArmAnglesAngles>;
}

/**
 * One arm as the problem places it.
 */
interface IPlaced {
  /**
   * The arm.
   */
  carry: IAutoMovieMotionHumanArmPlanned.IPlanned;

  /**
   * Its angles where the trajectory ends on its hold's first goal.
   */
  end: (t: number) => IAutoMovieMotionHumanArmAngles.IAngles | undefined;

  /**
   * Its site, on its hold.
   */
  located: (t: number) => IHumanArmTrajectoryModelSite | undefined;
}
