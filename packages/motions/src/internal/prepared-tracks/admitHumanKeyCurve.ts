import type {
  AutoMovieEngineMotionKeyChannels as Channels,
  IAutoMovieEngineKernelError,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
} from "@automovie/interface";

import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/** Locate an engine key finding in the action that owns the keys. */
export function admitHumanKeyCurve<T>(
  result: IAutoMovieResult<T, IAutoMovieEngineKernelError<Channels.RefusalKind | "channel">, null>,
  context?: Pick<IAutoMovieMotionHumanActionContext, "subject" | "offset">,
): IAutoMovieResult<T, IAutoMovieMotionError, null> {
  function locate(error: IAutoMovieEngineKernelError<Channels.RefusalKind | "channel">): IAutoMovieMotionError {
    return toHumanMotionError({
      kind: "parameter",
      ...(context === undefined ? {} : { performer: context.subject }),
      axis: error.axis,
      value: error.value,
      feasible: error.feasible,
      reason: {
        velocity: "the declared tangent turns the curve back between keys",
        times: "key seconds must be strictly increasing",
        domain: "the numeric domain cannot represent this key curve",
        count: "the entries must align with the key seconds",
        channel: "the read must select an available channel",
      }[error.cause],
      fix: error.fix,
    }, error.location?.filmTime === undefined
      ? context?.offset
      : (context?.offset ?? 0) + error.location.filmTime,
    error.location?.point, error.severity);
  }
  const notices: Pick<IAutoMovieResult<T, IAutoMovieMotionError>, "warnings"> =
    result.warnings === undefined ? {} : { warnings: result.warnings.map(locate) };
  return result.success
    ? { success: true, value: result.value, ...notices }
    : { success: false, value: null, errors: result.errors.map(locate), ...notices };
}
