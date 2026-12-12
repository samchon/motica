import type { AutoMovieArchetypeEquineExpressionCue } from "../../animals/AutoMovieArchetypeEquineExpressionCue";
import type { IEquineExpressionPoseEar } from "./IEquineExpressionPoseEar";
import type { IEquineExpressionPoseHead } from "./IEquineExpressionPoseHead";
import type { IEquineExpressionPoseTail } from "./IEquineExpressionPoseTail";

/*
 * Re-pose one sample of an equid's ride through its rig: the neck and head,
 * each ear about its root, the jaw about its hinge, the upper lip about its
 * root and the tail curled from its dock.
 *
 * The sample's own bone frames are read by the shared FK reader; the neck, head
 * and tail get new frames and every other bone keeps its own, and a part or
 * contact whose carrier keeps its frame keeps its own transform untouched, so
 * the limbs, the trunk and everything they carry are the base sample's exactly.
 * Each non-bone part rides its declared carrier
 * (`AutoMovieArchetypeQuadrupedSkeleton.apply`'s rigid delta), the head's tack,
 * ears and jaw riding the head; an ear is then turned about its root and the
 * jaw about its hinge. Spans such as the lead and the reins are laid again by
 * the model between their ends, so a rope stays on its halter and its held
 * point.
 */
/**
 * What one sample's channels ask for, already weighted by their cues' shares.
 */
export interface IEquineExpressionPoseChannels {
  /**
   * The neck's and head's full turns and the share of them shown.
   */
  head?: IEquineExpressionPoseHead;

  /**
   * Each ear's target carriage, a direction in the rest model's space for the
   * left ear (the right mirrors X), and its share.
   */
  ears: Partial<Record<AutoMovieArchetypeEquineExpressionCue.Side, IEquineExpressionPoseEar>>;

  /**
   * The jaw's opening about its hinge, degrees, ventral positive.
   */
  jaw: number;

  /**
   * The upper lip's curl about its root on the head's lateral axis, degrees,
   * dorsal positive.
   */
  lip: number;

  /**
   * The neck's roll about its own bar at its root, carrying the head,
   * degrees.
   */
  roll: number;

  /**
   * The tail's whole raise about the trunk's lateral axis and swing about the
   * trunk's long axis, degrees, shared equally by its caudal joints from the
   * dock out (`curlQuadrupedTail`).
   */
  tail: IEquineExpressionPoseTail;
}
