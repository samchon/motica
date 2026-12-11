import type {
  IAutoMovieHumanTrunkNeckSeat,
  IAutoMovieLoftChain,
} from "@automovie/interface";

import { HUMAN_TRUNK_NECK_SEAT_STEP } from "../internal/trunk/trunk-neck-seat/HUMAN_TRUNK_NECK_SEAT_STEP";
import { humanTrunkNeckSeatLateral } from "../internal/trunk/trunk-neck-seat/humanTrunkNeckSeatLateral";
import { humanTrunkNeckSeatLayer } from "../internal/trunk/trunk-neck-seat/humanTrunkNeckSeatLayer";
import { humanTrunkNeckSeatRead } from "../internal/trunk/trunk-neck-seat/humanTrunkNeckSeatRead";

/**
 * The neck's internal overlap ring as the remaining old shoulders read it. The
 * actual head source owns this ring; it is not the public base tape or named
 * side-neck point. The old solver reads sampled world supports and a
 * finite-difference lateral jet, while the chain boundary copies the actual
 * layer's coefficient/frame jets. Those are different reading contracts.
 *
 * @evidence contracts/common.md#principled-implementation Reads the actual ring in world space and preserves the regular boundary's coefficient/frame product-rule data, separately from the old sampled support estimate.
 * @evidence contracts/common.md#clear-and-simple-design One transitional reader exposes the old solver's support record and the chain's distinct boundary copy.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts No independent neck skin, fitted landmark, coordinate-dropping copy or invented pole station derivative replaces the actual owner.
 * @evidence contracts/common.md#meaningful-documentation Names the internal overlap, sampled legacy derivative, regular source boundary, coordinate premises and unfinished public neck tapes.
 * @evidence contracts/performance.md#efficient-algorithms Uses four fixed 512-phase ring reads for legacy supports and linear coefficient/lift copying for the boundary; it builds no additional neck or body.
 * @evidence contracts/performance.md#reuse-equivalent-work Reuses the existing chain's bounded sampler owner and immutable actual frame source instead of reconstructing that axis.
 * @evidence contracts/performance.md#bound-retention-and-release-resources The caller owns fixed support records and copied coefficient/lift arrays; the receiving definition borrows frame/source records until it is released, without a new global cache.
 */
export namespace AutoMovieHumanTrunkNeckSeat {
  /**
   * Spacing of the heights the lateral outline's derivatives are read over, mm:
   * wide enough to stay clear of the sampling, narrow against the 20 mm flare.
   */
  export const STEP = HUMAN_TRUNK_NECK_SEAT_STEP;

  /**
   * Read the neck's bottom ring.
   *
   * @param neck The neck chain, named `head`.
   * @returns Its landmarks and lateral outline.
   */
  export function read(
    neck: IAutoMovieLoftChain,
  ): IAutoMovieHumanTrunkNeckSeat.ISeat {
    return humanTrunkNeckSeatRead(neck);
  }

  /**
   * The lateral outline's value and its first two derivatives at a height, by
   * one-sided differences over three heights `STEP` apart (second order), since
   * the ring is the chain's first and the outline is read upward.
   *
   * @param neck The neck chain.
   * @param y Height of the ring's bottom, mm.
   * @returns The outline's jet.
   */
  export function lateral(
    neck: IAutoMovieLoftChain,
    y: number,
  ): IAutoMovieHumanTrunkNeckSeat.ILateral {
    return humanTrunkNeckSeatLateral(neck, y);
  }

  /**
   * The neck's bottom layer as the shoulders' top layer (rule J3): its
   * coefficients, lift and slopes, and as its curvatures the second station
   * derivative of the neck's own first interval at its start, so the shoulders'
   * last interval meets the neck's first with the same curvature. The current
   * neck's coefficients are frame-relative, whereas old trunk coefficients are
   * world-horizontal. Its level frame, both station jets and actual owner must
   * therefore survive beside the coefficients. The receiving family explicitly
   * frames its old rows before its Hermite solve. This regular boundary uses
   * physical-station jets, not singular pole jets. The +X/+Z basis must be
   * fixed through both derivative orders and world height must advance one mm
   * per station mm. Existing frame/source/view records are borrowed immutably
   * for the receiving definition's lifetime; coefficient and lift arrays are
   * copied. A stale owner or an unsupported chart throws before any alternate
   * geometry is built. The source validator owns snapshot consistency; these
   * checks own the old trunk's chart premise.
   *
   * @param neck The neck chain.
   * @returns A layer carrying the neck's jets at its bottom.
   * @evidence contracts/common.md#principled-implementation Retains the actual complete native endpoint family beside the same regular station, compatibility coefficients, frame/lift station jets and actual axis owner; only an originally unframed horizontal layer receives its identity-plane interpretation.
   * @evidence contracts/common.md#clear-and-simple-design Returns one explicit boundary record for the receiver's identity-framed horizontal family.
   * @evidence contracts/common.md#prohibited-implementation-shortcuts The central source validator checks snapshot ownership; unsupported coordinates or incomplete lift jets throw instead of being dropped, levelled or zero-filled as measured data.
   * @evidence contracts/common.md#meaningful-documentation States root versus physical jets, fixed-plane derivative premises, immutable borrowing and changed old-family interpolation.
   * @evidence contracts/performance.md#efficient-algorithms Copies O(N) coefficient/lift arrays and validates the frame; native capture additionally pays the source owner's bracket, layer/law/binding search and actual scalar2 lookup costs. No mesh or complete part is rebuilt.
   * @evidence contracts/performance.md#reuse-equivalent-work Borrows the unchanged frame/source snapshots and keeps the owner's existing coefficient curvatures when supplied.
   * @evidence contracts/performance.md#bound-retention-and-release-resources Returns owned numeric arrays and explicit endpoint/binding snapshots, and borrows immutable frame records for the receiving definition's lifetime without retaining the original chain globally.
   */
  export function layer(neck: IAutoMovieLoftChain): ReturnType<typeof humanTrunkNeckSeatLayer> {
    return humanTrunkNeckSeatLayer(neck);
  }
}
