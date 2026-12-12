import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedInput,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IHumanLimbTrackKeys } from "../prepared-tracks/IHumanLimbTrackKeys";
import { prepareHumanLimbTrackResult } from "../prepared-tracks/prepareHumanLimbTrackResult";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/** Prepare the limb keys and name an exact reach failure on the authored input. */
export function fitFootCommand(
  context: IAutoMovieMotionHumanActionContext,
  side: AutoMovieHumanSide,
  command: "bounce" | "slide",
  start: number,
  end: number,
  keys: IHumanLimbTrackKeys["keys"],
  input: IAutoMovieMotionHumanPreparedInput | undefined,
  distance: number | (() => IAutoMovieResult.IFailure<null, IAutoMovieMotionError>),
): IAutoMovieResult<IAutoMovieMotionHumanPreparedLimb, IAutoMovieMotionError, null> {
  const result: ReturnType<typeof prepareHumanLimbTrackResult> = prepareHumanLimbTrackResult({
      body: context.body,
      limb: `${side}Leg`,
      start,
      end,
      command: `AutoMovieMotionHumanFoot.${command}`,
      ...(input === undefined ? {} : { input: input.name }),
      ...(context.work === undefined ? {} : { work: context.work }),
      keys,
  });
  if (result.success) return result;
  return {
    ...result,
    errors: result.errors.flatMap((error: IAutoMovieMotionError): readonly IAutoMovieMotionError[] => {
      if (error.kind !== "reach") return [error];
      if (typeof distance === "function")
        return distance().errors.map((finding: IAutoMovieMotionError): IAutoMovieMotionError => ({ ...finding, source: error }));
      return [toHumanMotionError({
        kind: "reach",
        performer: context.subject,
        axis: "along",
        value: distance,
        reason: error.reason,
        fix: "shorten the slide or move the base with the foot",
        source: error,
      }, error.location?.filmTime ?? context.offset + start, error.location?.point ?? context.entry.feet[side].ankle)];
    }),
  };
}
