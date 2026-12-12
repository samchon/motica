import type { IAutoMoviePlacedContinuity } from "@automovie/interface";

import { validateTransformScalars } from "../model-validation/validateTransformScalars";
import { AutoMovieEngineViolationCollector } from "../validation-diagnostics/AutoMovieEngineViolationCollector";
import { measureStep } from "./measureStep";
import { unsupportedPlacedCheck } from "./unsupportedPlacedCheck";

/**
 * Check one raw placed transform, a declared continuous pair, or a custody
 * rule. Unavailable observations leave coverage unsupported.
 */
export function measurePlacedContinuity(
  props: IAutoMoviePlacedContinuity.IProps,
): IAutoMoviePlacedContinuity.IResult {
  if (props.kind === "step") return measureStep(props);

  const { path } = props;
  const collector: AutoMovieEngineViolationCollector =
    new AutoMovieEngineViolationCollector();
  if (props.kind === "transform") {
    if (props.observation === undefined)
      return unsupportedPlacedCheck(path, "An authoritative placed transform");
    if (props.observation.kind === "present")
      validateTransformScalars({
        transform: props.observation.transform,
        path,
        label: "placed transform",
        collector,
      });
    else
      collector.push(
        "coverage",
        path,
        "required placed transform is missing",
        undefined,
      );
  } else {
    if (props.holder === undefined)
      return unsupportedPlacedCheck(`${path}.holder`, "The observed holder or explicit free custody");
    if (props.allowed.length === 0)
      collector.push(
        "type",
        `${path}.allowed`,
        "custody rule must allow at least one holder or a free prop",
        props.allowed,
      );
    else if (!props.allowed.includes(props.holder))
      collector.push(
        "temporal",
        `${path}.holder`,
        "holder must be allowed by the active custody rule",
        props.holder,
      );
  }
  return { success: true, value: { type: "checked", violations: collector.items } };
}
