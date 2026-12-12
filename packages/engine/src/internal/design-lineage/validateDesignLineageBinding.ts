import type {
  IAutoMovieDerivedArtifact,
  IAutoMovieDesignLineage,
  IAutoMovieDesignSubject,
  IAutoMovieValidateDesignLineageBinding,
  IAutoMovieConstraintValidation,
  IAutoMovieViolationCollector,
} from "@automovie/interface";

import { AutoMovieEngineViolationCollector } from "../validation-diagnostics/AutoMovieEngineViolationCollector";

export function validateDesignLineageBinding(
  props: IAutoMovieValidateDesignLineageBinding.IProps,
): IAutoMovieConstraintValidation {
  const lineage: IAutoMovieDesignLineage = props.lineage;
  const known: readonly string[] = props.known;
  const out: IAutoMovieViolationCollector = new AutoMovieEngineViolationCollector();
  const root: string = "$input";
  const published: Set<string> = new Set(known);
  lineage.subjects.forEach(
    (subject: IAutoMovieDesignSubject, index: number): void => {
      if (!published.has(subject.id))
        out.push(
          "type",
          `${root}.subjects[${index}].id`,
          `lineage subject "${subject.id}" resolves to no published identity`,
          subject.id,
        );
    },
  );
  lineage.derived.forEach(
    (artifact: IAutoMovieDerivedArtifact, index: number): void => {
      if (published.has(artifact.id))
        out.push(
          "type",
          `${root}.derived[${index}].id`,
          `derived artifact "${artifact.id}" collides with a published design identity`,
          artifact.id,
        );
    },
  );
  return out.toValidation();
}
