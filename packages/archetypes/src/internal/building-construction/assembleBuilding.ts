import { AutoMovieEngineBuiltEnvironmentWorkflow } from "@automovie/engine";
import type {
  IAutoMovieEnvironmentModule,
  IAutoMovieError,
} from "@automovie/interface";

import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { BUILDING_ROOT } from "./BUILDING_ROOT";
import type { IBuildingAssembly } from "./IBuildingAssembly";
import type { IBuildingPlansPlan } from "./IBuildingPlansPlan";
import { addBuildingElement } from "./addBuildingElement";
import { addBuildingWall } from "./addBuildingWall";
import { addBuildingWallJoints } from "./addBuildingWallJoints";
import { buildingFrame } from "./buildingFrame";
import { buildingHorizontalPlate } from "./buildingHorizontalPlate";
import { buildingRegionModel } from "./buildingRegionModel";
import { emitBuildingRoom } from "./emitBuildingRoom";
import { emitBuildingStair } from "./emitBuildingStair";

/**
 * Lower an admitted upright building plan to normal stage, runtime and anchor
 * records.
 */
export function assembleBuilding(
  plan: IBuildingPlansPlan,
  context: IAutoMovieEnvironmentModule.IContext,
): IAutoMovieEnvironmentModule.IResult {
  const warnings: IAutoMovieError[] = [];
  const assembly: IBuildingAssembly = {
    environment: {
      id: context.id,
      version: 1,
      units: "meter",
      buildings: [
        { id: BUILDING_ROOT, element: BUILDING_ROOT, space: BUILDING_ROOT },
      ],
      models: [],
      modelReferences: [],
      elements: [
        {
          id: BUILDING_ROOT,
          kind: "building",
          parent: null,
          transform: context.frame,
          model: null,
          space: BUILDING_ROOT,
        },
      ],
      spaces: [{ id: BUILDING_ROOT, kind: "building", parent: null, cells: [] }],
      surfaces: [],
      walkable: [],
      boundaries: [],
      openings: [],
      connectors: [],
    },
    anchors: Object.create(null),
    props: [],
    clips: [],
  };
  if (plan.kind === "facade") {
    const model = buildingRegionModel(
      context.id + "/facade",
      "facade",
      plan.region.region,
      plan.height,
      plan.color,
    );
    if (model.warnings !== undefined) warnings.push(...model.warnings);
    if (!model.success) return { ...model, warnings };
    addBuildingElement(
      assembly,
      "facade",
      "facade",
      BUILDING_ROOT,
      buildingHorizontalPlate(plan.height / 2),
      model.value,
    );
  } else {
    for (const level of plan.levels) {
      for (const room of level.rooms) {
        const placed = emitBuildingRoom(
          assembly.environment,
          assembly.anchors,
          BUILDING_ROOT,
          level,
          room,
          plan.slab,
          plan.color,
          context.frame,
        );
        if (placed.warnings !== undefined) warnings.push(...placed.warnings);
        if (!placed.success) return { ...placed, warnings };
      }
      for (const [place, wall] of level.walls.entries()) {
        const placed = addBuildingWall(
          assembly,
          level,
          wall,
          plan.wall,
          plan.color,
          context,
          level.joints.trims[place] ?? { from: 0, to: 0 },
        );
        if (placed.warnings !== undefined) warnings.push(...placed.warnings);
        if (!placed.success) return { ...placed, warnings };
      }
      const placed = addBuildingWallJoints(assembly, level, level.joints, plan.color);
      if (placed.warnings !== undefined) warnings.push(...placed.warnings);
      if (!placed.success) return { ...placed, warnings };
    }
    for (const stair of plan.stairs) {
      const placed = emitBuildingStair(
        assembly.environment,
        BUILDING_ROOT,
        context.frame,
        stair,
      );
      warnings.push(...(placed.warnings ?? []));
      if (!placed.success) return { ...placed, warnings };
      assembly.anchors[`stairs/${stair.id}/from`] =
        AutoMovieArchetypeFrame.compose(
          context.frame,
          buildingFrame(stair.endpoints[0]),
        );
      assembly.anchors[`stairs/${stair.id}/to`] =
        AutoMovieArchetypeFrame.compose(
          context.frame,
          buildingFrame(stair.endpoints[1]),
        );
    }
  }
  const lowered = AutoMovieEngineBuiltEnvironmentWorkflow.lowerBuiltEnvironment(assembly.environment);
  warnings.push(...(lowered.warnings ?? []));
  if (!lowered.success) return { ...lowered, warnings };
  return { ...lowered, warnings, value: {
    ...lowered.value,
    anchors: assembly.anchors,
    ...(assembly.props.length === 0 ? {} : { props: assembly.props }),
    ...(assembly.clips.length === 0 ? {} : { objectMotions: assembly.clips }),
  } };
}
