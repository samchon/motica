import type { IPrepareMountOffFloorPlaced } from "./IPrepareMountOffFloorPlaced";

/**
 * One prepared interval read by its share.
 */
export type MountOffInterval = (u: number) => IPrepareMountOffFloorPlaced;
