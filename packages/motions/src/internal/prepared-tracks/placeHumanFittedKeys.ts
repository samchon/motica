import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import { HUMAN_PATH_FINEST } from "../action-preparation/HUMAN_PATH_FINEST";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import type { HumanFittedKeyProbe as IProbe } from "./HumanFittedKeyProbe";
import type { IHumanFittedKeyPlacement } from "./IHumanFittedKeyPlacement";
import type { IHumanFittedKeySample } from "./IHumanFittedKeySample";
import type { IHumanFittedKeys } from "./IHumanFittedKeys";


/*
 * AutoKnots (Vitenti, de Simoni, Penna-Lima and Barroso 2024, §2.2) refines
 * failing intervals against one fit. Quarter-point reads catch misses
 * that disappear at the symmetric midpoint.
 */
/**
 * Place enough keys to keep a path within its evaluator's error bound.
 *
 * Start at the required keys and refine at each interval's worst sample.
 * Fit each key once, when its second is placed, and keep it in place as later
 * keys are inserted around it. Refuse when the deepest remaining miss cannot
 * split at film resolution.
 */
export function placeHumanFittedKeys<K>(
  props: IHumanFittedKeyPlacement<K>,
): IAutoMovieResult<IHumanFittedKeys<K>, IAutoMovieMotionError, IHumanFittedKeys<K> | null> {
  type ProbeValue = number | IHumanFittedKeySample<K>;
  type ProbeRead = ProbeValue | IAutoMovieResult.IFailure<null, IAutoMovieMotionError>;
  interface IInserted {
    index: number;
    sample: IHumanFittedKeySample<K>;
  }
  const initial: readonly K[] = props.type === "checked" ? props.opening ?? [] : [];
  let times: number[] = props.times.slice(0, initial.length);
  let keys: K[] = [...initial];
  const warnings: IAutoMovieMotionError[] = [];
  function fit(time: number): IAutoMovieResult<K, IAutoMovieMotionError, K | null> {
    return props.type === "checked"
      ? props.fitResult(time)
      : { success: true, value: props.fit(time) };
  }
  const opening: ReturnType<typeof place> = place(props.times, []);
  if (!opening.success) return opening;
  ({ times, keys } = opening.value);
  for (;;) {
    const checked: IAutoMovieResult<IProbe<K>, IAutoMovieMotionError, null> = prepareProbe(keys, times);
    if (!checked.success) return checked;
    const error: IProbe<K> = checked.value;
    const next: number[] = [times[0]!];
    const inserted: IInserted[] = [];
    let deepest: number = 1;
    let blocked: number | undefined;
    let blockedSpan: number = 0;
    let firstMiss: number | undefined;
    for (let i: number = 1; i < times.length; ++i) {
      const start: number = times[i - 1]!;
      const end: number = times[i]!;
      const span: number = end - start;
      let worst: number = 1;
      let placed: number | undefined;
      let measured: IHumanFittedKeySample<K> | undefined;
      for (const u of [0.25, 0.5, 0.75]) {
        const t: number = start + span * u;
        const read: ProbeRead = sample(error, t);
        if (typeof read !== "number" && "success" in read)
          return shortened(read.errors, times, keys, Math.min(i, firstMiss ?? i));
        const deviation: number = typeof read === "number" ? read : read.error;
        if (deviation <= worst) continue;
        measured = typeof read === "number" ? undefined : read;
        worst = deviation;
        placed = t;
      }
      if (placed !== undefined) {
        firstMiss ??= i;
        const canSplit: boolean = span >= 2 * HUMAN_PATH_FINEST;
        if (worst > deepest) {
          deepest = worst;
          blocked = canSplit ? undefined : placed;
          blockedSpan = span;
        }
        if (canSplit) {
          const split: number = Math.min(
            Math.max(placed, start + HUMAN_PATH_FINEST),
            end - HUMAN_PATH_FINEST,
          );
          // Promote the fitted observation itself. A clamped split is a
          // different second and needs its own fit.
          if (split === placed && measured !== undefined)
            inserted.push({ index: next.length, sample: measured });
          next.push(split);
        }
      }
      next.push(end);
    }
    if (blocked !== undefined)
      return shortened([toHumanMotionError({
          kind: "parameter",
          axis: "to",
          value: blocked,
          feasible: { kind: "range", minimum: 0, maximum: 1, unit: "" },
          reason: `the path turns too sharply at ${blocked.toFixed(3)} s: its curve misses it by ${deepest.toFixed(2)} of its bound between keys ${blockedSpan.toFixed(3)} s apart`,
          fix: "give the path more time",
        })], times, keys, firstMiss!);
    if (next.length <= times.length)
      return { success: true, value: { times, keys }, ...(warnings.length === 0 ? {} : { warnings }) };
    // Each inserted second lies strictly inside its interval, so the kept
    // seconds appear in `next` in order and keep their keys.
    const refined: ReturnType<typeof place> = place(next, inserted);
    if (!refined.success) return refined;
    ({ times, keys } = refined.value);
  }

  function prepareProbe(fitted: readonly K[], seconds: readonly number[]): IAutoMovieResult<IProbe<K>, IAutoMovieMotionError, null> {
    const result: ReturnType<typeof props.error> = props.error(fitted, seconds);
    if (typeof result === "function") return { success: true, value: result };
    warnings.push(...(result.warnings ?? []));
    return result.success || warnings.length === 0 ? result : { ...result, warnings };
  }

  function sample(error: IProbe<K>, time: number): ProbeRead {
    const observed: ReturnType<IProbe<K>> = error(time);
    if (typeof observed === "number") return observed;
    warnings.push(...(observed.warnings ?? []));
    return observed.success ? observed.value : observed;
  }

  function place(seconds: readonly number[], inserted: readonly IInserted[]): IAutoMovieResult<IHumanFittedKeys<K>, IAutoMovieMotionError, IHumanFittedKeys<K> | null> {
    const placed: K[] = [];
    let promoted: number = 0;
    let kept: number = 0;
    for (const time of seconds) {
      if (time === times[kept]) {
        placed.push(keys[kept++]!);
        continue;
      }
      const fitted: ReturnType<typeof fit> = inserted[promoted]?.index === placed.length
        ? inserted[promoted++]!.sample.fit()
        : fit(time);
      warnings.push(...(fitted.warnings ?? []));
      if (!fitted.success)
        return shortened(fitted.errors, seconds, placed, placed.length);
      placed.push(fitted.value);
    }
    return { success: true, value: { times: [...seconds], keys: placed } };
  }

  function shortened(
    cause: readonly IAutoMovieMotionError[],
    seconds: readonly number[],
    fitted: readonly K[],
    count: number,
  ): ReturnType<typeof place> {
    // Truncating a fitted curve changes the last tangent. Verify that curve
    // independently and retain any refusals alongside the original cause.
    const errors: IAutoMovieMotionError[] = [...cause];
    let value: IHumanFittedKeys<K> | null = null;
    while (count >= 2) {
      const admitted: IHumanFittedKeys<K> = { times: seconds.slice(0, count), keys: fitted.slice(0, count) };
      const checked: IAutoMovieResult<IProbe<K>, IAutoMovieMotionError, null> = prepareProbe(admitted.keys, admitted.times);
      if (!checked.success) {
        errors.push(...checked.errors);
        break;
      }
      const error: IProbe<K> = checked.value;
      let i: number = 1;
      for (; i < count; ++i) {
        const start: number = admitted.times[i - 1]!;
        const width: number = admitted.times[i]! - start;
        if ([0.25, 0.5, 0.75].some((u: number): boolean => {
          const observed: ProbeRead = sample(error, start + width * u);
          if (typeof observed === "number") return observed > 1;
          if (!("success" in observed)) return observed.error > 1;
          errors.push(...observed.errors);
          return true;
        })) break;
      }
      if (i === count) {
        value = admitted;
        break;
      }
      count = i;
    }
    return { success: false, value, errors, ...(warnings.length === 0 ? {} : { warnings }) };
  }
}
