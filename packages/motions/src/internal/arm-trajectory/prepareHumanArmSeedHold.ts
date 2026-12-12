import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanArmGeometry,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HumanArmContactConfigurations } from "../arm-contact/HumanArmContactConfigurations";
import { prepareEncodeHumanArm } from "../arm-placement/prepareEncodeHumanArm";
import { preparePlaceHumanArm } from "../arm-placement/preparePlaceHumanArm";
import { prepareResolveHumanArmChain } from "../arm-placement/prepareResolveHumanArmChain";
import { HumanArmWristShell } from "../arm-shape/HumanArmWristShell";
import { HUMAN_ARM_TRAJECTORY_TOLERANCE } from "../body-kinematics/HUMAN_ARM_TRAJECTORY_TOLERANCE";
import { HUMAN_ARM_SEED_RESTARTS_RESTARTS } from "./HUMAN_ARM_SEED_RESTARTS_RESTARTS";
import type { IProblem as IHumanArmSeedProblem } from "./clearance/human-arm-seed/IProblem";
import type { IContext as IHumanArmTrajectoryModelContext } from "./human-arm-trajectory-model/IContext";
import type { IEvaluation as IHumanArmTrajectoryModelEvaluation } from "./human-arm-trajectory-model/IEvaluation";
import type { ISite as IHumanArmTrajectoryModelSite } from "./human-arm-trajectory-model/ISite";
import { prepareRanged as humanArmTrajectoryModelPrepareRanged } from "./human-arm-trajectory-model/prepareRanged";
import { AXES as HUMAN_ARM_TRAJECTORY_PAIRS_AXES } from "./human-arm-trajectory-pairs/AXES";
import type { ILocated as IHumanArmTrajectoryPairsLocated } from "./human-arm-trajectory-pairs/ILocated";
import { prepareLocated as humanArmTrajectoryPairsPrepareLocated } from "./human-arm-trajectory-pairs/prepareLocated";
import { preparePad as humanArmTrajectoryPairsPreparePad } from "./human-arm-trajectory-pairs/preparePad";
import { tangents as humanArmTrajectoryPairsTangents } from "./human-arm-trajectory-pairs/tangents";
import { prepareHumanArmSeedContinuation } from "./prepareHumanArmSeedContinuation";
import type { prepareHumanArmSeedInstant } from "./prepareHumanArmSeedInstant";
import { prepareHumanArmSeedRestarts } from "./prepareHumanArmSeedRestarts";
import { prepareHumanArmSeedStarts } from "./prepareHumanArmSeedStarts";
import {
  prepareHumanArmTrajectoryContactCircle,
} from "./prepareHumanArmTrajectoryContactCircle";
import { prepareSolveHumanArmDifferentialStep } from "./prepareSolveHumanArmDifferentialStep";
import { prepareHumanArmTrajectoryEvaluate } from "./solver/prepareHumanArmTrajectoryEvaluate";
import { prepareOptimise } from "./timing/human-arm-optimiser/prepareOptimise";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/**
 * The arms' configuration at one waypoint of the hold with every hand on its
 * site and every arm clear.
 * Parameter problem: The hold's problem.
 * Parameter context: The context prepared on the full knot set.
 * Parameter k: The hold's knot index.
 * Returns: The reader of each arm's admitted coordinates, at the previous hold's
 * coordinates or the caller's preferred seed and the trajectory's proposed
 * coordinates at this knot.
 * When the reach bound or the inverse kinematics
 * refuses.
 */
export function prepareHumanArmSeedHold(
  problem: IHumanArmSeedProblem,
  context: IHumanArmTrajectoryModelContext,
  k: number,
  instant: ReturnType<typeof prepareHumanArmSeedInstant>,
): (
  given?: readonly (readonly number[])[],
  proposed?: readonly (readonly number[])[],
) => IAutoMovieResult<number[][], IAutoMovieMotionError, null> {
  // The waypoint between its neighbours; the last one, where a hold lasts
  // to the end, with itself after it: a still configuration reads neither
  // end's time nor its arm.
  const around: number[] = [k - 1, k, Math.min(k + 1, context.n - 1)];
  // The instant's context, its sites the problem's own or, for a
  // continuation (`HumanArmSeedContinuation`), each arm's moved one.
  function pointAt(
    moved?: (IHumanArmTrajectoryModelSite | undefined)[],
  ): IHumanArmTrajectoryModelContext {
    return instant(around, moved);
  }
  const point: IHumanArmTrajectoryModelContext = pointAt();
  const frame: ReturnType<typeof prepareFrame> = prepareFrame(point);
  const evaluate: ReturnType<typeof prepareHumanArmTrajectoryEvaluate> =
    prepareHumanArmTrajectoryEvaluate(point);
  const following: ReturnType<typeof prepareFollow> = prepareFollow(point);
  const follow: ReturnType<ReturnType<typeof prepareFollow>> = following(false);
  const approach: ReturnType<ReturnType<typeof prepareFollow>> = following(
    true,
  );
  // Each arm's swivel circle here from the hold before, and at the instant
  // alone.
  const continuing: readonly (ContactCircle | undefined)[] = problem.arms.map(
    (
      _: IHumanArmSeedProblem["arms"][number],
      a: number,
    ): ContactCircle | undefined =>
      context.sites[a]![k] === undefined
        ? undefined
        : prepareHumanArmTrajectoryContactCircle(context, a, k, k - 1),
  );
  const components: readonly (ContactCircle | undefined)[] = point.sites.map(
    (
      sites: readonly (IHumanArmTrajectoryModelSite | undefined)[],
      a: number,
    ): ContactCircle | undefined => {
      const site: IHumanArmTrajectoryModelSite | undefined = sites[1];
      return site === undefined || site.on !== undefined
        ? undefined
        : prepareHumanArmTrajectoryContactCircle(point, a, 1);
    },
  );
  const guesses: number[][] | undefined = problem.arms.every(
    (arm: IHumanArmSeedProblem["arms"][number]): boolean =>
      arm.guess !== undefined,
  )
    ? problem.arms.map(
        (arm: IHumanArmSeedProblem["arms"][number], a: number): number[] =>
          prepareEncodeHumanArm(context.setups[a]!)(arm.guess!),
      )
    : undefined;
  const chosen: readonly (IHumanArmTrajectoryModelSite | undefined)[] =
    point.sites.map(
      (
        sites: readonly (IHumanArmTrajectoryModelSite | undefined)[],
      ): IHumanArmTrajectoryModelSite | undefined => sites[1],
    );
  const ownStarts: ReturnType<typeof prepareHumanArmSeedStarts> =
    prepareHumanArmSeedStarts(guesses, context.rest);
  const restart: ReturnType<typeof prepareHumanArmSeedRestarts> =
    prepareHumanArmSeedRestarts(point);
  const continuation: ReturnType<typeof prepareHumanArmSeedContinuation> =
    prepareHumanArmSeedContinuation(
      point,
      pointAt,
      (c: IHumanArmTrajectoryModelContext) => {
        const framed: ReturnType<typeof prepareFrame> = prepareFrame(c);
        const hard: ReturnType<typeof prepareHard> = prepareHard(c, true);
        return (q: readonly (readonly number[])[]) => {
          const at: IInstantAt = hard(framed(q));
          return {
            x: at.x.map((arm: number[][]): number[] => arm[1]!),
            met: meets(at.evaluation),
          };
        };
      },
    );
  // Restarts and the continuation run only where the site can be met at all:
  // a site farther from its shoulder than the arm and the contact reach, past
  // its disc, is refused at once, as no configuration meets it.
  const envelopes: readonly (IReachEnvelope | undefined)[] = point.sites.map(
    (
      sites: readonly (IHumanArmTrajectoryModelSite | undefined)[],
      a: number,
    ): IReachEnvelope | undefined => {
      const site: IHumanArmTrajectoryModelSite | undefined = sites[1];
      return site === undefined || site.on !== undefined
        ? undefined
        : readReachEnvelope(point, a, site);
    },
  );
  const errors: IAutoMovieMotionError[] = [];
  for (const [a, envelope] of envelopes.entries()) {
      if (envelope !== undefined && envelope.beyond > HUMAN_ARM_TRAJECTORY_TOLERANCE)
        errors.push(toHumanMotionError({
          kind: "reach",
          axis: "region",
          value: envelope.required,
          feasible: { kind: "range", minimum: envelope.minimum, maximum: envelope.maximum, unit: "mm" },
          reason: `the ${problem.arms[a]!.side} hand's site misses its arm's reachable region by ${envelope.beyond.toFixed(1)} mm at ${context.times[k]!.toFixed(3)} s`,
          fix: "put the hand on a site its arm reaches",
        }));
  }
  if (errors.length !== 0) return (): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> => ({
    success: false, value: null, errors,
  });
  return (
    given?: readonly (readonly number[])[],
    proposed?: readonly (readonly number[])[],
  ): IAutoMovieResult<number[][], IAutoMovieMotionError, null> => {
    // A carried pose within the site disc can still leave a staircase of pose
    // jumps as the target moves. Predict this knot from its target displacement
    // before testing the carried or authored poses (Wampler 1986).
    const predicted: number[][] | undefined =
      given === undefined ? undefined : follow(given);
    const anchored: IHumanArmTrajectoryModelContext =
      predicted === undefined ? point : { ...point, anchor: predicted };
    const read: ReturnType<typeof prepareHumanArmTrajectoryEvaluate> =
      predicted === undefined
        ? evaluate
        : prepareHumanArmTrajectoryEvaluate(anchored);
    if (given !== undefined) {
      // A locally valid hold can lie on the other side of an obstacle from its
      // predecessor. The analytic swivel follows the preceding branch and reads
      // its approach sweep before considering a different local IK solution.
      const continued: (number[] | undefined)[] = given.map(
        (arm: readonly number[], a: number): number[] | undefined => {
          const circle: ContactCircle | undefined = continuing[a];
          return circle === undefined ? [...arm] : circle(arm)[0];
        },
      );
      if (continued.every((arm): boolean => arm !== undefined)) {
        const joined: number[][] = continued.map((arm): number[] => arm!);
        if (meets(evaluate(frame(joined)))) return { success: true, value: joined };
      }
    }
    // One deterministic attempt from each seed the caller has, in turn: the
    // configuration it hands, the law's goal arm, the rest. MoveIt's KDL
    // inverse kinematics makes its first attempt from the caller's seed
    // (`ik_seed_state`) and, when that attempt fails, attempts again from
    // another seed until its timeout (`KDLKinematicsPlugin::searchPositionIK`,
    // moveit/moveit moveit_kinematics/kdl_kinematics_plugin/src/
    // kdl_kinematics_plugin.cpp, BSD-3-Clause); here the other seeds are the
    // caller's own, so the search stays deterministic. One start alone refused
    // holds another start clears (the karate stance transfer's last hold
    // instant, its hand 13.1 mm off its site from the carried start).
    const own: number[][][] = ownStarts(predicted);
    const starts: number[][][] =
      proposed === undefined
        ? own
        : [
            ...own.slice(0, predicted === undefined ? 0 : 1),
            approach(proposed),
            proposed.map((arm: readonly number[]): number[] => [...arm]),
            ...own.slice(predicted === undefined ? 0 : 1),
          ];
    const hard: ReturnType<typeof prepareHard> = prepareHard(anchored, true);
    // The closest configuration so far, none before the first solve.
    let closest: IInstantAt | undefined;
    for (const q of starts) {
      const tried: IAttempt = attempt(q);
      if (tried.admitted !== undefined) return { success: true, value: tried.admitted };
      closest = nearer(closest, tried.at!);
    }
    // A local solve can be on the wrong side of an obstacle even where it has
    // the contact. Read the distinct clear swivel components before the
    // dispersed starts. Check each joint configuration for cross-arm clearance.
    for (const reference of starts) {
      const branches: number[][][] = reference.map(
        (q: number[], a: number): number[][] => {
          const circle: ContactCircle | undefined = components[a];
          return circle === undefined ? [q] : circle(q);
        },
      );
      for (const q of HumanArmContactConfigurations(branches))
        if (meets(evaluate(frame(q)))) return { success: true, value: q };
    }
    // If the nearest projection pins a contact against an obstacle, use the
    // elastic TrajOpt step to find a different starting contact within the
    // authored region. Only a subsequent equality-constrained solve can admit
    // it (Schulman et al. 2014, set of initializations in section VIII-A).
    const soft: ReturnType<typeof prepareOptimise> =
      prepareOptimise(anchored);
    for (const q of starts) {
      const exact: IInstantAt = hard(soft(frame(q)).x);
      if (meets(exact.evaluation)) return { success: true, value: middles(exact) };
      closest = nearer(closest, exact);
    }
    // Give clearance an independent choice of the contact's exact coordinates
    // inside the authored disc. A failed search of this inscribed region does
    // not rule out the rest of the disc.
    if (chosen.some((site) => (site?.disc ?? 0) > 0)) {
      const exact: IInstantAt = prepareHard(anchored, "region")(closest!.x);
      if (meets(exact.evaluation)) return { success: true, value: middles(exact) };
      closest = nearer(closest, exact);
    }
    // Test contacts at the ends of the disc's tangent diameters when the
    // nearest projection cannot clear. Each alternative fixes its own point
    // exactly. Test the result against the original surface and all sites.
    for (let a: number = 0; a < chosen.length; ++a) {
      const site: IHumanArmTrajectoryModelSite | undefined = chosen[a];
      const normal: IAutoMovieVector3 | undefined = point.normals[a]![1];
      if (site === undefined || site.on !== undefined || site.disc === 0)
        continue;
      for (const axis of normal === undefined
        ? HUMAN_ARM_TRAJECTORY_PAIRS_AXES
        : humanArmTrajectoryPairsTangents(normal))
        for (const distance of [-site.disc, site.disc]) {
          const exact: IInstantAt = prepareHard(
            pointAt(
              chosen.map(
                (
                  other: IHumanArmTrajectoryModelSite | undefined,
                  b: number,
                ): IHumanArmTrajectoryModelSite | undefined =>
                  b !== a
                    ? other
                    : {
                        ...site,
                        point: AutoMovieEngineVector3.add(
                          site.point,
                          AutoMovieEngineVector3.scale(axis, distance),
                        ),
                        disc: 0,
                      },
              ),
            ),
            true,
          )(closest!.x);
          if (meets(exact.evaluation) && meets(evaluate(exact.x)))
            return { success: true, value: middles(exact) };
        }
    }
    // A narrow basin can be reached by continuation from the current branch
    // before widening the search to dispersed configurations.
    const continued: number[][] | undefined = continuation(
      given ?? proposed ?? point.rest,
    );
    if (continued !== undefined) return { success: true, value: continued };
    for (let i: number = 0; i < HUMAN_ARM_SEED_RESTARTS_RESTARTS; ++i) {
      const tried: IAttempt = attempt(restart(i));
      if (tried.admitted !== undefined) return { success: true, value: tried.admitted };
      closest = nearer(closest, tried.at!);
    }
    return refuseHumanMotion({
      kind: "reach",
      axis: closest!.evaluation.worst.axis,
      value: closest!.evaluation.worst.value,
      feasible: null,
      reason: `no configuration of the ${problem.arms.map((arm: IHumanArmSeedProblem["arms"][number]): string => arm.side).join(" and ")} arm keeps the hand on its site and the arm clear at ${context.times[k]!.toFixed(3)} s, from its seed; the closest: ${closest!.evaluation.worst.what}`,
      fix: "put the hand on a site its arm reaches with the body clear",
      ...(closest?.quadratic === undefined ? {} : { quadratic: closest.quadratic }),
    });

    // One start's configuration, as it stands or solved with its contact held.
    function attempt(q: readonly (readonly number[])[]): IAttempt {
      const candidate: number[][][] = frame(q);
      if (meets(read(candidate)))
        return {
          admitted: candidate.map((arm: number[][]): number[] => arm[1]!),
        };
      const at: IInstantAt = hard(candidate);
      return meets(at.evaluation) ? { admitted: middles(at) } : { at };
    }
  };
}

/**
 * Whether a reading meets every term.
 */
function meets({
  worst,
}: Pick<IHumanArmTrajectoryModelEvaluation, "worst">): boolean {
  return worst.value <= HUMAN_ARM_TRAJECTORY_TOLERANCE;
}

/**
 * Each arm's coordinates at a solved instant's own waypoint.
 */
function middles(at: IInstantAt): number[][] {
  return at.x.map((arm: number[][]): number[] => arm[1]!);
}

/**
 * The nearer of two solved instants to meeting every term, the first on a tie.
 */
function nearer(
  closest: IInstantAt | undefined,
  candidate: IInstantAt,
): IInstantAt {
  return closest === undefined ||
    candidate.evaluation.worst.value < closest.evaluation.worst.value
    ? candidate
    : closest;
}

/**
 * A start's outcome: the configuration it admits, or the solve it ended at.
 */
interface IAttempt {
  /**
   * Each arm's admitted coordinates.
   */
  admitted?: number[][];

  /**
   * The solve.
   */
  at?: IInstantAt;
}

/**
 * An arm's swivel circle on its site.
 */
type ContactCircle = ReturnType<typeof prepareHumanArmTrajectoryContactCircle>;

/**
 * A still solve's waypoints about one configuration: the rest, the
 * configuration in its ranges between, and the return.
 */
function prepareFrame(
  c: IHumanArmTrajectoryModelContext,
): (q: readonly (readonly number[])[]) => number[][][] {
  const ranged: readonly ReturnType<
    typeof humanArmTrajectoryModelPrepareRanged
  >[] = c.setups.map(
    (
      _: IAutoMovieMotionHumanArmGeometry.ISetup,
      a: number,
    ): ReturnType<typeof humanArmTrajectoryModelPrepareRanged> =>
      humanArmTrajectoryModelPrepareRanged(c, a),
  );
  return (q: readonly (readonly number[])[]): number[][][] =>
    q.map((v: readonly number[], a: number): number[][] =>
      Array.from({ length: c.n }, (_: unknown, j: number): number[] =>
        j === 0
          ? [...c.rest[a]!]
          : j === c.n - 1
            ? [...c.back[a]!]
            : ranged[a]!(v),
      ),
    );
}

/**
 * A still solve with its contact held exactly, at its projection or at a point
 * selected within the region.
 */
function prepareHard(
  c: IHumanArmTrajectoryModelContext,
  contact: true | "region",
): (scenario: number[][][]) => IInstantAt {
  return prepareOptimise(c, undefined, undefined, contact);
}

/**
 * The measured shoulder offset and necessary anatomical bounds in millimetres.
 */
interface IReachEnvelope {
  required: number;
  minimum: number;
  maximum: number;
  beyond: number;
}

/** Measure the site's directional reach with its whole contact disc. */
function readReachEnvelope(
  point: IHumanArmTrajectoryModelContext,
  a: number,
  site: IHumanArmTrajectoryModelSite,
): IReachEnvelope {
  const setup: IAutoMovieMotionHumanArmGeometry.ISetup = point.setups[a]!;
  const shoulder: IAutoMovieVector3 = prepareResolveHumanArmChain(setup)(
    point.frames[a]![1]!,
  )(point.rest[a]!).shoulder;
  const rest: IAutoMovieMotionHumanArmGeometry.ISetup["rest"] = setup.rest;
  const reach: number =
    AutoMovieEngineVector3.length(rest.lower.translation) +
    AutoMovieEngineVector3.length(rest.hand.translation) +
    AutoMovieEngineVector3.length(site.contact);
  const offset: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    site.point,
    shoulder,
  );
  const normal: IAutoMovieVector3 | undefined = point.normals[a]![1];
  // The sum of link lengths bounds contact displacement on every
  // projection. A surface site only bounds the two tangent components.
  const required: number = AutoMovieEngineVector3.length(
    normal === undefined
      ? offset
      : AutoMovieEngineVector3.subtract(
          offset,
          AutoMovieEngineVector3.scale(
            normal,
            AutoMovieEngineVector3.dot(offset, normal),
          ),
        ),
  );
  const inner: number =
    normal === undefined && AutoMovieEngineVector3.length(site.contact) === 0
      ? HumanArmWristShell(setup)
      : 0;
  return {
    required: required * 1000,
    minimum: Math.max(0, inner - site.disc) * 1000,
    maximum: (reach + site.disc) * 1000,
    beyond: (Math.max(required - reach, inner - required) - site.disc) * 1000,
  };
}

/**
 * The record of `IInstantAt`'s site.
 */
type IInstantAt = Pick<ReturnType<ReturnType<typeof prepareOptimise>>, "x" | "evaluation" | "quadratic">;

/**
 * Predict the next hold pose using the site and the carried pose in this knot's
 * frames. A riding site is read from the other arm in the same pose. Correct a
 * proposed pose towards the nearest region point so a nearly admitted contact
 * moves only by its residual.
 * Parameter c: The context.
 * Returns: The stage of whether to correct a proposed pose towards the nearest
 * region point, whose reader gives each arm's coordinates from the previous
 * pose's.
 */
function prepareFollow(
  c: IHumanArmTrajectoryModelContext,
): (
  nearest: boolean,
) => (previous: readonly (readonly number[])[]) => number[][] {
  const ranged: readonly ReturnType<
    typeof humanArmTrajectoryModelPrepareRanged
  >[] = c.setups.map(
    (
      _: IAutoMovieMotionHumanArmGeometry.ISetup,
      a: number,
    ): ReturnType<typeof humanArmTrajectoryModelPrepareRanged> =>
      humanArmTrajectoryModelPrepareRanged(c, a),
  );
  // Each arm placed in this knot's frame, and each arm's site as the arms
  // placed put it, with what its step is read by.
  const places: readonly ReturnType<
    ReturnType<typeof preparePlaceHumanArm>
  >[] = c.setups.map(
    (
      setup: IAutoMovieMotionHumanArmGeometry.ISetup,
      a: number,
    ): ReturnType<ReturnType<typeof preparePlaceHumanArm>> =>
      preparePlaceHumanArm(setup, false)(c.frames[a]![1]!),
  );
  const arms: readonly (IFollowArm | undefined)[] = c.sites.map(
    (
      sites: readonly (IHumanArmTrajectoryModelSite | undefined)[],
      a: number,
    ): IFollowArm | undefined => {
      const site: IHumanArmTrajectoryModelSite | undefined = sites[1];
      if (site === undefined) return undefined;
      return {
        site,
        locate: humanArmTrajectoryPairsPrepareLocated(c, a)(1, site),
        pad: humanArmTrajectoryPairsPreparePad(site.contact),
        step: prepareSolveHumanArmDifferentialStep(
          c.setups[a]!,
          site.contact,
        )(c.frames[a]![1]!),
      };
    },
  );
  return (
    nearest: boolean,
  ): ((previous: readonly (readonly number[])[]) => number[][]) =>
    (previous: readonly (readonly number[])[]): number[][] => {
      const placed: IAutoMovieMotionHumanArmGeometry.IPlaced[] = previous.map(
        (
          q: readonly number[],
          a: number,
        ): IAutoMovieMotionHumanArmGeometry.IPlaced => places[a]!(q),
      );
      return previous.map((q: readonly number[], a: number): number[] => {
        const arm: IFollowArm | undefined = arms[a];
        if (arm === undefined) return [...q];
        const { site, locate, pad, step }: IFollowArm = arm;
        const located: IHumanArmTrajectoryPairsLocated = locate(
          (b: number): IAutoMovieMotionHumanArmGeometry.IPlaced => placed[b]!,
        );
        const delta: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
          located.point,
          pad(placed[a]!),
        );
        const normal: IAutoMovieVector3 | undefined = located.normal;
        const slide: IAutoMovieVector3 =
          nearest && normal !== undefined
            ? AutoMovieEngineVector3.subtract(
                delta,
                AutoMovieEngineVector3.scale(
                  normal,
                  AutoMovieEngineVector3.dot(delta, normal),
                ),
              )
            : delta;
        const distance: number = AutoMovieEngineVector3.length(slide);
        if (distance === 0 || (nearest && distance <= site.disc)) return [...q];
        const displacement: IAutoMovieVector3 = nearest
          ? AutoMovieEngineVector3.scale(
              slide,
              (distance - site.disc) / distance,
            )
          : slide;
        const moved: number[] = step(q, displacement);
        return ranged[a]!(
          q.map((v: number, d: number): number => v + moved[d]!),
        );
      });
    };
}

/**
 * What following a site reads of one arm: the site, its place on the arms
 * placed, the contact's point on the arm placed and the arm's step toward a
 * displacement.
 */
interface IFollowArm {
  /**
   * The site.
   */
  site: IHumanArmTrajectoryModelSite;

  /**
   * The site as the arms placed put it.
   */
  locate: ReturnType<
    ReturnType<typeof humanArmTrajectoryPairsPrepareLocated>
  >;

  /**
   * The contact's point on the arm placed.
   */
  pad: ReturnType<typeof humanArmTrajectoryPairsPreparePad>;

  /**
   * The arm's coordinates' step toward a displacement of the contact.
   */
  step: ReturnType<
    ReturnType<typeof prepareSolveHumanArmDifferentialStep>
  >;
}
