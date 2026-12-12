import type { IFluidSurfaceCell } from "./IFluidSurfaceCell";

/** Fixed inputs shared by all surface reads of an admitted fluid domain. */
export interface IFluidSurfaceGrid {
  readonly domain: string;
  readonly originY: number;
  readonly bed: readonly number[];
  readonly dry: number;
  readonly positions: readonly number[];
  readonly uvs: readonly number[];
  readonly cells: readonly IFluidSurfaceCell[];
}
