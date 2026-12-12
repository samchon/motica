import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanGesture,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPose,
  IAutoMovieMotionHumanPosture,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { defineHumanCuts } from "../action-cuts/defineHumanCuts";
import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanDominance } from "../../authoring/AutoMovieMotionHumanDominance";
import { admitHumanEntryBase } from "../action-entry/requireHumanEntryBase";
import { admitHumanEntryPlanted } from "../action-entry/requireHumanEntryPlanted";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { AutoMovieMotionHumanGesture } from "../../authoring/AutoMovieMotionHumanGesture";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanPose } from "../../authoring/AutoMovieMotionHumanPose";
import { AutoMovieMotionHumanStep } from "../../authoring/AutoMovieMotionHumanStep";
import type { AutoMovieMotionHumanWorkout } from "../../exercise/AutoMovieMotionHumanWorkout";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * A full turn on the spot in pivot steps, one a beat (`IDanceTurn`).
 *
 * The `side` foot, else the dominant one, keeps its ball on the floor and
 * turns in place while the other foot steps around it, landing on each beat
 * a `count`th of a turn further (`AutoMovieMotionHumanStep.shuffle` with a
 * pivot): a paddle turn, turning toward the pivot's side. The beat is
 * `60 / bpm` seconds, 120 bpm when absent, and the act settles one beat on
 * both feet before cuts open, as the stepping figures do.
 *
 * The head leads the turn: from the first step to the last landing the neck
 * and the head turn into it by the defaults' `turn.headLead`, half each,
 * reaching it over the first beat and giving it back over the last, as the
 * head's yaw anticipates a turn while the trunk does not (Imai et al. 2001).
 * Each free arm is carried rounded before the waist, at the defaults'
 * `dance.carriageShoulder` flexion, `dance.carriageAbduction` abduction and
 * `dance.carriageElbow` flexion, closing over the turn's first beat and
 * lowering over the settle. Both are angles added over the body beneath
 * (`AutoMovieMotionHumanPose.add`), each arm joint adding what the entry
 * posture leaves to its carriage angle.
 *
 * `underarmTurn` turns under the raised `side` hand: the hand rises as the
 * `raiseHand` gesture's stroke (`AutoMovieMotionHumanGesture.prepareStroke`),
 * the pivot steps fill its held stroke, and the hand comes down on its
 * retraction. The other arm is the free one: it closes into the carriage as
 * the hand rises and lowers as it comes down.
 *
 * @param context The standing entry and the turn.
 * @returns The prepared turn, with `step<k>` at each landing; its first added
 *   part reports the four defaults read.
 *   Reports `base` for a nonstanding or unplanted
 *   entry; `parameter` on `count` for fewer than three steps or a fractional
 *   count, and on `bpm` for a nonpositive tempo; and as the step and the
 *   gesture refuse.
 */
export function prepareDanceTurn(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanWorkout.IDanceTurn>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const standing: ReturnType<typeof admitHumanEntryBase> = admitHumanEntryBase(context, ["standing"]);
  if (!standing.success) return standing;
  const planted: ReturnType<typeof admitHumanEntryPlanted> = admitHumanEntryPlanted(context);
  if (!planted.success) return withContactWarnings(planted, standing);
  const { kind, count, bpm = 120 }: AutoMovieMotionHumanWorkout.IDanceTurn =
    context.params;
  // A pivot step of half a turn or more has no side to swing around, so a
  // full turn takes at least three of them.
  if (!Number.isInteger(count) || count < 3)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "count",
      value: count,
      reason: "a full turn steps around the pivot in at least three whole steps, each under half a turn",
      fix: "give a whole number of beats of at least 3",
    }, context.offset);
  if (bpm <= 0)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "bpm",
      value: bpm,
      reason: "the beat is 60 / bpm seconds, so the tempo must be positive",
      fix: "give a positive number of beats per minute",
    }, context.offset);
  const pivot: AutoMovieHumanSide = AutoMovieMotionHumanDominance.foot(
    context,
    context.params.side,
  );
  const first: AutoMovieHumanSide = pivot === "left" ? "right" : "left";
  const beat: number = 60 / bpm;
  // A turn is positive toward the performer's left about +Y, so turning
  // toward the right pivot is negative.
  const turn: number = (pivot === "right" ? -360 : 360) / count;
  const uses: IAutoMovieMotionHumanDefault.IUse[] = [];
  function read(key: IAutoMovieMotionHumanDefault.INumericValue["key"]): number {
    const numbered: IAutoMovieMotionHumanDefault.INumbered =
      AutoMovieMotionHumanDefaults.number(context, { key });
    uses.push(numbered.use);
    return numbered.value;
  }
  // A twist is positive toward the performer's left, as the turn is.
  const lead: number = (Math.sign(turn) * read("turn.headLead")) / 2;
  const shoulder: number = read("dance.carriageShoulder");
  const abduction: number = read("dance.carriageAbduction");
  const elbow: number = read("dance.carriageElbow");
  const entry: IAutoMovieMotionHumanPosture["joints"] = context.entry.posture.joints;
  function carried(sides: readonly AutoMovieHumanSide[]): IAutoMovieMotionHumanPose.Angles {
    const angles: IAutoMovieMotionHumanPose.Angles = {};
    for (const side of sides) {
      const upper: `${AutoMovieHumanSide}UpperArm` = `${side}UpperArm`;
      const lower: `${AutoMovieHumanSide}LowerArm` = `${side}LowerArm`;
      const [flexion, abducted]: typeof REST = entry[upper] ?? REST;
      angles[upper] = [shoulder - flexion, abduction - abducted, 0];
      angles[lower] = [elbow - (entry[lower] ?? REST)[0], 0, 0];
    }
    return angles;
  }
  const ahead: IAutoMovieMotionHumanPose.Angles = {
    neck: [0, 0, lead],
    head: [0, 0, lead],
  };
  // The defaults read are reported once, on the first added part.
  function reported(part: ReturnType<typeof AutoMovieMotionHumanPose.add>): ReturnType<typeof AutoMovieMotionHumanPose.add> {
    if (!part.success) return part;
    return { ...part, value: { ...part.value, defaults: [...part.value.defaults, ...uses] } };
  }
  if (kind === "spin") {
    const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<SpinInstant>> =
      AutoMovieMotionHumanPhases.sequenceResult<SpinInstant>(context, {
        phases: [
          { name: "pivot", length: beat, fixed: true },
          { name: "turning", length: (count - 1) * beat, fixed: true },
          { name: "turned", length: beat, still: true, fixed: true },
        ],
      });
    if (!clock.success) return withContactWarnings(clock, standing, planted);
    const phases: IAutoMovieMotionHumanPhases<SpinInstant> = clock.value;
    return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: AutoMovieMotionHumanStep.shuffle<SpinInstant>(context, {
        phases,
        travel: STILL,
        first,
        start: "pivot",
        end: "turning",
        count,
        turn,
        pivot,
      }),
      parts: [
        reported(
          AutoMovieMotionHumanPose.add<SpinInstant>(context, {
            phases,
            start: "start",
            end: "end",
            rise: beat,
            fall: beat,
            angles: carried(["left", "right"]),
          }),
        ),
        AutoMovieMotionHumanPose.add<SpinInstant>(context, {
          phases,
          start: "start",
          end: "turned",
          rise: beat,
          fall: beat,
          angles: ahead,
        }),
      ],
      interrupts: defineHumanCuts({
        rows: [{ target: "any", window: { start: "turned", end: 1 }, blend: "smooth" }],
      }),
    }), standing, planted, clock);
  }
  // The hand stays raised for the whole turn: the gesture's hold is the
  // turn's beats, which the pivot steps fill from the stroke's end.
  const prepared: ReturnType<typeof AutoMovieMotionHumanGesture.prepareStroke> =
    AutoMovieMotionHumanGesture.prepareStroke(context, {
      kind: "raiseHand",
      hand: pivot,
      hold: count * beat,
    });
  if (!prepared.success) return withContactWarnings(prepared, standing, planted);
  const stroke: IAutoMovieMotionHumanGesture.IPreparedStroke = prepared.value;
  const natural: IAutoMovieMotionHumanPhases<IAutoMovieMotionHumanGesture.Instant> =
    stroke.phases;
  function span(
    from: IAutoMovieMotionHumanGesture.Instant,
    to: IAutoMovieMotionHumanGesture.Instant,
  ): number {
    return natural.time(to) - natural.time(from);
  }
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<UnderarmInstant>> =
    AutoMovieMotionHumanPhases.sequenceResult<UnderarmInstant>(context, {
      phases: [
        { name: "prepare", length: span("prepare", "strokeStart"), fixed: true },
        { name: "strokeStart", length: span("strokeStart", "strokeEnd"), fixed: true },
        { name: "strokeEnd", length: beat, fixed: true },
        { name: "turning", length: (count - 1) * beat, fixed: true },
        { name: "retract", length: span("retract", "end"), fixed: true },
      ],
    });
  if (!clock.success) return withContactWarnings(clock, standing, planted, prepared);
  const phases: IAutoMovieMotionHumanPhases<UnderarmInstant> = clock.value;
  const base: ReturnType<typeof AutoMovieMotionHumanStep.shuffle<UnderarmInstant>> =
    AutoMovieMotionHumanStep.shuffle<UnderarmInstant>(context, {
      phases,
      travel: STILL,
      first,
      start: "strokeEnd",
      end: "turning",
      count,
      turn,
      pivot,
    });
  if (!base.success)
    return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases, base, parts: [],
    }), standing, planted, prepared, clock);
  const bound: ReturnType<typeof stroke.bind> = stroke.bind(phases, [base.value]);
  const value: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    // The bound stroke publishes the phase events, which `prepare` would
    // otherwise list a second time.
    phases: { ...phases, events: (): [] => [] },
    base,
    parts: [
      bound.success ? { ...bound, value: bound.value.part } : bound,
      reported(
        AutoMovieMotionHumanPose.add<UnderarmInstant>(context, {
          phases,
          start: "strokeStart",
          end: "end",
          rise: span("strokeStart", "strokeEnd"),
          fall: span("retract", "end"),
          angles: carried([first]),
        }),
      ),
      AutoMovieMotionHumanPose.add<UnderarmInstant>(context, {
        phases,
        start: "strokeEnd",
        end: "retract",
        rise: beat,
        fall: beat,
        angles: ahead,
      }),
    ],
    interrupts: defineHumanCuts({
      rows: [{ target: "any", window: { start: "retract", end: 1 }, blend: "smooth" }],
    }),
  });
  return withContactWarnings(value, standing, planted, prepared, clock);
}

/** The spin's instants. */
type SpinInstant = "start" | "pivot" | "turning" | "turned" | "end";

/** The underarm turn's instants: the gesture's, with the turn's first landing. */
type UnderarmInstant = IAutoMovieMotionHumanGesture.Instant | "turning";

/** A turn on the spot carries the stance nowhere. */
const STILL: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };

/** A joint the entry posture holds no angles for. */
const REST: readonly [number, number, number] = [0, 0, 0];
