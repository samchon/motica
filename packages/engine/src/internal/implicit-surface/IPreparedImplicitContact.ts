import type { IImplicitProjector } from "./IImplicitProjector";

/** Immutable membership and shared rest excess of fitted regions. */
export interface IPreparedImplicitContact {
  readonly members: readonly Int32Array[];
  instantiate(): IImplicitProjector;
}
