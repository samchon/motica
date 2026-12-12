import type {
  IAutoMovieMotionHumanArmGeometry,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { prepareFixedArmCollisionSolid } from "../../arm-shape/HumanArmShapes";
import type { prepareHumanArmPartContacts } from "../clearance/prepareHumanArmPartContacts";
import type { HumanArmPart } from "../kinematics/HumanArmPart";
import type { IContextBeyond } from "./IContextBeyond";
import type { IMaterial as IHumanArmTrajectoryModelMaterial } from "./IMaterial";
import type { ISite as IHumanArmTrajectoryModelSite } from "./ISite";
import type { Segment as HumanArmTrajectoryModelSegment } from "./Segment";

/**
 * What a solve reads, built once (`HumanArmTrajectoryContext.of`).
 */
export interface IContext {
  /**
   * Native self-contact geometry at an interior material encounter.
   */
  material?: IHumanArmTrajectoryModelMaterial;
  /**
   * The number of waypoints.
   */
  n: number;
  /**
   * Whether the problem is a still configuration, read without its steps,
   * speeds and sweeps and smoothed only among its inner waypoints.
   */
  still: boolean;
  /**
   * Whether the last waypoint is a variable: every arm holds its site there,
   * a hold that lasts to the end with nothing to return to; otherwise the
   * last waypoint is the arm it returns to (`back`).
   */
  open: boolean;
  /**
   * Each arm's coordinates a still configuration is drawn to, the squared
   * distance from them weighed by `HumanArmTrajectoryTerms.ANCHOR` in the
   * objective; none for an arm left free, and none for a trajectory.
   */
  anchor?: readonly (readonly number[] | undefined)[];
  /**
   * The waypoints' seconds.
   */
  times: readonly number[];
  /**
   * The fastest any speed-bounded probe may move at a second, metres a
   * second: the peak the law's own timing gives its straight trajectory there
   * (`UNIT` times the fastest probe's straight arc over the transport's
   * seconds, and on the hold the fastest of the hold's own motion and the
   * transports'), so no trajectory moves a point faster than the law's own timed
   * arm, and a detour takes proportionally longer, the time scaling of a
   * fixed path (Hollerbach and Flash 1982, Biol Cybern 44:67); on a span
   * fixed from outside, which cannot stretch, no less than `ENVELOPE`, a
   * daily reach's fastest hand. Set by the laid trajectory
   * (`prepareAdmittedHumanArmTrajectory`), kept by its refinements; a problem no trajectory
   * is laid for has no law's pace to read and none bounds it.
   */
  speed: (t: number) => number;
  /**
   * Each arm's coordinates one frame before the first waypoint and one after
   * the last, where the arm goes on moving there: a stretch cut from a laid
   * trajectory (`HumanArmTrajectory.solve`), whose ends' accelerations read the
   * trajectory beyond them; absent at an end, the arm is at rest beyond it, as at
   * an action's own rest and return.
   */
  beyond?: IContextBeyond;
  /**
   * Each arm's setup.
   */
  setups: IAutoMovieMotionHumanArmGeometry.ISetup[];
  /** The body part constraints by arm and fixed part, absent in probe-only fixtures. */
  partContacts?: ReturnType<typeof prepareHumanArmPartContacts>;
  /**
   * Each arm's frame at each waypoint.
   */
  frames: IAutoMovieMotionHumanArmGeometry.IFrame[][];
  /** Fixed obstacle readers shared by this trajectory's certificates. */
  fixedSolid: ReturnType<typeof prepareFixedArmCollisionSolid>;
  /**
   * Each arm's site at each waypoint, on the hold.
   */
  sites: (IHumanArmTrajectoryModelSite | undefined)[][];
  /**
   * Each arm's coordinates at the first waypoint.
   */
  rest: number[][];
  /**
   * Each arm's coordinates at the last waypoint, where it is not a variable
   * (`open`); the bound of the chart's disc either way.
   */
  back: number[][];
  /**
   * Each arm's free coordinates, the variables.
   */
  free: number[][];
  /**
   * Each arm's first variable within a waypoint's.
   */
  offset: number[];
  /**
   * The variables per waypoint, every arm's.
   */
  width: number;
  /**
   * Each arm's coordinates' hard bounds; none for the chart's two.
   */
  bounds: ([number, number] | null)[][];
  /**
   * The depth a probe may keep against a shape at a waypoint, metres
   * (negative inside).
   */
  allowed: (a: number, k: number, probe: number, shape: number) => number;
  /**
   * The same between a probe of one arm and a collider of the other
   * (`S.colliders`, by index), a declared rest read on the collider's bone.
   */
  between: (a: number, k: number, probe: number, shape: number) => number;
  /**
   * How much deeper than `between` a probe of one arm's segment may lie in
   * the other arm's collider shape (by index) at a waypoint when both
   * segments are in their arms' declared grasp of one object, metres; none
   * for any other pair. On the hold this is the depth measured at the goal's
   * own fit and bounded by the existing soft-depth tolerance, or zero without
   * a fitted witness. The reach scales that depth as the hands close or part.
   */
  grasped: (
    a: number,
    k: number,
    own: HumanArmTrajectoryModelSegment,
    other: HumanArmTrajectoryModelSegment,
    shape: number,
  ) => number | undefined;
  /**
   * The depth a body corner (`G.IFrame.body`) may keep inside one of the
   * arm's own collider shapes (`S.colliders`, by index) at a waypoint, metres
   * (negative inside): the reverse of `allowed`, as the audit reads every
   * pair both ways.
   */
  inside: (a: number, k: number, corner: number, shape: number) => number;
  /**
   * Whether an arm's segment lies on a bone at a waypoint, a declared rest
   * (`IRest`).
   */
  lying: (
    a: number,
    k: number,
    segment: HumanArmPart,
    bone: string,
  ) => boolean;
  /**
   * Each site's outward normal, the touched collider's at the site's point.
   */
  normals: (IAutoMovieVector3 | undefined)[][];
  /**
   * Whether a probe's pair with a bone is a declared rest at a waypoint
   * (`IRest`), read both ways.
   */
  rested: (a: number, k: number, probe: number, bone: string) => boolean;
  /**
   * Each site's touched collider, the shape nearest its point; -1 where none.
   */
  touched: number[][];
  /**
   * The prepared signed height above the touched shape of each fixed site.
   */
  siteHeights: (number | undefined)[][];
  /**
   * Each arm's frame's shapes any placement of the arm can come within the
   * pairs' reach of, at each waypoint, ascending
   * (`HumanArmShapes.prepareReachable`): the only shapes a sphere screen
   * reads there.
   */
  reachable: readonly (readonly number[])[][];
}
