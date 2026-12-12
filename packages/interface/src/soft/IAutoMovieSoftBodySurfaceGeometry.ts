import type { IAutoMovieIndexedSoftCloth } from "./IAutoMovieIndexedSoftCloth";
import type { IAutoMovieSoftBodyDomain } from "./IAutoMovieSoftBodyDomain";
import type { IAutoMovieSoftBodyState } from "./IAutoMovieSoftBodyState";

/** Material topology and particle snapshot used for cloth surface extraction. */
export namespace IAutoMovieSoftBodySurfaceGeometry {
  /**
   * Borrowed topology and particle field for deriving fresh panel mesh arrays.
   * Two fixed triangles cover each lattice quad, UVs follow lattice coordinates
   * in [0, 1] with zero on a singleton axis, and area-weighted vertex normals
   * use +Y when their accumulated vector is zero. Indexed cloth retains its
   * authored triangles and UVs. Bounds include indexed
   * triangle vertices; a cord or point with no quads returns null bounds while
   * positions remain present.
   *
   * The extractor copies state.positions and reads state.step, but performs no
   * domain-id, layout or finite-value checks. Caller admission must establish a
   * compatible state and lattice. Direct-square normal arithmetic can overflow
   * or underflow. Inputs remain unchanged and no input reference is retained in
   * the fresh surface.
   */
  export interface IProps {
    /**
     * Admitted lattice dimensions or material indices, plus the output id.
     */
    domain: IAutoMovieSoftBodyDomain | IAutoMovieIndexedSoftCloth;

    /**
     * Compatible particle xyz positions in world metres and output step label.
     */
    state: Pick<IAutoMovieSoftBodyState, "positions" | "step">;
  }
}
