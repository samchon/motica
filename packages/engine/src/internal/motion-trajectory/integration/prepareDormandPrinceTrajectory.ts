import type {
  IAutoMovieIntegrateMotionTrajectory,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieTrajectoryIntegrationError,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineQuaternion } from "../../../math/AutoMovieEngineQuaternion";
import { AutoMovieEngineVector3 } from "../../../math/AutoMovieEngineVector3";
import { prepareMotionTrajectoryPartitionEnd } from "../partition/prepareMotionTrajectoryPartitionEnd";
import { prepareMotionTrajectoryPartitionSplit } from "../partition/prepareMotionTrajectoryPartitionSplit";
import { readMotionTrajectoryRotationVectorRate } from "../rotation/readMotionTrajectoryRotationVectorRate";
import { turnMotionTrajectoryQuaternion } from "../rotation/turnMotionTrajectoryQuaternion";
import type { IMotionTrajectoryDenseStep } from "../sampling/IMotionTrajectoryDenseStep";
import { prepareDenseMotionTrajectoryRead } from "../sampling/prepareDenseMotionTrajectoryRead";
import { DORMAND_PRINCE_ATTEMPTS } from "./DORMAND_PRINCE_ATTEMPTS";
import { DORMAND_PRINCE_COUPLING } from "./DORMAND_PRINCE_COUPLING";
import { DORMAND_PRINCE_ERROR_WEIGHTS } from "./DORMAND_PRINCE_ERROR_WEIGHTS";
import { DORMAND_PRINCE_NODES } from "./DORMAND_PRINCE_NODES";
import { DORMAND_PRINCE_STEP_CONTROL } from "./DORMAND_PRINCE_STEP_CONTROL";
import type { IDormandPrinceMesh } from "./IDormandPrinceMesh";
import type { IDormandPrinceStage } from "./IDormandPrinceStage";
import type { IDormandPrinceSum } from "./IDormandPrinceSum";
import type { IMotionTrajectoryDenseBuilder } from "./IMotionTrajectoryDenseBuilder";
import type { IMotionTrajectoryDenseResult } from "./IMotionTrajectoryDenseResult";
import { dormandPrinceErrorRatio } from "./dormandPrinceErrorRatio";
import { formatMotionTrajectoryFailure } from "./formatMotionTrajectoryFailure";
import { prepareDormandPrinceSum } from "./prepareDormandPrinceSum";
import { prepareMotionTrajectoryDense } from "./prepareMotionTrajectoryDense";

/**
 * A trajectory by the Dormand-Prince 5(4) pair under error control: each
 * step's error estimate, the difference of its two orders, is weighed
 * component by component against `absolute + relative × |value|` (the vector
 * state's larger of its two ends, as DOPCOR weighs it; the orientation's
 * rotation vector over the step by its length, this module's extension of the
 * same norm to the Lie algebra) in the root-mean-square norm, a step is
 * accepted when that norm is at most one, and the next step follows DOPCOR's
 * controller (`CONTROL`); a read between knots is the pair's continuous
 * extension of order four, the orientation the step's start turned by its
 * rotation vector's extension. With an explicit vector partition, each
 * same-unit block uses its Euclidean error and endpoint norms; the maximum of
 * those errors and the orientation's original RMS controls admission. Zero
 * error at zero scale is zero; nonzero error there rejects without an
 * absolute floor. An explicit physical rotation defect additionally uses the
 * paired quintic continuous extension and its actual angular derivative. Its
 * normalized error is combined by max with the unchanged RMS criterion.
 * Parameter props: The integrator's props, with a tolerance.
 * Parameter rate: The callback with the wrapper's vector-length and
 * required-angular-rate presence checks; finite numeric components remain a
 * caller premise.
 * Parameter step: The first step tried, seconds, positive.
 * Returns: The trajectory, its knots the accepted steps' ends.
 * When the existing time-resolution guard
 * catches the attempted step, including its roundoff margin, with the last
 * rejected estimates and optional physical probe. Foreign model errors
 * propagate unchanged.
 * When more than `ATTEMPTS` (DOPRI5's default `nmax`) step
 * attempts are needed.
 */
export function prepareDormandPrinceTrajectory(
  props: IAutoMovieIntegrateMotionTrajectory.IProps,
  rate: (
    t: number,
    x: readonly number[],
    q: IAutoMovieQuaternion | null,
  ) => IAutoMovieIntegrateMotionTrajectory.IRate,
  step: number,
): IAutoMovieResult<IAutoMovieIntegrateMotionTrajectory.ITrajectory, IAutoMovieTrajectoryIntegrationError> {
  const { start: t0, end: t1 } = props;
  const { relative, absolute } = props.tolerance!;
  const controlled: number = props.x0.length;
  const blocks: readonly number[] | undefined = props.tolerance!.blocks;
  const oriented: boolean = props.q0 !== undefined;
  let first: number = Math.min(step, t1 - t0);
  let initial: boolean = true;
  const steps: IMotionTrajectoryDenseStep[] = [];
  let t: number = t0;
  let x: number[] = [...props.x0];
  const emptyTerms: number[][] | undefined =
    controlled === 0 ? [] : undefined;
  let q: IAutoMovieQuaternion | null = oriented
    ? AutoMovieEngineQuaternion.normalize(props.q0!)
    : null;
  let k1: IAutoMovieIntegrateMotionTrajectory.IRate = rate(t, x, q);
  let rateQ: IAutoMovieQuaternion | null = q;
  const buildDense: IMotionTrajectoryDenseBuilder =
    prepareMotionTrajectoryDense({
      empty: emptyTerms,
      rate,
      defect: props.rotationDefect,
    });
  const mesh: IDormandPrinceMesh | undefined =
    props.partition === undefined
      ? undefined
      : {
          end: prepareMotionTrajectoryPartitionEnd(props.partition),
          split: prepareMotionTrajectoryPartitionSplit(props.partition),
        };
  let h: number = first;
  let rejected: boolean = false;
  let previous: number = DORMAND_PRINCE_STEP_CONTROL.previous;
  let rejection: IAutoMovieTrajectoryIntegrationError.IRejection | undefined;
  const exponent: number = 0.2 - DORMAND_PRINCE_STEP_CONTROL.beta * 0.75;

  // Each stage's node, coefficients and weighted sum, entry `i` for stage
  // `i + 1`, and the step's weighted error sum.
  const stages: readonly IDormandPrinceStage[] = DORMAND_PRINCE_COUPLING.map(
    (row: readonly number[], i: number): IDormandPrinceStage => ({
      node: DORMAND_PRINCE_NODES[i]!,
      row,
      sum: prepareDormandPrinceSum(row, DORMAND_PRINCE_NODES[i]!),
    }),
  );
  const errorSum: IDormandPrinceSum = prepareDormandPrinceSum(
    DORMAND_PRINCE_ERROR_WEIGHTS,
    0,
  );
  let attempts: number = 0;
  function refuse(
    kind: IAutoMovieTrajectoryIntegrationError["kind"],
    step: number,
    reason: string,
  ): IAutoMovieResult.IFailure<
    IAutoMovieIntegrateMotionTrajectory.ITrajectory,
    IAutoMovieTrajectoryIntegrationError
  > {
    const error: IAutoMovieTrajectoryIntegrationError = {
      domain: "trajectory-integration",
      kind,
      severity: "error",
      path: kind === "step-resolution" ? "$input.h" : "$input.tolerance",
      value: kind === "step-resolution" ? step : attempts,
      expected: kind === "step-resolution"
        ? "An admissible representable interval"
        : "A trajectory whose adaptive steps fit the integration budget",
      reason,
      fix: kind === "step-resolution"
        ? "Use representable time bounds or smooth the rate around the last admitted second."
        : "Split the integration at an admitted knot or smooth the rate over the remaining interval.",
      location: { filmTime: t },
      time: t,
      step,
      attempts,
      ...(rejection === undefined ? {} : { rejection }),
    };
    return {
      success: false,
      value: prepareDenseMotionTrajectoryRead(t0, t, first, steps, { x, q }),
      errors: [error],
    };
  }
  while (t < t1) {
    if (attempts > DORMAND_PRINCE_ATTEMPTS)
      return refuse(
        "attempt-limit",
        h,
        `integrateMotionTrajectory: more than ${DORMAND_PRINCE_ATTEMPTS} adaptive steps are needed to reach ${t1} s from ${t} s`,
      );
    let last: boolean = t + DORMAND_PRINCE_STEP_CONTROL.stretch * h - t1 > 0;
    if (last) h = t1 - t;
    if (mesh !== undefined) {
      const end: number = mesh.end(t, last ? t1 : t + h);
      h = end - t;
      last = end === t1;
    }
    if (initial) {
      first = h;
      initial = false;
    }
    if (0.1 * Math.abs(h) <= Math.abs(t) * Number.EPSILON || t + h <= t)
      return refuse("step-resolution", h, formatMotionTrajectoryFailure(t, rejection));
    ++attempts;
    // Tableau consistency sum(A_i)=C_i preserves a common stage exactly;
    // sum(E)=0 gives the same stable difference form for embedded error.
    const ks: IAutoMovieIntegrateMotionTrajectory.IRate[] = [k1];
    const us: (IAutoMovieVector3 | undefined)[] | undefined = oriented
      ? [k1.w]
      : undefined;

    // The last stage uses the fifth-order weights A[6], so its input is
    // the endpoint itself. A pure RHS leaves that input unchanged.
    let xn: number[] = x;
    let endpointQ: IAutoMovieQuaternion | null = q;
    let r: IAutoMovieVector3 | undefined;
    for (let i: number = 1; i < 7; i++) {
      const { node, row, sum }: IDormandPrinceStage = stages[i]!;
      const xi: number[] =
        controlled === 0
          ? x
          : x.map((v: number, c: number): number => {
              const base: number = ks[0]!.dx[c]!;
              let increment: number = node * base;
              for (let j: number = 1; j < row.length; j++)
                if (row[j] !== 0) increment += row[j]! * (ks[j]!.dx[c]! - base);
              return v + h * increment;
            });
      const vi: IAutoMovieVector3 | undefined = oriented
        ? sum(us!, h)
        : undefined;
      const qi: IAutoMovieQuaternion | null = oriented
        ? turnMotionTrajectoryQuaternion(q, vi)
        : null;
      const ki: IAutoMovieIntegrateMotionTrajectory.IRate = rate(
        t + node * h,
        xi,
        qi,
      );
      if (i === 6) {
        xn = xi;
        endpointQ = qi;
        r = vi;
      }
      ks.push(ki);
      if (oriented) us!.push(readMotionTrajectoryRotationVectorRate(vi, ki.w));
    }

    // Block norms cannot dilute the orientation's existing three-component
    // RMS. Without blocks, preserve the original componentwise arithmetic.
    let squares: number = 0;
    let blockError: number = 0;
    if (blocks === undefined) {
      for (let c: number = 0; c < controlled; c++) {
        const e: number =
          h *
          DORMAND_PRINCE_ERROR_WEIGHTS.reduce(
            (s: number, w: number, j: number): number =>
              s + w * (ks[j]!.dx[c]! - ks[0]!.dx[c]!),
            0,
          );
        squares += dormandPrinceErrorRatio(
          e,
          absolute + relative * Math.max(Math.abs(x[c]!), Math.abs(xn[c]!)),
        );
      }
    } else {
      let c: number = 0;
      for (const width of blocks) {
        let error: number = 0;
        let from: number = 0;
        let to: number = 0;
        for (let i: number = 0; i < width; i++, c++) {
          const e: number =
            h *
            DORMAND_PRINCE_ERROR_WEIGHTS.reduce(
              (s: number, w: number, j: number): number =>
                s + w * (ks[j]!.dx[c]! - ks[0]!.dx[c]!),
              0,
            );
          error = Math.hypot(error, e);
          from = Math.hypot(from, x[c]!);
          to = Math.hypot(to, xn[c]!);
        }
        const scale: number =
          Math.sqrt(width) * absolute + relative * Math.max(from, to);
        blockError = Math.max(blockError, Math.sqrt(dormandPrinceErrorRatio(error, scale)));
      }
    }
    let rotationSquares: number = 0;
    if (oriented) {
      // The embedded weights sum to zero mathematically. Differencing
      // their shared first stage avoids a spurious defect for constant rates.
      const e: IAutoMovieVector3 = errorSum(us!, h)!;
      const scale: number =
        absolute + relative * AutoMovieEngineVector3.length(r!);
      rotationSquares =
        dormandPrinceErrorRatio(e.x, scale) + dormandPrinceErrorRatio(e.y, scale) + dormandPrinceErrorRatio(e.z, scale);
    }
    let norm: number =
      blocks === undefined
        ? Math.sqrt(
            (squares + rotationSquares) / (controlled + (oriented ? 3 : 0)),
          )
        : Math.max(blockError, oriented ? Math.sqrt(rotationSquares / 3) : 0);
    let dense: IMotionTrajectoryDenseStep | undefined;
    const rms: number = norm;
    let physical: number | undefined;
    let kind: IAutoMovieTrajectoryIntegrationError.IRejection["kind"] = "rms";
    let probe: IAutoMovieTrajectoryIntegrationError.IProbe | undefined;
    if (norm <= 1) {
      const built: IMotionTrajectoryDenseResult | null =
        buildDense({
          t,
          h,
          x,
          q,
          end: xn,
          rotation: r,
          stages: ks,
          algebra: us,
        });
      if (built === null) {
        norm = Infinity;
        kind = "numeric-dense";
      } else {
        dense = built.step;
        physical = built.error;
        probe = built.probe;
        kind = "physical";
        norm = Math.max(norm, built.error);
      }
    }
    const stretched: number = norm ** exponent;
    if (norm > 1) {
      rejection = {
        step: h,
        rms,
        physical,
        kind,
        probe,
        start: oriented
          ? {
              q: { x: rateQ!.x, y: rateQ!.y, z: rateQ!.z, w: rateQ!.w },
              w: { x: ks[0]!.w!.x, y: ks[0]!.w!.y, z: ks[0]!.w!.z },
            }
          : undefined,
        end: oriented
          ? {
              q: {
                x: endpointQ!.x,
                y: endpointQ!.y,
                z: endpointQ!.z,
                w: endpointQ!.w,
              },
              w: { x: ks[6]!.w!.x, y: ks[6]!.w!.y, z: ks[6]!.w!.z },
            }
          : undefined,
      };
      const reduced: number =
        h / Math.min(1 / DORMAND_PRINCE_STEP_CONTROL.least, stretched / DORMAND_PRINCE_STEP_CONTROL.safety);
      if (mesh !== undefined && !mesh.split(t, reduced))
        return refuse(
          "step-resolution",
          reduced,
          formatMotionTrajectoryFailure(t, rejection),
        );
      h = reduced;
      rejected = true;
      continue;
    }
    const shrink: number = Math.max(
      1 / DORMAND_PRINCE_STEP_CONTROL.most,
      Math.min(
        1 / DORMAND_PRINCE_STEP_CONTROL.least,
        stretched / previous ** DORMAND_PRINCE_STEP_CONTROL.beta / DORMAND_PRINCE_STEP_CONTROL.safety,
      ),
    );
    const next: number = rejected ? Math.min(h / shrink, h) : h / shrink;
    previous = Math.max(norm, DORMAND_PRINCE_STEP_CONTROL.previous);

    // Accepted: keep the continuous extension and step on from the last stage.
    const k7: IAutoMovieIntegrateMotionTrajectory.IRate = ks[6]!;
    steps.push(dense!);
    t = last ? t1 : t + h;
    x = xn;
    q = oriented ? AutoMovieEngineQuaternion.normalize(endpointQ!) : null;
    k1 = k7;
    rateQ = endpointQ;
    rejected = false;
    rejection = undefined;
    h = next;
  }

  return {
    success: true,
    value: prepareDenseMotionTrajectoryRead(t0, t1, first, steps, { x, q }),
  };
}
