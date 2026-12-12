import type {
  IAutoMovieResolveShadowProfile,
  IAutoMovieSceneEnvironment,
  IAutoMovieValidateSceneEnvironment,
  IAutoMovieConstraintValidation,
  IAutoMovieViolationCollector,
} from "@automovie/interface";

import { AutoMovieEngineRenderShadow } from "../../render/AutoMovieEngineRenderShadow";
import { AutoMovieEngineViolationCollector } from "../validation-diagnostics/AutoMovieEngineViolationCollector";
import { validateColor } from "../validation-diagnostics/validateColor";
import { intervalRange } from "./intervalRange";

/**
 * Admit environment image/background, intensity, exposure and shadow policy.
 *
 * A declared image requires a null flat background. Color delegates to
 * validateColor's linear RGBA and matching sRGB label contract. Intensity is
 * nonnegative, exposure positive, and rotation finite degrees.
 *
 * Supplying admitted light traits also checks the supported shadow profile,
 * retaining its original scene-light paths on refusal. It collects all
 * independent faults without changing input or requiring a renderer.
 */
export function validateSceneEnvironment(
  props: IAutoMovieValidateSceneEnvironment.IProps,
): IAutoMovieConstraintValidation {
  const out: IAutoMovieViolationCollector =
    new AutoMovieEngineViolationCollector();
  const value: IAutoMovieSceneEnvironment = props.environment;
  if (value.image !== null && value.background !== null)
    out.push(
      "type",
      "$input.background",
      "environment background must be null when an image supplies the background",
      value.background,
    );
  if (value.background !== null)
    validateColor(value.background, "$input.background", out);
  intervalRange(
    value.intensity,
    0,
    false,
    "$input.intensity",
    "intensity",
    out,
  );
  intervalRange(value.exposure, 0, true, "$input.exposure", "exposure", out);
  if (props.lights !== undefined) {
    const profile: IAutoMovieResolveShadowProfile.IResult =
      AutoMovieEngineRenderShadow.resolveAutoMovieShadowProfile({
        lights: props.lights,
        shadows: value.shadows,
      });
    if (!profile.success) out.items.push(...profile.errors);
    out.items.push(...(profile.warnings ?? []));
  }
  return out.toValidation();
}
