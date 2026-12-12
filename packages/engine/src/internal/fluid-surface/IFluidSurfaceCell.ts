/** A nonsolid cell and its fixed addresses in the render and simulation grids. */
export interface IFluidSurfaceCell {
  readonly index: number;
  readonly corners: readonly [number, number, number, number];
  readonly westFace: number;
  readonly northFace: number;
}
