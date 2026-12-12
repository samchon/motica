import type {
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieSolveAirborneTakeoff,
  IAutoMovieTrajectoryIntegrationError,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineQuaternion } from "../../math/AutoMovieEngineQuaternion";
import { AutoMovieEngineVector3 } from "../../math/AutoMovieEngineVector3";
import { AutoMovieEngineMotionAirborneTakeoff } from "../../motion/AutoMovieEngineMotionAirborneTakeoff";
import { AirborneTakeoffLinear } from "../airborne-motion/AirborneTakeoffLinear";
import { solve as airborneTakeoffLinearSolve } from "../airborne-motion/airborne-takeoff-linear/solve";
import type { IOperation as IAirborneTakeoffTrialOperation } from "../airborne-motion/airborne-takeoff-trial/IOperation";
import type { IPoint as IAirborneTakeoffTrialPoint } from "../airborne-motion/airborne-takeoff-trial/IPoint";
import { prepareAirborneTakeoffTrial } from "../airborne-motion/airborne-takeoff-trial/prepareAirborneTakeoffTrial";

/**
 * The take-off angular momentum that turns a body in flight through the
 * requested somersault and twist and lands it with no tilt (#3426), for a given
 * shape history and flight.
 */
export function airborneTakeoffPrepareSolve(
  props: IAutoMovieSolveAirborneTakeoff.IProps,
): IAutoMovieResult<
  AutoMovieEngineMotionAirborneTakeoff.ISolution,
  IAutoMovieTrajectoryIntegrationError,
  AutoMovieEngineMotionAirborneTakeoff.IIntegratingFlight
> {
  const flight: number = props.end - props.start;
  if (flight <= 0)
    throw new Error(`The take-off needs a positive flight, got ${flight}`);
  const tolerance: number =
    props.tolerance ?? AutoMovieEngineMotionAirborneTakeoff.TOLERANCE;

  // The continuation halves a missed stage down to the share the tolerance
  // resolves, tolerance / |request|; a tolerance that is not positive leaves
  // no such share to stop at.
  if (tolerance <= 0)
    throw new Error(
      `The take-off needs a positive tolerance, got ${tolerance}`,
    );

  const axes: IAutoMovieQuaternion =
    props.frame ?? AutoMovieEngineQuaternion.identity();
  const frame: IAutoMovieQuaternion = AutoMovieEngineQuaternion.normalize(
    AutoMovieEngineQuaternion.multiply(props.q0, axes),
  );

  /**
   * The actual physical point, optionally promoted to integrated sensitivities.
   */
  type IPoint = IAirborneTakeoffTrialPoint;
  const operation: IAirborneTakeoffTrialOperation =
    prepareAirborneTakeoffTrial(props, axes, frame);
  function norm(r: readonly number[]): number {
    return Math.hypot(...r);
  }

  /**
   * Euclidean projection onto the admitted momentum ball, used only for search
   * points.
   */
  const maximum: number = props.maximum ?? Number.POSITIVE_INFINITY;
  function projected(values: readonly number[]): number[] {
    const magnitude: number = norm(values);
    const scale: number = magnitude > maximum ? maximum / magnitude : 1;
    return values.map((v: number): number => scale * v);
  }

  // Newton from a start toward one request, backtracking by halves.
  function newton(
    start: readonly number[],
    target: readonly number[],
    known?: IPoint,
  ): ReturnType<IAirborneTakeoffTrialOperation["evaluate"]> {
    let local: number[] = projected(start);
    const initial = operation.evaluate(local, target, true, known);
    if (!initial.success) return initial;
    let evaluated: IPoint = initial.value;
    let error: number = norm(evaluated.r);
    let rejected: IPoint | undefined;
    for (
      let k: number = 0;
      k < AutoMovieEngineMotionAirborneTakeoff.ITERATIONS &&
      error > tolerance;
      k++
    ) {
      const delta: number[] | null = airborneTakeoffLinearSolve(
        evaluated.jacobian!,
        evaluated.r,
      );
      if (delta === null) break;

      // Backtrack: halve the step until it lowers the residual.
      let scale: number = 1;
      let next: number[] = local;
      let after: IPoint = evaluated;
      for (
        let h: number = 0;
        h <= AutoMovieEngineMotionAirborneTakeoff.HALVINGS;
        h++
      ) {
        const trial: number[] = projected(
          local.map((v: number, i: number): number => v - scale * delta[i]!),
        );
        // One integration a trial, with its sensitivity: an accepted trial is
        // the next Newton point and needs its Jacobian, and a full step is
        // the usual outcome, so a trial is not integrated twice.
        const trialResult = operation.evaluate(
          trial,
          target,
          true,
          evaluated,
          rejected,
        );
        if (!trialResult.success) return trialResult;
        const tr: IPoint = trialResult.value;
        const trialError: number = norm(tr.r);
        if (trialError < error) {
          next = trial;
          after = tr;
          error = trialError;
          break;
        }
        rejected = tr;
        scale /= 2;
      }
      if (next === local) break;
      local = next;
      evaluated = after;
    }
    return { success: true, value: evaluated };
  }

  try {
    const { turning, lagging } = AirborneTakeoffLinear(
      props,
      AutoMovieEngineQuaternion.inverse(axes),
      props.integration === undefined ? undefined : tolerance,
    );

    // Continue the whole request, since even a plain somersault can couple to tilt.
    const somersault: number = 2 * Math.PI * props.somersault;
    const twist: number = 2 * Math.PI * props.twist;
    function linearized(ratio: number): number[] {
      const start: number[] | null = airborneTakeoffLinearSolve(turning, [
        somersault * ratio + lagging[0]!,
        twist * ratio + lagging[1]!,
        lagging[2]!,
      ]);
      if (start === null)
        throw new Error(
          "The take-off's shape history gives a singular inertia over the flight",
        );
      return start;
    }
    function request(ratio: number): number[] {
      return [somersault * ratio, 0, twist * ratio];
    }
    const smallest: number =
      tolerance / Math.max(tolerance, norm(request(1)));
    let reached: number = 0;
    let accepted: IPoint | null = null;
    let stage: number = 1;
    const initial = newton(linearized(stage), request(stage));
    if (!initial.success) return initial;
    let solved: IPoint = initial.value;
    for (;;) {
      if (norm(solved.r) <= tolerance) {
        accepted = solved;
        reached += stage;
        const left: number = 1 - reached;
        if (Math.abs(left) <= 0) break;
        stage =
          Math.sign(left) * Math.min(Math.abs(left), 2 * Math.abs(stage));
      } else {
        stage /= 2;

        // Below the share the tolerance resolves, or below the resolution of
        // the share already reached (reached + stage === reached), a stage
        // moves no request. The second test bounds the halvings by binary64's
        // precision and exponent range (at most 1075 from a whole stage, when
        // it underflows to zero) where a tiny tolerance underflows `smallest`
        // itself to zero.
        if (Math.abs(stage) < smallest || reached + stage === reached) {
          solved = accepted ?? solved;
          break;
        }
      }
      const next = newton(
        accepted === null ? linearized(reached + stage) : accepted.local,
        request(reached + stage),
        accepted ?? solved,
      );
      if (!next.success) return next;
      solved = next.value;
    }
    // The solution's flight judged once under the momentum budget: the
    // flight that is played back and whose residual is reported.
    const { local } = solved;
    // Without a momentum budget the search's own control is the judged one,
    // so its solution is the judged flight and is not integrated again.
    let judged: IPoint;
    if (props.momentumTolerance === undefined)
      judged = operation.retarget(solved, request(1));
    else {
      const evaluation = operation.evaluate(local, request(1), true, undefined, undefined, true);
      if (!evaluation.success) return evaluation;
      judged = evaluation.value;
    }
    const { r } = judged;
    const momentum: IAutoMovieVector3 =
      AutoMovieEngineQuaternion.rotateVector(frame, {
        x: local[0]!,
        y: local[1]!,
        z: local[2]!,
      });
    const magnitude: number = AutoMovieEngineVector3.length(momentum);
    const residualMet: boolean = norm(r) <= tolerance;
    const momentumMet: boolean = magnitude <= maximum;
    const missed: AutoMovieEngineMotionAirborneTakeoff.MissedBound | null = residualMet
      ? momentumMet
        ? null
        : "momentum"
      : momentumMet
        ? "residual"
        : "residual-and-momentum";
    const value: AutoMovieEngineMotionAirborneTakeoff.ISolution = {
      momentum,
      residual: {
        somersault: r[0]! / (2 * Math.PI),
        tilt: r[1]! / (2 * Math.PI),
        twist: r[2]! / (2 * Math.PI),
      },
      met: missed === null,
      missed,
      flight: judged.flight,
    };
    return { success: true, value };
  } finally {
    operation.clear();
  }
}
