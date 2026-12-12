/**
 * One resident texture representation and its bounded texel storage. Project
 * sources and derived environment targets name their asset; an unknown
 * cardinality row groups candidate uses rather than asserting one native
 * allocation. Renderer-owned lookup textures have no project asset and identify
 * their runtime owner.
 */
export interface IAutoMovieRenderTextureCost {
  /** Stable upload-state variant within this asset. */
  variant: string;

  /** Project asset id cited by a material binding. */
  asset: string | null;

  /**
   * Additional asset aliases that share this decoded Source/candidate group.
   * The primary asset is the first id; this list keeps every referenced source
   * name in dependency and diagnostic closures when a host shared their
   * pixels.
   */
  assets?: string[];

  /**
   * Renderer-owned representation, when this row has no project asset. The
   * physically based material lookup is shared by all PBR draws in one
   * context.
   */
  runtime?:
    | "dfg-lut"
    | "pmrem-blur"
    | "display-compositor"
    | "data-texture"
    | "render-target"
    | "transmission-target";

  /**
   * Texture allocations this row represents: one for a single resident
   * representation, more for an aggregate target row that holds an actual
   * custom depth Texture. Null leaves native cardinality unknown. Depth
   * renderbuffers contribute bytes without increasing the Texture population.
   */
  allocations: number | null;

  /**
   * Stable simultaneously live shot owners using this allocation, when a host
   * supplied a context-level residency record. Shared resources name all
   * users.
   */
  residents?: string[];

  /**
   * Stable runtime owners whose data tables or target attachments use this
   * allocation. A table can share decoded pixels with an asset binding; these
   * users remain named even when that asset supplies the primary diagnostic
   * identity.
   */
  runtimeOwners?: string[];

  /** Material ids that bind this asset, ascending. */
  materials: string[];

  /**
   * Conservative uncompressed resident texel bytes. Missing or unsupported
   * upload, ownership, sampler or attachment facts and unsafe arithmetic leave
   * this null, keeping the texture metric unbounded for admission refusal.
   */
  bytes: number | null;
}
