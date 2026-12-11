import type {
  IAutoMovieMotionClock,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionManner,
  IAutoMovieResult,
} from "@automovie/interface";

import { motionClockPhrase } from "../staged-motion/partner-sequences/motionClockPhrase";
import { HUMAN_REACH_PHASE_ALIASES } from "./HUMAN_REACH_PHASE_ALIASES";
import type { IPhaseTiming } from "./IPhaseTiming";
import type { IPhaseTimingAxis } from "./IPhaseTimingAxis";
import { MOTION_CLOCK_START } from "./MOTION_CLOCK_START";
import { admitPhaseDuration } from "./admitPhaseDuration";
import { fixedPhaseLengths } from "./fixedPhaseLengths";
import { motionManner } from "./motionManner";
import { motionMannerTime } from "./motionMannerTime";
import { prepareHumanPhaseAliases } from "./prepareHumanPhaseAliases";
import { preparePhaseTiming } from "./preparePhaseTiming";
import { readAuthoredHumanPhases } from "./readAuthoredHumanPhases";
import { readHumanReachPhaseInstant } from "./readHumanReachPhaseInstant";
import { readScaledPhaseLength } from "./readScaledPhaseLength";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { requireHumanValidation } from "../human-refusal-diagnostics/requireHumanValidation";

/**
 * Lays out one reach to a contact and back on one clock: an optional wait,
 * the approach, a hold and the release.
 *
 * Use it for any action that goes to one contact and comes back; for any
 * other shape use {@link sequence}. The release takes the approach's length
 * when absent; the wait and the hold are none when absent. The instants are
 * `start`, `approach`, `contact`, `release` and `end`, the clock phrase's
 * `strokeStart`, `stroke` and `strokeEnd` by their other names, so a partner
 * or an interrupt may name either; each of `names` (`{ contact: "offered" }`)
 * is one more name for its instant and one more event. The events are the
 * phrase's instants and these names.
 *
 * @param context The action's context, whose performer, manner draws and
 *   tempo time the moving phases.
 * @param spec The phases.
 * @returns The phases on one clock.
 * @throws {Error} `parameter`: on a negative length
 *   (axis `spec.<phase>`), a scaled `duration` below zero or `reference` at
 *   or below zero (axis `spec.<phase>.<field>`), when every length is 0
 *   (axis `spec`), on a name that repeats an instant (axis
 *   `spec.names.<instant>`), or on a cycle span that does not close after it
 *   opens (axis `spec.<phase>.end`);
 *   `participant` on a cycle span whose entity or cycle the context cannot
 *   read, or whose cycle stops first (axis `spec.<phase>`). Each refusal's
 *   `fix` names the repair: a length of 0 or more seconds, an approach with
 *   length, an added name no instant takes.
 */
export function prepareAuthoredHumanPhase<Alias extends string = never>(
  context: IAutoMovieMotionHumanActionContext,
  spec: IAutoMovieMotionHumanPhases.ISpec<Alias>,
): IAutoMovieMotionHumanPhases<IAutoMovieMotionHumanPhases.Instant | Alias> {
  const wait: number = requireHumanValidation(admitPhaseDuration("spec.wait", spec.delay ?? 0));
  const hold: number = requireHumanValidation(admitPhaseDuration("spec.hold", spec.hold ?? 0));
  const modifiers: IAutoMovieMotionManner.IModifiers = motionManner(
    context,
    spec.manner,
  );
  const approachLength: IAutoMovieMotionHumanPhases.Length =
    spec.release === undefined &&
    typeof spec.approach === "object" &&
    spec.approach.type === "scaled"
      ? requireHumanValidation(readScaledPhaseLength(context, "spec.approach", spec.approach))
      : spec.approach;
  // The phrase's `strokeStart` opens the approach and its `relax` the
  // release.
  const lengths: readonly IPhaseTimingAxis[] = [
    {
      opening: "strokeStart",
      axis: "spec.approach",
      length: approachLength,
    },
    {
      opening: "relax",
      axis: spec.release === undefined ? "spec.approach" : "spec.release",
      length: spec.release ?? approachLength,
    },
  ];
  const spans = (): IAutoMovieMotionManner.ISpans => ({
    holds: ["start", "stroke"],
    fixed: fixedPhaseLengths(lengths),
  });
  const { clock, uses }: IPhaseTiming =
    requireHumanValidation(preparePhaseTiming(
    context,
    lengths,
    (durations: readonly number[]): IAutoMovieResult<IAutoMovieMotionClock, IAutoMovieMotionError, null> => {
      const [approach, release] = durations as readonly [number, number];
      if (wait + approach + hold + release === 0)
        return refuseHumanMotion({
          kind: "parameter",
          axis: "spec",
          value: spec,
          reason: "the phases have no length at all",
          fix: "give the approach a positive length in seconds or as a timed movement",
        });
      const phrase: ReturnType<typeof motionClockPhrase> = motionClockPhrase({
          prepare: wait,
          attack: approach,
          follow: hold,
          retract: release,
        }, context.offset);
      if (!phrase.success) return phrase;
      return { ...phrase, value: motionMannerTime(
        phrase.value,
        modifiers,
        spans(),
      ) };
    },
    () => ({
      modifiers,
      manner: spans(),
      spans: [
        { opening: MOTION_CLOCK_START, duration: wait },
        { opening: "ready", duration: 0 },
        { opening: "strokeStart", index: 0 },
        { opening: "stroke", duration: hold },
        { opening: "strokeEnd", duration: 0 },
        { opening: "relax", index: 1 },
      ],
    }),
  ));
  return readAuthoredHumanPhases(clock, {
    placement: { subject: context.subject, offset: context.offset },
    aliases: [
      ...HUMAN_REACH_PHASE_ALIASES,
      ...requireHumanValidation(prepareHumanPhaseAliases(
        "spec.names",
        spec.names ?? {},
        clock,
        ["start", "approach", "contact", "release", "end"],
        readHumanReachPhaseInstant,
      )),
    ],
    silent: [],
    uses,
  });
}
