import type { IAutoMovieConstructionLocalScaleMinorant } from "@automovie/interface";

/** Refuse with the failing numerical stage and the owner's reason. */
export function createConstructionLocalScaleMinorantRefuse(
  stage: IAutoMovieConstructionLocalScaleMinorant.IRefused["stage"],
  index: number | null,
  reason: string,
  observed: unknown,
): IAutoMovieConstructionLocalScaleMinorant.IResult {
  const path: string = stage === "input-cap" || stage === "held-certificate"
    ? "$input.forwardCaps"
    : index === null ? "$input.lastField" : `$input.lastField[${index}]`;
  return {
    success: false,
    value: { stage, index },
    errors: [
      {
        domain: "geometry",
        kind: "construction",
        severity: "error",
        path,
        value: observed,
        expected: "A positive scale field within its admitted limits and certificates",
        reason,
        fix: "Correct the field, cap or geometry named by the failed check.",
      },
    ],
  };
}
