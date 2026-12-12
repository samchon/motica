import { AutoMovieEngineRandom, AutoMovieEngineSpace } from "@automovie/engine";
import type {
  IAutoMovieEnvironmentModule,
  IAutoMovieHeightRule,
  IAutoMovieTerrainRecipe,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import type { ITerrainBase } from "./ITerrainBase";
import type { ITerrainGradePoint } from "./ITerrainGradePoint";
import { prepareTerrainNoiseBase } from "./prepareTerrainNoiseBase";

/**
 * Define an analytic base without allocating the sampled relief record.
 *
 * @param context The terrain's world placement and seed.
 * @param recipe The parcel's recipe, level when it gives no relief.
 * @returns A level or planar rule, or a seeded rolling or noise sampler with
 *   its first bake pitch.
 */
export function prepareTerrainBase(
  context: IAutoMovieEnvironmentModule.IContext,
  recipe: IAutoMovieTerrainRecipe,
): AutoMovieArchetype.IAdmission<ITerrainBase> {
  const origin: IAutoMovieVector3 = context.frame.translation;
  const relief: IAutoMovieTerrainRecipe.IRelief = recipe.relief ?? {
    kind: "level",
  };
  const base: number = origin.y + (relief.height ?? 0);
  if (relief.kind === "rolling") {
    const { amplitude, wavelength }: typeof relief = relief;
    if (amplitude <= 0 || wavelength <= 0)
      return refuseArchetypeOperation({
      archetype: context.id, kind: "parameter",
      axis: amplitude <= 0 ? "relief.amplitude" : "relief.wavelength",
      value: amplitude <= 0 ? amplitude : wavelength,
      reason: `Terrain "${context.id}" requires positive rolling amplitude and wavelength.`,
      fix: "Choose a positive amplitude and wavelength in metres.",
    });
    const random: ReturnType<typeof AutoMovieEngineRandom.createRandom> =
      AutoMovieEngineRandom.createRandom(
        AutoMovieEngineRandom.deriveSeed(String(context.seed ?? 0), "terrain"),
      );
    const phaseX: number = 2 * Math.PI * random.float(0);
    const phaseZ: number = 2 * Math.PI * random.float(1);
    const frequency: number = (2 * Math.PI) / wavelength;
    const value: ITerrainBase = {
      rule: undefined,
      // Eight samples per sinusoidal wavelength supply initial spatial resolution before the cell error check.
      pitch: wavelength / 8,
      sample: ({ x, z }: ITerrainGradePoint): number =>
        base +
        amplitude *
          Math.sin(frequency * (x - origin.x) + phaseX) *
          Math.cos(frequency * (z - origin.z) + phaseZ),
    };
    return { success: true, value };
  }
  if (relief.kind === "noise")
    return prepareTerrainNoiseBase(context, relief, base);
  const rule: IAutoMovieHeightRule =
    relief.kind === "level"
      ? { kind: "constant", value: base }
      : {
          kind: "plane",
          originHeight:
            base -
            relief.slope.risePerX * origin.x -
            relief.slope.risePerZ * origin.z,
          slopeX: relief.slope.risePerX,
          slopeZ: relief.slope.risePerZ,
        };
  const height: (x: number, z: number) => number =
    AutoMovieEngineSpace.prepareSurfaceHeightAt({ height: rule });
  const value: ITerrainBase = {
    rule,
    pitch: Infinity,
    sample: ({ x, z }: ITerrainGradePoint): number => height(x, z),
  };
  return { success: true, value };
}
