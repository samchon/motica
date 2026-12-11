import type {
  IAutoMovieEnvironmentItem,
  IAutoMovieEnvironmentContribution,
  IAutoMovieEnvironmentModule,
  IAutoMovieError,
  IAutoMovieFootprint,
  IAutoMovieHeightRule,
  IAutoMovieSpace,
  IAutoMovieSurface,
  IAutoMovieTerrainRecipe,
  IAutoMovieTransform,
  IAutoMovieConstraintValidation,
  IAutoMovieVector3,
  IAutoMovieWorldRoute,
  IAutoMovieWorldSurface,
} from "@automovie/interface";
import {
  AutoMovieEngineMath,
  AutoMovieEngineProductionValidation,
  AutoMovieEngineSpace,
} from "@automovie/engine";

import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import type { ITerrainBase } from "./ITerrainBase";
import type { ITerrainGrades } from "./ITerrainGrades";
import type { ITerrainSurface } from "./ITerrainSurface";
import { TERRAIN_EARTH } from "./TERRAIN_EARTH";
import { TERRAIN_MESH_TOLERANCE } from "./TERRAIN_MESH_TOLERANCE";
import { TERRAIN_WATER } from "./TERRAIN_WATER";
import { admitTerrainRoute } from "./admitTerrainRoute";
import { frameTerrainRouteEnd } from "./frameTerrainRouteEnd";
import { prepareTerrainBase } from "./prepareTerrainBase";
import { prepareTerrainGrades } from "./prepareTerrainGrades";
import { selectTerrainHeight } from "./selectTerrainHeight";
import { splitTerrainWorldSurface } from "./splitTerrainWorldSurface";
import { terrainTrees } from "./terrainTrees";
import { terrainWoods } from "./terrainWoods";

/** Create a world-aligned terrain module with named placement and route frames. */
export function terrainEnvironmentArchetype(
  recipe: IAutoMovieTerrainRecipe,
): IAutoMovieEnvironmentItem["use"] {
  return (
    context: IAutoMovieEnvironmentModule.IContext,
  ): IAutoMovieEnvironmentModule.IResult => {
    const origin: IAutoMovieVector3 = context.frame.translation;
    const { x, y, z, w }: IAutoMovieTransform["rotation"] =
      context.frame.rotation;
    if (x !== 0 || y !== 0 || z !== 0 || Math.abs(w) !== 1)
      return refuseArchetypeOperation({
        kind: "site", archetype: context.id, axis: "frame.rotation", value: context.frame.rotation,
        reason: `Terrain "${context.id}" must be placed without rotation in the world-aligned plan.`,
        fix: "Use an unrotated frame and author the layout in its plan coordinates.",
      });
    const { width, depth }: IAutoMovieTerrainRecipe.ISize = recipe.size;
    const right: number = origin.x + width;
    const far: number = origin.z + depth;
    const tolerance: number = recipe.meshTolerance ?? TERRAIN_MESH_TOLERANCE;
    if (right <= origin.x || far <= origin.z || tolerance <= 0)
      return refuseArchetypeOperation({
        kind: "parameter", archetype: context.id, axis: tolerance <= 0 ? "meshTolerance" : "size",
        value: tolerance <= 0 ? tolerance : recipe.size,
        reason: `Terrain "${context.id}" requires a representable positive extent and mesh tolerance.`,
        fix: "Choose a positive tolerance and a parcel extent representable at its world origin.",
      });

    const relief: ReturnType<typeof prepareTerrainBase> = prepareTerrainBase(context, recipe);
    if (!relief.success) return relief;
    const base: ITerrainBase = relief.value;
    const prepared: ReturnType<typeof prepareTerrainGrades> = prepareTerrainGrades(
      context,
      recipe,
      base.sample,
    );
    if (!prepared.success) return { ...prepared, warnings: [...(relief.warnings ?? []), ...(prepared.warnings ?? [])] };
    const grades: ITerrainGrades = prepared.value;
    const selected: ReturnType<typeof selectTerrainHeight> = selectTerrainHeight(
      context,
      recipe,
      tolerance,
      base,
      grades,
    );
    const warnings: IAutoMovieError[] = [
      ...(relief.warnings ?? []),
      ...(prepared.warnings ?? []),
      ...(selected.warnings ?? []),
    ];
    if (!selected.success) return { ...selected, warnings };
    const rule: IAutoMovieHeightRule = selected.value;
    function ring(
      points: readonly IAutoMovieTerrainRecipe.IXzPoint[],
    ): IAutoMovieVector3[] {
      return points.map(
        ({ x, z }: IAutoMovieTerrainRecipe.IXzPoint): IAutoMovieVector3 => ({
          x: origin.x + x,
          y: 0,
          z: origin.z + z,
        }),
      );
    }
    const outer: IAutoMovieVector3[] = ring([
      { x: 0, z: 0 },
      { x: width, z: 0 },
      { x: width, z: depth },
      { x: 0, z: depth },
    ]);
    const landHoles: IAutoMovieVector3[][] = [
      ...(recipe.holes ?? []).map(ring),
      ...grades.cuts,
    ];
    const inlays: ITerrainSurface[] = Object.entries(
      recipe.regions ?? {},
    ).map(
      ([name, region]: [
        string,
        IAutoMovieTerrainRecipe.IRegion,
      ]): ITerrainSurface => ({
        id: `${context.id}/regions/${name}`,
        kind: "floor",
        polygon: ring(region.outline),
        height: rule,
        color: region.color,
      }),
    );
    const water: ITerrainSurface[] = Object.entries(recipe.water ?? {}).map(
      ([name, feature]: [
        string,
        IAutoMovieTerrainRecipe.IWater,
      ]): ITerrainSurface => ({
        id: `${context.id}/water/${name}`,
        kind: "floor",
        polygon: ring(feature.outline),
        height: { kind: "constant", value: origin.y + feature.height },
        color:
          feature.color ??
          AutoMovieEngineMath.srgbHexToLinearColor(TERRAIN_WATER),
      }),
    );
    landHoles.push(
      ...water.map(
        (surface: IAutoMovieSurface): IAutoMovieVector3[] => surface.polygon,
      ),
    );
    const ground: ITerrainSurface = {
      id: `${context.id}/ground`,
      kind: "floor",
      polygon: outer,
      holes: [
        ...landHoles,
        ...inlays.map(
          (surface: IAutoMovieSurface): IAutoMovieVector3[] =>
            surface.polygon,
        ),
      ],
      height: rule,
      color:
        recipe.color ?? AutoMovieEngineMath.srgbHexToLinearColor(TERRAIN_EARTH),
    };
    const surfaces: ITerrainSurface[] = [ground, ...inlays, ...water];
    const space: IAutoMovieSpace = {
      id: context.id,
      surfaces,
      walkable: [
        ground.id,
        ...inlays.map((surface: IAutoMovieSurface): string => surface.id),
      ],
    };
    const validation: IAutoMovieConstraintValidation =
      AutoMovieEngineProductionValidation.validateSpace({ space });
    warnings.push(...(validation.warnings ?? []));
    if (!validation.success) return { ...validation, value: null, warnings };
    const land: IAutoMovieFootprint = AutoMovieEngineSpace.surfaceFootprint({
      ...ground,
      holes: landHoles,
    });
    const anchors: Record<string, IAutoMovieTransform> = Object.create(null);
    const errors: IAutoMovieError[] = [];
    const routes: IAutoMovieWorldRoute[] = [];
    for (const path of grades.paths) {
        const admitted = admitTerrainRoute(path, land, rule);
        warnings.push(...(admitted.warnings ?? []));
        if (!admitted.success) {
          errors.push(...admitted.errors);
          continue;
        }
        anchors[`paths/${path.name}/start`] = frameTerrainRouteEnd(
          path,
          rule,
          0,
          1,
        );
        anchors[`paths/${path.name}/end`] = frameTerrainRouteEnd(
          path,
          rule,
          path.points.length - 1,
          -1,
        );
        routes.push({
          id: path.id,
          waypoints: path.points.map(
            ({
              x: px,
              z: pz,
            }: IAutoMovieVector3): { x: number; z: number } => ({
              x: px,
              z: pz,
            }),
          ),
          allowedFormationWidth: path.radius * 2,
        });
    }
    const contains: (x: number, z: number) => boolean =
      AutoMovieEngineSpace.prepareFootprintContains(land);
    const heightAt: (x: number, z: number) => number =
      AutoMovieEngineSpace.prepareSurfaceHeightAt({ height: rule });
    for (const [name, { x, z }] of Object.entries(recipe.amenities ?? {})) {
      const wx: number = origin.x + x;
      const wz: number = origin.z + z;
      if (!contains(wx, wz)) {
        errors.push(createArchetypeError({
          kind: "site", archetype: context.id, axis: `amenities.${name}`, value: { x, z },
          reason: `Terrain amenity "${context.id}/amenities/${name}" must rest on parcel land.`,
          fix: "Move the amenity onto the parcel's usable land.",
        }));
        continue;
      }
      anchors[`amenities/${name}`] = {
        ...context.frame,
        translation: {
          x: wx,
          y: heightAt(wx, wz),
          z: wz,
        },
      };
    }
    const trees: ReturnType<typeof terrainTrees> = terrainTrees(
      context,
      recipe,
      rule,
      grades.protectedArea,
    );
    const woods: ReturnType<typeof terrainWoods> = terrainWoods(
      context,
      recipe,
      rule,
      grades.protectedArea,
    );
    warnings.push(...(trees.warnings ?? []), ...(woods.warnings ?? []));
    if (!trees.success) errors.push(...trees.errors);
    if (!woods.success) errors.push(...woods.errors);
    const value: IAutoMovieEnvironmentContribution = {
      anchors,
      spaces: [space],
      routes,
      surfaces: surfaces.flatMap(
        (surface: ITerrainSurface): IAutoMovieWorldSurface[] =>
          splitTerrainWorldSurface(
            surface,
            space.walkable.includes(surface.id),
          ),
      ),
      instanceSets: [...(trees.value?.instanceSets ?? []), ...(woods.value?.instanceSets ?? [])],
      models: [...(trees.value?.models ?? []), ...(woods.value?.models ?? [])],
    };
    return errors.length === 0 ? { success: true, value, warnings } : { success: false, value, errors, warnings };
  };
}
