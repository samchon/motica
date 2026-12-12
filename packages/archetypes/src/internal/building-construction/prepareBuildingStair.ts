import type { IAutoMovieArchetypeError, IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";

import type { AutoMovieArchetypeEnvironment } from "../../environments/AutoMovieArchetypeEnvironment";
import type { IAutoMovieArchetypeEnvironmentBuildingPoint } from "../../environments/IAutoMovieArchetypeEnvironmentBuildingPoint";
import type { IBuildingPlansLevel } from "./IBuildingPlansLevel";
import type { IBuildingPlansRoom } from "./IBuildingPlansRoom";
import type { IBuildingPlansStair } from "./IBuildingPlansStair";
import { addBuildingSlabCut } from "./addBuildingSlabCut";
import { positiveBuildingMetres } from "./positiveBuildingMetres";
import { refuseBuildingInput } from "./refuseBuildingInput";

/**
 * Resolve the levels and apply one stair corridor as both required slab holes.
 */
export function prepareBuildingStair(
  stair: AutoMovieArchetypeEnvironment.IBuildingStair,
  levels: readonly IBuildingPlansLevel[],
): IAutoMovieResult<IBuildingPlansStair, IAutoMovieArchetypeError | IAutoMovieGeometryError, null> {
  const path: string = `building.stairs.${stair.id}`;
  const lowerIndex: number = levels.findIndex(
    (level: IBuildingPlansLevel): boolean => level.id === stair.from.level,
  );
  const lower: IBuildingPlansLevel | undefined = levels[lowerIndex];
  const upper: IBuildingPlansLevel | undefined = levels[lowerIndex + 1];
  const room: IBuildingPlansRoom | undefined = lower?.rooms.find(
    (candidate: IBuildingPlansRoom): boolean =>
      candidate.id === stair.from.room,
  );
  const landing: IBuildingPlansRoom | undefined = upper?.rooms.find(
    (candidate: IBuildingPlansRoom): boolean => candidate.id === stair.to.room,
  );
  if (
    lower === undefined ||
    upper?.id !== stair.to.level ||
    room === undefined ||
    landing === undefined
  )
    return refuseBuildingInput(
      path, { from: stair.from, to: stair.to },
      `${path} must name rooms on adjacent levels in ascending order`,
      "Name a room on each of two successive levels.",
    );
  const admittedWidth = positiveBuildingMetres(stair.width, `${path}.width`);
  if (!admittedWidth.success) return admittedWidth;
  const width: number = admittedWidth.value;
  const { from, to } = stair.run;
  const dx: number = to.x - from.x;
  const dz: number = to.z - from.z;
  const admittedRun = positiveBuildingMetres(Math.hypot(dx, dz), `${path}.run`);
  if (!admittedRun.success) return admittedRun;
  const run: number = admittedRun.value;
  // Rotating the along-run vector in the plan gives the same +X axis as
  // the span's right-handed +Z yaw. Use one corridor for both slab cuts.
  const x: number = ((dz / run) * width) / 2;
  const z: number = ((-dx / run) * width) / 2;
  const cut: readonly IAutoMovieArchetypeEnvironmentBuildingPoint[] = [
    { x: from.x - x, z: from.z - z },
    { x: from.x + x, z: from.z + z },
    { x: to.x + x, z: to.z + z },
    { x: to.x - x, z: to.z - z },
  ];
  const ceiling = addBuildingSlabCut(
    room.ceiling ?? room.region,
    cut,
    `${path}.ceiling`,
  );
  if (!ceiling.success) return ceiling;
  const floor = addBuildingSlabCut(
    landing.floor ?? landing.region,
    cut,
    `${path}.floor`,
  );
  if (!floor.success) return floor;
  room.ceiling = ceiling.value;
  landing.floor = floor.value;
  return {
    success: true,
    value: {
      id: stair.id,
      rooms: [`${lower.id}/${room.id}`, `${upper.id}/${landing.id}`],
      endpoints: [
        { x: from.x, y: lower.elevation, z: from.z },
        { x: to.x, y: upper.elevation, z: to.z },
      ],
      width,
      steps: stair.steps,
      clearHeight: Math.min(lower.height, upper.height),
    },
  };
}
