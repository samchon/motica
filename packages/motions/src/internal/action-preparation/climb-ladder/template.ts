import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanClimbLadder,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanHand } from "../../../authoring/AutoMovieMotionHumanHand";
import { AutoMovieMotionHumanPhases } from "../../../authoring/AutoMovieMotionHumanPhases";
import { HumanLadder } from "../../climbing/HumanLadder";
import { prepareLadderCourse } from "../../climbing/prepareLadderCourse";
import { planLadderAccess } from "../../support-contacts/planLadderAccess";
import { placeHumanActionResult } from "../placeHumanActionResult";
import { prepareHumanPart } from "../prepareHumanPart";
import { prepareHumanPlan } from "../prepareHumanPlan";
import { admitHumanNumericRange } from "../../human-refusal-diagnostics/admitHumanNumericRange";
import { humanValidationFailure } from "../../human-refusal-diagnostics/humanValidationFailure";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { noHumanMotionValue } from "../../human-refusal-diagnostics/noHumanMotionValue";

/*
 * Climbing a vertical fixed ladder from the floor before it in the four-beat
 * lateral pattern: right hand, right foot, left hand, left foot, one limb
 * moving at a time, so three limbs always hold the ladder (Jensen and Holland
 * 2020, Int J Environ Res Public Health 17:2897; three points of control,
 * OSHA 1926.1053(b)(22)).
 *
 * The ladder is a fixture prop whose rungs are its affordances `rung1`
 * upward (`HumanLadder`), spaced inside OSHA 1910.23(b)(2)'s 25 to 36 cm, and
 * the climber stands before it (`admitLadderClimb`). Both hands first reach
 * their rung, each in its shoulder's plane, while the feet stay on the floor
 * (`handsOn`). Then each
 * beat moves one limb up one rung: a hand grips the rung's middle line overhand,
 * its digits closing on the rung as it holds and opening as it lets go, a foot
 * stands with its ball on the rung's crown. The body is the hang base's: each
 * stance is the multi-contact posture nearest the one before, braced square to
 * the rigid ladder so the pelvis stays centred between the rails, and the new
 * hold bears before the old one lets go (`AutoMovieMotionHumanBase.hang`).
 *
 * A beat lasts a quarter of a rung at the climber's cadence, read at their
 * skill between the slowest and the fastest measured on short fixed ladders
 * (17 and 34.5 rungs a minute, Barron et al. 2017), and the performer's
 * manner varies it further by seed. Events: `handsOn`, then per
 * beat `<limb>Release<n>` as the limb leaves and `<limb>Contact<n>` as it
 * holds again.
 *
 * A named `landing` hands the whole floor-to-landing route, up or down, to
 * `planLadderAccess`, which stages it over the shared support law.
 */

/**
 * Plan a ladder climb.
 *
 * @param context The action's context.
 * @returns The plan and ladder, or findings about their fit and rung count.
 */
export function template(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanClimbLadder.IParams>,
): IAutoMovieResult<IAutoMovieMotionHumanClimbLadder.IPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanClimbLadder.IPrepared | null> {
  const requested: number = context.params.rungs ?? 3;
  const count: number = Math.round(requested);
  if (!(count >= 1)) {
    const checked: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("rungs", requested, {
      kind: "range", minimum: 1, maximum: null, unit: "", whole: true,
    });
    if (!checked.success) return humanValidationFailure(context, checked.errors);
  }
  const read: ReturnType<typeof HumanLadder> = HumanLadder(context, context.params.ladder);
  if (!read.success) return read;
  const ladder: typeof read.value = read.value;
  if (context.params.landing !== undefined) {
    const landing: IAutoMovieMotionHumanClimbLadder.ILanding = context.params.landing;
    const access: ReturnType<typeof placeHumanActionResult> = placeHumanActionResult(
      planLadderAccess(context, ladder, landing), context,
    );
    const action: typeof access.value = access.value;
    if (action === null) return noHumanMotionValue(access);
    const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"climb">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "climb", length: action.end, fixed: true, event: false },
      ],
    });
    if (!clock.success) return withContactWarnings(access.success ? clock : { ...clock, errors: [...access.errors, ...clock.errors] }, access);
    return withContactWarnings(withLadder(
      AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases: { ...clock.value, events: (): [] => [] },
        base: { ...access, value: prepareHumanPlan(action) },
        parts: [],
        family: "climbLadder",
      }),
    ), clock);
  }
  const measured: ReturnType<typeof prepareLadderCourse> = prepareLadderCourse(
    context,
    context.params.ladder,
    ladder,
    count,
    "rungs",
    context.params.manner,
  );
  if (!measured.success) return measured;
  const { phases, stances, defaults, closes }: typeof measured.value = measured.value;

  return withContactWarnings(withLadder(
    AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: AutoMovieMotionHumanBase.hang(context, {
        phases,
        stances,
        braced: true,
      }),
      family: "climbLadder",
      parts: [
        prepareHumanPart({ defaults }),
        // Each hand closes on its hold as it grasps and opens as it lets go.
        ...closes.map((close: (typeof closes)[number]): ReturnType<typeof AutoMovieMotionHumanHand.close> =>
          AutoMovieMotionHumanHand.close(context, {
            phases,
            side: close.side,
            target: {
              type: "site",
              entity: context.params.ladder,
              site: close.site,
            },
            start: close.start,
            ...(close.end === undefined ? {} : { end: close.end }),
          }),
        ),
      ],
    }),
  ), measured);

  function withLadder(
    prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult>,
  ): IAutoMovieResult<IAutoMovieMotionHumanClimbLadder.IPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanClimbLadder.IPrepared | null> {
    const action: typeof prepared.value = prepared.value;
    return action === null ? noHumanMotionValue(prepared) : { ...prepared, value: { ...action, ladder } };
  }
}
