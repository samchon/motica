import { AutoMovieEngineGeometry } from "@automovie/engine";
import type {
  IAutoMovieBicubicAtlasGeometry,
  IAutoMovieGeometryError,
  IAutoMovieModel,
  IAutoMovieRecoveryAtlasCompilation,
  IAutoMovieResult,
} from "@automovie/interface";

/** Compiles a saved bicubic atlas into recipe and generated metre geometry. */
export function compileRecoveryAtlas(
  geometry: IAutoMovieBicubicAtlasGeometry,
): IAutoMovieResult<IAutoMovieRecoveryAtlasCompilation, IAutoMovieGeometryError, IAutoMovieRecoveryAtlasCompilation | Pick<IAutoMovieRecoveryAtlasCompilation, "recipeModel">> {
  const realization: ReturnType<typeof AutoMovieEngineGeometry.realizeBicubicAtlas64> =
    AutoMovieEngineGeometry.realizeBicubicAtlas64(geometry);
  const base: IAutoMovieModel = {
    id: "recovery.atlas",
    name: null,
    origin: "generated",
    parts: [],
    skeleton: null,
    body: null,
    materials: [],
    asset: null,
  };
  const recipeModel: IAutoMovieModel = {
      ...base,
      parts: [
        {
          id: "recovery.atlas.field",
          name: null,
          geometry,
          material: null,
          attachedBone: null,
          transform: null,
        },
      ],
  };
  if (!realization.success && realization.value === null) return { ...realization, value: { recipeModel } };
  const generated: NonNullable<(typeof realization)["value"]> = realization.value!;
  const value: IAutoMovieRecoveryAtlasCompilation = {
    recipeModel,
    compiledModel: {
      ...base,
      parts: generated.mesh.indices!.length
        ? [
            {
              id: "recovery.atlas.field",
              name: null,
              geometry: { type: "mesh", mesh: generated.mesh },
              material: null,
              attachedBone: null,
              transform: null,
            },
          ]
        : [],
    },
    realization: {
      complete: generated.complete,
      approximationQualified: generated.approximationQualified,
      diagnostics: generated.diagnostics,
      counts: generated.counts,
    },
    primitiveRanges: generated.primitiveRanges,
  };
  return { ...realization, value };
}
