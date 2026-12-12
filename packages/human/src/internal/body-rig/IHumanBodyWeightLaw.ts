import type { HumanBodySegmentName } from "./HumanBodySegmentName";

/**
 * How a segment's skin weight is shared among the joints that carry it, on
 * the left side; the right side is its mirror image.
 *
 * A vertex's weight on the family's bones is split among `members` by a
 * normalized exponential (softmax) of each member's score at the vertex's
 * station `s` and angle `θ` on the segment:
 * `bias - (s - station)^2 / (2 width^2) + concentration (cos(θ - angle) - 1)`,
 * a Gaussian along the segment times a von Mises around it. The shares sum to
 * one and depend on the vertex's place alone.
 */
export interface IHumanBodyWeightLaw {
  /** The family's name, the bone whose weight it shares, such as `UpperArm`. */
  family: string;

  /** The segment the stations and angles are read on. */
  segment: HumanBodySegmentName;

  /**
   * Whether the family is central and its members stand on both sides: each
   * member also scores mirrored, on the other side, under the right prefix.
   */
  mirrored: boolean;

  /** The joints sharing the weight. */
  members: readonly IHumanBodyWeightLaw.IMember[];
}
export namespace IHumanBodyWeightLaw {
  /** One joint sharing a family's weight. */
  export interface IMember {
    /** `bone`, the family's bone, or a body helper's name without its side prefix. */
    member: string;

    /** The MetaHuman joints the member measures. */
    metahuman: string;

    /** Log-odds at the member's centre. */
    bias: number;

    /** Centre station along the segment's reference length. */
    station: number;

    /** Standard deviation along the segment, in stations. */
    width: number;

    /** Centre angle, degrees: 0 anterior, +90 outward. */
    angle: number;

    /** Von Mises concentration about `angle`; 0 is uniform around. */
    concentration: number;
  }
}
