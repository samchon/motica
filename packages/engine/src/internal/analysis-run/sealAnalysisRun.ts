import {
  IAutoMovieAnalysisRun,
  IAutoMovieConstraintViolation,
  IAutoMovieConstraintValidation,
  type IAutoMovieSealAnalysisRun,
  type IAutoMovieViolationCollector,
} from "@automovie/interface";

import { digestRenderText } from "../render-id-encoding/digestRenderText";
import { AutoMovieEngineViolationCollector } from "../validation-diagnostics/AutoMovieEngineViolationCollector";
import { analysisRunDigest } from "./analysisRunDigest";
import { validateAnalysisRunContents } from "./validateAnalysisRunContents";

export function sealAnalysisRun(
  props: IAutoMovieSealAnalysisRun.IProps,
): IAutoMovieAnalysisRun {
  const draft: Omit<IAutoMovieAnalysisRun, "digest"> = {
    version: 1,
    protocol: "automovie.analysis-run.v1",
    id: props.id,
    domain: props.domain,
    subject: props.subject,
    inputRevision: props.inputRevision,
    solver: props.solver,
    settings: digestRenderText(props.settings),
    outcome: props.outcome,
  };
  const out: IAutoMovieViolationCollector = new AutoMovieEngineViolationCollector();
  validateAnalysisRunContents(draft, out);
  const validated: IAutoMovieConstraintValidation = out.toValidation();
  if (validated.success === false) {
    const first: IAutoMovieConstraintViolation = validated.errors[0]!;
    throw new Error(
      `analysis run "${props.id}" is invalid at ${first.path}: ${first.expected}`,
    );
  }
  return { ...draft, digest: analysisRunDigest(draft) };
}
