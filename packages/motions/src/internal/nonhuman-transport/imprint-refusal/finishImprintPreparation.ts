import { AutoMovieEngineGroundImprint } from "@automovie/engine";
import type { IAutoMovieConstraintError } from "@automovie/interface";

/** Prepare admitted contacts and map their findings to the original authored rows. */
export function finishImprintPreparation(
  ground: AutoMovieEngineGroundImprint.IProps["ground"],
  material: AutoMovieEngineGroundImprint.IMaterial,
  contacts: readonly (AutoMovieEngineGroundImprint.IContact & { index: number })[],
  errors: IAutoMovieConstraintError[],
): ReturnType<typeof AutoMovieEngineGroundImprint.prepare> {
  const result = AutoMovieEngineGroundImprint.prepare({ ground, material, contacts });
  if (!result.success)
    for (const error of result.errors)
      errors.push({
        ...error,
        path: error.path.replace(/^\$input\.contacts\[(\d+)\]/, (_path, index: string) =>
          `$input.contacts[${contacts[Number(index)]!.index}]`,
        ),
      });
  return errors.length === 0
    ? result
    : {
        success: false,
        value: null,
        errors,
        ...(result.warnings === undefined ? {} : { warnings: result.warnings }),
      };
}
