import type {
  IAutoMovieResult,
  IAutoMovieScheduleError,
  IAutoMovieScheduleSite,
} from "@automovie/interface";

/** Report an authored reference or value that prevents placement. */
export function refuseSchedulePlacement(
  site: IAutoMovieScheduleSite,
  reason: string,
  props: IProps,
): IAutoMovieResult.IFailure<null, IAutoMovieScheduleError> {
  const { kind, value, subject, capability, of, alternatives = [] } = props;
  const choices: string = alternatives.join(", ");
  return {
    success: false,
    value: null,
    errors: [{
      domain: "schedule",
      kind,
      severity: "error",
      path: `placements[${site.slot}].${kind}`,
      value,
      expected: choices === "" ? "an admissible reference or placement value" : choices,
      reason,
      fix: choices === ""
        ? "Correct the named placement input."
        : `Choose an available value from ${choices}.`,
      location: { filmTime: site.start, ...(subject === undefined ? {} : { subject }) },
      ...(subject === undefined ? {} : { subject }),
      ...(capability === undefined ? {} : { capability }),
      ...(of === undefined ? {} : { of }),
      alternatives,
      site,
    }],
  };
}

interface IProps {
  kind: IAutoMovieScheduleError.Code;
  value: IAutoMovieScheduleError["value"];
  subject?: string | undefined;
  capability?: string | undefined;
  of?: string | undefined;
  alternatives?: readonly string[];
}
