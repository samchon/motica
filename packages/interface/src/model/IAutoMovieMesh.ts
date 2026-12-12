import type { IAutoMovieMeshContact } from "./IAutoMovieMeshContact";
import type { IAutoMovieMeshMorphTarget } from "./IAutoMovieMeshMorphTarget";
import type { IAutoMovieMeshPhysicalVertices } from "./IAutoMovieMeshPhysicalVertices";
import type { IAutoMovieMeshSkin } from "./IAutoMovieMeshSkin";

/**
 * Explicit triangle-mesh geometry: imported, baked, or deterministically
 * generated.
 *
 * Unlike a compact {@link IAutoMoviePrimitiveShape}, a mesh carries explicit
 * vertex data. Supported ingest reads glTF, GLB or VRM appearance; no FBX
 * importer exists. Authors name a generator rather than transcribing bulk
 * arrays.
 *
 * Attributes follow glTF's parallel flat arrays indexed by vertex: `positions`
 * is `[x0,y0,z0, x1,y1,z1, ...]`, so its length is `3 * vertexCount`. `normals`
 * and `uvs` align to the same vertex order. `skin` binds vertices to bones;
 * `targets` displace them before skinning.
 *
 * Reference: glTF 2.0 mesh primitive attributes.
 */
export interface IAutoMovieMesh {
  /** Flat vertex positions `[x,y,z,...]` in meters. Length is `3 * vertexCount`. */
  positions: number[];

  /**
   * Optional physical source correspondence, aligned with render vertices. A
   * numeric entry in `vertices` references `sources`; `null` keeps position
   * welding. Omission makes every vertex position-derived.
   *
   * Source ids are nonnegative safe integers; domains are nonblank strings
   * naming an actual physical instance's equivalence context. Equal domain and
   * id identify one point duplicated for attributes; contact alone never
   * identifies two points. Every alias must occupy the same topology-grid cell.
   * Reusing a pair across placed meshes asserts the same point in their shared
   * frame. The table survives composition, and its indices carry no physical
   * meaning. It supplies topology, not geometry-validity exemptions.
   */
  physicalVertices?: IAutoMovieMeshPhysicalVertices;

  /**
   * Flat vertex normals `[x,y,z,...]`, aligned to `positions`; `null` if
   * absent.
   */
  normals: number[] | null;

  /**
   * Flat texture coordinates `[u,v,...]`, aligned to `positions`; `null` if
   * absent.
   */
  uvs: number[] | null;

  /**
   * Optional linear RGB multipliers `[r,g,b,...]`, one triple per vertex,
   * components finite in `[0,1]`. Omission means white, with no buffer. They
   * multiply material and texture base colour, never opacity or light.
   */
  colors?: number[];

  /**
   * Optional per-vertex factor on the slopes of the material's normal map,
   * finite and nonnegative; it deepens or flattens relief, such as wrinkles
   * over a joint. It scales `normalTexture` alone. glTF has no ratified
   * attribute for it, so an exported asset omits it. Omission means one, with
   * no buffer.
   */
  reliefWeights?: number[];

  /**
   * Triangle indices into the vertex arrays, three per triangle; `null` for a
   * non-indexed mesh, whose vertices are taken in order.
   */
  indices: number[] | null;

  /** Skeletal binding for deformation, or `null` for rigid/static geometry. */
  skin: IAutoMovieMeshSkin | null;

  /**
   * Optional morph targets, displacements added before skinning by weight.
   * Omission means none, with no morph buffers.
   */
  targets?: IAutoMovieMeshMorphTarget[];

  /**
   * Optional contact of the skin's regions, resolved per pose after skinning
   * as a sparse displacement. Omission resolves none.
   */
  contact?: IAutoMovieMeshContact;
}
