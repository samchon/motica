import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanArmClearance,
  IAutoMovieMotionHumanArmGeometry,
  IAutoMovieMotionHumanArmTrajectory,
} from "@automovie/interface";

import { prepareEncodeHumanArm } from "../../arm-placement/prepareEncodeHumanArm";
import { preparePlaceHumanArm } from "../../arm-placement/preparePlaceHumanArm";
import {
  HUMAN_ARM_TRAJECTORY_TOLERANCE,
} from "../../body-kinematics/HUMAN_ARM_TRAJECTORY_TOLERANCE";
import { HUMAN_ARM_DETOUR_MAX_REGION } from "../clearance/HUMAN_ARM_DETOUR_MAX_REGION";
import { HUMAN_ARM_DETOUR_REGION } from "../clearance/HUMAN_ARM_DETOUR_REGION";
import { HUMAN_ARM_DETOUR_REGION_GROWTH } from "../clearance/HUMAN_ARM_DETOUR_REGION_GROWTH";
import type { IHumanArmTrajectoryDetour } from "../clearance/IHumanArmTrajectoryDetour";
import { prepareHumanArmTrajectoryDetour } from "../clearance/prepareHumanArmTrajectoryDetour";
import { ENVELOPE as HUMAN_ARM_TRAJECTORY_MODEL_ENVELOPE } from "../human-arm-trajectory-model/ENVELOPE";
import type { IContext as IHumanArmTrajectoryModelContext } from "../human-arm-trajectory-model/IContext";
import type { IEvaluation as IHumanArmTrajectoryModelEvaluation } from "../human-arm-trajectory-model/IEvaluation";
import { prepareRanged as humanArmTrajectoryModelPrepareRanged } from "../human-arm-trajectory-model/prepareRanged";
import type { IArm as IHumanArmTrajectoryArm } from "../human-arm-trajectory/IArm";
import type {
  IHumanArmTrajectoryLayTransport,
} from "../kinematics/IHumanArmTrajectoryLayTransport";
import { prepareHumanArmTrajectoryLay } from "../kinematics/prepareHumanArmTrajectoryLay";
import {
  prepareReadHumanArmTravelStep,
} from "../prepareReadHumanArmTravelStep";
import { HUMAN_ARM_TRAJECTORY_SPEED } from "../timing/HUMAN_ARM_TRAJECTORY_SPEED";
import type { IHumanArmTrajectoryKnotRates } from "../timing/IHumanArmTrajectoryKnotRates";
import { prepareBoundedHumanArmKnotRates } from "../timing/prepareBoundedHumanArmKnotRates";
import { prepareHumanArmTrajectoryPlayback } from "../timing/prepareHumanArmTrajectoryPlayback";
import type { IAdmittedHumanArmTrajectory } from "./IAdmittedHumanArmTrajectory";
import type { IHumanArmLaidTrajectoryRead } from "./IHumanArmLaidTrajectoryRead";
import type { IHumanArmTrajectoryHeldWaypoints } from "./IHumanArmTrajectoryHeldWaypoints";
import { prepareHumanArmTrajectoryEvaluate } from "./prepareHumanArmTrajectoryEvaluate";

/*
 * An arms' trajectory laid without optimisation and read by the trajectory model
 * (`HumanArmTrajectory.admitted`): kept when the model admits it, the
 * optimiser's seed and frame grid when not.
 */

/**
 * Lay, time and certify the path on the prepared problem's frames.
 */
export function prepareLaidHumanArmTrajectory(
  prepared: IPrepared,
  held: IHumanArmTrajectoryHeldWaypoints,
  tempo: number,
  inheritedPace: IHumanArmTrajectoryModelContext["speed"] | undefined,
  earlier?: IHumanArmLaidTrajectoryRead,
): IAdmittedHumanArmTrajectory {
  const { problem: read, mirrored, of, context: canonical } = prepared;
  const n: number = canonical.n;
  const times: readonly number[] = canonical.times;
  const hold: number[] = [];
  for (let k: number = 0; k < n; ++k)
    if (
      held.every(
        (
          arm: readonly (
            | IAutoMovieMotionHumanArmClearance.IArm
            | undefined
          )[],
        ): boolean => arm[k] !== undefined,
      )
    )
      hold.push(k);
  const first: number = hold.length === 0 ? n - 1 : hold[0]!;
  const last: number = hold.length === 0 ? n - 1 : hold[hold.length - 1]!;
  const start: number[][][] = held.map(
    (
      trajectory: readonly (IAutoMovieMotionHumanArmClearance.IArm | undefined)[],
      a: number,
    ): number[][] => {
      const ranged: ReturnType<typeof humanArmTrajectoryModelPrepareRanged> =
        humanArmTrajectoryModelPrepareRanged(canonical, a);
      const encode: ReturnType<typeof prepareEncodeHumanArm> =
        prepareEncodeHumanArm(canonical.setups[a]!);
      return trajectory.map(
        (
          arm: IAutoMovieMotionHumanArmClearance.IArm | undefined,
          k: number,
        ): number[] =>
          k === 0
            ? [...canonical.rest[a]!]
            : k === n - 1 && !canonical.open
              ? [...canonical.back[a]!]
              : arm === undefined || k < first || k > last
                ? []
                : ranged(encode(arm)),
      );
    },
  );

  // The reach and the return laid on their blends, then each laid again
  // round the deepest waypoint the reading finds inside a shape past what
  // the admission allows (`prepareHumanArmTrajectoryDetour`), `DETOURS`
  // rounds at most, every detour of a transport kept as it is laid again.
  // A transport's region grows by the optimiser's own factor after a
  // detour that made the transport shallower, and a detour that did not is
  // taken back and ends that transport's detours: the trust region's rule
  // (Nocedal and Wright, Algorithm 4.1) on the detour's own steps.
  function transport(
    from: number,
    to: number,
    coordinates: readonly (readonly (readonly number[])[])[],
  ): ITransport {
    const lay: ReturnType<typeof prepareHumanArmTrajectoryLay> =
      prepareHumanArmTrajectoryLay(
        { context: canonical, read, times },
        from,
        to,
      );
    return {
      from,
      to,
      lay,
      detour: prepareHumanArmTrajectoryDetour(canonical, from, to),
      detours: [],
      laid: lay(coordinates, []),
      region: HUMAN_ARM_DETOUR_REGION,
      last: 0,
      done: false,
    };
  }
  const reach: ITransport = transport(0, first, start);
  let x: number[][][] = laidInto(start, reach);
  const transports: ITransport[] = [reach];
  for (let i: number = 1; i < hold.length; ++i) {
    const from: number = hold[i - 1]!;
    const to: number = hold[i]!;
    if (to - from <= 1) continue;
    const gap: ITransport = transport(from, to, x);
    transports.push(gap);
    x = laidInto(x, gap);
  }
  const back: ITransport = transport(last, n - 1, x);
  transports.push(back);
  x = laidInto(x, back);

  // The law's own pace at every second (`HumanArmTrajectoryModel.IContext.speed`): each
  // transport's, read on its straight trajectory above, and on the hold the
  // fastest of the hold's own motion (the arm on its sites, as the caller
  // gives it) and the two transports'. A transport the law does not move
  // takes the fastest of the others; an arm the law moves nowhere has no
  // pace to keep and none bounds it.
  // In readmission the canonical context already carries the original pace.
  let heldPlacements: IHoldPace["placed"];
  let context: IHumanArmTrajectoryModelContext = canonical;
  if (earlier === undefined) {
    let speed: IHumanArmTrajectoryModelContext["speed"] | undefined =
      inheritedPace;
    if (speed === undefined) {
      const pacing: IHoldPace = holdPace(canonical, x, first, last);
      heldPlacements = pacing.placed;
      const widest: number = Math.max(
        reach.laid.pace,
        back.laid.pace,
        pacing.pace,
      );
      // Stretching decides how a refusal for speed is handled. The daily
      // reach envelope applies on every span.
      const paced: ReturnType<typeof preparePaced> = preparePaced(
        widest,
        tempo,
      );
      speed = prepareSpeed(
        times[first]!,
        times[last]!,
        paced(reach.laid.pace),
        paced(widest),
        paced(back.laid.pace),
      );
    }
    context = { ...canonical, speed };
  }
  const evaluate: ReturnType<typeof prepareHumanArmTrajectoryEvaluate> =
    earlier?.evaluate ?? prepareHumanArmTrajectoryEvaluate(context);

  // The earlier reading shares this exact clock, pace and geometry. Mark
  // any changed coordinate so evaluation also rereads the adjacent sweep
  // windows that use it.
  let kept: Parameters<typeof evaluate>[1] = undefined;
  if (earlier?.evaluation !== undefined) {
    const coordinates: number[][][] = x;
    const laid: boolean[] = times.map((_: number, k: number): boolean =>
      coordinates.some((arm: number[][], a: number): boolean => {
        const before: number[] = earlier.x[a]![k]!;
        const after: number[] = arm[k]!;
        return (
          before.length !== after.length ||
          after.some(
            (value: number, d: number): boolean =>
              !Object.is(value, before[d]),
          )
        );
      }),
    );
    if (laid.some((changed: boolean): boolean => !changed))
      kept = { reading: earlier.evaluation, laid };
  }
  let reading: IHumanArmTrajectoryModelEvaluation = evaluate(
    x,
    kept,
    heldPlacements,
  );
  const relaid: boolean[] = new Array<boolean>(n).fill(false);
  for (let i: number = 0; i < transports.length; ++i) {
    const t: ITransport = transports[i]!;
    if (
      !t.laid.effector ||
      !reading.placementFailing.slice(t.from + 1, t.to).some(Boolean)
    )
      continue;
    const again: ITransport = { ...t, laid: t.lay(x, [], t.laid.pace) };
    transports[i] = again;
    x = laidInto(x, again);
    if (t.from + 1 < t.to) relaid.fill(true, t.from + 1, t.to);
  }
  if (relaid.some(Boolean)) reading = evaluate(x, { reading, laid: relaid });
  for (
    let round: number = 0;
    round < DETOURS && reading.worst.value > HUMAN_ARM_TRAJECTORY_TOLERANCE;
    ++round
  ) {
    let moved: boolean = false;

    // The waypoints this round lays again, a transport's inner ones: every
    // other waypoint keeps its coordinates, so the round's reading reads
    // only these (`HumanArmTrajectoryModel.evaluate`'s `kept`).
    const laid: boolean[] = new Array<boolean>(n).fill(false);
    for (let i: number = 0; i < transports.length; ++i) {
      const t: ITransport = transports[i]!;
      if (t.done) continue;
      // One detour per arm still inside; the transport's depth is the
      // deepest of them, the progress the rule below reads.
      const found: IHumanArmTrajectoryDetour[] = t.detour(
        x,
        reading,
        t.laid.ratios,
        t.region,
      );
      if (found.length === 0) {
        transports[i] = { ...t, done: true };
        continue;
      }
      const depth: number = Math.max(
        0,
        ...found.map((d: IHumanArmTrajectoryDetour): number => d.depth),
      );
      const taken: boolean = t.depth === undefined || depth < t.depth;
      const detours: readonly IHumanArmTrajectoryDetour[] = taken
        ? [...t.detours, ...found]
        : t.detours.slice(0, t.detours.length - t.last);
      const again: ITransport = {
        ...t,
        detours,
        laid: t.lay(x, detours, t.laid.pace),
        ...(taken
          ? {
              region:
                t.depth === undefined
                  ? t.region
                  : Math.min(
                      HUMAN_ARM_DETOUR_MAX_REGION,
                      t.region * HUMAN_ARM_DETOUR_REGION_GROWTH,
                    ),
              depth,
              last: found.length,
            }
          : { done: true }),
      };
      transports[i] = again;
      x = laidInto(x, again);
      if (t.from + 1 < t.to) laid.fill(true, t.from + 1, t.to);
      moved = true;
    }
    if (!moved) break;
    reading = evaluate(x, { reading, laid });
  }
  const worst: IHumanArmTrajectoryModelEvaluation["worst"] = reading.worst;
  const played: number[][][] = x;
  let rates: IHumanArmTrajectoryKnotRates | undefined;
  let trajectories: IAdmittedHumanArmTrajectory["trajectories"] | undefined;
  function prepareRates(): IHumanArmTrajectoryKnotRates {
    return (rates ??= prepareBoundedHumanArmKnotRates(context)(played));
  }
  return {
    get trajectories(): IAdmittedHumanArmTrajectory["trajectories"] {
      return (trajectories ??= read.arms.map(
        (
          _: IHumanArmTrajectoryArm,
          a: number,
        ): IAutoMovieMotionHumanArmTrajectory.Trajectory =>
          prepareHumanArmTrajectoryPlayback(
            context.setups,
            context.times,
            played,
            a,
            prepareRates(),
          ),
      ));
    },
    admitted: worst.value <= HUMAN_ARM_TRAJECTORY_TOLERANCE,
    refused: worst.value <= HUMAN_ARM_TRAJECTORY_TOLERANCE ? "" : worst.term,
    read: {
      problem: read,
      ...(mirrored === true ? { mirrored } : {}),
      of,
      context,
      evaluate,
      x,
      get rates(): IHumanArmTrajectoryKnotRates {
        return prepareRates();
      },
      evaluation: reading,
    },
  };
}

/**
 * The inputs shared by every admission of a different hold in one problem.
 */
type IPrepared = Pick<IHumanArmLaidTrajectoryRead, "problem" | "mirrored" | "of" | "context">;

/**
 * A transport of the trajectory, the reach or the return, as it is laid.
 */
interface ITransport {
  /**
   * Its first waypoint.
   */
  from: number;

  /**
   * Its last waypoint.
   */
  to: number;

  /**
   * Lays it.
   */
  lay: ReturnType<typeof prepareHumanArmTrajectoryLay>;

  /**
   * Finds the detours of its deepest waypoints.
   */
  detour: ReturnType<typeof prepareHumanArmTrajectoryDetour>;

  /**
   * The detours laid on it.
   */
  detours: readonly IHumanArmTrajectoryDetour[];

  /**
   * How it is laid.
   */
  laid: IHumanArmTrajectoryLayTransport;

  /**
   * The largest change of any coordinate its next detour may make.
   */
  region: number;

  /**
   * How deep it lay before its last detours; none before the first.
   */
  depth?: number;

  /**
   * How many of its detours its last round laid.
   */
  last: number;

  /**
   * Whether its detours are over.
   */
  done: boolean;
}

/**
 * The trajectory's coordinates with a transport's own waypoints as it lays
 * them.
 */
function laidInto(
  x: readonly (readonly (readonly number[])[])[],
  { from, to, laid: { poses } }: ITransport,
): number[][][] {
  return x.map((arm: readonly (readonly number[])[], a: number): number[][] =>
    arm.map((row: readonly number[], k: number): number[] =>
      poses !== undefined && k > from && k < to
        ? poses[a]![k - from - 1]!
        : [...row],
    ),
  );
}

/**
 * The fastest of a hold's own motion, metres a second: the bounded probes of the
 * arm on its sites, waypoint by waypoint.
 */
function holdPace(
  context: IHumanArmTrajectoryModelContext,
  x: readonly (readonly (readonly number[])[])[],
  first: number,
  last: number,
): IHoldPace {
  let most: number = 0;
  if (first >= last) return { pace: most };
  const held: (IAutoMovieMotionHumanArmGeometry.IPlaced | undefined)[][] = [];
  for (let a: number = 0; a < x.length; ++a) {
    const place: ReturnType<typeof preparePlaceHumanArm> =
      preparePlaceHumanArm(context.setups[a]!);
    const placed: (IAutoMovieMotionHumanArmGeometry.IPlaced | undefined)[] = [];
    held.push(placed);
    for (let k: number = first; k <= last; ++k) {
      const v: readonly number[] | undefined = x[a]![k];
      if (v !== undefined && v.length !== 0)
        placed[k] = place(context.frames[a]![k]!)(v);
    }
    for (let k: number = first + 1; k <= last; ++k) {
      const before: IAutoMovieMotionHumanArmGeometry.IPlaced | undefined =
        placed[k - 1];
      const after: IAutoMovieMotionHumanArmGeometry.IPlaced | undefined =
        placed[k];
      if (before === undefined || after === undefined) continue;
      const travel: ReturnType<typeof prepareReadHumanArmTravelStep> =
        prepareReadHumanArmTravelStep(
          context.frames[a]![k - 1]!,
          context.frames[a]![k]!,
        );
      for (const p of HUMAN_ARM_TRAJECTORY_SPEED)
        most = Math.max(
          most,
          AutoMovieEngineVector3.length(
            travel(before.probes[p]![0], after.probes[p]![0]),
          ) /
            (context.times[k]! - context.times[k - 1]!),
        );
    }
  }
  return { pace: most, placed: held };
}

/** The hold's pace in metres a second and placements for its first check. */
interface IHoldPace {
  pace: number;
  placed?: Parameters<ReturnType<typeof prepareHumanArmTrajectoryEvaluate>>[2];
}

/**
 * The speed a stretch of the trajectory may move at, metres a second, from its
 * law's own pace.
 */
function preparePaced(
  widest: number,
  tempo: number,
): (pace: number) => number {
  const otherwise: number = widest > 0 ? widest : Infinity;
  // Replanning gives this path more seconds, so the law's pace continues
  // to read the original seconds (current seconds / tempo).
  return (pace: number): number =>
    Math.max(
      (pace > 0 ? pace : otherwise) * tempo,
      HUMAN_ARM_TRAJECTORY_MODEL_ENVELOPE,
    );
}

/**
 * The speed bound at a second: the reach's before the hold, the hold's on it and
 * the return's from its end.
 */
function prepareSpeed(
  start: number,
  end: number,
  reach: number,
  hold: number,
  back: number,
): (t: number) => number {
  return (t: number): number => (t < start ? reach : t < end ? hold : back);
}

/**
 * The detours a laid trajectory's transports are laid round at most, each round one
 * per transport at its deepest waypoint: the detour is the pairs'
 * linearisation, so a pair nonlinear past it is met by the next round, and a
 * trajectory still inside a shape after them is the optimiser's seed
 * (provisional).
 */
const DETOURS: number = 10;
