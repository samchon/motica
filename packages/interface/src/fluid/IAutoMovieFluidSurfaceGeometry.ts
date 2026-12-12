import type { IAutoMovieFluidDomain } from "./IAutoMovieFluidDomain";
import type { IAutoMovieFluidState } from "./IAutoMovieFluidState";
import type { IAutoMovieFluidSurface } from "./IAutoMovieFluidSurface";

/** Inputs to the engine's fluid free-surface projection. */
export namespace IAutoMovieFluidSurfaceGeometry {
  /**
   * Borrowed domain and solved state for deriving a fresh drawable free
   * surface.
   *
   * Numerical mesh derivation belongs to the engine; the viewer copies these
   * attributes into Float32 buffers. That projection does not preserve every
   * binary64 bit or establish rendered pixel equality.
   *
   * The state must belong to the admitted domain and share its lattice. The
   * projection checks their ids before averaging wet cell data to corners
   * and drawing the quads described in {@link IAutoMovieFluidSurface}.
   *
   * Neither input is mutated or retained. Returned mesh, flow and bounds values
   * belong to the caller.
   */
  export interface IProps {
    /**
     * Admitted grid, metre bed elevations, solidity and dry threshold; read
     * without modification.
     */
    domain: IAutoMovieFluidDomain;

    /**
     * Matching solved depth and staggered face-velocity arrays; state.step
     * labels the new surface.
     */
    state: IAutoMovieFluidState;
  }
}
