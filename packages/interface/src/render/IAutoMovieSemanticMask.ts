import type { IAutoMovieSemanticMaskEntry } from "./IAutoMovieSemanticMaskEntry";
import type { IAutoMovieSemanticMaskGap } from "./IAutoMovieSemanticMaskGap";

/**
 * A segmentation palette keyed by stable semantic identity, plus the sidecar
 * that reads a rendered color back to the thing it named.
 *
 * Allocation hashes semantic ids and processes the complete id population in
 * code-unit order with deterministic forward probing. Scene ordering does not
 * change the palette; adding a colliding earlier id can shift an existing color
 * along the probe chain, so allocation is not a pure function of one id alone.
 *
 * Entries and bounded gaps describe logical hierarchy and drawable ownership.
 * The canonical payload digest seals those supplied records; it does not
 * establish scene visibility or capture provenance.
 *
 * Derivation requires admitted subject ids, references and non-negative integer
 * instance counts. Verification checks the current protocol and record shape
 * before recomputing the digest. Uniqueness, ownership links and palette
 * allocation remain the derivation owner's responsibility.
 *
 * Palette colors are exact RGB24 values with black reserved for background.
 * Actual PNG recovery additionally depends on the rendering pass, color
 * conversion, antialiasing and pixel position; this palette alone guarantees
 * neither exact GPU edges nor byte-identical images across hosts.
 */
export interface IAutoMovieSemanticMask {
  /** Mask format. */
  version: 2;

  /** Versioned palette-derivation protocol. */
  protocol: "automovie.semantic-mask.v2";

  /** Reserved background colour, never assigned to an entry. */
  background: "#000000";

  /** Entries in ascending semantic-id order. */
  entries: IAutoMovieSemanticMaskEntry[];

  /**
   * Instance sets whose per-slot colours were not allocated, and why.
   *
   * A mask is bounded evidence: it cannot carry one entry per slot for an
   * arbitrarily large instanced set. A set listed here is still addressable as
   * a whole through its `instance-set` entry; only per-slot identity is absent,
   * and it is reported rather than quietly approximated.
   */
  unaddressed: IAutoMovieSemanticMaskGap[];

  /**
   * Digest over the complete canonical versioned payload except this field. It
   * therefore seals background, every entry field, and every bounded gap.
   */
  digest: string;
}
