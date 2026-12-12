import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanArmGeometry,
  IAutoMovieMotionHumanQuadraticProgram,
  IAutoMovieMotionHumanSequentialConvex,
} from "@automovie/interface";

import { preparePlaceHumanArm } from "../../../arm-placement/preparePlaceHumanArm";
import { HUMAN_ARM_TRAJECTORY_TOLERANCE } from "../../../body-kinematics/HUMAN_ARM_TRAJECTORY_TOLERANCE";
import { prepareHumanQuadraticValue } from "../../../quadratic/prepareHumanQuadraticValue";
import { HUMAN_SEQUENTIAL_CONVEX_DEFAULTS } from "../../../sequential-convex/HUMAN_SEQUENTIAL_CONVEX_DEFAULTS";
import { prepareHumanSequentialConvexMinimise } from "../../../sequential-convex/prepareHumanSequentialConvexMinimise";
import type { IHumanArmTrajectoryConvexProblem } from "../../clearance/IHumanArmTrajectoryConvexProblem";
import type { IHolds as IHumanArmSeedHolds } from "../../clearance/human-arm-seed/IHolds";
import { prepareHumanArmTrajectoryConvexification } from "../../clearance/prepareHumanArmTrajectoryConvexification";
import type { IContext as IHumanArmTrajectoryModelContext } from "../../human-arm-trajectory-model/IContext";
import type { IEvaluation as IHumanArmTrajectoryModelEvaluation } from "../../human-arm-trajectory-model/IEvaluation";
import { prepareInner as humanArmTrajectoryModelPrepareInner } from "../../human-arm-trajectory-model/prepareInner";
import { prepareHumanArmSiteStepFeasible } from "../../kinematics/prepareHumanArmSiteStepFeasible";
import { prepareHumanArmTrajectoryEvaluate } from "../../solver/prepareHumanArmTrajectoryEvaluate";
import { prepareHumanArmTrajectoryQuadratic } from "../../solver/prepareHumanArmTrajectoryQuadratic";
import { prepareHumanArmTrajectoryRateProjection } from "../../solver/prepareHumanArmTrajectoryRateProjection";
import { prepareHumanArmTrajectorySmooth } from "../../solver/prepareHumanArmTrajectorySmooth";
import type { IHumanArmTrajectoryKnotRates } from "../IHumanArmTrajectoryKnotRates";
import { prepareHumanArmKnotRates } from "../prepareHumanArmKnotRates";
import type { IIterate as IHumanArmOptimiserIterate } from "./IIterate";
import type { IKnots as IHumanArmOptimiserKnots } from "./IKnots";
import type { ILinearisation as IHumanArmOptimiserLinearisation } from "./ILinearisation";
import type { IModel as IHumanArmOptimiserModel } from "./IModel";
import type { IOptimised as IHumanArmOptimiserOptimised } from "./IOptimised";
import type { IRange as IHumanArmOptimiserRange } from "./IRange";
import type { IReading as IHumanArmOptimiserReading } from "./IReading";
import type { IStep as IHumanArmOptimiserStep } from "./IStep";
import type { ITrustBound as IHumanArmOptimiserTrustBound } from "./ITrustBound";
import { TRAJECTORY } from "./TRAJECTORY";
import { prepareClosest as humanArmOptimiserPrepareClosest } from "./prepareClosest";
import { prepareKnots as humanArmOptimiserPrepareKnots } from "./prepareKnots";
import { prepareLimited as humanArmOptimiserPrepareLimited } from "./prepareLimited";
import { prepareRangesOf } from "./prepareRangesOf";
import { prepareStepped as humanArmOptimiserPrepareStepped } from "./prepareStepped";

/*
 * TrajOpt's solve of an arms' waypoints (Schulman et al. 2014, "Motion planning
 * with sequential convex optimization and convex collision checking", IJRR
 * 33:1251) under `HumanArmTrajectoryModel`'s objective and constraints:
 * trajopt's sequential convex loop (`HumanSequentialConvex`, the port of
 * `sco::BasicTrustRegionSQP::optimize`) at the settings trajopt's own
 * trajectory entry gives it (`OptimizeProblem`,
 * `src/trajopt/problem_description.cpp` lines 244-257,
 * github.com/joschu/trajopt at commit 8da5bb00b690647318a12fa4f5dd7e6c8a0f501c,
 * BSD-2-Clause, Copyright (c) 2013, John Schulman). Each convex model
 * (`prepareHumanArmTrajectoryConvexification`) is solved inside the trust box, intersected with
 * the coordinates' hard ranges as `setTrustBoxConstraints` intersects it, by
 * the engine's prepared sparse quadratic solver. A model that
 * method cannot solve ends the solve failed, as trajopt's ends where its convex
 * solver fails.
 */

/**
 * Prepare to optimise from an iterate.
 *
 * @param context The problem's context.
 * @param fine The context at the frame grid's instants over the same span.
 *   When it holds more instants than `context`, the waypoints are knots:
 *   every evaluation and linearisation is the grid's, on the knots'
 *   interpolant, and the steps are the knots' (`prepareReadHumanArmKnots`);
 *   absent, or for a still configuration, the waypoints are read themselves.
 * @param pinned The hold poses whose positions stay fixed.
 * @param fixSite The hold's hard contact equality, at its projection or a
 *   point selected within an inscribed region.
 * @returns The reader of the last iterate at the waypoints, its evaluation
 *   and the merit coefficient it was reached at, from each arm's coordinates
 *   at each waypoint, the first and the last waypoint staying; the merit
 *   coefficient to start at, a solve continued from an earlier one of the
 *   same problem on other waypoints (`penalty` of its result), set as
 *   TrajOpt's caller sets `merit_error_coeff_`, TrajOpt's trajectory setting
 *   when absent; and the knots' velocities and accelerations to start from,
 *   the minimum-jerk spline's through the coordinates when absent
 *   (`prepareHumanArmKnotRates`).
 */
export function prepareOptimise(
  context: IHumanArmTrajectoryModelContext,
  fine?: IHumanArmTrajectoryModelContext,
  pinned?: IHumanArmSeedHolds,
  fixSite: boolean | "region" = false,
): (
  start: readonly (readonly (readonly number[])[])[],
  from?: number,
  rates?: IHumanArmTrajectoryKnotRates,
) => IHumanArmOptimiserOptimised {
  // With a frame grid finer than the waypoints, the waypoints are knots:
  // the model is read and linearised at every grid instant on their
  // interpolant, and each subproblem is carried onto the knots' steps.
  const grid: IHumanArmTrajectoryModelContext | undefined =
    fine !== undefined && !context.still && fine.n > context.n
      ? fine
      : undefined;
  const read: IHumanArmTrajectoryModelContext = grid ?? context;
  const knots: IHumanArmOptimiserKnots | undefined =
    grid === undefined
      ? undefined
      : humanArmOptimiserPrepareKnots(context, grid);

  // The clearance is read at the knots' own instants and over the
  // intervals between them, every motion term on every frame
  // (`HumanArmTrajectoryEvaluate`), trajopt's timesteps and the casts
  // between them.
  const evaluate: ReturnType<typeof prepareHumanArmTrajectoryEvaluate> =
    prepareHumanArmTrajectoryEvaluate(read, knots?.contact);

  // The objective's exact quadratic terms, the same at every iterate.
  const convexify: ReturnType<
    typeof prepareHumanArmTrajectoryConvexification
  > = prepareHumanArmTrajectoryConvexification(
    read,
    prepareHumanArmTrajectorySmooth(read),
    fixSite,
  );
  const inner: ReturnType<typeof humanArmTrajectoryModelPrepareInner> =
    humanArmTrajectoryModelPrepareInner(read);
  const limited: ReturnType<typeof humanArmOptimiserPrepareLimited> = humanArmOptimiserPrepareLimited(
    context,
  );
  const projected: ReturnType<
    typeof prepareHumanArmTrajectoryRateProjection
  > = prepareHumanArmTrajectoryRateProjection(context);
  // A still solve's immovable endpoints are placed in their own frames,
  // each frame's stage prepared once here.
  const places: readonly (readonly (
    | ReturnType<ReturnType<typeof preparePlaceHumanArm>>
    | undefined
  )[])[] = read.still
    ? read.setups.map(
        (
          setup: IAutoMovieMotionHumanArmGeometry.ISetup,
          a: number,
        ): readonly (
          | ReturnType<ReturnType<typeof preparePlaceHumanArm>>
          | undefined
        )[] => {
          const place: ReturnType<typeof preparePlaceHumanArm> =
            preparePlaceHumanArm(setup);
          return read.frames[a]!.map(
            (
              frame: IAutoMovieMotionHumanArmGeometry.IFrame,
              k: number,
            ): ReturnType<ReturnType<typeof preparePlaceHumanArm>> | undefined =>
              inner(k) ? undefined : place(frame),
          );
        },
      )
    : [];
  const closest: ReturnType<typeof humanArmOptimiserPrepareClosest> = humanArmOptimiserPrepareClosest(
    context,
    pinned,
  );
  const rangesOf: ReturnType<typeof prepareRangesOf> = prepareRangesOf(
    context,
    grid !== undefined,
    pinned,
  );
  const stepped: ReturnType<typeof humanArmOptimiserPrepareStepped> = humanArmOptimiserPrepareStepped(
    context,
    grid !== undefined,
    pinned,
  );
  const feasible: ReturnType<typeof prepareHumanArmSiteStepFeasible> =
    prepareHumanArmSiteStepFeasible(HUMAN_ARM_TRAJECTORY_TOLERANCE);
  const startRates: ReturnType<typeof prepareHumanArmKnotRates> =
    prepareHumanArmKnotRates(context.times);
  return (
    start: readonly (readonly (readonly number[])[])[],
    from?: number,
    rates?: IHumanArmTrajectoryKnotRates,
  ): IHumanArmOptimiserOptimised => {
    let quadratic: IAutoMovieMotionError.IQuadraticTermination | undefined;
    // Place a still solve's immovable endpoint coordinates once before the
    // first convex iteration. Each trial then reads those same placements.
    const fixed: Parameters<typeof evaluate>[2] = read.still
      ? start.map((arm: readonly (readonly number[])[], a: number) =>
          arm.map(
            (
              q: readonly number[],
              k: number,
            ): IAutoMovieMotionHumanArmGeometry.IPlaced | undefined =>
              places[a]![k]?.(q),
          ),
        )
      : undefined;

    let linearisation: IHumanArmOptimiserLinearisation | undefined;
    const problem: Parameters<
      typeof prepareHumanSequentialConvexMinimise<IHumanArmOptimiserIterate, IHumanArmOptimiserReading>
    >[0] = {
      closest: (it: IHumanArmOptimiserIterate): IHumanArmOptimiserIterate => ({
        x: it.x,
        ...(it.rates === undefined
          ? {}
          : {
              rates: projected(it.x, limited(it.rates)),
            }),
      }),
      evaluate: (x: IHumanArmOptimiserIterate): IHumanArmOptimiserReading => {
        const coordinates: number[][][] =
          knots === undefined ? x.x : knots.read(x.x, x.rates);
        const evaluation: IHumanArmTrajectoryModelEvaluation = evaluate(
          coordinates,
          undefined,
          fixed,
        );
        return { ...evaluation, greatest: evaluation.worst.value, coordinates };
      },
      convexify: (
        x: IHumanArmOptimiserIterate,
        evaluation: IHumanArmOptimiserReading,
        coefficient: number,
      ): IHumanArmOptimiserModel => {
        // The rows are the iterate's own reading's pairs within trajopt's
        // contact distance of their bounds (`HUMAN_ARM_TRAJECTORY_CHECK`).
        // The merit loop can raise the penalty without accepting a new point.
        // Reuse its sampled coordinates and geometry, as in Ceres's
        // EvaluationCallback (include/ceres/evaluation_callback.h,
        // new_evaluation_point).
        if (linearisation === undefined || linearisation.point !== x) {
          const built: IHumanArmTrajectoryConvexProblem = convexify(
            evaluation.coordinates,
            evaluation,
          );
          linearisation = {
            point: x,
            solve: shell(
              knots === undefined ? built : knots.reduce(built),
              x,
              evaluation,
            ),
          };
        }
        const { solve } = linearisation;
        return {
          state: undefined,
          solve: (box: number): IHumanArmOptimiserStep => solve(box, coefficient),
        };
      },
    };

    // Bind the model and trust rows at the same point as its evaluation.
    function shell(
      model: IHumanArmTrajectoryConvexProblem,
      x: IHumanArmOptimiserIterate,
      evaluation: IHumanArmOptimiserReading,
    ): (box: number, penalty: number) => IHumanArmOptimiserStep {
      const value: ReturnType<typeof prepareHumanQuadraticValue> =
        prepareHumanQuadraticValue(model);
      // The box's rows, one per variable: a smaller box changes only their
      // two ends (`setTrustBoxConstraints`).
      const ranges: IHumanArmOptimiserRange[] = rangesOf(x, model.n);
      const order: readonly number[] | undefined = model.order;
      const boxed: IHumanArmOptimiserRange[] = order === undefined
        ? ranges
        : [];
      if (order !== undefined)
        order.forEach((i: number, original: number): void => {
          boxed[i] = ranges[original]!;
        });
      const siteRows: IAutoMovieMotionHumanQuadraticProgram.IRow[] = fixSite
        ? model.rows.filter(
            (row) => row.weight === undefined && row.l === row.u,
          )
        : [];
      const sparse: ReturnType<typeof prepareHumanArmTrajectoryQuadratic> =
        prepareHumanArmTrajectoryQuadratic(model);
      const trust: IHumanArmOptimiserTrustBound[] = boxed.map(
        (): IHumanArmOptimiserTrustBound => ({ l: 0, u: 0 }),
      );
      return (box: number, penalty: number): IHumanArmOptimiserStep => {
        // lbtrust = fmax(x - box, lb), ubtrust = fmin(x + box, ub), as steps.
        for (let i: number = 0; i < boxed.length; ++i) {
          const { scale, low, high }: IHumanArmOptimiserRange = boxed[i]!;
          const bound: IHumanArmOptimiserTrustBound = trust[i]!;
          bound.l = Math.max(-box * scale, low);
          bound.u = Math.min(box * scale, high);
        }
        const unreachable = siteRows.find((row) => !feasible(row, trust));
        if (unreachable !== undefined) {
          quadratic ??= {
            status: "infeasible",
            errors: [{
              domain: "constraint",
              kind: "range",
              severity: "error",
              path: "$input.rows",
              value: unreachable,
              expected: "An admissible step for the fixed contact",
              reason: "The fixed contact is outside the arm subproblem's permitted step.",
              fix: "Move the contact into reach or permit more movement between the adjacent stations.",
              quadraticStatus: "infeasible",
            }],
          };
          return { trial: x, merit: Infinity, failed: true };
        }
        const solved: ReturnType<typeof sparse> = sparse(trust, penalty);
        if (!solved.success) {
          quadratic ??= { status: solved.errors[0]!.quadraticStatus, errors: solved.errors };
          return { trial: x, merit: Infinity, failed: true };
        }
        quadratic = undefined;

        // The model merit: the convexified costs and the priced linearised
        // constraints at the solution. The model omits the costs' value at
        // the iterate, its constant, which the iterate's exact objective is.
        return {
          trial: stepped(
            x,
            order === undefined
              ? solved.value
              : Float64Array.from(order, (i: number): number => solved.value[i]!),
          ),
          merit: evaluation.objective + value(solved.value, undefined, penalty),
          failed: false,
        };
      };
    }

    const first: number[][][] = closest(start);
    const solved: IAutoMovieMotionHumanSequentialConvex.IResult<
      IHumanArmOptimiserIterate,
      IHumanArmOptimiserReading
    > = prepareHumanSequentialConvexMinimise(problem, {
      ...HUMAN_SEQUENTIAL_CONVEX_DEFAULTS,
      ...TRAJECTORY,
      ...(from === undefined ? {} : { meritErrorCoeff: from }),
    })({
      x: first,
      ...(grid === undefined ? {} : { rates: rates ?? startRates(first) }),
    });
    const { coordinates: _coordinates, ...evaluation } = solved.evaluation;
    return {
      x: solved.x.x,
      ...(solved.x.rates === undefined ? {} : { rates: solved.x.rates }),
      evaluation,
      penalty: solved.coefficient,
      ...(quadratic === undefined ? {} : { quadratic }),
    };
  };
}
