import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanSurface,
  IAutoMovieMotionHumanSurfaceSnowGlide,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../../authoring/AutoMovieMotionHumanAuthoring";
import { noHumanMotionValue } from "../../human-refusal-diagnostics/noHumanMotionValue";
import { normalizeSnowGlide } from "../../snow/normalizeSnowGlide";
import { planSnowGlide } from "../../surface-glide/planSnowGlide";
import { HUMAN_SURFACE_AT_END } from "./HUMAN_SURFACE_AT_END";
import { HUMAN_SURFACE_YIELDS } from "./HUMAN_SURFACE_YIELDS";

/**
 * Traverse a snow plane through an edge change or a Nordic pole stroke.
 */
export function humanSurfaceSnowGlide(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSurface.ISnowGlideParams>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const params: IAutoMovieMotionHumanSurfaceSnowGlide = normalizeSnowGlide(
    context.params,
  );
  const planned: ReturnType<typeof planSnowGlide> = planSnowGlide({ ...context, params });
  if (planned.value === null) return noHumanMotionValue(planned);
  const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    ...planned.value,
    interrupts: HUMAN_SURFACE_AT_END,
    yields: HUMAN_SURFACE_YIELDS,
  });
  const warnings: readonly IAutoMovieMotionError[] = [...(planned.warnings ?? []), ...(prepared.warnings ?? [])];
  const result: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = planned.success
    ? prepared
    : {
        ...planned,
        value: prepared.value,
        errors: prepared.success ? planned.errors : [...planned.errors, ...prepared.errors],
      };
  return warnings.length === 0 ? result : { ...result, warnings };
}
