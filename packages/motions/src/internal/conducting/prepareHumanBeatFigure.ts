import { AutoMovieEngineMath, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTargetRoot,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPhasesBeats,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanEntry } from "../../authoring/AutoMovieMotionHumanEntry";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import type {
  AutoMovieMotionHumanInstrumentStroke,
} from "../../authoring/AutoMovieMotionHumanInstrumentStroke";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanObject } from "../../perform";
import { admitHumanEntryHeld } from "../action-entry/requireHumanEntryHeld";
import { HUMAN_BEAT_FIGURE_HALF } from "./HUMAN_BEAT_FIGURE_HALF";
import { HUMAN_BEAT_FIGURE_REBOUND } from "./HUMAN_BEAT_FIGURE_REBOUND";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { requireHumanValidation } from "../human-refusal-diagnostics/requireHumanValidation";

/**
 * Bind the baton, meter and cues to the root-local beat figure.
 *
 * @see https://github.com/cuthbertLab/music21/blob/40e95ae567fe8b8e35317447dc74d5cdbb2fb83d/music21/tempo.py#L791-L810 for quarter-note timing.
 */
export function prepareHumanBeatFigure(
  context: IAutoMovieMotionHumanActionContext,
  { baton, ictuses, hand, bars = 2, bpm = 120, lock }: AutoMovieMotionHumanInstrumentStroke.IBeatFigure,
): IAutoMovieResult<AutoMovieMotionHumanInstrumentStroke.IBeatFigurePlan, IAutoMovieMotionError, AutoMovieMotionHumanInstrumentStroke.IBeatFigurePlan | null> {
  const held: ReturnType<typeof admitHumanEntryHeld> = admitHumanEntryHeld(context, {
    prop: baton,
    axis: "baton",
    ...(hand === undefined ? {} : { side: hand }),
  });
  if (!held.success) return held;
  const side: AutoMovieHumanSide = held.value;
  const holders: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("baton holders", AutoMovieMotionHumanEntry.holding(context, baton).length, {
    kind: "range", minimum: 1, maximum: 1, unit: "hands",
  });
  if (!holders.success) return humanValidationFailure(context, holders.errors);
  const tipSite: ReturnType<typeof AutoMovieMotionHumanObject.check> = AutoMovieMotionHumanObject.check(context, { prop: baton, sites: ["tip"] });
  if (!tipSite.success) {
    if (tipSite.errors.some((error: IAutoMovieMotionError): boolean => error.path === "prop"))
      requireHumanValidation(tipSite, "baton", "prop");
    return { ...tipSite, errors: tipSite.errors.map((error: IAutoMovieMotionError): IAutoMovieMotionError =>
      ({ ...error, axis: "baton", path: "baton", source: error.source ?? error })) };
  }
  const meter: number = ictuses.length;
  const barCount: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("bars", bars, {
    kind: "range", minimum: 1, maximum: null, unit: "", whole: true,
  });
  if (!barCount.success) return humanValidationFailure(context, barCount.errors);
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.beats> = AutoMovieMotionHumanPhases.beats(context, {
      source:
        lock === undefined
          ? { type: "tempo", bpm, offset: 60 / bpm }
          : {
              type: "cues",
              entity: lock.of,
              mode: lock.mode ?? "regularized",
              ...(lock.event === undefined ? {} : { event: lock.event }),
            },
      count: barCount.value * meter,
      meter,
    });
  if (clock.value === null) return noHumanMotionValue(clock);
  const { beats, spans }: IAutoMovieMotionHumanPhasesBeats = clock.value;
  const opening: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("first beat", beats[0]!, {
    kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum",
  });
  if (!opening.success) {
    const failure: ReturnType<typeof humanValidationFailure> = humanValidationFailure(context, opening.errors);
    return {
      ...failure,
      errors: [...(clock.success ? [] : clock.errors), ...failure.errors],
      ...(clock.warnings === undefined ? {} : { warnings: clock.warnings }),
    };
  }
  const first: number = opening.value;
  const period: number = spans.at(-1) ?? first;
  const placed: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<string, "strokeStart" | "strokeEnd">> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "prepare", length: first, event: false, fixed: true },
        ...beats.map(
          (_: number, i: number): IAutoMovieMotionHumanPhases.IPhase => ({
            name: `beat.${i + 1}`,
            length: spans[i] ?? period,
            fixed: true,
          }),
        ),
      ],
      names: {
        "beat.1": "strokeStart",
        [`beat.${beats.length}`]: "strokeEnd",
      },
    });
  if (!placed.success) return withContactWarnings({ ...placed, errors: [...(clock.success ? [] : clock.errors), ...placed.errors] }, held, tipSite, clock);
  const phases: IAutoMovieMotionHumanPhases<string> = placed.value;
  const frame: IAutoMovieMotionFrameTargetRoot = { type: "root" };
  const traced: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareRelative>> = AutoMovieMotionHumanFrame.prepareRelative(
    context,
    { target: { type: "site", entity: baton, site: "tip" }, in: frame },
  )(0);
  if (!traced.success) return withContactWarnings({ ...traced, errors: [...(clock.success ? [] : clock.errors), ...traced.errors] }, held, tipSite, clock, placed);
  const tip: IAutoMovieVector3 = traced.value.position;
  const { shoulderHalfWidth, shoulderHeight, forearm, upperArm } =
    context.body.measure;
  const inward: number = side === "right" ? 1 : -1;
  const center: IAutoMovieVector3 = {
    x: (-inward * shoulderHalfWidth) / 2,
    y: shoulderHeight - 0.1,
    z: forearm + 0.6 * upperArm,
  };
  const positions: readonly IAutoMovieVector3[] = ictuses.map(
    (key: AutoMovieMotionHumanInstrumentStroke.IIctus): IAutoMovieVector3 =>
      AutoMovieEngineVector3.add(center, {
        x: inward * key.inward * HUMAN_BEAT_FIGURE_HALF,
        y: key.up * HUMAN_BEAT_FIGURE_HALF,
        z: 0,
      }),
  );
  const points: IAutoMovieVector3[] = [
    tip,
    AutoMovieEngineVector3.add(center, {
      x: 0,
      y: HUMAN_BEAT_FIGURE_HALF,
      z: 0,
    }),
  ];
  const ratios: number[] = [0, first / 4 / phases.end];
  for (const [i, time] of beats.entries()) {
    const position: IAutoMovieVector3 = positions[i % meter]!;
    points.push(position);
    ratios.push(time / phases.end);
    const next: number | undefined = beats[i + 1];
    if (next === undefined) continue;
    points.push(
      AutoMovieEngineVector3.add(
        AutoMovieEngineVector3.prepareLerp(
          position,
          positions[(i + 1) % meter]!,
        )(0.5),
        HUMAN_BEAT_FIGURE_REBOUND,
      ),
    );
    ratios.push(AutoMovieEngineMath.midpoint(time, next) / phases.end);
  }
  points.push(tip);
  ratios.push(1);
  const warnings: readonly IAutoMovieMotionError[] = [...(held.warnings ?? []), ...(tipSite.warnings ?? []), ...(clock.warnings ?? []), ...(placed.warnings ?? []), ...(traced.warnings ?? [])];
  return { ...clock, value: { phases, side, path: { type: "polyline", points }, ratios }, ...(warnings.length === 0 ? {} : { warnings }) };
}
