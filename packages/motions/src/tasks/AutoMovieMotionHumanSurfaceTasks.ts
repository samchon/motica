import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanWipe,
} from "@automovie/interface";

import { wipe as tasksWipe } from "../internal/tasks/wipe";

/**
 * Hand work on a level surface the performer stands before.
 */
export namespace AutoMovieMotionHumanSurfaceTasks {
  /**
   * Wiping a table, counter or other level surface with the flat palm in
   * circles, standing before it (`IAutoMovieMotionHumanWipe.IParams`).
   *
   * The palm is laid flat on the patch's circle at the point nearest the
   * performer and goes round it `count` times (three when absent,
   * `wipe.count`), its radius a quarter of the forearm (`wipe.radiusShare`),
   * then returns. `AutoMovieMotionHumanReach.arm` traces the circle and
   * `AutoMovieMotionHumanReach.trajectory` plans the approach and withdrawal
   * clear of the body. A patch beyond the standing arm is leaned into by one
   * lean, the elbow kept flexed at least `reach.margin` (30 degrees, Morrey et
   * al. 1981). The palm plants on the surface's support over the stroke; the
   * preferred working height lies 200 to 250 mm below the elbow (Li, Chang and
   * Zhang 2024), and the author places the surface.
   *
   * Events: `ready` and `strokeStart` as the palm lands, `strokeEnd` and
   * `relax` as it lifts.
   *
   * @param context The occurrence, with the surface patch and count bound.
   * @returns The prepared wipe or its findings and available motion.
   * Reports `parameter` on `count` for a count
   *   that is not a whole number of at least 1; `reach` on a circle beyond the
   *   lean's reach, or an approach the arm cannot make clear.
   * @mechanics local the lean that keeps the circle's far point in reach
   *   (`balanced`)
   */
  export function wipe(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanWipe.IParams>,
  ): ReturnType<typeof tasksWipe> {
    return tasksWipe(context);
  }
}
