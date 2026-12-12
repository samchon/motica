import type { IPrepareMountOffFloorPlaced } from "./IPrepareMountOffFloorPlaced";

/**
 * A stance's prepared floor placement, in action seconds.
 */
export type PrepareMountOffFloorRead = (t: number) => IPrepareMountOffFloorPlaced;
