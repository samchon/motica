import type {
  IAutoMovieArchetypeError,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

/** Read an admitted stock model for a capture or a motion test. */
export function requireArchetypeFixture<Model>(
  result: IAutoMovieResult<Model, IAutoMovieArchetypeError | IAutoMovieGeometryError, unknown>,
): NonNullable<Model> {
  if (!result.success)
    throw new Error(result.errors.map((error) => `${error.path}: ${error.reason}`).join("\n"));
  if (result.value === null || result.value === undefined)
    throw new Error("An admitted stock model must provide its geometry.");
  return result.value;
}
