import type {
  IAutoMovieCompilePracticalLightMotion,
  IAutoMovieConstraintError,
  IAutoMovieResult,
} from "@automovie/interface";

/**
 * Admit a practical light's binding and order the seconds its emitter is baked
 * at: zero, the duration, the requested sample times and the `on` bounds,
 * each once, ascending.
 *
 * @param input The binding without its prop and object clips.
 * @param moving Whether any object clip moves the prop.
 * @returns The ascending unique bake seconds.
 * @throws {Error} When the duration is not positive, the intensity is
 *   negative, `on` leaves `[0, duration]` or is empty, a moving prop has no
 *   sample times, or a second leaves `[0, duration]`, checked in that order.
 */
export function preparePracticalLightTimes(
  input: Omit<IAutoMovieCompilePracticalLightMotion, "prop" | "objectMotions">,
  moving: boolean,
): number[] {
  const prepared = preparePracticalLightTimesOutcome(input, moving);
  if (!prepared.success) throw new Error(prepared.errors[0]!.reason);
  return prepared.value;
}

/** Return the first unusable timing value at the exact authored field. */
export function preparePracticalLightTimesOutcome(
  input: Omit<IAutoMovieCompilePracticalLightMotion, "prop" | "objectMotions">,
  moving: boolean,
): IAutoMovieResult<number[], IAutoMovieConstraintError, null> {
  const { duration, light, on }: typeof input = input;
  if (duration <= 0)
    return refused("$input.duration", duration, "practical light duration must be positive");
  if (light.intensity < 0)
    return refused("$input.light.intensity", light.intensity, "practical light intensity must be nonnegative");
  if (
    on !== undefined &&
    (0 > on.start || on.start >= on.end || on.end > duration)
  )
    return refused(
      "$input.on",
      on,
      "practical light interval must satisfy 0 <= start < end <= duration",
    );
  if (moving && !input.sampleTimes?.length)
    return refused(
      "$input.sampleTimes",
      input.sampleTimes,
      "practical light sample times are required for a moving prop",
      "coverage",
    );

  const invalid = input.sampleTimes?.findIndex((time) => 0 > time || time > duration) ?? -1;
  if (invalid >= 0)
    return refused(
      `$input.sampleTimes[${invalid}]`,
      input.sampleTimes![invalid],
      "practical light sample times must lie in [0, duration]",
    );
  const times: number[] = [
    ...new Set([
      0,
      duration,
      ...(input.sampleTimes ?? []),
      ...(on === undefined ? [] : [on.start, on.end]),
    ]),
  ];
  return { success: true, value: times.sort((a, b) => a - b) };
}

function refused(
  path: string,
  value: unknown,
  reason: string,
  kind: IAutoMovieConstraintError["kind"] = "range",
): IAutoMovieResult.IFailure<null, IAutoMovieConstraintError> {
  return {
    success: false,
    value: null,
    errors: [{
      domain: "constraint",
      kind,
      severity: "error",
      path,
      value,
      expected: reason,
      reason,
      fix: `Set ${path} to an admitted value`,
    }],
  };
}
