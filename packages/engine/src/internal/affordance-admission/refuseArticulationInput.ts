import type { IAutoMovieAffordanceArticulation } from "@automovie/interface";

/** Report the rejected coordinate at its authored articulation path. */
export function refuseArticulationInput(
  authoredId: string,
  authoredTravel: number,
  rejected: IAutoMovieAffordanceArticulation.ICoordinate,
  type: IAutoMovieAffordanceArticulation.IError["type"],
  expected: string,
  reason: string,
  fix: string,
  leader?: string,
): IAutoMovieAffordanceArticulation.IInput {
  return {
    success: false,
    value: null,
    errors: [
      {
        ...rejected,
        domain: "constraint",
        kind: type === "range" ? "range" : "type",
        severity: "error",
        type,
        path: `$input[${JSON.stringify(authoredId)}]`,
        value: authoredTravel,
        expected,
        reason,
        fix,
        ...(leader === undefined ? {} : { leader }),
      },
    ],
  };
}
