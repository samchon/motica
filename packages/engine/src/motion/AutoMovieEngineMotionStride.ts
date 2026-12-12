import type {
  IAutoMovieGaitTable,
  IAutoMovieMotionStride,
} from "@automovie/interface";

import { stridePrepareHeadPitch } from "../internal/motion-stride/stridePrepareHeadPitch";
import { stridePreparePlace } from "../internal/motion-stride/stridePreparePlace";
import { stridePreparePlan } from "../internal/motion-stride/stridePreparePlan";

/**
 * Stride planning for any legged entity: when each foot is planted, where, and
 * how it swings between plants.
 */
export namespace AutoMovieEngineMotionStride {
  /**
   * Prepare the head's signed pitch. Support and bob timing give two beats per
   * stride, while lead timing gives one.
   *
   * @param timing The gait's head pitch timing.
   * @param halfRange Half the gait's pitch range, in degrees.
   * @param reference Lift-off or leading touchdown in stride turns. Bob starts
   *   at the clock's origin.
   * @returns A reader by accumulated stride turns, in degrees nose-down.
   */
  export function prepareHeadPitch(
    timing: IAutoMovieGaitTable.INod["timing"],
    halfRange: number,
    reference: number,
  ): (turns: number) => number {
    return stridePrepareHeadPitch(timing, halfRange, reference);
  }

  /**
   * Prepare one limb's stances and swings over a window, as a pure function of
   * time.
   *
   * Stance `k` runs from the cycle's turns `k + touchdown` to `k + touchdown +
   * duty`, read back to film seconds through the cycle's `when`: the touchdown
   * share and duty factor of Hildebrand's gait diagram (Hildebrand,
   * "Symmetrical gaits of horses", Science 150, 1965). Its plant is Raibert's
   * neutral point (Raibert, Legged Robots That Balance, 1986, ch. 2): where the
   * mount is at the stance's middle second, so the mount passes over the foot
   * halfway through the stance and the leg sweeps symmetrically. On a straight
   * at speed `v` that is `v T_s / 2` ahead of the mount's touchdown position
   * for a stance of `T_s` seconds; on a curve or under acceleration it stays
   * exact where the linear formula is not. Raibert's speed-error term `k (v −
   * v_d)` is a feedback correction of a hopping controller and is zero for a
   * kinematic plan, so it is omitted. The plant lies on the ground's height
   * under it and faces the carrier's heading at the same second.
   *
   * With `range`, the plant moves along the carrier's frame by the least that
   * keeps the foot inside the leg's box through the stance: towr's
   * range-of-motion constraint (ethz-adrl/towr d6c6787,
   * `towr/src/range_of_motion_constraint.cc`) at the 0.08 s nodes
   * `towr/src/parameters.cc` sets. A stance that sweeps farther than the box
   * has no such plant and keeps the neutral point when `foothold` is absent.
   * With `foothold`, the gait's plant is the search centre. The closest
   * sampled site where the sole holds and its grounded position passes the
   * stance's range becomes the plant.
   *
   * Between plants the foot moves horizontally on the minimum-jerk quintic
   * (Flash and Hogan 1985), so it lifts off and lands with zero horizontal
   * speed. Its height runs between the plants' heights on the same quintic,
   * plus `lift × sin(π u)` over the swing's progress `u` (as procedural
   * locomotion lifts a swing foot; Johansen, "Automated semi-procedural
   * animation for character locomotion", 2009), so the apex is at mid-swing and
   * the foot meets the ground descending. Its heading turns the shorter way on
   * the quintic.
   *
   * Stances are found once from the cycle's inverse; a read only searches them,
   * so the same second gives the same foot in any read order. A cycle that
   * stops (its `when` infinite) leaves its last stance planted for good, plants
   * it at the middle of that stance's part inside the window, and starts no
   * later stance; before the first touchdown the foot stands on its first
   * plant.
   *
   * @param props The carrier, mount, cycle, footfall row, lift, ground and
   *   window.
   * @returns The plan or a refusal for invalid timing, lift or footholds.
   */
  export function preparePlan(
    props: IAutoMovieMotionStride.IProps,
  ): IAutoMovieMotionStride.IResult {
    return stridePreparePlan(props);
  }

  /**
   * Prepare one limb's swings between stances given as windows of film seconds, as
   * a pure function of time: for a limb whose touchdown and duty change from
   * stride to stride, as a legged law's stances do across a change of gait or
   * at a square halt.
   *
   * Each window's plant is Raibert's neutral point, the mount's position at the
   * window's middle second on the ground, facing the carrier's heading then; a
   * window that never ends takes the middle of its part inside the planned
   * window. Range, terrain fitting and the swing work as in `preparePlan`.
   * Before the first window the foot stands on its first plant. After the last
   * it stays there.
   *
   * @param props The carrier, mount, stance windows, lift, ground and window.
   * @returns The plan, its stances indexed by their position among the given
   *   windows, or a refusal when no window is given, a window ends before it
   *   starts or starts before the one before it ends, the lift is negative or
   *   the planned window ends before it starts or a foothold cannot be placed.
   */
  export function preparePlace(
    props: IAutoMovieMotionStride.IPlace,
  ): IAutoMovieMotionStride.IResult {
    return stridePreparePlace(props);
  }
}
