import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPhases,
  IAutoMovieResult,
} from "@automovie/interface";

import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import type { IRepeatedHumanPhase } from "./IRepeatedHumanPhase";
import { prepareAuthoredHumanPhaseSequenceResult } from "./prepareAuthoredHumanPhaseSequenceResult";

/**
 * Prepare numbered events and advancing keys for repeated legs.
 *
 * Event ranges follow Godot `Animation::track_get_key_indices_in_range`
 * at `7c97c297`, `scene/resources/animation.cpp`.
 */
export function repeatHumanPhases<Value>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanPhases.IRepeatedSpec<Value>,
): IAutoMovieResult<IAutoMovieMotionHumanPhases.IRepeated<Value>, IAutoMovieMotionError, null> {
  const count: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(
    "count",
    props.count,
    { kind: "range", minimum: 1, maximum: null, unit: "", whole: true },
  );
  if (!count.success) return humanValidationFailure(context, count.errors);
  const hold: ReturnType<typeof admitHumanNumericRange> | undefined = props.hold === undefined
    ? undefined
    : admitHumanNumericRange("hold", props.hold, {
        kind: "range", minimum: 0, maximum: null, unit: "s",
      });
  if (hold !== undefined && !hold.success)
    return humanValidationFailure(context, hold.errors);
  const cycle: readonly IRepeatedHumanPhase<Value>[] = Array.from(
    { length: count.value },
    (_, index: number): IRepeatedHumanPhase<Value>[] => props.steps.map(
      (step: IAutoMovieMotionHumanPhases.IRepeatedStep<Value>): IRepeatedHumanPhase<Value> => ({
        ...step,
        leave: `${step.leave}${index + 1}`,
        arrive: `${step.arrive}${index + 1}`,
        hold: (step.seconds === 0 ? hold?.value : undefined) ?? step.hold ?? 0,
      }),
    ),
  ).flat();
  // A phase form of the end settles after the return, so a stepped return
  // ends bearing on both feet; a bare name closes right after it.
  const end: IAutoMovieMotionHumanPhases.IPhase<string> =
    typeof props.end === "string" ? { name: props.end, length: 0 } : props.end;
  const timed: ReturnType<typeof prepareAuthoredHumanPhaseSequenceResult<string>> =
    prepareAuthoredHumanPhaseSequenceResult(context, {
      ...(props.manner === undefined ? {} : { manner: props.manner }),
      phases: [
        props.enter,
        ...cycle.flatMap(
          (step: IRepeatedHumanPhase<Value>): IAutoMovieMotionHumanPhases.IPhase<string>[] => [
            {
              name: step.leave,
              length: step.seconds,
              ...(step.fixed === undefined ? {} : { fixed: step.fixed }),
            },
            { name: step.arrive, length: step.hold, still: true },
          ],
        ),
        ...(props.release === undefined ? [] : [props.release]),
        end,
      ],
    });
  if (!timed.success) return timed;
  const phases: IAutoMovieMotionHumanPhases<string> = timed.value;
  const keys: IAutoMovieMotionHumanPhases.IRepeatedKey<Value>[] = [];
  let previous: number | undefined;
  function key(time: string, value: Value): void {
    const current: number = phases.time(time);
    if (previous === undefined || current > previous) keys.push({ time, value });
    previous = current;
  }
  if (props.first !== undefined) key(cycle[0]!.leave, props.first);
  for (const [index, step] of cycle.entries()) {
    key(step.arrive, step.key);
    if (step.hold !== 0)
      key(cycle[index + 1]?.leave ?? props.release?.name ?? end.name, step.key);
  }
  if (props.last !== undefined) key(end.name, props.last);
  return { ...timed, value: { phases, keys } };
}
