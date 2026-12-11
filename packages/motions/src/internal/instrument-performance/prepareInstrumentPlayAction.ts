import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanHandVoiced,
  IAutoMovieMotionHumanHandVoicedNote,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPlay,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanFoot } from "../../authoring/AutoMovieMotionHumanFoot";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { measure } from "../gesture-vocabulary/phrases/measure-human-hand-voice/measure";
import { prepareHumanHandVoice } from "../prepared-tracks/prepareHumanHandVoice";
import { prepareSupportedInstrument } from "./prepareSupportedInstrument";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/** Voice the notes and reserve the performing hands and optional pedal across the passage. */
export function prepareInstrumentPlayAction(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanPlay>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const { instrument, notes, duration, pedal, support, strums } = context.params;
  const planned: ReturnType<typeof measure> = measure(context, context.params);
  if (!planned.success) return planned;
  const score: typeof planned.value = planned.value;
  const voiced: IAutoMovieMotionHumanHandVoiced = score.result;
  if (support !== undefined && instrument.type !== "fretted")
    return humanValidationFailure(context, [{
      kind: "parameter", axis: "support", value: support,
      reason: "a lap or strap supports a fretted instrument",
      fix: "stage the other instrument independently",
    }]);
  const first: IAutoMovieMotionHumanHandVoicedNote = voiced.notes[0]!;
  const sounding: AutoMovieHumanSide | undefined =
    instrument.type === "fretted" && instrument.sound !== "none"
      ? first.side === "left"
        ? "right"
        : "left"
      : undefined;
  const firstHand: AutoMovieHumanSide =
    first.digit === undefined ? (sounding ?? first.side) : first.side;
  const supported: ReturnType<typeof prepareSupportedInstrument> | undefined = support === undefined
    ? undefined
    : prepareSupportedInstrument(context, score.prop, support);
  if (supported?.success === false) return supported;
  const hand: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAtResult>> =
    AutoMovieMotionHumanFrame.prepareAtResult(context, {
      target: { type: "link", link: `${firstHand}Hand` },
    })(0);
  if (!hand.success) return withContactWarnings(hand, supported);
  const site: IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, IAutoMovieRigidTransform | null> =
    score.prop.prepareSiteResult?.(first.site)(context.offset) ??
    AutoMovieMotionHumanFrame.prepareAtResult(context, {
      target: { type: "site", entity: instrument.prop, site: first.site },
    })(0);
  if (!site.success) return withContactWarnings({ ...site, value: null }, supported, hand);
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"approach" | "play" | "recover">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      {
        name: "approach",
        length: {
          type: "aimed",
          reach: AutoMovieEngineVector3.distance(hand.value.position, site.value.position),
          target: 0,
        },
        event: false,
      },
      {
        name: "play",
        length: Math.max(voiced.end, ...(strums ?? []).map(({ end }): number => end)),
        fixed: true,
      },
      {
        name: "recover",
        length:
          duration === undefined
            ? AutoMovieMotionHumanPhases.pause("brief")
            : { type: "at", time: duration },
        event: false,
        fixed: true,
      },
    ],
  });
  if (!clock.success) return withContactWarnings(clock, supported, hand, site);
  const phases: IAutoMovieMotionHumanPhases<"start" | "approach" | "play" | "recover" | "end"> = clock.value;
  const recovery: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(
    "duration",
    phases.end,
    { kind: "range", minimum: phases.time("recover"), maximum: null, unit: "s", open: "minimum" },
  );
  if (!recovery.success) return withContactWarnings(
    humanValidationFailure(context, recovery.errors, phases.time("recover")), supported, hand, site, clock,
  );
  const voice: ReturnType<typeof prepareHumanHandVoice> = prepareHumanHandVoice(context, {
    phases,
    instrument,
    notes,
    ...(strums === undefined ? {} : { strums }),
    start: "start",
    time: "play",
  }, score, supported?.value.mounting, true);
  const foot: ReturnType<typeof AutoMovieMotionHumanFoot.pedal> | undefined = pedal === undefined
    ? undefined
    : AutoMovieMotionHumanFoot.pedal(context, { ...pedal, phases });
  const parts: readonly IAutoMovieMotionHumanAuthoring.IPartOutcome[] = [
    ...(voice.success ? [voice] : []),
    ...(supported === undefined ? [] : [{ success: true as const, value: prepareHumanPart({ contacts: [supported.value.contact] }) }]),
    ...(foot?.success === true ? [foot] : []),
    ...(voice.success ? [] : [voice]),
    ...(foot?.success === false ? [foot] : []),
  ];
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts,
    decisive: "note1",
  }), supported, hand, site, clock);
}
