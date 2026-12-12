import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import type { IPrepareHumanAdaptiveKnotsKnots } from "./IPrepareHumanAdaptiveKnotsKnots";
import type { IPrepareHumanAdaptiveKnotsPoint } from "./IPrepareHumanAdaptiveKnotsPoint";
import type { IPrepareHumanAdaptiveKnotsProps } from "./IPrepareHumanAdaptiveKnotsProps";
import type { IPrepareHumanAdaptiveKnotsSeededKnots } from "./IPrepareHumanAdaptiveKnotsSeededKnots";
import { prepareHumanSeededKnotsResult } from "./prepareHumanSeededKnots";

/**
 * Place the knots of an expensive vector function adaptively and join them by
 * the shared knot trajectory: AutoKnots (Vitenti, de Simoni, Penna-Lima and Barroso
 * 2024, "AutoKnots: Adaptive Knot Allocation for Spline Interpolation",
 * arXiv:2412.13423), ported from the paper's description.
 *
 * The knots start as six uniform ones over the interval, or fewer where the
 * clock rounds them together, and any required event times. Each sub-interval
 * starts at status zero. Each sweep tests every sub-interval
 * whose status is below `s_conv = 1` at its midpoint `x̄ = (x_i + x_{i+1}) /
 * 2`: the function is evaluated there and the point becomes a knot, splitting
 * the sub-interval; both halves take the status plus one where both of the
 * paper's criteria hold, and keep it otherwise. The criteria, for each
 * component of the function, are the midpoint's interpolation error, `|f(x̄) −
 * f̂(x̄)| < δ(|f(x̄)| + ε)`, and the integral error, `|Ĩ − Î| < δ(|Ĩ| + ε h)`,
 * where Simpson's 1/3 rule gives `Ĩ = h/6 (f(x_i) + 4 f(x̄) + f(x_{i+1}))` and
 * `Î` is the interpolant's own integral over the sub-interval. Every evaluation
 * is a knot; there is no dense grid. Once every sub-interval has converged, the
 * optional refinement pass resets the status of each sub-interval wider than
 * the widths' mean plus `refine_ns` standard deviations and runs the sweeps
 * again, up to `refine` times (the paper recommends one pass at one standard
 * deviation); no sweep adds knots beyond `max_nodes`, nor halves a
 * sub-interval into halves narrower than the caller's finest width
 * (`IProps.finest`), a bound the paper leaves out. A caller may add its own
 * acceptance condition (`IProps.accept`): a sub-interval then converges only
 * where both hold.
 *
 * The interpolant is the shared knot trajectory (`prepareHumanKnotTrajectory`, the
 * minimum-jerk spline through the knots at their own times, Flash and Hogan
 * 1985), in place of the paper's not-a-knot cubic. Its pieces are quintics, so
 * a sub-interval's integral `Î` is three-point Gauss-Legendre quadrature, exact
 * for them.
 *
 * Two numerical adaptations of the paper: a requirement in the function's own
 * units (a millimetre, a degree) is the criterion `δ(|f| + ε)` in its limit as
 * `δ` tends to zero with `δ ε` held at the requirement (`Tolerance`
 * `absolute`); and the refinement pass resets no sub-interval whose excess over
 * the mean width is within 16 ulps of the interval's length, since widths equal
 * in exact arithmetic differ by rounding alone.
 * Parameter props: The function, its interval, the tolerance and the limits.
 * Returns: The knots and their trajectory.
 */
export function prepareHumanAdaptiveKnots(
  props: IPrepareHumanAdaptiveKnotsProps,
): IPrepareHumanAdaptiveKnotsKnots {
  return prepareHumanAdaptiveKnotsResult(props).value;
}

/** Return the first refused adaptive sample before constructing a trajectory. */
export function prepareHumanAdaptiveKnotsResult(
  props: IPrepareHumanAdaptiveKnotsProps,
): IAutoMovieResult.ISuccess<IPrepareHumanAdaptiveKnotsKnots, IAutoMovieMotionError>;
export function prepareHumanAdaptiveKnotsResult(
  props: Omit<IPrepareHumanAdaptiveKnotsProps, "evaluate"> & {
    evaluate(t: number): readonly number[] | IAutoMovieResult<readonly number[], IAutoMovieMotionError, null>;
  },
): IAutoMovieResult<IPrepareHumanAdaptiveKnotsKnots, IAutoMovieMotionError, null>;
export function prepareHumanAdaptiveKnotsResult(
  props: Omit<IPrepareHumanAdaptiveKnotsProps, "evaluate"> & {
    evaluate(t: number): readonly number[] | IAutoMovieResult<readonly number[], IAutoMovieMotionError, null>;
  },
): IAutoMovieResult<IPrepareHumanAdaptiveKnotsKnots, IAutoMovieMotionError, null> {
  const knots: ReturnType<typeof prepareHumanSeededKnotsResult<undefined>> =
    prepareHumanSeededKnotsResult<undefined>({
      ...props,
      evaluate: (t: number): IPrepareHumanAdaptiveKnotsPoint<undefined> | IAutoMovieResult<IPrepareHumanAdaptiveKnotsPoint<undefined>, IAutoMovieMotionError, null> => {
        const sampled: ReturnType<typeof props.evaluate> = props.evaluate(t);
        if (!("success" in sampled)) return { values: [...sampled], payload: undefined };
        return sampled.success
          ? { ...sampled, value: { values: [...sampled.value], payload: undefined } }
          : sampled;
      },
    });
  if (!knots.success) return knots;
  const { times, values, trajectory }: IPrepareHumanAdaptiveKnotsSeededKnots<undefined> = knots.value;
  return {
    ...knots,
    value: { times, values, trajectory },
  };
}
