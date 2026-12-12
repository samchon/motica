import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanStep,
  IAutoMovieResult,
} from "@automovie/interface";

import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { prepareLocomotion } from "./prepareLocomotion";

/**
 * Walk over terrain, or walk, run, backpedal, crouch-walk, shuffle or
 * step-turn on a level floor.
 */
export function stepLocomote<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanStep.ILocomote<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null> {
  const opening = readHumanValidation(context, () =>
    props.mode === "shuffle" ? undefined : props.phases.time(props.start));
  if (!opening.success) return opening;
  const prepared = prepareLocomotion(context, props, opening.value);
  if (!prepared.success && prepared.value === null) return { ...prepared, value: null };
  const placed = prepared.value!.place(props);
  const warnings = [...(prepared.warnings ?? []), ...(placed.warnings ?? [])];
  const notes = warnings.length === 0 ? {} : { warnings };
  if (prepared.success && placed.success) return { ...placed, ...notes };
  return {
    success: false,
    value: placed.value,
    errors: [
      ...(prepared.success ? [] : prepared.errors),
      ...(placed.success ? [] : placed.errors),
    ],
    ...notes,
  };
}
