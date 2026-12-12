import type {
  IAutoMovieMotionHumanBodyFitTypes,
  IAutoMovieMotionHumanBodyFitTypesBalance,
  IAutoMovieMotionHumanFitGoals,
  IAutoMovieMotionHumanJacobian,
  IAutoMovieMotionHumanQuadraticProgram,
  IAutoMovieMotionHumanSequentialConvex,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareReadHumanJacobian } from "../arm-trajectory/kinematics/prepareReadHumanJacobian";
import { prepareHumanFitTargetsResidual } from "../fit-targets/prepareHumanFitTargetsResidual";
import { HUMAN_FOOT_BEARING } from "../foot-support/HUMAN_FOOT_BEARING";
import type { IHumanQuadraticInteriorSessionSession } from "../quadratic/IHumanQuadraticInteriorSessionSession";
import { prepareHumanQuadraticInteriorBox } from "../quadratic/prepareHumanQuadraticInteriorBox";
import { prepareHumanQuadraticValue } from "../quadratic/prepareHumanQuadraticValue";
import { prepareHumanSequentialConvexMinimise } from "../sequential-convex/prepareHumanSequentialConvexMinimise";
import { HUMAN_BODY_FIT_BAND } from "./HUMAN_BODY_FIT_BAND";
import { HUMAN_BODY_FIT_MM } from "./HUMAN_BODY_FIT_MM";
import { HUMAN_BODY_FIT_PRICE } from "./HUMAN_BODY_FIT_PRICE";
import { HUMAN_BODY_FIT_REQUIRED_TOLERANCE } from "./HUMAN_BODY_FIT_REQUIRED_TOLERANCE";
import { HUMAN_BODY_FIT_SEQUENTIAL_CONVEX } from "./HUMAN_BODY_FIT_SEQUENTIAL_CONVEX";
import type { IHumanBodyFitMeritEvaluation } from "./IHumanBodyFitMeritEvaluation";
import type { IHumanBodyFitMeritMerit } from "./IHumanBodyFitMeritMerit";
import type { IHumanBodyFitRowsRead } from "./IHumanBodyFitRowsRead";
import type { IHumanBodyFitRowsReading } from "./IHumanBodyFitRowsReading";
import type { IHumanBodyFitRowsStep } from "./IHumanBodyFitRowsStep";
import type { IHumanBodyFitExterior } from "./exterior/IHumanBodyFitExterior";
import type { IHumanFitExteriorPair } from "./exterior/IHumanFitExteriorPair";
import { humanFitExteriorMiss } from "./exterior/humanFitExteriorMiss";
import { prepareHumanFitExteriorRow } from "./exterior/prepareHumanFitExteriorRow";
import { humanFitGoalsBounds } from "./goals/humanFitGoalsBounds";
import { humanFitGoalsDirections } from "./goals/humanFitGoalsDirections";
import { HumanFitPairs } from "./pairs/HumanFitPairs";
import type { IHumanFitPairsPair } from "./pairs/IHumanFitPairsPair";
import { prepareHumanFitPairRow } from "./pairs/prepareHumanFitPairRow";
import type { Fixed } from "./prepare-human-body-fit-fit/Fixed";
import type { IEvaluation } from "./prepare-human-body-fit-fit/IEvaluation";
import { NEAR } from "./prepare-human-body-fit-fit/NEAR";
import {
  exteriorResidual,
} from "./prepare-human-body-fit-fit/exteriorResidual";
import {
  normalizeBalance,
} from "./prepare-human-body-fit-fit/normalizeBalance";
import { prepareHumanBodyFitFloorRows } from "./prepareHumanBodyFitFloorRows";
import { prepareHumanBodyFitMerit } from "./prepareHumanBodyFitMerit";
import { prepareHumanBodyFitRows } from "./prepareHumanBodyFitRows";
import { HUMAN_FIT_VARIABLES_BODY } from "./variables/HUMAN_FIT_VARIABLES_BODY";
import { humanFitVariablesUnit } from "./variables/humanFitVariablesUnit";
import { humanFitVariablesWeight } from "./variables/humanFitVariablesWeight";
import { prepareHumanFitVariablesBounds } from "./variables/prepareHumanFitVariablesBounds";
import { prepareHumanFitVariablesVector } from "./variables/prepareHumanFitVariablesVector";

/**
 * The fit and what it misses by.
 * Parameter fixed: The body, the variables solved and whether its deep folds are
 * kept apart.
 * Returns: The reader, at the rest of the fit, of the fitted posture, its
 * constraint residuals and feasibility, whether the loop converged and how it
 * ended.
 */
export function prepareHumanBodyFitFit(
  fixed: Pick<IAutoMovieMotionHumanBodyFitTypes.IProps, Fixed>,
  exterior?: IHumanBodyFitExterior,
): (
  props: Omit<IAutoMovieMotionHumanBodyFitTypes.IProps, Fixed | "exterior">,
  balancePoints?: (bones: IAutoMovieResolvedBones) => readonly IAutoMovieVector3[],
) => IAutoMovieMotionHumanBodyFitTypes.IResult {
  const { body }: typeof fixed = fixed;
  const variables: readonly IAutoMovieMotionHumanJacobian.IVariable[] =
    fixed.variables ?? HUMAN_FIT_VARIABLES_BODY;
  const pairs: IHumanFitPairsPair[] =
    fixed.self === false ? [] : HumanFitPairs(body);
  const n: number = variables.length;
  const vector: ReturnType<typeof prepareHumanFitVariablesVector> =
    prepareHumanFitVariablesVector(variables);
  const bounds: ReturnType<typeof prepareHumanFitVariablesBounds> =
    prepareHumanFitVariablesBounds(variables);
  const units: number[] = variables.map(
    (v: IAutoMovieMotionHumanJacobian.IVariable): number =>
      humanFitVariablesUnit(v),
  );
  const index: readonly number[] = Array.from(
    { length: n },
    (_: unknown, i: number): number => i,
  );
  const jacobian: ReturnType<typeof prepareReadHumanJacobian> =
    prepareReadHumanJacobian(body, variables);
  const exteriorRow: ReturnType<typeof prepareHumanFitExteriorRow> | undefined =
    exterior === undefined
      ? undefined
      : prepareHumanFitExteriorRow({ units, index }, jacobian.moves, exterior.bones, HUMAN_BODY_FIT_MM);
  const floorRows: ReturnType<typeof prepareHumanBodyFitFloorRows> =
    prepareHumanBodyFitFloorRows({ units, index });
  const pairRows: readonly ReturnType<typeof prepareHumanFitPairRow>[] =
    pairs.map((pair: IHumanFitPairsPair) =>
      prepareHumanFitPairRow(
        { units, index },
        jacobian.moves,
        pair,
        HUMAN_BODY_FIT_BAND,
        HUMAN_BODY_FIT_MM,
      ),
    );

  // The objective's curvature in solved units, the same at every iterate:
  // diagonal, each variable's weight times its unit squared.
  const weights: readonly number[] = variables.map((v): number =>
    humanFitVariablesWeight(v),
  );
  const curvature: Float64Array[] = Array.from(
    { length: n },
    (_: unknown, i: number): Float64Array => {
      const row: Float64Array = new Float64Array(n - i);
      row[0] = weights[i]! * units[i]! ** 2;
      return row;
    },
  );
  function moved(x: Float64Array, s: Float64Array): Float64Array {
    return Float64Array.from(
      x,
      (v: number, i: number): number => v + s[i]! * units[i]!,
    );
  }
  return (
    props: Omit<IAutoMovieMotionHumanBodyFitTypes.IProps, Fixed | "exterior">,
    balancePoints?: (bones: IAutoMovieResolvedBones) => readonly IAutoMovieVector3[],
  ): IAutoMovieMotionHumanBodyFitTypes.IResult => {
    const { posture }: typeof props = props;
    const targets: readonly IAutoMovieMotionHumanBodyFitTypes.ITarget[] =
    props.targets ?? [];
    const angles: readonly IAutoMovieMotionHumanFitGoals.IAngle[] =
    props.angles ?? [];
    const bearing: readonly RegExp[] = props.bearing ?? [];
    const key: Float64Array = vector(posture);

    const balance: IAutoMovieMotionHumanBodyFitTypesBalance | undefined =
    normalizeBalance(props.balance);
  // The merit and the feasibility of an iterate (`HumanBodyFitMerit`).
    const merit: IHumanBodyFitMeritMerit = prepareHumanBodyFitMerit({
      body,
      posture,
      ...(balance === undefined ? {} : { balance }),
      ...(balancePoints === undefined ? {} : { balancePoints }),
      variables,
      targets,
      angles,
      ...(props.centre === undefined ? {} : { centre: props.centre }),
      bearing,
      pairs,
      key,
      price: HUMAN_BODY_FIT_PRICE,
    });

    const stepRows: ReturnType<typeof prepareHumanBodyFitRows> =
    prepareHumanBodyFitRows(
      {
        body,
        units,
        index,
        targets,
        angles,
        ...(props.centre === undefined ? {} : { centre: props.centre }),
      },
      jacobian.moves,
    );

    let evaluate: (x: Float64Array) => IEvaluation = merit.evaluate;
    if (exterior !== undefined) {
      evaluate = (x: Float64Array): IEvaluation => {
        const current: IHumanBodyFitMeritEvaluation = merit.evaluate(x);
        const gaps: IHumanFitExteriorPair[] = exterior.read(current.r.bones);
        let violation: number = current.violation;
        let greatest: number = current.greatest;
        for (const pair of gaps) {
          const miss: number = humanFitExteriorMiss(pair) * HUMAN_BODY_FIT_MM;
          violation += miss;
          greatest = Math.max(greatest, miss);
        }
        return { ...current, exterior: gaps, violation, greatest };
      };
    }

    const problem: IAutoMovieMotionHumanSequentialConvex.IProblem<
    Float64Array,
    IEvaluation
  > = {
    // getClosestFeasiblePoint: each variable brought into its range by the
    // least step its range rows allow from it.
    closest: (x: Float64Array): Float64Array =>
      moved(
        x,
        Float64Array.from(
          bounds(x, Infinity),
          (row: IAutoMovieMotionHumanQuadraticProgram.IRow): number =>
            Math.min(row.u, Math.max(row.l, 0)),
        ),
      ),
    evaluate,
    convexify: (
      x: Float64Array,
      e: IEvaluation,
      coefficient: number,
    ): IAutoMovieMotionHumanSequentialConvex.IModel<Float64Array> => {
      const at: IHumanBodyFitRowsReading = e.r;

      // The interior-point solves of one linearisation share a session: its
      // scales, its scratch, and its last converged point as the start of the
      // next program of the same rows (a smaller box). A new linearisation has
      // other rows and is scaled on its own.
      let session: IHumanQuadraticInteriorSessionSession = {};
      const step: IHumanBodyFitRowsStep = {
        body,
        at,
        motions: jacobian.read(at.written, at.bones).motions,
        units,
        index,
        targets,
        angles,
        ...(props.centre === undefined ? {} : { centre: props.centre }),
        price: coefficient,
        touching: e.touching,
      };
      const near: boolean[] = at.heights.map((h: number, c: number): boolean => {
        const low: number = at.lows[at.of[c]!]!;
        return h < 0 || (low <= NEAR && h <= low + HUMAN_FOOT_BEARING);
      });
      for (const c of e.touching) near[c] = false;
      const rowed: number[] = near.flatMap(
        (floored: boolean, c: number): number[] => (floored ? [c] : []),
      );
      const rows: IAutoMovieMotionHumanQuadraticProgram.IRow[] = [
        ...stepRows(step),
        ...floorRows(step, rowed),
      ].map(
        (
          r: IHumanBodyFitRowsRead,
        ): IAutoMovieMotionHumanQuadraticProgram.IRow => r.row,
      );

      // Misses holds actual negative gaps for this same ordered pair list.
      pairRows.forEach((pairRow, k: number): void => {
        if (-e.misses.pairs[k]! <= NEAR)
          rows.push(pairRow(step, e.gaps[k]!).row);
      });
      if (e.exterior !== undefined && exteriorRow !== undefined)
        for (const pair of e.exterior) rows.push(exteriorRow(step, pair));

      // The objective's slope at the iterate, in solved units.
      const q: Float64Array = Float64Array.from(
        weights,
        (weight: number, i: number): number =>
          weight * units[i]! * (x[i]! - key[i]!),
      );
      const qp: IAutoMovieMotionHumanQuadraticProgram.IProblem = {
        n,
        band: n - 1,
        p: curvature,
        q,
        rows,
      };
      const interior = prepareHumanQuadraticInteriorBox(qp, bounds(x, Infinity));
      const value = prepareHumanQuadraticValue(qp, 0);
      return {
        solve: (
          box: number,
        ): IAutoMovieMotionHumanSequentialConvex.IStep<Float64Array> => {
          // setTrustBoxConstraints: the box intersected with the ranges.
          const ended: ReturnType<typeof interior> = interior(bounds(x, box), session);
          session = ended.session ?? session;
          const solved: Float64Array | undefined = ended.state?.x;
          if (solved === undefined)
            return { trial: x, merit: Infinity, failed: true };

          // The model merit: the pull's quadratic about the iterate and the
          // priced linearised rows at the solution, plus the pull's value at
          // the iterate, the constant the model omits.
          return {
            trial: moved(x, solved),
            merit:
              e.objective + value(solved),
            failed: false,
          };
        },
      };
    },
  };

    const solved: IAutoMovieMotionHumanSequentialConvex.IResult<
    Float64Array,
    IEvaluation
  > = prepareHumanSequentialConvexMinimise(
    problem,
    HUMAN_BODY_FIT_SEQUENTIAL_CONVEX,
  )(vector(props.start ?? posture));
    const r: IHumanBodyFitRowsReading = solved.evaluation.r;
    let exteriorClear: boolean = true;
    let closest: IHumanFitExteriorPair | undefined;
    const exteriorContacts: IAutoMovieMotionHumanBodyFitTypes.IExteriorContactResidual[] =
    (solved.evaluation.exterior ?? []).flatMap(
      (
        pair: IHumanFitExteriorPair,
      ): IAutoMovieMotionHumanBodyFitTypes.IExteriorContactResidual[] => {
        if (pair.held !== true) return [];
        const { normal, pointA, pointB } = pair.contact;
        return [{ ...exteriorResidual(pair), normal, pointA, pointB }];
      },
    );
    if (solved.evaluation.exterior !== undefined)
    for (const pair of solved.evaluation.exterior) {
      const distance: number = pair.contact.distance;

      if (
        distance < 0 ||
        (pair.held === true &&
          distance > HUMAN_BODY_FIT_REQUIRED_TOLERANCE)
      )
        exteriorClear = false;
      if (
        closest === undefined ||
        pair.contact.distance < closest.contact.distance
      )
        closest = pair;
    }
    const feasible: boolean =
    exteriorClear && merit.holds(solved.evaluation.misses);
    return {
    posture: r.written,
    ...(bearing.length === 0 ? {} : {
      bearing: r.parts.map((height: number): number | null =>
        height === Infinity ? null : height * HUMAN_BODY_FIT_MM),
    }),
    ...(closest === undefined ? {} : { exterior: exteriorResidual(closest) }),
    ...(exteriorContacts.length === 0 ? {} : { exteriorContacts }),
    residuals: targets.map(
      (
        t: IAutoMovieMotionHumanBodyFitTypes.ITarget,
        k: number,
      ): IAutoMovieMotionHumanBodyFitTypes.IResidual =>
        prepareHumanFitTargetsResidual(t, k)(r),
    ),
    angles: angles.map(
      (target: IAutoMovieMotionHumanFitGoals.IAngle, k: number): number => {
        const [lo, hi]: readonly [number, number] =
          humanFitGoalsBounds(target);
        return (
          (Math.max(0, lo - r.angles[k]!, r.angles[k]! - hi) * 180) / Math.PI
        );
      },
    ),
    centre:
      props.centre === undefined
        ? 0
        : Math.hypot(
            ...humanFitGoalsDirections(props.centre).map(
              (axis: IAutoMovieVector3): number =>
                (r.centre!.x - props.centre!.point.x) * axis.x +
                (r.centre!.y - props.centre!.point.y) * axis.y +
                (r.centre!.z - props.centre!.point.z) * axis.z,
            ),
          ) * HUMAN_BODY_FIT_MM,
    balance:
      Math.max(
        0,
        ...(r.balance?.inside ?? []).map((d: number): number => -d),
      ) * HUMAN_BODY_FIT_MM,
    feasible,
    converged: solved.status === "converged" && feasible,
    reason: solved.status,
  };
  };
}
