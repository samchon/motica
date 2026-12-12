import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanHeadNeckCurves,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanResultFailure } from "../../result/humanResultFailure";
import { humanHeadNeckBaseCreate } from "../head-neck-base/humanHeadNeckBaseCreate";

/**
 * Close the unresolved lower-radius family, preserving refusal without
 * replacing the available normal original.
 */
export function humanHeadNeckCurvesClose(
  definition: IAutoMovieHumanHeadNeckCurves.IDefinition,
  work?: IAutoMovieHumanHeadNeckCurves.IWork,
): IAutoMovieResult<IAutoMovieHumanHeadNeckCurves.IOutput, IAutoMovieGeometryError, null> {
  const {
    input,
    template,
    extents,
    bottom: first,
    band: [lower, upper],
  }: IAutoMovieHumanHeadNeckCurves.IDefinition = definition;
  if (
    input.base.girth <= 0 ||
    first >= lower ||
    input.base.suprasternaleHeight >= lower ||
    input.base.cervicaleHeight < lower ||
    Math.max(input.base.cervicaleHeight, input.base.sideNeckPointHeight) >
      upper
  )
    return humanResultFailure(
      "The neck lower family has no band compatible with its named base heights.",
      "base",
      input.base,
      "positive neck base girth and named heights supported by the retained band",
    );
  const baseStarted: number = performance.now();
  const base = humanHeadNeckBaseCreate(
      input,
      template,
      extents,
      first,
      lower,
      upper,
      work,
    );
  if (work !== undefined) work.baseSolve += performance.now() - baseStarted;
  if (!base.success) return base;
  return {
    success: true,
    value: {
      ...base.value,
      baseDatums: {
        cervicaleOrigin: input.base.cervicaleOrigin,
        priorCervicaleOrigin: input.base.priorCervicaleOrigin,
      },
      bottom: first,
      band: definition.band,
      planeOrigin: definition.planeOrigin,
      planeNormal: definition.planeNormal,
      lateral: definition.lateral,
      extents,
      normalMeasured: definition.normalMeasured,
      slope: definition.slope,
    },
  };
}
