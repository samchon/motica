import type {
  IAutoMovieConstraintError,
  IAutoMovieProductionFrameRate,
  IAutoMovieResolveProductionFrameRate,
  IAutoMovieResult,
} from "@automovie/interface";

import { admitProductionFrameRate } from "./admitProductionFrameRate";

/** Reconcile an authored numeric rate with its exact clock identity. */
export function prepareProductionFrameRate(
  props: IAutoMovieResolveProductionFrameRate.IProps,
  path: string,
): IAutoMovieResult<IAutoMovieProductionFrameRate, IAutoMovieConstraintError, null> {
  const checked: ReturnType<typeof admitProductionFrameRate> =
    admitProductionFrameRate(props.frameRate ?? props.fps, props.frameRate === undefined ? `${path}.fps` : `${path}.frameRate`);
  if (!checked.success) return checked;
  const rate: IAutoMovieProductionFrameRate = checked.value;
  if (props.frameRate !== undefined && props.fps !== rate.numerator / rate.denominator)
    return {
      success: false,
      value: null,
      errors: [{
        domain: "constraint", kind: "range", severity: "error",
        path: `${path}.fps`, value: props.fps,
        expected: `The quotient of ${rate.numerator}/${rate.denominator}`,
        reason: `Production fps ${props.fps} does not equal its exact ${rate.numerator}/${rate.denominator} frame-rate identity.`,
        fix: "Supply the numeric quotient of the declared numerator and denominator.",
      }],
    };
  return checked;
}
