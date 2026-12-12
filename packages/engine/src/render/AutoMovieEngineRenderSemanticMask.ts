import type {
  IAutoMovieRenderSubject,
  IAutoMovieResult,
  IAutoMovieSemanticMask,
  IAutoMovieSemanticMaskCapacityError,
  IAutoMovieSemanticMaskEntry,
  IAutoMovieSemanticMaskError,
  IAutoMovieSemanticMaskResolution,
} from "@automovie/interface";

import { admitSemanticMaskCapacity as admitSemanticMaskCapacityInternal } from "../internal/semantic-mask/admitSemanticMaskCapacity";
import { canonicalSemanticMaskPayload as canonicalSemanticMaskPayloadInternal } from "../internal/semantic-mask/canonicalSemanticMaskPayload";
import { deriveSemanticMask as deriveSemanticMaskInternal } from "../internal/semantic-mask/deriveSemanticMask";
import { digestSemanticMask as digestSemanticMaskInternal } from "../internal/semantic-mask/digestSemanticMask";
import { renderSemanticMaskSidecar as renderSemanticMaskSidecarInternal } from "../internal/semantic-mask/renderSemanticMaskSidecar";
import { resolveSemanticMask as resolveSemanticMaskInternal } from "../internal/semantic-mask/resolveSemanticMask";
import { semanticMaskNodeIndex as semanticMaskNodeIndexInternal } from "../internal/semantic-mask/semanticMaskNodeIndex";
import { verifySemanticMask as verifySemanticMaskInternal } from "../internal/semantic-mask/verifySemanticMask";

/** Public operations for Auto Movie Engine Render Semantic Mask. */
export namespace AutoMovieEngineRenderSemanticMask {
  /**
   * Admit the entity-claim count before allocating palette colours or instance
   * slots. The derivation owner supplies an array length after checking duplicate
   * identities, so the count is a nonnegative safe integer by construction. A
   * count at the bound remains valid; a larger count refuses rather than
   * truncating structural evidence. This check does not certify claim identities,
   * drawable coverage or the optional slot population.
   */
  export function admitAutoMovieSemanticMaskCapacity(
    entities: number,
  ): IAutoMovieResult<null, IAutoMovieSemanticMaskCapacityError> {
    return admitSemanticMaskCapacityInternal(entities);
  }

  /**
   * Index a mask by the scene node ids that draw each entry.
   *
   * The viewer holds objects, not semantics; this is the join it uses. Built as
   * one map rather than searched per mesh, because a structural pass touches
   * every drawable in the scene once per frame.
   */
  export function autoMovieSemanticMaskNodeIndex(
    mask: IAutoMovieSemanticMask,
  ): Map<string, IAutoMovieSemanticMaskEntry> {
    return semanticMaskNodeIndexInternal(mask);
  }

  /**
   * Project the complete current semantic payload into one field/collection
   * order.
   */
  export function canonicalAutoMovieSemanticMaskPayload(
    mask: Omit<IAutoMovieSemanticMask, "digest">,
  ): Omit<IAutoMovieSemanticMask, "digest"> {
    return canonicalSemanticMaskPayloadInternal(mask);
  }

  /**
   * Derive the stable semantic palette for one render subject.
   *
   * Each semantic id supplies a hashed starting colour; allocation visits ids in
   * code-unit order and probes occupied colours forward. An allocated colour
   * therefore depends on the complete claim population when collisions or probing
   * chains occur. Reordering `scene.nodes` preserves the palette payload, while
   * adding claims can change existing colours through those chains.
   *
   * This function emits palette metadata. It observes no rendered pixels and does
   * not prove byte-identical GPU segmentation.
   *
   * Pixels belong to exactly one entry: the drawable that paints them. A
   * building's logical layers, its spaces, boundaries and openings, paint nothing
   * of their own and are reached through `owner`, so a wall pixel resolves to its
   * element, then to the boundary that wall realizes, then to the room, then to
   * the building unit. An element that fills an opening is owned by that opening,
   * which is how a door prop is addressable as a door rather than as an anonymous
   * panel.
   *
   * Simulated drawables are addressed the same way. A cloth panel, a planting
   * cluster and a bound water surface are held by no scene node, so they are
   * joined by the names their own viewer builders assign; without those names
   * every one of them would paint the reserved background and a segmentation
   * consumer would read a curtain, a fern bed and a pond as nothing at all.
   *
   * A surface graphic and a flame are joined by their viewer objects' names,
   * which are also their ids, `surface-graphic:<node>/<surface>` and
   * `flame:<node>/<cue>`, and each is owned by its prop's node, so a screen's
   * face or a candle's flame resolves to itself first and then the prop.
   *
   * Duplicate identities and required claims above capacity refuse derivation.
   */
  export function deriveAutoMovieSemanticMask(
    subject: IAutoMovieRenderSubject,
  ): IAutoMovieResult<IAutoMovieSemanticMask, IAutoMovieSemanticMaskError, null> {
    return deriveSemanticMaskInternal(subject);
  }

  /**
   * Return the digest of one mask's complete canonical payload.
   *
   * Every semantic field participates, while collection order does not. Entries,
   * their node joins, and bounded-palette gaps are sorted by their stable ids
   * before an explicit-field-order JSON document is hashed. The self-declared
   * digest is deliberately absent from that document.
   */
  export function digestAutoMovieSemanticMask(
    mask: Omit<IAutoMovieSemanticMask, "digest">,
  ): string {
    return digestSemanticMaskInternal(mask);
  }

  /**
   * Serialize a verified semantic mask as a sidecar.
   *
   * The sidecar uses pretty JSON, canonical field order and a trailing newline.
   */
  export function renderAutoMovieSemanticMaskSidecar(
    mask: unknown,
  ): IAutoMovieResult<string, IAutoMovieSemanticMaskError, null> {
    return renderSemanticMaskSidecarInternal(mask);
  }

  /**
   * Read one rendered colour back to the thing it named, plus everything that
   * contains it.
   *
   * This is the whole point of the sidecar: a segmentation consumer holds a
   * pixel, not a graph. `#0A1B2C` becomes a door leaf, which becomes the door
   * opening, the wall boundary, the room, the storey and the building unit, and
   * every one of those is a stable id the design can be edited by.
   *
   * An unknown or malformed colour returns `null` rather than a guess.
   */
  export function resolveAutoMovieSemanticMask(
    mask: IAutoMovieSemanticMask,
    color: string,
  ): IAutoMovieSemanticMaskResolution | null {
    return resolveSemanticMaskInternal(mask, color);
  }

  /**
   * Verify a semantic mask's format, structure and canonical digest.
   *
   * A successful result returns the mask in canonical order.
   */
  export function verifyAutoMovieSemanticMask(
    mask: unknown,
  ): IAutoMovieResult<IAutoMovieSemanticMask, IAutoMovieSemanticMaskError, null> {
    return verifySemanticMaskInternal(mask);
  }
}
