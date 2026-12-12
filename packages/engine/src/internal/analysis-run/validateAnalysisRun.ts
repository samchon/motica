import {
  IAutoMovieAnalysisRun,
  IAutoMovieConstraintValidation,
  type IAutoMovieValidateAnalysisRun,
  type IAutoMovieViolationCollector,
} from "@automovie/interface";

import { SHA256_DIGEST_PATTERN } from "../model-validation/SHA256_DIGEST_PATTERN";
import { AutoMovieEngineViolationCollector } from "../validation-diagnostics/AutoMovieEngineViolationCollector";
import { analysisRunDigest } from "./analysisRunDigest";
import { validateAnalysisRunContents } from "./validateAnalysisRunContents";

export function validateAnalysisRun(
  props: IAutoMovieValidateAnalysisRun.IProps,
): IAutoMovieConstraintValidation {
  const run: IAutoMovieAnalysisRun = props.run;
  const out: IAutoMovieViolationCollector = new AutoMovieEngineViolationCollector();
  validateAnalysisRunContents(run, out);
  if (!SHA256_DIGEST_PATTERN.test(run.digest))
    out.push(
      "type",
      "$input.digest",
      `analysis run digest must be a lowercase "sha256:" hex digest, but was ${String(run.digest)}`,
      run.digest,
    );
  const expected: string = analysisRunDigest(run);
  if (run.digest !== expected)
    out.push(
      "type",
      "$input.digest",
      `analysis run digest ${run.digest} does not seal its own contents ${expected}`,
      run.digest,
    );
  if (props.revision !== undefined && run.inputRevision !== props.revision)
    out.push(
      "type",
      "$input.inputRevision",
      `analysis run read design revision "${run.inputRevision}" while the design is at "${props.revision}"; the result is stale`,
      run.inputRevision,
    );
  return out.toValidation();
}
