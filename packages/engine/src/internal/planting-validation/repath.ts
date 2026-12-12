import type {
  IAutoMovieConstraintValidation,
  IAutoMovieViolationCollector,
} from "@automovie/interface";

import { appendNested } from "../validation-shared/appendNested";

/** Re-path one nested validation onto the address the binding knows it by. */
export function repath(
  out: IAutoMovieViolationCollector,
  path: string,
  validation: IAutoMovieConstraintValidation,
): void {
  appendNested(out, validation, (source: string): string => source.replace("$input", path));
}
