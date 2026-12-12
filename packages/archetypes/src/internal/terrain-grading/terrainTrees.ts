import { AutoMovieEngineRandom } from "@automovie/engine";
import type {
  IAutoMovieResult,
  IAutoMovieArchetypeError,
  IAutoMovieEnvironmentModule,
  IAutoMovieHeightRule,
  IAutoMoviePlanarPoint,
  IAutoMovieTerrainRecipe,
  IAutoMovieVector3,
} from "@automovie/interface";

import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { deriveArchetypeSeed } from "../seeded-parameters/deriveArchetypeSeed";
import { createTreeArchetype } from "../vegetation-geometry/createTreeArchetype";
import { requireStockArchetype } from "../seeded-parameters/requireStockArchetype";
import type { ITerrainVegetation } from "./ITerrainVegetation";

/**
 * Create compact vegetation disks with a shared grounded model prototype.
 *
 * A count outside one to 100,000, the instance set's slot budget, is a
 * `parameter` refusal of the terrain occurrence at `trees.<name>.count` with
 * that range as its feasible value.
 *
 * @param context The placed scope and independent seed.
 * @param recipe Named disks and parcel extent in local plan metres.
 * @param ground The accepted authoritative world-Y rule.
 * @param protectedArea Query for the first pad, route or hole within a disk.
 * @returns The admitted prototypes and scatter laws with any disk-specific
 *   refusal.
 */
export function terrainTrees(
  context: IAutoMovieEnvironmentModule.IContext,
  recipe: IAutoMovieTerrainRecipe,
  ground: IAutoMovieHeightRule,
  protectedArea: (
    center: IAutoMoviePlanarPoint,
    radius: number,
  ) => string | null,
): IAutoMovieResult<ITerrainVegetation, IAutoMovieArchetypeError, ITerrainVegetation | null> {
  const output: ITerrainVegetation = { instanceSets: [], models: [] };
  const errors: IAutoMovieArchetypeError[] = [];
  const origin: IAutoMovieVector3 = context.frame.translation;
  for (const [name, trees] of Object.entries(recipe.trees ?? {})) {
    const id: string = `${context.id}/trees/${name}`;
    const scale: number = trees.scale ?? 1;
    const { x, z }: IAutoMovieTerrainRecipe.IXzPoint = trees.center;
    const prior: number = errors.length;
    for (const field of ["radius", "scale"] as const) {
      const dimension: number = field === "radius" ? trees.radius : scale;
      if (dimension <= 0)
        reject(name, field, dimension,
          `Terrain trees "${id}" need geometry, positive radius and scale, and a count from one to 100,000.`,
          "Give the disk a positive radius and scale.",
        );
    }
    // The count's range is the instance set's slot budget.
    if (trees.count < 1 || trees.count > 100_000) {
      errors.push(createArchetypeError({
        kind: "parameter",
        archetype: context.id,
        axis: `trees.${name}.count`,
        value: trees.count,
        feasible: { kind: "range", minimum: 1, maximum: 100_000, unit: "" },
        reason: `Terrain trees "${id}" need geometry, positive radius and scale, and a count from one to 100,000.`,
        fix: "set a count from 1 to 100000",
      }));
    }
    if (errors.length !== prior) continue;
    const seed: string = AutoMovieEngineRandom.deriveSeed(
      String(context.seed ?? 0),
      "trees",
      name,
    );
    const modelId: string = `${id}/prototype`;
    const prototype: Extract<ReturnType<typeof createTreeArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"] =
      requireStockArchetype(createTreeArchetype(
        { id: modelId, kind: "whiteOak" },
        deriveArchetypeSeed(context.seed ?? 0, "trees", name),
      ));
    const radius: number =
      trees.radius + (prototype.dimensions.dbh! * scale) / 2;
    if (
      x - radius < 0 ||
      z - radius < 0 ||
      x + radius > recipe.size.width ||
      z + radius > recipe.size.depth
    ) {
      reject(name, "center", trees.center,
        `Terrain trees "${id}" and their trunk clearance must fit inside the parcel.`,
        "Move the disk inward or reduce its radius.",
      );
      continue;
    }
    const center: IAutoMoviePlanarPoint = { x: origin.x + x, y: origin.z + z };
    const exclusion: string | null = protectedArea(center, radius);
    if (exclusion !== null) {
      reject(name, "center", trees.center,
        `Terrain trees "${id}" can reach protected feature "${exclusion}".`,
        "Move the disk or reduce its radius so it clears the protected feature.",
      );
      continue;
    }
    output.models.push({ ...prototype });
    output.instanceSets.push({
      id,
      model: modelId,
      count: trees.count,
      layout: { kind: "scatter", radius: trees.radius, ground },
      anchor: { x: center.x, y: 0, z: center.y },
      facingDeg: 0,
      seed: AutoMovieEngineRandom.createRandom(seed).uint32(0),
      variation: {
        scale: { min: scale, max: scale },
        palette: ["#ffffff"],
        traits: [],
      },
    });
  }
  return errors.length === 0
    ? { success: true, value: output }
    : { success: false, value: output.instanceSets.length === 0 ? null : output, errors };

  function reject(name: string, field: string, value: unknown, reason: string, fix: string): void {
    errors.push(createArchetypeError({
      kind: "parameter", archetype: context.id, axis: `trees.${name}.${field}`, value, reason, fix,
    }));
  }
}
