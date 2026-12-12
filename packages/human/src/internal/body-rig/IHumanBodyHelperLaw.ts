import type { HumanBodySegmentName } from "./HumanBodySegmentName";

/**
 * Where a body helper joint stands on its segment and what moves it, on the
 * left side; the right side is its mirror image.
 *
 * Positions are in segment terms (`IHumanBodySegment`): `station` along the
 * segment's reference length from its joint, and a radial offset at `angle`
 * about the axis whose length is `depth` times the distance from the axis to
 * the skin along the same ray. So the helper scales with the segment's length
 * and stands as deep under a thicker skin as under a thinner one.
 */
export interface IHumanBodyHelperLaw {
  /** The helper's name without its side prefix, such as `UpperArmBack`. */
  name: string;

  /** The MetaHuman joint the law measures, left side. */
  metahuman: string;

  /** The segment the helper stands on. */
  segment: HumanBodySegmentName;

  /**
   * What the helper rides: `bone`, the segment's bone; `boneParent`, that
   * bone's parent, standing where the segment's bone does; or another body
   * helper by its name without its side prefix, declared before it.
   */
  parent: string;

  /** Station along the segment's reference length; 0 at its joint. */
  station: number;

  /** Angle of the radial offset about the axis, degrees: 0 anterior, +90 outward. */
  angle: number;

  /** Radial offset over the axis-to-skin distance along its ray; 0 on the axis. */
  depth: number;

  /**
   * The helper's rest X and Y axes in segment terms (along, anterior,
   * outward), so a driver's turn and scale in the helper's own axes carry
   * over as they are.
   */
  axes: readonly [number, number, number, number, number, number];

  /**
   * The shares of the segment bone's twist and swing that turn the helper;
   * `null` when it turns with its parent alone.
   */
  twistSwing: { twist: number; swing: number } | null;
}
