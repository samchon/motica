import type {
  IAutoMovieQuaternion,
  IAutoMovieSwingTwistChartPosition,
} from "@automovie/interface";

/**
 * The shoulder's planning chart: where the arm planner moves the upper arm.
 *
 * The engine's swing-twist chart (`AutoMovieEngineSwingTwistRange.prepareChart`)
 * is centred on the joint's rest direction, which for the upper arm is the
 * rig's T. A hanging arm and an arm reaching forward and down then lie far from
 * that centre on different azimuths, and the planner's straight lines and its
 * acceleration cost cut the chord between them toward the T: the hands swing
 * out to the sides on the way down (#4909).
 *
 * This chart is centred on the shoulder's forward direction instead: the upper
 * arm at 90 degrees of flexion. A point's azimuth is its great circle from that
 * centre and its radius the angle from it along that circle, divided by the
 * range's boundary along the same circle, so the range is the unit disc as the
 * engine's chart makes it (convex, and one to one over the region). Every reach
 * in the sagittal plane, the hanging arm raised forward or overhead, lies on one
 * radius, so its straight line is its great circle; a lateral raise arcs
 * through the scapular plane. The centre's antipode, the arm straight back at
 * 90 degrees of extension, lies outside every shoulder's range. The twist is
 * the engine chart's. If the forward direction is itself a boundary of an
 * authored shoulder constraint, the native rest-centred chart remains regular.
 */
export interface IHumanArmChart {
  /**
   * The chart's place of a rotation from rest: its disc coordinates, the unit
   * disc the range, and its twist, clinical degrees.
   */
  encode(q: IAutoMovieQuaternion): IAutoMovieSwingTwistChartPosition;

  /**
   * The rotation from rest at a place, drawn back along its azimuth to the
   * farthest swing the joint's resolution admits where the place lies beyond.
   */
  place(place: IAutoMovieSwingTwistChartPosition): IAutoMovieQuaternion;

  /** The range's boundary on each of the chart's rays, degrees from the centre. */
  table: Float64Array;

  /** The largest boundary, degrees. */
  greatest: number;
}
