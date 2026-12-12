import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanBodySources,
  IAutoMovieHumanSourceRealization,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanSiteViewPartLoft } from "../../calibration/site-view-part/humanSiteViewPartLoft";
import { humanBodyPreparationOriginal } from "./humanBodyPreparationOriginal";

/** Loft exactly the requested original once; failures keep their actual diagnostics, without a fallback or unrelated generation. */
export function humanBodyPreparationLoft(
  context: IAutoMovieHumanBodySources.IOriginal,
  name: string,
): IAutoMovieResult<IAutoMovieHumanSourceRealization | null, IAutoMovieGeometryError, null> {
  const retained: IAutoMovieHumanSourceRealization | undefined =
    context.rawSources?.get(name);
  if (retained !== undefined) return { success: true, value: retained };
  const definition = humanBodyPreparationOriginal(
    context,
    name,
  );
  if (!definition.success) return definition;
  return {
    success: true,
    value: definition.value === null ? null : humanSiteViewPartLoft(definition.value),
  };
}
