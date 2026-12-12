import type {
  IAutoMovieConstructionRealization,
  IAutoMovieHumanPreparedSkin,
  IAutoMovieHumanSegmentFrame,
} from "@automovie/interface";

import type { IPrepareHumanSkinOptions } from "../internal/skin-rig/IPrepareHumanSkinOptions";
import { PREPARED_SKIN_VERSION } from "../internal/skin-rig/archive/PREPARED_SKIN_VERSION";
import { decodeHumanSkin } from "../internal/skin-rig/archive/decodeHumanSkin";
import { digestHumanSkin } from "../internal/skin-rig/archive/digestHumanSkin";
import { encodeHumanSkin } from "../internal/skin-rig/archive/encodeHumanSkin";
import { prepareHumanSkin } from "../internal/skin-rig/prepareHumanSkin";

/**
 * Prepare an immutable skinned realistic Human shape for zero-regeneration
 * posing across independent runtime instances.
 */
export namespace AutoMovieHumanPreparedSkin {
  /** Configuration when preparing a realistic Human skin. */
  export type IPrepareOptions = IPrepareHumanSkinOptions;

  /** Partition stored preparations by this version before looking up an identity. */
  export const version: number = PREPARED_SKIN_VERSION;

  /**
   * Identify a preparation by the content of its inputs and source tables.
   *
   * Use the same mesh, segment frames and options for this call and prepare.
   * The result has the form `sha256:` followed by 64 lowercase hex digits.
   */
  export function identity(
    mesh: IAutoMovieConstructionRealization.IMesh,
    frames: ReadonlyMap<string, IAutoMovieHumanSegmentFrame>,
    options: IPrepareOptions,
  ): string {
    return digestHumanSkin(mesh, frames, options);
  }

  /**
   * Encode a prepared skin for a trusted local store.
   *
   * Supply the identity computed from the same inputs and a positive safe
   * integer byte budget. The result owns its storage. Stage timings describe
   * the current run and stay out of the archive.
   *
   * @throws For invalid identity syntax or a budget smaller than the archive.
   */
  export function encode(
    prepared: IAutoMovieHumanPreparedSkin,
    identity: string,
    maximumBytes: number,
  ): Uint8Array<ArrayBuffer> {
    return encodeHumanSkin(prepared, identity, maximumBytes);
  }

  /**
   * Restore the skin, its coordinate lookup and its instance factory.
   *
   * Pass the expected input identity and a positive safe integer byte budget.
   * The loaded skin owns its arrays and has no preparation stages. The digest
   * detects corruption. Only read archives from a trusted host.
   *
   * @throws For excessive size, damage, a stale version or a different input.
   */
  export function decode(
    bytes: Uint8Array,
    identity: string,
    maximumBytes: number,
  ): IAutoMovieHumanPreparedSkin {
    return decodeHumanSkin(bytes, identity, maximumBytes);
  }

  /**
   * Prepare one immutable skinned realistic Human from its realized neutral
   * skin mesh and anatomical segment frames.
   *
   * Derives the 55-bone skeleton, evaluates skin weights and welds seam
   * duplicates while keeping the two lips distinct. By default six roll
   * helpers distribute twist. The optional body rig replaces them and the
   * default body corrective shapes with driven helpers. Disable contact to
   * omit both baked and per-pose contact. The optional stage observer
   * receives elapsed milliseconds after each preparation stage.
   */
  export function prepare(
    mesh: Pick<
      IAutoMovieConstructionRealization.IMesh,
      "positions" | "indices" | "coordinates" | "owners"
    >,
    frames: ReadonlyMap<string, IAutoMovieHumanSegmentFrame>,
    options: IPrepareOptions,
  ): IAutoMovieHumanPreparedSkin {
    return prepareHumanSkin(mesh, frames, options);
  }
}
