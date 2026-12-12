import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanHeadNeckCurves,
  IAutoMovieHumanHeadNeckLayout,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanHeadNeckCurvesClose } from "../head-neck-curves/humanHeadNeckCurvesClose";

/** Explicitly close the lower family; a refusal leaves the caller's independent definition intact. */
export function humanHeadNeckLayoutClose(
  prepared: IAutoMovieHumanHeadNeckLayout.IOutput,
): IAutoMovieResult<IAutoMovieHumanHeadNeckLayout.IOutput, IAutoMovieGeometryError> {
  if (prepared.lowerClosure !== undefined) {
    if (
      prepared.lowerClosure.definition !== prepared.definition ||
      prepared.lowerClosure.curves !== prepared.layout.neck.curves
    )
      throw new Error(
        "Neck lower closure belongs to a different generating definition",
      );
    return { success: true, value: prepared };
  }
  if (prepared.definition === null) return { success: true, value: prepared };
  const started: number = performance.now();
  const work: IAutoMovieHumanHeadNeckCurves.IWork = {
    ...prepared.milliseconds.neckWork!,
  };
  const result = humanHeadNeckCurvesClose(prepared.definition, work);
  if (!result.success) return { ...result, value: prepared };
  const curves = result.value;
  return {
    success: true,
    value: {
      ...prepared,
      lowerClosure: { definition: prepared.definition, curves },
      layout: { ...prepared.layout, neck: { ...prepared.layout.neck, curves } },
      milliseconds: {
        ...prepared.milliseconds,
        neckOriginal:
          prepared.milliseconds.neckOriginal + performance.now() - started,
        neckWork: work,
      },
    },
  };
}
