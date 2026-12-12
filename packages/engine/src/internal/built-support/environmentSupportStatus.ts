import type {
  IAutoMovieBuiltEnvironmentSupportStatus,
  IAutoMovieBuiltSupportResult,
  IAutoMovieConstraintError,
  IAutoMovieResult,
} from "@automovie/interface";

import {
  AutoMovieEngineSupportTolerance,
} from "../../architecture/AutoMovieEngineSupportTolerance";
import { AutoMovieEngineProp } from "../../film/AutoMovieEngineProp";
import {
  environmentPlacementBounds,
} from "../built-placement/environmentPlacementBounds";
import { resolveSupport } from "./resolveSupport";
import { supportToleranceFinding } from "./supportToleranceFinding";

export function environmentSupportStatus(
  props: IAutoMovieBuiltEnvironmentSupportStatus.IProps,
): IAutoMovieResult<IAutoMovieBuiltSupportResult, IAutoMovieConstraintError, IAutoMovieBuiltSupportResult | null> {
  const tolerance: number =
    props.query.tolerance ?? AutoMovieEngineSupportTolerance;
  if (tolerance < 0)
    return { success: false, value: null, errors: [supportToleranceFinding("$input.query.tolerance", tolerance)] };
  const subjectResult =
    environmentPlacementBounds({
      environment: props.environment,
      target: props.query.subject,
    });
  const subject = subjectResult.value;
  const supportResult = resolveSupport(
    props.environment,
    props.query.support,
    subject,
  );
  const support = supportResult.value;
  const warnings = [...(subjectResult.warnings ?? []), ...(supportResult.warnings ?? [])];
  const findings = warnings.length > 0 ? { warnings } : {};
  const unresolved: ("subject" | "support")[] = [];
  if (subject === null) unresolved.push("subject");
  if (support === null) unresolved.push("support");
  if (subject === null || support === null)
  {
    const value: IAutoMovieBuiltSupportResult = {
      status: "unresolved",
      gap: null,
      unresolved,
      subjectBasis: subject?.basis ?? null,
      supportBasis: support?.basis ?? null,
    };
    return subjectResult.success && supportResult.success
      ? { success: true, value, ...findings }
      : {
          success: false,
          value,
          ...findings,
          errors: [
            ...(subjectResult.success ? [] : subjectResult.errors),
            ...(supportResult.success ? [] : supportResult.errors),
          ],
        };
  }
  if (props.query.kind === "suspended")
    return { success: true, ...findings, value: {
      status: "suspended",
      gap: null,
      unresolved,
      subjectBasis: subject.basis,
      supportBasis: support.basis,
    } };
  const gap: number | null = AutoMovieEngineProp.propSupportGap({
    face: support.face,
    bounds: subject,
  });
  return { success: true, ...findings, value: {
    status:
      gap === null
        ? "not-over-support"
        : Math.abs(gap) <= tolerance
          ? "resting"
          : gap > 0
            ? "floating"
            : "sunk",
    gap,
    unresolved,
    subjectBasis: subject.basis,
    supportBasis: support.basis,
  } };
}
