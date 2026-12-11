import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanGymnastics,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanCut } from "../authoring/AutoMovieMotionHumanCut";
import { AutoMovieMotionHumanPhases } from "../authoring/AutoMovieMotionHumanPhases";
import { prepareHumanSupportedAction } from "../internal/base/prepareHumanSupportedAction";
import { prepareHandstand } from "../internal/gymnastics/prepareHandstand";
import { prepareTumblingCourse } from "../internal/gymnastics/prepareTumblingCourse";
import { admitHumanNumericRange } from "../internal/human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../internal/human-refusal-diagnostics/refuseHumanMotion";

type SwingInstant = "start" | "draw" | "swing" | "end" | "relax";

/**
 * Gymnastics skills on the floor, borne on the hands.
 *
 * The handstand balances on successive held stances. The travelling skills
 * turn through the authored palm and sole contacts and carry their posture
 * through the selected flight windows.
 */
export namespace AutoMovieMotionHumanGymnastics {
  /**
   * A handstand kicked up from standing, held and stepped down
   * (`IAutoMovieMotionHumanGymnastics.IParams`).
   *
   * Five stances of `AutoMovieMotionHumanBase.support`. Over the first half of
   * the entry (`handstand.entry`, 1.5 s, provisional) the body folds onto both
   * hands, the trunk pitched `handstand.fold` (120 degrees, provisional) over
   * them with the legs straight under the hips and the arms straight under the
   * shoulders. Over the second the feet leave the floor and the body turns
   * over the hands until it stands inverted on them alone, the arms in line
   * with the trunk. The stance's solve keeps each wrist within its range, so
   * the arms lean over the fingers as far as the wrist's extension requires
   * (it stops near 80 degrees, short of the 90 a vertical forearm needs), and
   * keeps the centre of mass over the palms. The hold is the author's. The
   * exit reverses the entry: the feet come down where the fold stands them
   * while the hands still bear, then the body unfolds to standing. The manner
   * times the entry and the exit; the head is left to overlays.
   *
   * Events: `handsDown` at the entry's middle, `inverted` (`ready`) when the
   * body stands on its hands, `relax` as the hold ends, `release` at the
   * exit's middle, when the feet bear again and the hands are about to leave
   * the floor, and `standing` as the body stands.
   *
   * @param context The occurrence, with the hold and manner bound.
   * @returns The prepared handstand with `inverted` decisive, or findings
   *   for the hold and support plan, such as a stance no posture
   *   within the joints' ranges balances.
   * @mechanics delegated
   */
  export function handstand(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanGymnastics.IParams>,
  ): ReturnType<typeof prepareHandstand> {
    return prepareHandstand(context);
  }

  /**
   * Travel through the palms and land a cartwheel, round-off or handspring.
   *
   * Cartwheels release the first palm and land one foot at a time. Round-offs
   * take the palms in sequence and release them together into a two-foot
   * landing. Front handsprings take both palms at once and spring to both feet.
   * The vault adds flight from the feet to the paired contacts on the top.
   * The actor's timed posture keys give the shape of each part of the skill.
   *
   * @param context The athlete, named skill, contact frames and posture keys.
   * @returns The fitted course and its hand, flight and landing cues, or
   *   findings for the entry, beats, inverted key and support or flight fit.
   * @mechanics delegated
   */
  export function tumble(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanGymnastics.Tumble>,
  ): ReturnType<typeof prepareTumblingCourse> {
    return prepareTumblingCourse(context);
  }

  /**
   * Draw a gymnast to the first turning point and swing on the entered bar.
   *
   * The stationary bar keeps the established grip during the controlled draw
   * and the pendulum cycles. The draw's seconds and angle are authored. The
   * same prepared pendulum measures and plays the full swings. `bottom1`
   * marks the decisive passage under the bar and `relax` the final turn.
   *
   * @param context The hanging athlete, entered holds, draw and cycle count.
   * @returns The prepared swing through the final turning point, or findings
   *   for the timing, cycle count, amplitude, entry or grips.
   * @mechanics delegated
   */
  export function barSwing(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanGymnastics.IBarSwing>,
  ): ReturnType<typeof prepareHumanSupportedAction> {
    const p: IAutoMovieMotionHumanGymnastics.IBarSwing = context.params;
    if (!Number.isSafeInteger(p.count) || p.count < 1)
      return refuseHumanMotion({
        kind: "parameter",
        axis: "count",
        value: p.count,
        reason: "a bar swing needs at least one whole cycle",
        fix: "give a positive whole count",
      }, context.offset, context.entry.posture.root);
    const draw: IAutoMovieResult<number, IAutoMovieMotionError, null> =
      admitHumanNumericRange("draw", p.draw, {
        kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "s",
      });
    if (!draw.success) return draw;
    const pendulum: ReturnType<typeof AutoMovieMotionHumanBase.prepareSwing> =
      AutoMovieMotionHumanBase.prepareSwing(context, p);
    if (!pendulum.success) return pendulum;
    const clock: IAutoMovieResult<IAutoMovieMotionHumanPhases<SwingInstant>, IAutoMovieMotionError, null> =
      AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          { name: "draw", length: draw.value, fixed: true },
          { name: "swing", length: p.count * pendulum.value.period, fixed: true },
        ],
        names: { end: "relax" },
      });
    if (!clock.success) return pendulum.warnings === undefined ? clock : {
      ...clock,
      warnings: [...pendulum.warnings, ...(clock.warnings ?? [])],
    };
    const phases: IAutoMovieMotionHumanPhases<SwingInstant> = clock.value;
    const cuts: ReturnType<typeof AutoMovieMotionHumanCut.table> =
      AutoMovieMotionHumanCut.table({
        rows: [{ target: "barSwing", window: "fromRelax", blend: "smooth" }],
      });
    if (!cuts.success) return {
      ...cuts, value: null,
      warnings: [...(pendulum.warnings ?? []), ...(clock.warnings ?? []), ...(cuts.warnings ?? [])],
    };
    const prepared: ReturnType<typeof prepareHumanSupportedAction> = prepareHumanSupportedAction(
      context,
      phases,
      pendulum.value.place({ phases, start: "swing", end: "end", draw: p.toward }),
      (base: IAutoMovieMotionHumanPreparedPart): ReturnType<typeof prepareHumanSupportedAction> =>
        AutoMovieMotionHumanAuthoring.prepareResult(context, {
          family: "barSwing",
          phases,
          base,
          parts: [],
          decisive: "bottom1",
          interrupts: cuts.value,
        }),
    );
    const warnings: IAutoMovieMotionError[] = [
      ...(pendulum.warnings ?? []),
      ...(clock.warnings ?? []),
      ...(cuts.warnings ?? []),
      ...(prepared.warnings ?? []),
    ];
    return warnings.length === 0 ? prepared : { ...prepared, warnings };
  }
}
