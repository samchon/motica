import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import { AutoMovieEngineAffordanceArticulation } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanGrip,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * Measure a staged slider's remaining stroke to rest or its forward stop.
 */
export function gripMeasureSlide(
  context: Pick<IAutoMovieMotionHumanActionContext, "prop" | "offset"> &
    Partial<Pick<IAutoMovieMotionHumanActionContext, "subject">>,
  props: IAutoMovieMotionHumanGrip.IMeasureSlide,
): IAutoMovieResult<IAutoMovieMotionHumanGrip.ISlideMeasurement, IAutoMovieMotionError, null> {
  const binding: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, props.prop);
  if (!binding.success) return binding;
  const reader: IAutoMovieMotionHumanPropReader = binding.value;
  const sites: readonly IAutoMovieAffordance[] = reader.prop.affordances ?? [];
  const slider: IAutoMovieAffordance | undefined = sites.find(
    (site) => site.id === props.site,
  );
  if (
    reader.prop.articulate === undefined ||
    slider?.kind !== "slider" ||
    slider.travel === undefined ||
    slider.travel <= 0 ||
    !slider.parts?.length
  )
    return humanValidationFailure(context, [{
      kind: "affordance",
      axis: props.axis,
      value: props.site,
      reason: "the mechanism needs an articulated slider with positive travel and visible parts",
      fix: "declare the prop's slider and the parts it moves",
    }]);
  const current: number | null = AutoMovieEngineAffordanceArticulation.travel(
    sites,
    reader.state?.(context.offset) ?? {},
    slider.id,
  );
  if (current === null)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "kind",
      value: slider.id,
      reason: `the current state of "${props.prop}" does not determine a valid travel of "${slider.id}"`,
      fix: "give one valid input per coupled degree of freedom in the prop's current state",
    }]);
  const travel: number = (props.to === "rest" ? 0 : slider.travel) - current;
  return { success: true, value: { travel, distance: Math.abs(travel) } };
}
