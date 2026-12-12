import {
  IAutoMovieConstraintViolation,
  IAutoMovieConstraintValidation,
  type IAutoMovieAnalysisSolid,
  type IAutoMovieViolationCollector,
} from "@automovie/interface";

import { AutoMovieEngineViolationCollector } from "../validation-diagnostics/AutoMovieEngineViolationCollector";
import { validateSolidPlanes } from "./validateSolidPlanes";

export function assertAnalysisSolids(
  solids: readonly IAutoMovieAnalysisSolid[],
  label: string,
): void {
  const seen: Set<string> = new Set<string>();
  for (const solid of solids) {
    if (seen.has(solid.id))
      throw new Error(`${label} id "${solid.id}" is declared twice`);
    seen.add(solid.id);
    const out: IAutoMovieViolationCollector = new AutoMovieEngineViolationCollector();
    validateSolidPlanes(solid.planes, `${label}.planes`, label, out);
    const validated: IAutoMovieConstraintValidation = out.toValidation();
    if (validated.success === false) {
      const first: IAutoMovieConstraintViolation = validated.errors[0]!;
      throw new Error(
        `${label} "${solid.id}" is malformed at ${first.path}: ${first.expected}`,
      );
    }
  }
}
