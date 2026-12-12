import type {
  IAutoMovieMeshTopologyValidationProps,
  IAutoMovieConstraintValidation,
  IAutoMovieViolationCollector,
} from "@automovie/interface";

import { AutoMovieEngineViolationCollector } from "../validation-diagnostics/AutoMovieEngineViolationCollector";
import { appendMeshTopology } from "./appendMeshTopology";

/**
 * Run shared welded topology checks with caller-selected closedness policy
 * and return canonical validation.
 */
export function validateMeshTopology(
  props: IAutoMovieMeshTopologyValidationProps,
): IAutoMovieConstraintValidation {
  const collector: IAutoMovieViolationCollector = new AutoMovieEngineViolationCollector();
  appendMeshTopology(
    props.mesh,
    props.path ?? "$input",
    collector,
    props.expectClosed ?? false,
  );
  return collector.toValidation();
}
