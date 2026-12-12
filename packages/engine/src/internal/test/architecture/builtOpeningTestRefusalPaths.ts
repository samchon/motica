import type { IAutoMovieBuiltEnvironment } from "@automovie/interface";
import { AutoMovieEngineArchitecture } from "../../../architecture/AutoMovieEngineArchitecture";
import { builtOpeningTestPartition as partition } from "../engine/builtOpeningTestPartition";

/** The violation paths one mutation of the partition produces. */
export function builtOpeningTestRefusalPaths(
  mutate: (value: IAutoMovieBuiltEnvironment) => void,
): string[] {
  const value = partition();
  mutate(value);
  const validation = AutoMovieEngineArchitecture.validateBuiltEnvironment({
    environment: value,
  });
  return validation.success === true
    ? []
    : validation.errors.map((violation) => violation.path);
}
