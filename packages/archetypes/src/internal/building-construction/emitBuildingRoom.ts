import {
  AutoMovieEngineBeat,
  AutoMovieEngineQuaternion,
  AutoMovieEngineTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieBuiltEnvironment,
  IAutoMovieGeometryError,
  IAutoMovieProfilePoint,
  IAutoMovieResult,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { BUILDING_FLOOR_COLOR } from "./BUILDING_FLOOR_COLOR";
import type { IBuildingPlansLevel } from "./IBuildingPlansLevel";
import type { IBuildingPlansRegion } from "./IBuildingPlansRegion";
import type { IBuildingPlansRoom } from "./IBuildingPlansRoom";
import { buildingPrismCells } from "./buildingPrismCells";
import { buildingRegionModel } from "./buildingRegionModel";

/**
 * Record the logical enclosure, staged slabs and support of one admitted room.
 */
export function emitBuildingRoom(
  environment: IAutoMovieBuiltEnvironment,
  anchors: Record<string, IAutoMovieTransform>,
  parent: string,
  level: IBuildingPlansLevel,
  room: IBuildingPlansRoom,
  thickness: number,
  color: string,
  root: IAutoMovieTransform,
): IAutoMovieResult<null, IAutoMovieGeometryError> {
  const warnings: IAutoMovieGeometryError[] = [];
  const name: string = `${level.id}/${room.id}`;
  const region: IBuildingPlansRegion = room.floor ?? room.region;
  const origin: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    room.support.anchor.x,
    level.elevation,
    room.support.anchor.y,
  );
  const world: IAutoMovieTransform = AutoMovieEngineTransform.of(
    AutoMovieEngineBeat.placeTransformedPoint(root, origin),
    root.rotation,
  );
  anchors[name] = world;
  const rings: IAutoMovieVector3[][] = room.support.rings.map(
    (ring: IAutoMovieProfilePoint[]): IAutoMovieVector3[] =>
      ring.map((point: IAutoMovieProfilePoint): IAutoMovieVector3 =>
        AutoMovieEngineBeat.placeTransformedPoint(
          root,
          AutoMovieEngineVector3.create(point.x, level.elevation, point.y),
        ),
      ),
  );
  environment.spaces.push({
    id: name,
    kind: "room",
    parent,
    cells: buildingPrismCells(
      room.region.region,
      root,
      level.elevation,
      level.height,
    ),
  });
  const floorId: string = `${environment.id}/${name}/floor`;
  environment.surfaces.push({
    space: name,
    surface: {
      id: floorId,
      kind: "floor",
      polygon: rings[0]!,
      ...(rings.length === 1 ? {} : { holes: rings.slice(1) }),
      height: { kind: "constant", value: world.translation.y },
    },
  });
  environment.walkable.push(floorId);
  const slabs: ReadonlyArray<
    readonly [string, number, IBuildingPlansRegion, string]
  > = [
    ["floor", level.elevation - thickness / 2, region, BUILDING_FLOOR_COLOR],
    [
      "ceiling",
      level.elevation + level.height + thickness / 2,
      room.ceiling ?? room.region,
      color,
    ],
  ];
  const rotation: IAutoMovieTransform["rotation"] = AutoMovieEngineQuaternion.prepareAxisAngle(
    AutoMovieEngineVector3.create(1, 0, 0),
  )(90);
  for (const [kind, y, plate, swatch] of slabs) {
    const id: string = `${name}/${kind}`;
    const model = buildingRegionModel(
      `${environment.id}/${id}`,
      kind,
      plate.region,
      thickness,
      swatch,
    );
    if (model.warnings !== undefined) warnings.push(...model.warnings);
    if (!model.success) return { ...model, warnings };
    environment.models.push(model.value);
    environment.elements.push({
      id,
      kind,
      parent,
      space: name,
      transform: AutoMovieEngineTransform.of(
        AutoMovieEngineVector3.create(0, y, 0),
        rotation,
      ),
      model: model.value.id,
    });
  }
  return { success: true, value: null, warnings };
}
