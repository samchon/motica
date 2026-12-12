import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";

import { extendHumanAuthoringContext } from "../internal/part-composition/extendHumanAuthoringContext";
import {
  prepareHumanAuthoringResult,
} from "../internal/part-composition/prepareHumanAuthoring";

/**
 * The entry for writing an action template: one function that combines the
 * commands' parts into the prepared motion it returns
 * (`IAutoMovieMotionHumanTemplate`).
 *
 * A template computes nothing. It lays its phases
 * (`AutoMovieMotionHumanPhases`), asks the commands (`AutoMovieMotionHumanBase`,
 * `AutoMovieMotionHumanReach`, `AutoMovieMotionHumanGrip` and the rest) for a
 * base and parts, and returns {@link prepare} of them. When a command must fit
 * on what earlier ones did, it gets its context from {@link over}.
 * `AutoMovieMotionHumanEvaluator.prepareSample` returns the time sampler.
 *
 * The example holds the right index fingertip at a doorbell, then withdraws.
 * Each phase is named for the instant it starts at, so the fingertip arrives at
 * `press` and leaves at `release`.
 *
 * @example
 *   export function pressBell(
 *     context: IAutoMovieMotionHumanActionContext<{ bell: IAutoMovieMotionTarget }>,
 *   ): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepare> {
 *     const timing: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"reach" | "press" | "release">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
 *       phases: [
 *         { name: "reach", length: { type: "transport", reach: 0.5 }, event: false },
 *         { name: "press", length: 0.3, still: true },
 *         { name: "release", length: { type: "transport", reach: 0.5 } },
 *       ],
 *     });
 *     if (!timing.success) return timing;
 *     const phases: typeof timing.value = timing.value;
 *     const target: ReturnType<typeof AutoMovieMotionHumanFrame.of> = AutoMovieMotionHumanFrame.of(context, {
 *       target: context.params.bell,
 *       facing: "entry",
 *     });
 *     if (!target.success) return target;
 *     return AutoMovieMotionHumanAuthoring.prepare(context, {
 *       phases,
 *       base: AutoMovieMotionHumanBase.entered(context, { phases }),
 *       parts: [
 *         AutoMovieMotionHumanReach.arm(context, {
 *           phases,
 *           side: "right",
 *           stages: [
 *             {
 *               type: "goal",
 *               goal: {
 *                 effector: { type: "hand", side: "right", surface: "indexTip" },
 *                 target: target.value,
 *               },
 *               start: "press",
 *               end: "release",
 *             },
 *           ],
 *           start: "start",
 *           back: "end",
 *         }),
 *       ],
 *       decisive: "press",
 *     });
 *   }
 */
export namespace AutoMovieMotionHumanAuthoring {
  /**
   * Compose the base and the parts into the prepared motion a template returns.
   *
   * Call it once, last, with every command's part. It joins data and samples
   * nothing. The tracks keep list order, the base's first, within three ranks:
   * the root's, then the trunk's and the head's, then the limbs', so each limb
   * closes on the body as it finally stands and a later track writes over an
   * earlier one of its rank.
   *
   * The motion gathers the parts in list order:
   *
   * - Events: the phases', then the base's whose names the phases do not give,
   *   then the parts'.
   * - Contact windows: the base's, then the parts'. A base window that pins a
   *   foot, leg, hand or arm gives way while a part's track closes that limb.
   * - Cues: by second, then entity, then name.
   * - Inputs: one for each name.
   * - The wielded tool: the one a part records.
   * - Variations: the base's, the phases', then the parts'.
   *
   * Follows ozz-animation `744eb9d`, MIT, `runtime/animation.h`: tracks baked
   * to data once, in the order the sampling job reads them.
   *
   * Skill and seed change nothing here: the commands read them.
   *
   * @param context The template's context.
   * @param props The phases, the base and the parts.
   * @returns The prepared motion and its findings. The result retains playable
   *   parts through the first failed command. A missing base leaves no motion.
   *   A `parameter` finding names axis
   *   `parts[i].modifiers[j].name` for a modifier named as an earlier one (give
   *   each its own name), axis `parts[i].weapons[j].rides` for a weapon that
   *   rides a modifier the motion lacks (name one a part adds), axis
   *   `parts[i].inputs[j].name` for one name with two frames or delays, axis
   *   `parts[i].weapons[j].id` for a repeated weapon name (name the second
   *   apart); axis `parts[i].forces[j]` for a window that leaves the motion or
   *   is reversed (give one in `feasible`) and `parts[i].forces[j].subject` for
   *   the performer itself (name the partner); axis `parts[i].ends` for two
   *   bases (end on one); axis `parts[i].wields` for two tools (wield one); axis
   *   `limits[i].joints.<bone>.<axis>` for two narrowings that leave a joint no
   *   range (narrow to ranges that overlap, or at other times); axis `decisive`
   *   for no event of the motion (name one in `feasible`).
   *   An `affordance` finding names axis
   *   `parts[i].claims[j]` for a slot two parts claim at once: claim it in one
   *   part, or at times that do not overlap; (axis `weapons`) for two weapons
   *   that each carry a strike record: record the strike on one.
   */
  export function prepare(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanAuthoring.IPrepareResult,
  ): ReturnType<typeof prepareHumanAuthoringResult> {
    return prepareHumanAuthoringResult(context, props);
  }

  /**
   * Compose an authored action and retain the base and parts admitted before
   * an authored conflict, including the failing part's usable value. Collect
   * each supplied part's findings in base and part order. An unavailable base
   * leaves no playable value. Later parts can depend on the omitted content.
   */
  export function prepareResult(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanAuthoring.IPrepareResult,
  ): ReturnType<typeof prepareHumanAuthoringResult> {
    return prepareHumanAuthoringResult(context, props);
  }

  /**
   * Bind a context over parts already prepared, so the next command reads the
   * body they carry.
   *
   * Call it when a command must fit on what earlier ones did: a reach from a
   * stepped-in body, a guard over a turned trunk. The parts join those the
   * context already carries, above them. It prepares nothing itself.
   *
   * Modeled on ozz-animation `744eb9d`, `runtime/blending_job.h`: layers
   * evaluated bottom first.
   *
   * Skill and seed change nothing here. No refusal.
   *
   * @param context The context the parts are bound over.
   * @param beneath The parts beneath, bottom first.
   * @returns The context to pass to the next command.
   */
  export function over(
    context: IAutoMovieMotionHumanActionContext,
    beneath: readonly IAutoMovieMotionHumanPreparedPart[],
  ): IAutoMovieMotionHumanActionContext {
    return extendHumanAuthoringContext(context, beneath);
  }
}
