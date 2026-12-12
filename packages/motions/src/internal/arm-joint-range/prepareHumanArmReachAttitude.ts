import {
  AutoMovieEngineMotionKinematics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRomTolerance,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanLimb,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanResolveHumanPosture,
  IAutoMovieMotionHumanSequentialConvex,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { prepareReadHumanLimbFreeAngles } from "../limb-chain-placement/prepareReadHumanLimbFreeAngles";
import { HUMAN_SEQUENTIAL_CONVEX_DEFAULTS } from "../sequential-convex/HUMAN_SEQUENTIAL_CONVEX_DEFAULTS";
import { createHumanSequentialConvexProblem } from "../sequential-convex/createHumanSequentialConvexProblem";
import { prepareHumanSequentialConvexMinimise } from "../sequential-convex/prepareHumanSequentialConvexMinimise";
import type { IHumanArmReachJointsDisplaced } from "./IHumanArmReachJointsDisplaced";
import type { IHumanArmReachJointsFreeAngles } from "./IHumanArmReachJointsFreeAngles";
import type { IHumanArmReachJointsPast } from "./IHumanArmReachJointsPast";
import type { IHumanArmReachJointsRanges } from "./IHumanArmReachJointsRanges";
import type { IHumanArmReachRequest } from "./IHumanArmReachRequest";
import type { IHumanArmReachRequestFixed } from "./IHumanArmReachRequestFixed";
import type { IHumanArmReachResult } from "./IHumanArmReachResult";
import { humanArmReachJointsClampsOf } from "./humanArmReachJointsClampsOf";
import { humanArmReachJointsRangesOf } from "./humanArmReachJointsRangesOf";
import { prepareHumanArmReachJointsAliased } from "./prepareHumanArmReachJointsAliased";
import { prepareHumanArmReachJointsBeyond } from "./prepareHumanArmReachJointsBeyond";
import { prepareHumanArmReachJointsDisplaced } from "./prepareHumanArmReachJointsDisplaced";
import { prepareHumanArmReachJointsTerms } from "./prepareHumanArmReachJointsTerms";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The reachable equivalent of a requested attitude, or a refusal.
 * Parameter fixed: The body, the arm and what a refusal names.
 * Returns: The reader, at what the law asks, of the attitude whose arm keeps
 * every joint nearest the middle of its range. It refuses when a joint at that
 * arm lies past its range by more than the range tolerance
 * (`AutoMovieEngineRomTolerance`).
 */
export function prepareHumanArmReachAttitude(
  fixed: IHumanArmReachRequestFixed,
): (request: IHumanArmReachRequest, filmTime?: number) => IAutoMovieResult<IHumanArmReachResult, IAutoMovieMotionError, null> {
  const { name, side }: IHumanArmReachRequestFixed = fixed;
  const resolve: (request: IHumanArmReachRequest) => IResolved =
    prepareResolve(fixed);
  return (request: IHumanArmReachRequest, filmTime?: number): IAutoMovieResult<IHumanArmReachResult, IAutoMovieMotionError, null> => {
    const found: IResolved = resolve(request);
    if (found.past === null) return { success: true, value: found.result };
    return refuseHumanMotion({
      kind: "reach",
      axis: name,
      value: found.past.degrees,
      feasible: {
        kind: "range",
        minimum: 0,
        maximum: AutoMovieEngineRomTolerance,
        unit: "degrees",
      },
      reason: `the ${side} arm nearest the middle of its joints' ranges with the asked hand attitude turned about its free axis (Tolani, Goswami and Badler 2000, section 3.3) takes the ${found.past.bone}'s ${found.past.axis} ${found.past.degrees.toFixed(1)} degrees past its range (turned ${found.result.turn.toFixed(1)} degrees)`,
      fix: "place the hand where the arm can take the attitude, or free more of the attitude",
    }, filmTime);
  };
}

/**
 * Tolani's section 3.3 choice and its limit check.
 */
function prepareResolve({
  body,
  side,
}: IHumanArmReachRequestFixed): (request: IHumanArmReachRequest) => IResolved {
  const left: boolean = side === "left";
  const limb: AutoMovieHumanLimb = left ? "leftArm" : "rightArm";
  // Each angle is read at its full-turn alias nearest its range, as the rig
  // reads a chart (`nearestAngleAlias`).
  const ranges: IHumanArmReachJointsRanges = humanArmReachJointsRangesOf(body);
  const upper: ReturnType<typeof prepareHumanArmReachJointsAliased> =
    prepareHumanArmReachJointsAliased(ranges.upper);
  const effector: ReturnType<typeof prepareHumanArmReachJointsAliased> =
    prepareHumanArmReachJointsAliased({
      flexion: ranges.hand?.flexion ?? null,
      abduction: ranges.hand?.abduction ?? null,
      twist: ranges.lower?.twist ?? null,
    });
  const terms: ReturnType<typeof prepareHumanArmReachJointsTerms> =
    prepareHumanArmReachJointsTerms(ranges);
  const displaced: ReturnType<typeof prepareHumanArmReachJointsDisplaced> =
    prepareHumanArmReachJointsDisplaced(humanArmReachJointsClampsOf(body));
  const beyond: ReturnType<typeof prepareHumanArmReachJointsBeyond> =
    prepareHumanArmReachJointsBeyond(side);
  const resolve: ReturnType<typeof prepareResolveHumanPosture> =
    prepareResolveHumanPosture(body);
  const readFree: ReturnType<typeof prepareReadHumanLimbFreeAngles> =
    prepareReadHumanLimbFreeAngles(body, limb);
  return (request: IHumanArmReachRequest): IResolved => {
    const axis: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
      request.axis,
    );
    const about: (angle: number) => IAutoMovieQuaternion =
      AutoMovieEngineQuaternion.prepareAxisAngle(axis);
    function turned(turn: number): IAutoMovieQuaternion {
      return AutoMovieEngineQuaternion.normalize(
        AutoMovieEngineQuaternion.multiply(about(turn), request.requested),
      );
    }
    function goal(turn: number): IAutoMovieHumanLimbGoal {
      const rotation: IAutoMovieQuaternion = turned(turn);
      return { point: request.wrist(rotation), rotation, bend: request.bend };
    }

    // The start: the arm's fit of the asked attitude, whose swivel is the
    // feasible one nearest the hint's (sections 3.2.2 and 3.2.4), and its
    // bend branch, which the search keeps.
    const fitted: IAutoMovieMotionHumanResolveHumanPosture.ISeeded =
      resolve({
        ...request.posture,
        limbs: left
          ? { ...request.posture.limbs, leftArm: goal(0) }
          : { ...request.posture.limbs, rightArm: goal(0) },
      });
    const seed: Seed = left ? fitted.seeds.leftArm : fitted.seeds.rightArm;
    if (seed === null || seed === undefined)
      throw new Error(
        `The ${limb} is not a hinged chain to choose a swivel on`,
      );

    // The angles at a swivel and turn, in the fit's frame (a left arm's in
    // its mirror image, so read against the right arm's ranges), on one of
    // the four combinations of the root's and the wrist's two families of
    // solutions (section 3.3).
    const branch: number = seed.branch;
    function angles(
      x: readonly number[],
      family: IFamily,
    ): IHumanArmReachJointsFreeAngles {
      const free: AutoMovieEngineMotionKinematics.IHingedChainFreeFit | null =
        readFree(fitted.pose, goal(x[1]!), x[0]!, branch);
      if (free === null || free.charts.effector === null)
        throw new Error(`The ${limb} has no wrist to turn`);
      return {
        upper: upper(free.charts.upper[family.upper]),
        lower: free.lower,
        effector: effector(free.charts.effector[family.effector]),
      };
    }

    // Table 2's and Table 3's problems (p. 379) in radians, the units
    // trajopt's sco parameters are stated in (its joints are radians), so
    // they apply unchanged: the variables are the swivel and the turn, F
    // (section 3.3) each angle's squared distance from the middle of its
    // range, and, for Table 3, one vector constraint holding every angle
    // within its range: each joint axis's displacement by the rig's own
    // clamp (`clampJointToSkeleton`, coupled limits included), the very
    // limits the solution is checked against.
    const start: readonly number[] = [seed.swivel * RADIAN, 0];
    function minimum(family: IFamily, limited: boolean): ICandidate {
      function objective(x: readonly number[]): number {
        const free: IHumanArmReachJointsFreeAngles = angles(degrees(x), family);
        let sum: number = 0;
        for (const term of terms) {
          const [value, range] = term(free);
          sum += ((value - (range.min + range.max) / 2) * RADIAN) ** 2;
        }
        return sum;
      }
      function within(x: readonly number[]): readonly number[] {
        return displaced(angles(degrees(x), family)).map(
          (d: IHumanArmReachJointsDisplaced): number => d.degrees * RADIAN,
        );
      }
      const solved: Solved = prepareHumanSequentialConvexMinimise(
        createHumanSequentialConvexProblem({
          costs: [{ f: objective, full: true }],
          constraints: limited ? [{ g: within, equality: false }] : [],
          low: [-Infinity, -Infinity],
          high: [Infinity, Infinity],
        }),
        HUMAN_SEQUENTIAL_CONVEX_DEFAULTS,
      )(start);
      const solution: readonly number[] = degrees(solved.x);
      const turn: number = solution[1]!;
      return {
        result: { rotation: turned(turn), turn },
        past: beyond(displaced(angles(solution, family))),
        f: objective(solved.x),
      };
    }

    // Section 3.3: "there are two different families of solutions for
    // theta_1 and theta_5, ... four optimization problems that must be
    // solved, one for each combination of the two families". Table 2 (p.
    // 379), a reachable goal with the limits on: F's unconstrained minimum
    // ("two variables with no constraints"), the least F of the four that
    // meets the limits; Table 3, the goal unsolvable so, only where none
    // does: F under the limits as constraints, again the least of the four
    // that meets them; else the one least past its range, refused.
    const unconstrained: ICandidate[] = FAMILIES.map(
      (family: IFamily): ICandidate => minimum(family, false),
    );
    const free: ICandidate | null = least(unconstrained);
    if (free !== null) return free;
    const limited: ICandidate[] = FAMILIES.map((family: IFamily): ICandidate =>
      minimum(family, true),
    );
    return (
      least(limited) ??
      limited.reduce(
        (a: ICandidate, b: ICandidate): ICandidate =>
          b.past!.degrees < a.past!.degrees ? b : a,
      )
    );
  };
}

/**
 * The problem's variables in degrees.
 */
function degrees(x: readonly number[]): readonly number[] {
  return [x[0]! / RADIAN, x[1]! / RADIAN];
}

/**
 * One combination of the root's and the wrist's families of solutions.
 */
interface IFamily {
  /**
   * The root's chart: 0 the principal, 1 the alternate.
   */
  upper: 0 | 1;

  /**
   * The wrist's chart: 0 the principal, 1 the alternate.
   */
  effector: 0 | 1;
}

/**
 * The four combinations of the two joints' two families (section 3.3).
 */
const FAMILIES: readonly IFamily[] = [
  { upper: 0, effector: 0 },
  { upper: 0, effector: 1 },
  { upper: 1, effector: 0 },
  { upper: 1, effector: 1 },
];

/**
 * One family's solution: the choice, its limit check and its F.
 */
interface ICandidate extends IResolved {
  /**
   * F at the solution, radians squared.
   */
  f: number;
}

/**
 * The candidate of least F that meets the limits; null when none does.
 */
function least(candidates: readonly ICandidate[]): ICandidate | null {
  let found: ICandidate | null = null;
  for (const c of candidates)
    if (c.past === null && (found === null || c.f < found.f)) found = c;
  return found;
}

/**
 * Tolani's choice: the attitude and, where one lies past its range, the joint.
 */
interface IResolved {
  /**
   * The attitude at the minimum.
   */
  result: IHumanArmReachResult;

  /**
   * The joint farthest past its range there; null when every one is within.
   */
  past: IHumanArmReachJointsPast | null;
}

/**
 * A limb's seed as a seeded resolve reports it: absent or null for none.
 */
type Seed =
  IAutoMovieMotionHumanResolveHumanPosture.ISeeded["seeds"][AutoMovieHumanLimb];

/**
 * Radians a degree: the problem is solved in radians (sco's units).
 */
const RADIAN: number = Math.PI / 180;

/**
 * The SQP's answer on the problem's variables.
 */
type Solved = IAutoMovieMotionHumanSequentialConvex.IResult<
  readonly number[],
  IAutoMovieMotionHumanSequentialConvex.IEvaluation
>;
