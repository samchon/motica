import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanTemplate,
  IAutoMovieResult,
} from "@automovie/interface";

import { isHumanMissing } from "../human-performance-reading/refuseHumanMissing";
import { isHumanMotionAbort } from "../human-refusal-diagnostics/humanMotionAbort";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/** Read a template's prepared output and publish the findings it supplied. */
export function readAuthoredHumanMotion(
  context: IAutoMovieMotionHumanActionContext,
  template: IAutoMovieMotionHumanTemplate,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  let failures: IAutoMovieMotionError[] | undefined;
  let warnings: IAutoMovieMotionError[] | undefined;
  function notice(finding: IAutoMovieMotionError): void {
    const findings: IAutoMovieMotionError[] = finding.severity === "error"
      ? (failures ??= [])
      : (warnings ??= []);
    if (findings.includes(finding)) return;
    findings.push(finding);
    context.notice?.(finding);
  }
  let value: IAutoMovieMotionHumanPrepared | null;
  try {
    const authored = template({ ...context, notice });
    if ("success" in authored) {
      value = authored.value;
      for (const warning of authored.warnings ?? []) notice(warning);
      if (!authored.success) for (const error of authored.errors) notice(error);
    } else value = authored;
  } catch (error: unknown) {
    if (!isHumanMotionAbort(error)) throw error;
    const subject: unknown = error.value;
    const missing: boolean = typeof subject === "string" && (
      isHumanMissing(error, "prop", subject) || isHumanMissing(error, "performer", subject)
    );
    if (error.structural && !missing) throw error;
    value = null;
    if (missing) notice(toHumanMotionError(error, context.offset));
    else if (error.findings === undefined) notice(error);
    else for (const finding of error.findings)
      notice(toHumanMotionError(finding.refusal, finding.time, finding.point));
  }
  const metadata: Pick<IAutoMovieResult.ISuccess<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError>, "warnings"> =
    warnings === undefined ? {} : { warnings };
  if (failures !== undefined) return { success: false, value, errors: failures, ...metadata };
  if (value === null) throw new Error("A template with no prepared motion must report its failure.");
  return { success: true, value, ...metadata };
}
