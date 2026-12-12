import type { ICollisionTopology } from "./ICollisionTopology";
import type { ITopologyInput } from "./ITopologyInput";

/**
 * A bound geometry's latest topology reading and its source revision; a
 * geometry without positions reads `null` for both.
 */
export interface IPreparedTopology {
  readonly input: ITopologyInput | null;
  readonly topology: ICollisionTopology | null;
}
