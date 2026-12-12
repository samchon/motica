import type {
  IAutoMovieBuiltElement,
  IAutoMovieBuiltEnvironment,
  IAutoMovieBuiltPopulation,
  IAutoMovieConstraintError,
  IAutoMovieResult,
  IAutoMovieStageSetPiece,
  IAutoMovieSubjectContribution,
  IAutoMovieConstraintValidation,
} from "@automovie/interface";

import { validateBuiltEnvironment } from "../built-environment-validation/validateBuiltEnvironment";
import {
  environmentWorldMatrices,
} from "../built-operation/environmentWorldMatrices";
import { decompose } from "../matrix/matrix4/decompose";
import { normalize } from "../rotation/quaternion/normalize";
import type {
  ILowerBuiltEnvironmentWorld,
} from "./ILowerBuiltEnvironmentWorld";
import { stageSpaces } from "./stageSpaces";

/** Lower the building only after its authored records pass admission. */
export function lowerBuiltEnvironment(
  environment: IAutoMovieBuiltEnvironment,
): IAutoMovieResult<IAutoMovieSubjectContribution, IAutoMovieConstraintError, null> {
  const validated: IAutoMovieConstraintValidation = validateBuiltEnvironment({
    environment,
  });
  if (validated.success === false) return validated;

  const matrices: number[][] =
    environmentWorldMatrices(environment);
  const populations: IAutoMovieBuiltPopulation[] =
    environment.populations ?? [];
  const value: IAutoMovieSubjectContribution = {
    models: environment.models,
    set: environment.elements.flatMap(
      (
        element: IAutoMovieBuiltElement,
        place: number,
      ): IAutoMovieStageSetPiece[] => {
        if (element.model === null) return [];
        const world: ILowerBuiltEnvironmentWorld =
          decompose(matrices[place]!);
        return [
          {
            node: `${environment.id}/${element.id}`,
            model: element.model,
            position: world.position,
            rotation: normalize(world.rotation),
            scale: world.scale,
          },
        ];
      },
    ),
    spaces: stageSpaces(environment),
    builtEnvironments: [environment],
    ...(populations.length === 0
      ? {}
      : {
          instanceSets: populations.map(
            (
              population: IAutoMovieBuiltPopulation,
            ): IAutoMovieBuiltPopulation["set"] => population.set,
          ),
        }),
  };
  return { ...validated, value };
}
