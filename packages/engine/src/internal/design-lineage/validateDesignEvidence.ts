import type {
  IAutoMovieDesignEvidence,
  IAutoMovieValidateDesignEvidence,
  IAutoMovieConstraintValidation,
  IAutoMovieViolationCollector,
} from "@automovie/interface";

import { AutoMovieEngineViolationCollector } from "../validation-diagnostics/AutoMovieEngineViolationCollector";

export function validateDesignEvidence(
  props: IAutoMovieValidateDesignEvidence.IProps,
): IAutoMovieConstraintValidation {
  const out: IAutoMovieViolationCollector = new AutoMovieEngineViolationCollector();
  const root: string = "$input";
  const byDocument: Map<string, Set<string>> = new Map();
  for (const reference of props.references) {
    let ids: Set<string> | undefined = byDocument.get(reference.id);
    if (ids === undefined) {
      ids = new Set();
      byDocument.set(reference.id, ids);
    }
    for (const candidate of reference.candidates) ids.add(candidate.id);
  }
  const seen: Map<string, Map<string, Set<string>>> = new Map();
  props.evidence.forEach(
    (evidence: IAutoMovieDesignEvidence, index: number): void => {
      const path: string = `${root}.evidence[${index}]`;
      out.nonEmpty(
        `${path}.rationale`,
        evidence.rationale,
        "evidence rationale",
      );
      const candidates: Set<string> | undefined = byDocument.get(
        evidence.document,
      );
      if (candidates === undefined) {
        out.push(
          "type",
          `${path}.document`,
          `evidence document "${evidence.document}" does not resolve`,
          evidence.document,
        );
        return;
      }
      let documents: Map<string, Set<string>> | undefined = seen.get(
        evidence.subject,
      );
      if (documents === undefined) {
        documents = new Map();
        seen.set(evidence.subject, documents);
      }
      let cited: Set<string> | undefined = documents.get(evidence.document);
      if (cited === undefined) {
        cited = new Set();
        documents.set(evidence.document, cited);
      }
      if (evidence.candidates.length === 0)
        out.push(
          "range",
          `${path}.candidates`,
          "an evidence citation must name at least one observed candidate",
          evidence.candidates,
        );
      evidence.candidates.forEach(
        (candidate: string, candidateIndex: number): void => {
          const candidatePath: string = `${path}.candidates[${candidateIndex}]`;
          if (!candidates.has(candidate))
            out.push(
              "type",
              candidatePath,
              `evidence candidate "${candidate}" does not resolve in document "${evidence.document}"`,
              candidate,
            );
          if (cited.has(candidate))
            out.push(
              "type",
              candidatePath,
              `evidence for "${evidence.subject}" repeats candidate "${candidate}"`,
              candidate,
            );
          cited.add(candidate);
        },
      );
    },
  );
  return out.toValidation();
}
