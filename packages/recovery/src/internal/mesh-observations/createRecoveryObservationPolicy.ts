import type { IAutoMovieRecoveryInput } from "@automovie/interface";

/** Project an input onto the declared saved observation policy. */
export function createRecoveryObservationPolicy(
  input: IAutoMovieRecoveryInput,
): Omit<IAutoMovieRecoveryInput, "verticesMm" | "triangles"> {
  return {
    axis: input.axis,
    reference: input.reference,
    stepMm: input.stepMm,
    toleranceMm: input.toleranceMm,
    chordToleranceMm: input.chordToleranceMm,
    maxSections: input.maxSections,
    maxSpans: input.maxSpans,
    exactCoordinateAliases: input.exactCoordinateAliases,
    sourceOrientationSign: input.sourceOrientationSign,
    cornerDegrees: input.cornerDegrees,
  };
}
