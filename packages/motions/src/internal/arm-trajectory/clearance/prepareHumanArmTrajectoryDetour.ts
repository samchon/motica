import {
  AutoMovieEnginePhysics,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanArmGeometry,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanArmShapeNormal } from "../../arm-shape/HumanArmShapes";
import { HUMAN_ARM_TRAJECTORY_SKIN } from "../../body-kinematics/HUMAN_ARM_TRAJECTORY_SKIN";
import {
  HUMAN_ARM_TRAJECTORY_TOLERANCE,
} from "../../body-kinematics/HUMAN_ARM_TRAJECTORY_TOLERANCE";
import type { IContext as IHumanArmTrajectoryModelContext } from "../human-arm-trajectory-model/IContext";
import type { IEvaluation as IHumanArmTrajectoryModelEvaluation } from "../human-arm-trajectory-model/IEvaluation";
import { prepareInner as humanArmTrajectoryModelPrepareInner } from "../human-arm-trajectory-model/prepareInner";
import type { ISwept as IHumanArmTrajectorySweepSwept } from "../human-arm-trajectory-sweep/ISwept";
import { prepareHumanArmSweepEnds } from "../kinematics/prepareHumanArmSweepEnds";
import type {
  IHumanArmTrajectoryJacobiansJacobian,
} from "../solver/IHumanArmTrajectoryJacobiansJacobian";
import { prepareHumanArmCarriedJacobian } from "../solver/prepareHumanArmCarriedJacobian";
import { prepareHumanArmWaypointJacobian } from "../solver/prepareHumanArmWaypointJacobian";
import type { IHumanArmClearRow } from "./IHumanArmClearRow";
import type { IHumanArmTrajectoryDetour } from "./IHumanArmTrajectoryDetour";
import { prepareHumanArmDetourWeight } from "./prepareHumanArmDetourWeight";

/*
 * The detour that lays a transport of an arms' trajectory clear of the body
 * (`prepareAdmittedHumanArmTrajectory`): where the trajectory's reading finds an arm's probe
 * inside a shape past what the admission allows, or a corner of the body inside
 * an arm's collider, the least change of that arm's coordinates that brings
 * every pair of that waypoint to its bound, by the pairs' own linearisation
 * (the convex subproblem's rows, `prepareHumanArmTrajectoryConvexification`: a pair's distance
 * along its normal on the point Jacobian), and the change laid over the
 * transport as a smooth bump of its path's ratio, whole at the waypoint's ratio
 * and nothing at either end, so the transport's ends and its hold stay as they
 * were. A via configuration on a blended path is how a planner lays a path
 * round an obstacle without optimising it (the approach and retreat of a
 * reach); its place and its size here are the reading's own.
 */

/**
 * The detour of a transport's deepest waypoint, none where every pair of
 * every waypoint inside the transport is within what the admission allows.
 * Parameter c: The trajectory's context.
 * Parameter from: The transport's first waypoint.
 * Parameter to: Its last waypoint.
 * Returns: The reader of each arm's detour, at its own deepest waypoint, none
 * for an arm whose every pair and sweep inside the transport lies within what
 * the admission allows, at the trajectory's coordinates, each arm at each
 * waypoint, their reading (`HumanArmTrajectoryModel.evaluate`), the ratio of
 * its path each waypoint of the transport stands at, by waypoint, and the
 * largest change of any coordinate the detour may make, coordinate units.
 */
export function prepareHumanArmTrajectoryDetour(
  c: IHumanArmTrajectoryModelContext,
  from: number,
  to: number,
): (
  x: readonly (readonly number[])[][],
  at: IHumanArmTrajectoryModelEvaluation,
  ratios: readonly number[],
  region: number,
) => IHumanArmTrajectoryDetour[] {
  // Each arm is laid round its own deepest waypoint: two arms of one
  // transport (a choke's two hands) each meet their own shapes, and a
  // detour of one arm alone leaves the other's depth as it was.
  const arms: readonly ReturnType<typeof prepareOfArm>[] = c.setups.map(
    (
      _: IAutoMovieMotionHumanArmGeometry.ISetup,
      arm: number,
    ): ReturnType<typeof prepareOfArm> => prepareOfArm(c, arm, from, to),
  );
  return (
    x: readonly (readonly number[])[][],
    at: IHumanArmTrajectoryModelEvaluation,
    ratios: readonly number[],
    region: number,
  ): IHumanArmTrajectoryDetour[] =>
    arms.flatMap(
      (detour: ReturnType<typeof prepareOfArm>): IHumanArmTrajectoryDetour[] => {
        const found: IHumanArmTrajectoryDetour | undefined = detour(
          x,
          at,
          ratios,
          region,
        );
        return found === undefined ? [] : [found];
      },
    );
}

/**
 * One arm's detour of a transport (`prepareDetour`): its deepest waypoint's
 * change, none where it lies within what the admission allows.
 */
function prepareOfArm(
  c: IHumanArmTrajectoryModelContext,
  a: number,
  from: number,
  to: number,
): (
  x: readonly (readonly number[])[][],
  at: IHumanArmTrajectoryModelEvaluation,
  ratios: readonly number[],
  region: number,
) => IHumanArmTrajectoryDetour | undefined {
  const inner: ReturnType<typeof humanArmTrajectoryModelPrepareInner> =
    humanArmTrajectoryModelPrepareInner(c);
  // The Jacobians of a waypoint of the transport, made for the one waypoint
  // a detour is laid at.
  const jacobianAt: ReturnType<typeof prepareHumanArmWaypointJacobian> =
    prepareHumanArmWaypointJacobian(c, a);
  return (
    x: readonly (readonly number[])[][],
    at: IHumanArmTrajectoryModelEvaluation,
    ratios: readonly number[],
    region: number,
  ): IHumanArmTrajectoryDetour | undefined => {
    // The arm's deepest pair inside the transport past what the admission
    // allows: a waypoint's pair past the skin's slack (`HUMAN_ARM_TRAJECTORY_SKIN`), or an
    // interval's sweep past its bound (a sweep has no slack), read at the
    // interval's inner end. `excess` is how far past the admission it lies.
    let waypoint: number = -1;
    let excess: number = HUMAN_ARM_TRAJECTORY_TOLERANCE;
    let deepest: number = 0;
    let swept: ISweptRow | undefined;
    for (let k: number = from; k < to; ++k) {
      const pairs:
        | IHumanArmTrajectoryModelEvaluation["pairs"][number][number]
        | undefined = at.pairs[a]?.[k];
      if (k > from && pairs !== undefined)
        for (const pair of [...pairs.deepest, ...pairs.embedded])
          if (
            !pair.rested &&
            pair.short - HUMAN_ARM_TRAJECTORY_SKIN > excess
          ) {
            excess = pair.short - HUMAN_ARM_TRAJECTORY_SKIN;
            deepest = pair.short;
            waypoint = k;
            swept = undefined;
          }
      // A sweep of the interval from waypoint `k` spans its own frame step
      // (`from` to `other`), read in the shape's frame at `k`. Center the
      // detour at the step's later end when it lies inside the transport.
      for (const sweep of at.swept[a]?.[k] ?? []) {
        const short: number = 1000 * (sweep.lower - sweep.clear);
        if (short <= excess) continue;
        const later: boolean = sweep.other < to;
        excess = short;
        deepest = short;
        waypoint = later ? sweep.other : sweep.from;
        swept = { sweep, read: k };
      }
    }
    if (waypoint < 0 || !inner(waypoint)) return undefined;

    // Each pair near its bound there, a row: the change of its distance by
    // a change of the arm's coordinates, millimetres per unit, and what the
    // distance must gain to reach its bound less the tolerance.
    const jac: IHumanArmTrajectoryJacobiansJacobian = jacobianAt(waypoint)(
      x,
      at,
    );
    const frame: IAutoMovieMotionHumanArmGeometry.IFrame =
      c.frames[a]![waypoint]!;
    const placed: IAutoMovieMotionHumanArmGeometry.IPlaced =
      at.placed[a]![waypoint]!;
    const pairs: NonNullable<
      IHumanArmTrajectoryModelEvaluation["pairs"][number][number]
    > = at.pairs[a]![waypoint]!;
    const rows: IHumanArmClearRow[] = [];

    // Differentiate clearance at the chord's closest point. Each endpoint
    // contributes in proportion to the detour's weight at its current ratio.
    const ratio: number = ratios[waypoint]!;
    if (swept !== undefined) {
      const { sweep, read } = swept;
      const gradients: readonly [IAutoMovieVector3, IAutoMovieVector3] =
        prepareHumanArmSweepEnds(c.frames[a]![read]!.shapes[sweep.shape]!)(
          sweep,
        );
      const endpoints: readonly [number, number] = [sweep.from, sweep.other];
      const weight: (ratio: number) => number = prepareHumanArmDetourWeight(
        ratio,
      );
      const coef: number[] = new Array<number>(c.free[a]!.length).fill(0);
      for (const [i, endpoint] of endpoints.entries()) {
        if (endpoint <= from || endpoint >= to) continue;
        const share: number = weight(ratios[endpoint]!);
        const gradient: IAutoMovieVector3 = gradients[i]!;
        const endpointJacobian: IHumanArmTrajectoryJacobiansJacobian =
          endpoint === waypoint ? jac : jacobianAt(endpoint)(x, at);
        endpointJacobian.probe(sweep.probe).forEach(
          (column: IAutoMovieVector3, d: number): void => {
            coef[d]! += share * AutoMovieEngineVector3.dot(column, gradient);
          },
        );
      }
      rows.push({
        coef,
        gain: deepest + HUMAN_ARM_TRAJECTORY_TOLERANCE,
      });
    }
    // A declared rest is drawn to its contact, not cleared of it.
    for (const pair of pairs.deepest) {
      if (pair.rested || pair.short < -HUMAN_ARM_TRAJECTORY_TOLERANCE) continue;
      const g: IAutoMovieVector3 = prepareHumanArmShapeNormal(
        frame,
        pair.shape,
      )(placed.probes[pair.probe]![0]);
      rows.push({
        coef: jac
          .probe(pair.probe)
          .map((v: IAutoMovieVector3): number =>
            AutoMovieEngineVector3.dot(v, g),
          ),
        gain: pair.short + HUMAN_ARM_TRAJECTORY_TOLERANCE,
      });
    }
    const carried: ReturnType<typeof prepareHumanArmCarriedJacobian> =
      prepareHumanArmCarriedJacobian(placed, jac);
    for (const pair of pairs.embedded) {
      if (pair.rested || pair.short < -HUMAN_ARM_TRAJECTORY_TOLERANCE) continue;
      const p: IAutoMovieVector3 = pair.point;
      const g: IAutoMovieVector3 =
        AutoMovieEnginePhysics.preparePhysicalShapeNormal(pair.shape.shape)(
          pair.shape.pose,
        )(
          p,
          AutoMovieEngineVector3.normalize(
            AutoMovieEngineVector3.subtract(p, pair.shape.centre),
          ),
        );
      rows.push({
        coef: carried(pair.owner, p).map(
          (v: IAutoMovieVector3): number => -AutoMovieEngineVector3.dot(v, g),
        ),
        gain: pair.short + HUMAN_ARM_TRAJECTORY_TOLERANCE,
      });
    }
    const step: number[] | undefined = least(rows, region);
    if (step === undefined) return undefined;
    const delta: number[][] = x.map(
      (own: readonly (readonly number[])[]): number[] =>
        new Array<number>(own[0]!.length).fill(0),
    );
    c.free[a]!.forEach((d: number, f: number): void => {
      delta[a]![d] = step[f]!;
    });
    return { ratio, delta, depth: excess };
  };
}

/**
 * The record of `ILeastRow`'s site.
 */
type ILeastRow = { coef: number[] };

/**
 * The record of `ILeastYRow`'s site.
 */
type ILeastYRow = { gain: number };

/**
 * The record of `ILeastGramQ`'s site.
 */
type ILeastGramQ = { coef: number[] };

/**
 * The record of `ILeastGramP`'s site.
 */
type ILeastGramP = { coef: number[] };

/**
 * The change meeting the rows that need a gain, by damped least squares
 * (Wampler 1986, IEEE Trans SMC 16:93; Nakamura and Hanafusa 1986, J Dyn Syst
 * Meas Control 108:163): `A' (A A' + lambda^2 I)^-1 gain`, the damping a share
 * of the strongest row's own (`DAMPING`), so a row nearly insensitive to every
 * coordinate cannot ask an unbounded change; and the change held inside a
 * region, where the rows' linearisation is trusted, the next round meeting what
 * is left.
 */
function least(
  rows: readonly IHumanArmClearRow[],
  region: number,
): number[] | undefined {
  const chosen: IHumanArmClearRow[] = rows.filter(
    (row: IHumanArmClearRow): boolean => row.gain > 0,
  );
  if (chosen.length === 0) return undefined;
  const size: number = chosen[0]!.coef.length;
  const gram: number[][] = chosen.map((p: ILeastGramP): number[] =>
    chosen.map((q: ILeastGramQ): number =>
      p.coef.reduce(
        (s: number, v: number, d: number): number => s + v * q.coef[d]!,
        0,
      ),
    ),
  );
  const strongest: number = Math.max(
    ...gram.map((row: number[], i: number): number => row[i]!),
  );
  if (strongest <= 0) return undefined;
  gram.forEach((row: number[], i: number): void => {
    row[i]! += DAMPING * strongest;
  });
  const y: number[] | undefined = solve(
    gram,
    chosen.map((row: ILeastYRow): number => row.gain),
  );
  if (y === undefined) return undefined;
  const step: number[] = new Array<number>(size).fill(0);
  chosen.forEach((row: ILeastRow, r: number): void => {
    row.coef.forEach((v: number, d: number): void => {
      step[d]! += v * y[r]!;
    });
  });
  const largest: number = Math.max(...step.map(Math.abs));
  if (!Number.isFinite(largest) || largest === 0) return undefined;
  return largest > region
    ? step.map((v: number): number => (v * region) / largest)
    : step;
}

/**
 * The damping of the detour's least squares, a share of the strongest row's
 * squared norm (provisional: a row a tenth as sensitive as the strongest is met
 * about halfway).
 */
const DAMPING: number = 0.01;

/**
 * A small dense system by Gaussian elimination with partial pivoting; none when
 * singular.
 */
function solve(a: number[][], b: number[]): number[] | undefined {
  const n: number = b.length;
  const m: number[][] = a.map((row: number[], i: number): number[] => [
    ...row,
    b[i]!,
  ]);
  for (let col: number = 0; col < n; ++col) {
    let pivot: number = col;
    for (let r: number = col + 1; r < n; ++r)
      if (Math.abs(m[r]![col]!) > Math.abs(m[pivot]![col]!)) pivot = r;
    if (Math.abs(m[pivot]![col]!) <= 0) return undefined;
    [m[col], m[pivot]] = [m[pivot]!, m[col]!];
    for (let r: number = col + 1; r < n; ++r) {
      const f: number = m[r]![col]! / m[col]![col]!;
      for (let k: number = col; k <= n; ++k) m[r]![k]! -= f * m[col]![k]!;
    }
  }
  const out: number[] = new Array<number>(n).fill(0);
  for (let r: number = n - 1; r >= 0; --r) {
    let s: number = m[r]![n]!;
    for (let k: number = r + 1; k < n; ++k) s -= m[r]![k]! * out[k]!;
    out[r] = s / m[r]![r]!;
  }
  return out;
}

/**
 * The deepest sweep of a transport and where its row is made.
 */
interface ISweptRow {
  /**
   * The sweep.
   */
  sweep: IHumanArmTrajectorySweepSwept;

  /**
   * The waypoint whose interval it was read over, its shape's frame.
   */
  read: number;
}
