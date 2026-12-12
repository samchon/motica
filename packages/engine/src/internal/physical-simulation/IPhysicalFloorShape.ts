import type { prepareReadPhysicalFloorEscape } from "../physical-shape-reads/prepareReadPhysicalFloorEscape";

/** A named collider and its prepared floor-domain test. */
export interface IPhysicalFloorShape {
  readonly id: string;
  readonly escape: ReturnType<typeof prepareReadPhysicalFloorEscape>;
}
