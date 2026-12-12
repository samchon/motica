import type { IBuildingPlansLevel } from "./IBuildingPlansLevel";
import type { IBuildingWallJoints } from "./IBuildingWallJoints";
import type { IBuildingWallsWall } from "./IBuildingWallsWall";

/** A storey with its shared walls, bound openings and cut joint geometry. */
export interface IBuildingPreparedLevel extends IBuildingPlansLevel {
  readonly walls: IBuildingWallsWall[];
  readonly joints: IBuildingWallJoints;
}
