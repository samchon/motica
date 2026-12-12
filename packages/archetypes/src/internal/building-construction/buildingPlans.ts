import type { IAutoMovieArchetypeError, IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";

import type { AutoMovieArchetypeEnvironment } from "../../environments/AutoMovieArchetypeEnvironment";
import type { IBuildingPlansLevel } from "./IBuildingPlansLevel";
import type { IBuildingPlansPlan } from "./IBuildingPlansPlan";
import type { IBuildingPlansRegion } from "./IBuildingPlansRegion";
import type { IBuildingPlansRoom } from "./IBuildingPlansRoom";
import type { IBuildingPlansStair } from "./IBuildingPlansStair";
import type { IBuildingPreparedLevel } from "./IBuildingPreparedLevel";
import { admitBuildingId } from "./admitBuildingId";
import { buildingInteriorsMeet } from "./buildingInteriorsMeet";
import { buildingWalkable } from "./buildingWalkable";
import { buildingWalls } from "./buildingWalls";
import { draftBuildingRegion } from "./draftBuildingRegion";
import { positiveBuildingMetres } from "./positiveBuildingMetres";
import { planBuildingWallJoints } from "./planBuildingWallJoints";
import { prepareBuildingStair } from "./prepareBuildingStair";
import { refuseBuildingInput } from "./refuseBuildingInput";

/**
 * Admit room footprints and storey elevations into a reusable local plan.
 *
 * Positive-area overlap excludes rooms at the same level. Edge and vertex
 * contact remain available to the shared wall construction.
 *
 * @param props Building-local authoring input, in metres.
 * @returns The normalized plan or the input that prevented complete
 *   construction of its rooms and openings.
 */
export function buildingPlans(
  props: AutoMovieArchetypeEnvironment.IBuildingProps,
): IAutoMovieResult<IBuildingPlansPlan, IAutoMovieArchetypeError | IAutoMovieGeometryError, null> {
  const color: string = props.color ?? "#c1b7a5";
  if (props.type === "exterior") {
    const region = draftBuildingRegion(props.footprint, "facade.footprint");
    if (!region.success) return region;
    const height = positiveBuildingMetres(props.height, "facade.height");
    if (!height.success) return height;
    return { success: true, value: { kind: "facade", region: region.value, height: height.value, color } };
  }

  const wallWidth = positiveBuildingMetres(
    props.wallThickness ?? 0.15,
    "wallThickness",
  );
  if (!wallWidth.success) return wallWidth;
  const slabHeight = positiveBuildingMetres(
    props.slabThickness ?? 0.18,
    "slabThickness",
  );
  if (!slabHeight.success) return slabHeight;
  const wall: number = wallWidth.value;
  const slab: number = slabHeight.value;
  const levels: IBuildingPlansLevel[] = [];
  const ids: Set<string> = new Set();
  if (props.levels.length === 0)
    return refuseBuildingInput("building.levels", props.levels.length, "building.levels is empty", "Give the building at least one level.");
  for (const level of props.levels) {
    const named = admitBuildingId(level.id, ids, "building.levels");
    if (!named.success) return named;
    const path: string = `level "${level.id}"`;
    const previous: IBuildingPlansLevel | undefined = levels.at(-1);
    // Every storey owns a floor slab below it and a ceiling slab above it.
    const minimum: number =
      previous === undefined
        ? 0
        : previous.elevation + previous.height + 2 * slab;
    const elevation: number = level.elevation ?? minimum;
    const admittedHeight = positiveBuildingMetres(
      level.height ?? 2.8,
      `${path}.height`,
    );
    if (!admittedHeight.success) return admittedHeight;
    const height: number = admittedHeight.value;
    if (previous !== undefined && elevation < minimum)
      return refuseBuildingInput(`${path}.elevation`, elevation,
        `${path}.elevation must clear the previous storey and both slabs`,
        "Raise the level above the previous storey and its slab.",
        { kind: "range", minimum, maximum: null, unit: "m" },
      );
    const names: Set<string> = new Set();
    const rooms: IBuildingPlansRoom[] = [];
    for (const [id, footprint] of Object.entries(level.rooms)) {
      const named = admitBuildingId(id, names, `${path}.rooms`);
      if (!named.success) return named;
      const drafted = draftBuildingRegion(
        footprint,
        `${path}.rooms.${id}`,
      );
      if (!drafted.success) return drafted;
      const region: IBuildingPlansRegion = drafted.value;
      for (const other of rooms)
        if (buildingInteriorsMeet(region, other.region))
          return refuseBuildingInput(`${path}.rooms.${id}`, footprint,
            `${path}: rooms "${other.id}" and "${id}" have overlapping interiors`,
            "Move one of the rooms so their interiors are disjoint.",
          );
      rooms.push({ id, region, support: region });
    }
    if (rooms.length === 0)
      return refuseBuildingInput(`${path}.rooms`, rooms.length, `${path}.rooms is empty`, "Give the level at least one room.");
    const openings: AutoMovieArchetypeEnvironment.IBuildingOpening[] =
      structuredClone([...(level.openings ?? [])]);
    for (const opening of openings) {
      const named = admitBuildingId(opening.id, names, `${path}.openings`);
      if (!named.success) return named;
      const { from, to } = opening.between;
      if (
        from === to ||
        !rooms.some((room: IBuildingPlansRoom): boolean => room.id === from) ||
        (to !== null &&
          !rooms.some((room: IBuildingPlansRoom): boolean => room.id === to))
      )
        return refuseBuildingInput(`${path}.openings.${opening.id}`, opening.between,
          `${path}.openings.${opening.id} names an invalid room pair`,
          "Name distinct rooms on this level or the building exterior.",
        );
    }
    levels.push({ id: level.id, elevation, height, rooms, openings });
  }
  const stairs: IBuildingPlansStair[] = [];
  const stairNames: Set<string> = new Set();
  for (const stair of props.stairs ?? []) {
    const named = admitBuildingId(stair.id, stairNames, "building.stairs");
    if (!named.success) return named;
    const prepared = prepareBuildingStair(stair, levels);
    if (!prepared.success) return prepared;
    stairs.push(prepared.value);
  }
  const preparedLevels: IBuildingPreparedLevel[] = [];
  for (const level of levels) {
    for (const room of level.rooms) {
      const floor: IBuildingPlansRegion = room.floor ?? room.region;
      const support = buildingWalkable(
        room.region.rings,
        floor.rings,
        floor.anchor,
        wall / 2,
        `level "${level.id}".rooms.${room.id}`,
      );
      if (!support.success) return support;
      room.support = support.value;
    }
    const walls = buildingWalls(level);
    if (!walls.success) return walls;
    preparedLevels.push({
      ...level,
      walls: walls.value,
      joints: planBuildingWallJoints(walls.value, wall),
    });
  }
  return {
    success: true,
    value: { kind: "plan", levels: preparedLevels, stairs, wall, slab, color },
  };
}
