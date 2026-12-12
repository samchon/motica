import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanLongTool,
  IAutoMovieMotionHumanUseTool,
} from "@automovie/interface";

import { toolCycles } from "../internal/tool/toolCycles";
import { toolTwoHanded } from "../internal/tool/toolTwoHanded";

/** Plans repeated work with a tool the performer already holds. */
export namespace AutoMovieMotionHumanTool {
  /**
   * Plans the approach, strokes and return of a held one-handed tool.
   *
   * Choose `hammer`, `saw`, `stir` or `screwdriver` and name the prop with
   * `grip` and `face` sites. For a stir, `on` names the vessel's `inside` site
   * and its `rim` bounds the circle. Otherwise `on` locates the nail, cut or
   * screw. The prop's current hand is used when `hand` is absent, with the
   * right hand selected if both hold it. `count` defaults to four whole cycles.
   * Use {@link twoHanded} when both hands guide a long tool.
   *
   * Strike and cut cycles each take 0.5 s. A driver turns 30 degrees each way
   * on a 0.7 s cycle. A stir follows its circle at 0.588 m/s. `manner` varies
   * the clock. Path skill and seed vary free stroke amplitude, preserving the
   * contact site, event times and stir radius. Timing uses Starke and Baber
   * (2017) for sawing and Petrič et al. (2017) for hammering.
   *
   * The part is the act's base. It keeps
   * the grip and declares `ready`, `contact<n>` and `recover` on its clock.
   *
   * @param context The occurrence with the pose and grip shown on entry.
   * @param props The held tool, work target, count and manner.
   * @returns The part, including the tool's held working point, or findings.
   *   Returns `parameter` on `count` when it rounds
   *   below one. Give at least one stroke. `affordance` on `prop` or `point`
   *   when the hand cannot work with the named prop or tool site, or the face
   *   lies within the grip. Take a tool with both sites first. A stir refuses a
   *   missing or unreachable vessel interior. Place a vessel with inside and
   *   rim sites that the spoon reaches into.
   */
  export function cycles(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanUseTool.IParams,
  ): ReturnType<typeof toolCycles> {
    return toolCycles(context, props);
  }

  /**
   * Plans repeated chops, swings, digs or rakes with a long tool.
   *
   * Give the work point in world metres in `at`. `to` is the direction of a
   * dig's throw, given as a world point. When absent, the load is thrown one
   * metre to the leading hand's side. The trailing `hand` defaults to the hand
   * holding `prop`, or the right hand if both hold it. `count` defaults to
   * three strokes. The leading hand tracks the shaft as the trailing hand keeps
   * the rigid grip. Both feet stay planted where they entered. Skill and seed
   * preserve the given path and timing.
   *
   * The part is the act's base. It names
   * `ready`, `recover` and `contact<n>` for every stroke. Digs also name
   * `drive<n>`, `lever<n>` and `throw<n>`, and rakes name `pull<n>`.
   *
   * @param context The occurrence with the pose and grip shown on entry.
   * @param props The kind of stroke, held tool and work point.
   * @returns The part with the planted feet and leading grip window, or findings.
   *   Returns `parameter` on `count` when it rounds
   *   below one, or `affordance` on `prop` or `point` for a missing grip or
   *   face. Take a long tool with a face first. `reach` on `at` if the trailing
   *   arm cannot reach the contact. Stand closer to the work.
   */
  export function twoHanded(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanLongTool.IParams,
  ): ReturnType<typeof toolTwoHanded> {
    return toolTwoHanded(context, props);
  }
}
