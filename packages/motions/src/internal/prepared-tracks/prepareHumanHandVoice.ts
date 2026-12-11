import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
  type AutoMovieEngineMotionKeyCurve,
} from "@automovie/engine";
import type {
  AutoMovieHumanDigit,
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  AutoMovieHumanoidRegion,
  IAutoMovieAffordance,
  IAutoMovieJointPose,
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanHandVoicedNote,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedDrive,
  IAutoMovieMotionHumanPreparedInput,
  IAutoMovieMotionHumanPreparedJoint,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPropReader,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanHand } from "../../authoring/AutoMovieMotionHumanHand";
import { AutoMovieMotionHumanPosture } from "../../posture/AutoMovieMotionHumanPosture";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { admitHumanEntryFreeHand } from "../action-entry/requireHumanEntryFreeHand";
import { prepareFitHumanDigits } from "../body-kinematics/prepareFitHumanDigits";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { digitName as measureHumanHandVoiceDigitName } from "../gesture-vocabulary/phrases/measure-human-hand-voice/digitName";
import { instrumentDigits } from "../gesture-vocabulary/phrases/measure-human-hand-voice/instrumentDigits";
import { measure as measureHumanHandVoiceMeasure } from "../gesture-vocabulary/phrases/measure-human-hand-voice/measure";
import type { IHumanVoiceTiming as IPrepareHumanHandVoiceTimingHumanVoiceTiming } from "../gesture-vocabulary/phrases/prepare-human-hand-voice-timing/IHumanVoiceTiming";
import { arrangeHumanVoiceCrossings } from "../gesture-vocabulary/phrases/prepare-human-hand-voice-timing/arrangeHumanVoiceCrossings";
import { prepareAuthoredVoiceKeyStroke } from "../gesture-vocabulary/phrases/prepare-human-hand-voice-timing/prepareAuthoredVoiceKeyStroke";
import { HumanHandShape } from "../hand-kinematics/presets/HumanHandShape";
import { readHumanDigitBones } from "../hand-kinematics/readHumanDigitBones";
import type { IWornInstrumentVoice } from "../instrument-performance/IWornInstrumentVoice";
import type { IHumanVoiceStrum as IPrepareHumanVoiceStrumHumanVoiceStrum } from "../instrument-performance/prepare-human-voice-strum/IHumanVoiceStrum";
import type { IHumanVoiceStrumTail as IPrepareHumanVoiceStrumHumanVoiceStrumTail } from "../instrument-performance/prepare-human-voice-strum/IHumanVoiceStrumTail";
import { checkHumanVoiceStrum } from "../instrument-performance/prepare-human-voice-strum/checkHumanVoiceStrum";
import { prepare as prepareHumanVoiceStrumPrepare } from "../instrument-performance/prepare-human-voice-strum/prepare";
import type { IInstrumentDigit as IPrepareInstrumentDigitFitsInstrumentDigit } from "../instrument-performance/prepare-instrument-digit-fits/IInstrumentDigit";
import { prepare as prepareInstrumentDigitFitsPrepare } from "../instrument-performance/prepare-instrument-digit-fits/prepare";
import { prepareInstrumentStringContact } from "../instrument-performance/prepareInstrumentStringContact";
import { joinHumanParts } from "../part-composition/joinHumanParts";
import { prepareReadPreparedScalar } from "../prepared-track-sampling/prepareReadPreparedScalar";
import { FORWARD as ACROSS } from "../reference-frames/FORWARD";
import { SIDES } from "../reference-frames/SIDES";
import { UP } from "../reference-frames/UP";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareHumanPostureLinkFrame } from "../reference-frames/prepareHumanPostureLinkFrame";
import type { IHumanFrameReader } from "../reference-frames/IHumanFrameReader";
import { prepareHumanFrame } from "../reference-frames/prepareHumanFrame";
import type { IHumanLimbKey } from "./IHumanLimbKey";
import { prepareHumanCurve } from "./prepareHumanCurve";
import { prepareHumanJointTrack } from "./prepareHumanJointTrack";
import { prepareHumanLimbTrackResult } from "./prepareHumanLimbTrackResult";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { locateHumanFrameFailure } from "../reference-frames/locateHumanFrameFailure";
import type { IHumanHandVoice } from "../gesture-vocabulary/phrases/measure-human-hand-voice/IHumanHandVoice";

/** Prepare wrist, digit and drive curves for an admitted instrument score. */
export function prepareHumanHandVoice<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanHand.IVoice<Instant>,
  measured?: IHumanHandVoice,
  mounting?: IWornInstrumentVoice,
  requireFree: boolean = false,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null> {
  const { instrument, phases } = props;
  const score: ReturnType<typeof measureHumanHandVoiceMeasure> = measured === undefined
    ? measureHumanHandVoiceMeasure(context, props)
    : { success: true, value: measured };
  if (!score.success) return score;
  const { result, prop, first: passageFirst, release: passageRelease, timing }: typeof score.value = score.value;
  const start: number = phases.time(props.start);
  const origin: number = phases.time(props.time);
  const end: number = props.end === undefined
    ? phases.end
    : phases.time(props.end);
  const last: number = origin + passageRelease;
  const first: number = origin + passageFirst;
  if (first <= start || origin < start || end < last || phases.end < end ||
      (props.end !== undefined && last === end))
    return humanValidationFailure(context, [{
      kind: "parameter", axis: "time", value: { start, origin, first, last, end },
      reason: "the score must have an approach and its last release must fit before the return",
      fix: "start earlier or lengthen the phases or return window",
    }], start);
  const windows: ReturnType<typeof prepareHumanVoiceStrumPrepare> = prepareHumanVoiceStrumPrepare(props, { start, origin, end }, context);
  if (!windows.success) return windows;
  const strums: ReadonlyMap<number, IPrepareHumanVoiceStrumHumanVoiceStrum> | undefined =
    windows.value;

  const target: IAutoMovieMotionFrameTarget = {
    type: "root",
    entity: instrument.prop,
  };
  const input: IAutoMovieMotionHumanPreparedInput = {
    name: `instrument:${instrument.prop}`,
    target,
  };
  if (context.entry.holds.left === instrument.prop || context.entry.holds.right === instrument.prop)
    return humanValidationFailure(context, [{
      kind: "affordance", axis: "instrument.prop", value: instrument.prop,
      reason: "the instrument cannot take its frame from the hand being posed",
      fix: "support the instrument independently before playing it",
    }], start);
  const binding: IVoiceTrackBinding = mounting === undefined
    ? { input, frame: prepareHumanFrame(context, target)().at }
    : { on: mounting.bone, place: prepareHumanPostureLinkFrame(context.body, mounting.bone) };
  const mounted: ReturnType<typeof AutoMovieEngineRigidTransform.prepareCompose> | undefined =
    mounting === undefined ? undefined : AutoMovieEngineRigidTransform.prepareCompose(mounting.offset);
  const strings: Map<string, IAutoMovieAffordance> = new Map<string, IAutoMovieAffordance>(
    prop.prop.affordances?.map(
      (item: IAutoMovieAffordance): [string, IAutoMovieAffordance] => [
        item.id,
        item,
      ],
    ),
  );
  const frames: Map<string, IStroke["frame"]> = new Map();
  const stringContacts: Map<string, ReturnType<typeof prepareInstrumentStringContact>> = new Map();
  const sites: Set<string> = new Set();
  const frets: Set<string> = new Set();
  for (const note of result.notes) {
    sites.add(note.site);
    if (instrument.type === "fretted" && (note.digit !== undefined || instrument.sound !== "none"))
      frets.add(note.site);
  }
  for (const site of frets)
    stringContacts.set(site, prepareInstrumentStringContact(strings, strings.get(site)!, context.subject));
  for (const site of sites) {
    const material: IAutoMovieAffordance | undefined = strings.get(site);
    const point: IAutoMovieMotionHumanPropReader["prop"]["points"][string] | undefined =
      material === undefined && prop.prepareSite === undefined ? prop.prop.points[site] : undefined;
    const local: IAutoMovieRigidTransform | undefined = mounted !== undefined && material !== undefined
      ? { position: material.frame.translation, rotation: material.frame.rotation }
      : point === undefined ? undefined : {
          position: point.point,
          rotation: AutoMovieEngineMath.rotationBetween(UP, point.normal),
        };
    if (local === undefined) {
      frames.set(site, prepareHumanFrame(context, { type: "site", entity: instrument.prop, site })().at);
      continue;
    }
    const relative: IAutoMovieRigidTransform = mounted?.(local) ?? local;
    frames.set(site, (_time: number, root: IAutoMovieRigidTransform): ReturnType<IStroke["frame"]> => ({
      success: true, value: AutoMovieEngineRigidTransform.prepareCompose(root)(relative),
    }));
  }
  const stringTravel = instrument.type !== "fretted"
    ? undefined
    : AutoMovieMotionHumanDefaults.number(context, { key: "press.string" });
  const keyRest: Readonly<Record<string, number>> | undefined =
    instrument.type === "keys" ? prop.state?.(context.offset) : undefined;
  const strokes: IStroke[] = [];
  const sounding: IStroke[] = [];
  const events: IVoiceCue[] = [];
  for (const [index, voiced] of result.notes.entries()) {
    const site: string = voiced.site;
    const frame: IStroke["frame"] = frames.get(site)!;
    const clock: IPrepareHumanHandVoiceTimingHumanVoiceTiming = timing[index]!;
    const at: number = origin + clock.at;
    const release: number = origin + clock.release;
    const attack: number | undefined = clock.attack === undefined
      ? undefined
      : origin + clock.attack;
    const released: number | undefined = clock.released === undefined
      ? undefined
      : origin + clock.released;
    const sound: number | undefined = clock.sound === undefined
      ? undefined
      : origin + clock.sound;
    events.push({ event: { name: `note${index + 1}`, time: sound ?? at }, note: index });
    if (attack !== undefined && released !== undefined) events.push(
      { event: { name: `keyAttack${index + 1}`, time: attack }, note: index },
      { event: { name: `keyDown${index + 1}`, time: at }, note: index },
      { event: { name: `keyRelease${index + 1}`, time: release }, note: index },
      { event: { name: `keyUp${index + 1}`, time: released }, note: index },
    );
    const declared: number | undefined = strings.get(site)?.travel;
    let travel: number = instrument.type === "keys" ? instrument.travel : (stringTravel?.value ?? 0);
    if (instrument.type === "keys" && declared !== undefined) {
      const rest: number = keyRest?.[site] ?? 0;
      const depth: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("instrument.travel", travel, {
        kind: "range", minimum: rest, maximum: declared, unit: "m",
      });
      if (!depth.success) return humanValidationFailure(context, depth.errors, at);
      travel = depth.value - rest;
    }
    const stringContact: ReturnType<typeof prepareInstrumentStringContact> | undefined = stringContacts.get(site);
    if (voiced.digit !== undefined) {
      const fret: number | undefined = voiced.fret;
      const stop: IAutoMovieResult<number, IAutoMovieMotionError, null> = fret === undefined
        ? { success: true, value: 0 }
        : stringContact!.stop(fret, context.offset + at);
      if (!stop.success) return stop;
      const touch: number = instrument.type === "fretted" && clock.contact !== clock.at
        ? origin + clock.contact
        : at;
      const held: IStroke = stroke(
        index,
        voiced,
        voiced.digit,
        touch,
        release,
        travel,
        offsetFrame(frame, stop.value),
        instrument.type === "strings" ? "pluck" : "hold",
      );
      strokes.push(
        attack === undefined || released === undefined
          ? held
          : { ...held, attack, released },
      );
      if (touch !== at) events.push({ event: { name: `fret${index + 1}`, time: touch }, note: index });
    }
    if (instrument.type === "fretted" && instrument.sound !== "none") {
      const side: AutoMovieHumanSide = voiced.side === "left"
        ? "right"
        : "left";
      const sounded: IAutoMovieResult<number, IAutoMovieMotionError, null> = stringContact!.sound(context.offset + (sound ?? at));
      if (!sounded.success) return sounded;
      const crossing: IStroke = stroke(
        index,
        { ...voiced, side },
        "indexTip",
        at,
        release,
        0,
        offsetFrame(frame, sounded.value),
        instrument.sound === "pluck" ? "pluck" : "sweep",
      );
      sounding.push(sound === undefined ? crossing : { ...crossing, sound });
    }
  }
  if (instrument.type === "fretted" && sounding.length > 0) {
    const chord: ReturnType<typeof soundFretted> = soundFretted(
      context, sounding, instrument, instrumentDigits(context, sounding[0]!.side), strums,
    );
    if (!chord.success) return chord;
    strokes.push(...chord.value);
  }
  if (strums !== undefined)
    for (const { index, start, end } of strums.values())
      events.push(
        { event: { name: `strumStart${index + 1}`, time: start }, side: sounding[0]!.side },
        { event: { name: `strumEnd${index + 1}`, time: end }, side: sounding[0]!.side },
      );
  const scheduled: ReturnType<typeof prepareStrokes> = prepareStrokes(
    context,
    strokes.map((item: IStroke): IStroke =>
      item.mode === "hold" ? item : { ...item, release: item.at },
    ),
    start,
    end,
  );
  if (!scheduled.success) return scheduled;
  const playback: readonly IPreparedStroke[] = scheduled.value;
  const hands: IAutoMovieMotionHumanPreparedPart[] = [];
  const errors: IAutoMovieMotionError[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  const refused: Set<AutoMovieHumanSide> = new Set();
  for (const side of SIDES) {
    const own: readonly IPreparedStroke[] = playback.filter((item: IPreparedStroke): boolean => item.side === side);
    if (own.length === 0) continue;
    const ready: ReturnType<typeof admitHumanEntryFreeHand> | undefined = requireFree
      ? admitHumanEntryFreeHand(context, { side, axis: "sides" })
      : undefined;
    warnings.push(...(ready?.warnings ?? []));
    const hand: ReturnType<typeof prepareHand> = ready?.success === false
      ? ready
      : prepareHand(context, side, binding, own, start, end, props.end !== undefined);
    warnings.push(...(ready?.success === false ? [] : (hand.warnings ?? [])));
    if (hand.success) hands.push(hand.value);
    else {
      refused.add(side);
      errors.push(...hand.errors);
    }
  }
  const notes: Pick<IAutoMovieResult<never, IAutoMovieMotionError>, "warnings"> = warnings.length === 0 ? {} : { warnings };
  if (errors.length !== 0 && hands.length === 0) return { success: false, value: null, errors, ...notes };
  const admitted: readonly IPreparedStroke[] = playback.filter((item: IPreparedStroke): boolean => !refused.has(item.side));
  const unvoiced: ReadonlySet<number> = new Set(playback.filter((item: IPreparedStroke): boolean => refused.has(item.side)).map((item: IPreparedStroke): number => item.index));
  const joined: IAutoMovieMotionHumanPreparedPart = joinHumanParts(hands);
  const contacts: IAutoMovieMotionHumanPreparedContact[] = admitted.map(
    (item: IPreparedStroke): IAutoMovieMotionHumanPreparedContact => ({
      start: (item.attack ?? item.at) / phases.end,
      end: (item.released ?? item.release) / phases.end,
      part: `${item.side}Hand`,
      kind: "bear",
      load: 0,
      region: `${item.surface}${item.side === "left" ? "Left" : "Right"}` as AutoMovieHumanoidRegion,
      support: { kind: "prop", subject: instrument.prop, point: item.site },
    }),
  );
  const value: IAutoMovieMotionHumanPreparedPart = {
    ...joined,
    inputs: hands.length === 0 || mounting !== undefined ? [] : [input],
    contacts,
    drives: instrument.type === "keys"
      ? keyDrives(instrument, admitted, strings, keyRest)
      : [],
    events: events.filter(({ note, side }: IVoiceCue): boolean =>
      (note === undefined || !unvoiced.has(note)) && (side === undefined || !refused.has(side)),
    ).map(({ event }: IVoiceCue): IAutoMovieMotionEvent => event),
    defaults: [
      ...joined.defaults,
      ...(stringTravel === undefined ? [] : [stringTravel.use]),
    ],
  };
  return errors.length === 0 ? { success: true, value, ...notes } : { success: false, value, errors, ...notes };
}

interface IVoiceCue {
  event: IAutoMovieMotionEvent;
  note?: number;
  side?: AutoMovieHumanSide;
}
type Surface = IAutoMovieMotionHumanHand.DigitSurface;
type Digits = NonNullable<IAutoMovieMotionHumanPosture["digits"]>;

type Keys = readonly AutoMovieEngineMotionKeyCurve.IKey[];

interface IStroke extends IPrepareInstrumentDigitFitsInstrumentDigit {
  index: number;
  side: AutoMovieHumanSide;
  site: string;
  at: number;
  release: number;
  travel: number;
  frame: (time: number, root: IAutoMovieRigidTransform) => ReturnType<IHumanFrameReader["at"]>;
  mode: "hold" | "pluck" | "sweep";
  attack?: number;
  released?: number;
  sound?: number;
  sweepStart?: number;
  sweepEnd?: number;
  finishSweep?: true;
}

interface IPreparedStroke extends IStroke {
  start: number;
  end: number;
  depth: (time: number) => number;
  gap?: (time: number) => number;
  keys: Keys;
}

interface IGoal {
  stroke: IPreparedStroke;
  point: IAutoMovieVector3;
  normal: IAutoMovieVector3;
}

interface IKey {
  limb: IHumanLimbKey;
  goals: Digits;
  axes: Partial<Record<AutoMovieHumanDigit, string>>;
  settlesFrom?: number;
}

interface IFittedKey {
  pose: IAutoMoviePose;
  misses: ReturnType<ReturnType<typeof prepareInstrumentDigitFitsPrepare>["misses"]>;
}

type IVoiceTrackBinding =
  | { input: IAutoMovieMotionHumanPreparedInput; on?: never; frame: IHumanFrameReader["at"] }
  | { on: AutoMovieHumanoidBone; input?: never; place: ReturnType<typeof prepareHumanPostureLinkFrame> };

function prepareHand(
  context: IAutoMovieMotionHumanActionContext,
  side: AutoMovieHumanSide,
  binding: IVoiceTrackBinding,
  strokes: readonly IPreparedStroke[],
  start: number,
  end: number,
  returns: boolean,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const { body, entry } = context;
  const limb = side === "left" ? "leftArm" : "rightArm";
  const wrist = side === "left" ? "leftHand" : "rightHand";
  const elbow = side === "left" ? "leftLowerArm" : "rightLowerArm";
  const frameBones = preparePoseBones(body, [wrist, elbow]);
  const beneath: ReturnType<typeof prepareHumanBeneathObservation> = prepareHumanBeneathObservation(context);
  const warnings: IAutoMovieMotionError[] = [];
  const display = AutoMovieMotionHumanPosture.prepareDisplay(body, entry.pose);
  const hover = AutoMovieMotionHumanDefaults.number(context, {
    key: "press.hover",
  });
  const times: number[] = [...new Set([
    start, end, ...strokes.flatMap((item: IPreparedStroke): number[] =>
      [item.start, ...item.keys.map(({ time }): number => time), item.end]),
  ])].sort((a: number, b: number): number => a - b);
  const joints = new Map<AutoMovieHumanoidBone, AutoMovieHumanDigit>();
  const used = new Map<Surface, IPrepareInstrumentDigitFitsInstrumentDigit>();
  for (const { digit, surface } of strokes) {
    used.set(surface, { digit, surface });
    for (const bone of readHumanDigitBones(side, measureHumanHandVoiceDigitName(surface))) joints.set(bone, digit);
  }
  const verify = prepareInstrumentDigitFitsPrepare(context, side, [
    ...used.values(),
  ]);
  // ElKoura and Singh (2003, section 5.3) initialize playing fingers in flexion.
  // Measure the same seed used in the fit so it can extend or curl after wrist projection.
  const ready: IAutoMovieMotionHumanPosture["joints"] = HumanHandShape(
    side,
    "relaxed",
  );
  const offsets: ReadonlyMap<Surface, IAutoMovieVector3> = verify.offsets({
    skeleton: body.skeleton.id,
    root: null,
    joints: [...joints.keys()].map(
      (bone: AutoMovieHumanoidBone): IAutoMovieJointPose => {
        const [flexion, abduction, twist] = ready[bone]!;
        return { bone, flexion, abduction, twist };
      },
    ),
  });
  const starts: readonly IPreparedStroke[] = [...strokes].sort(
    (a: IPreparedStroke, b: IPreparedStroke): number => a.start - b.start || a.at - b.at,
  );
  let opening: number = 0;
  let active: IPreparedStroke[] = [];
  let settled: number | undefined;
  const keys: IKey[] = [];
  for (const [index, time] of times.entries()) {
    const observed: ReturnType<typeof beneath> = beneath(time);
    if (!observed.success) return withContactWarnings(observed, { warnings });
    if (observed.warnings !== undefined) warnings.push(...observed.warnings);
    const posture: IAutoMovieMotionHumanPosture = observed.value;
    const pose: IAutoMoviePose = display(posture);
    const bones = frameBones(pose);
    const hand: IAutoMovieResolvedBone = bones[AutoMovieEngineBoneIndex[wrist]]!;
    const lower: IAutoMovieResolvedBone = bones[AutoMovieEngineBoneIndex[elbow]]!;
    const placed: ReturnType<IHumanFrameReader["at"]> = binding.on === undefined
      ? binding.frame(time)
      : { success: true, value: binding.place(posture) };
    if (!placed.success) return withContactWarnings(placed, { warnings });
    if (placed.warnings !== undefined) warnings.push(...placed.warnings);
    const frame: IAutoMovieRigidTransform = placed.value;
    const bend: IAutoMovieVector3 =
      AutoMovieEngineRigidTransform.prepareLocalPoint(frame)(
        lower.worldPosition,
      );
    const goals: Digits = {};
    const axes: IKey["axes"] = {};
    active = active.filter((item: IPreparedStroke): boolean => time <= item.end);
    while (starts[opening] !== undefined && starts[opening]!.start <= time)
      active.push(starts[opening++]!);
    const measured: ReturnType<typeof readGoals> = readGoals(active, time, hover.value, frame);
    if (!measured.success) return withContactWarnings(measured, { warnings });
    if (measured.warnings !== undefined) warnings.push(...measured.warnings);
    const close: IGoal[] = measured.value;
    const relative = AutoMovieEngineRigidTransform.prepareRelative(frame);
    let wanted: IAutoMovieRigidTransform;
    let settlesFrom: number | undefined;
    if (close.length !== 0) {
      const center: IAutoMovieVector3 = mean(
        close.map((item: IGoal): IAutoMovieVector3 => item.point),
      );
      const rotation: IAutoMovieQuaternion = AutoMovieMotionHumanHand.pressFacing(
        {
          side,
          point: center,
          from: posture.root,
          normal: close[0]!.normal,
        },
      );
      const wrists: IAutoMovieVector3[] = close.map(
        ({ stroke, point }: IGoal): IAutoMovieVector3 =>
          AutoMovieEngineVector3.subtract(
            point,
            AutoMovieEngineQuaternion.rotateVector(
              rotation,
              offsets.get(stroke.surface)!,
            ),
          ),
      );
      const centerWrist: IAutoMovieVector3 = mean(wrists);
      const forward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        rotation,
        { x: side === "left" ? 1 : -1, y: 0, z: 0 },
      );
      const advance: number = Math.max(0, ...wrists.map((point: IAutoMovieVector3): number =>
        AutoMovieEngineVector3.dot(AutoMovieEngineVector3.subtract(point, centerWrist), forward),
      ));
      wanted = relative({ position: AutoMovieEngineVector3.addScaled(centerWrist, forward, advance), rotation });
      settled = index;
    } else if (settled !== undefined && !(time === end && returns)) {
      const { point, rotation } = keys[settled]!.limb.goal;
      wanted = { position: point, rotation };
      settlesFrom = settled;
    } else wanted = relative({ position: hand.worldPosition, rotation: hand.worldRotation });
    for (const { stroke, point, normal } of close) {
      goals[stroke.digit] = { point, normal, surface: stroke.surface.endsWith("Tip") ? "tip" : "pad", contact: true };
      axes[stroke.digit] = `notes[${stroke.index}]`;
    }
    keys.push({
      limb: {
        type: "stop",
        time,
        goal: { point: wanted.position, rotation: wanted.rotation, bend },
        pose,
        frame,
      },
      goals,
      axes,
      ...(settlesFrom === undefined ? {} : { settlesFrom }),
    });
  }
  function prepareArm(limbKeys: readonly IHumanLimbKey[]): ReturnType<typeof prepareHumanLimbTrackResult> {
    const fitted: ReturnType<typeof prepareHumanLimbTrackResult> = prepareHumanLimbTrackResult({
      body,
      limb,
      ...(binding.input === undefined ? {} : { input: binding.input.name }),
      start,
      end,
      keys: limbKeys,
      command: "AutoMovieMotionHumanHand.voice",
      ...(context.work === undefined ? {} : { work: context.work }),
    });
    return !fitted.success || binding.on === undefined ? fitted : { ...fitted, value: { ...fitted.value, on: binding.on } };
  }
  const fit = prepareFitHumanDigits(body);
  let pointFit: ReturnType<typeof verify.preparePointFit> | undefined;
  function fitKeys(
    arm: IAutoMovieMotionHumanPreparedLimb,
    previous?: readonly IFittedKey[],
  ): IAutoMovieResult<readonly IFittedKey[], IAutoMovieMotionError, null> {
    const placed: ReturnType<typeof prepareHumanBeneathObservation> = prepareHumanBeneathObservation({
      ...context,
      beneath: [
        ...(context.beneath ?? []),
        prepareHumanPart({
          inputs: binding.input === undefined ? [] : [binding.input],
          tracks: [{ ...arm, end: Infinity }],
        }),
      ],
    });
    const fitted: IFittedKey[] = [];
    for (const [index, key] of keys.entries()) {
      const { limb: { time }, goals, settlesFrom }: IKey = key;
      const prior: IFittedKey | undefined = previous?.[index];
      if (prior !== undefined && prior.misses.length === 0 && settlesFrom === undefined) {
        fitted.push(prior);
        continue;
      }
      const measured: ReturnType<typeof placed> = placed(time);
      if (!measured.success) return withContactWarnings(measured, { warnings });
      if (measured.warnings !== undefined) warnings.push(...measured.warnings);
      const resolved: IAutoMoviePose = display(measured.value);
      if (Object.keys(goals).length === 0) {
        fitted.push({ pose: resolved, misses: [] });
        continue;
      }
      const seed: IAutoMoviePose = {
          ...resolved,
          joints: resolved.joints.map(
            (joint: IAutoMovieJointPose): IAutoMovieJointPose => {
              const digit: AutoMovieHumanDigit | undefined = joints.get(
                joint.bone,
              );
              const angles = digit !== undefined && goals[digit] !== undefined
                ? ready[joint.bone]
                : undefined;
              return angles === undefined
                ? joint
                : {
                    ...joint,
                    flexion: angles[0],
                    abduction: angles[1],
                    twist: angles[2],
                  };
            },
          ),
        };
        context.work?.({
          kind: "fit",
          operation: "fitHumanDigits",
          command: "AutoMovieMotionHumanHand.voice",
        });
        let pose: IAutoMoviePose = fit(seed, goals);
        let misses: IFittedKey["misses"] = verify.misses(pose, goals);
        if (misses.length !== 0) {
          pointFit ??= verify.preparePointFit();
          pose = pointFit(pose, goals, misses);
          misses = verify.misses(pose, goals);
        }
      fitted.push({ pose, misses });
    }
    return { success: true, value: fitted };
  }
  const limbKeys: IHumanLimbKey[] = keys.map(
    (key: IKey): IHumanLimbKey => key.limb,
  );
  let arm: ReturnType<typeof prepareArm> = prepareArm(limbKeys);
  if (!arm.success) return withContactWarnings(arm, { warnings });
  if (arm.warnings !== undefined) warnings.push(...arm.warnings);
  const initial: ReturnType<typeof fitKeys> = fitKeys(arm.value);
  if (!initial.success) return initial;
  let fitted: readonly IFittedKey[] = initial.value;
  if (fitted.some((key: IFittedKey): boolean => key.misses.length !== 0)) {
    // The laid arm may clamp the requested wrist rotation. Translate the
    // wrist by the remaining playing-point error measured on that actual arm,
    // then close the corrected arm before fitting the fingers again.
    for (const [index, key] of keys.entries()) {
      const own: IHumanLimbKey = limbKeys[index]!;
      const misses: IFittedKey["misses"] = fitted[index]!.misses;
      if (misses.length === 0 && key.settlesFrom === undefined) continue;
      const point: IAutoMovieVector3 = key.settlesFrom !== undefined
        ? limbKeys[key.settlesFrom]!.goal.point
        : AutoMovieEngineVector3.add(
            own.goal.point,
            AutoMovieEngineRigidTransform.prepareLocalDirection(own.frame!)(
              mean(misses.map(({ delta }): IAutoMovieVector3 => delta)),
            ),
          );
      limbKeys[index] = { ...own, goal: { ...own.goal, point } };
    }
    arm = prepareArm(limbKeys);
    if (!arm.success) return withContactWarnings(arm, { warnings });
    if (arm.warnings !== undefined) warnings.push(...arm.warnings);
    const adjusted: ReturnType<typeof fitKeys> = fitKeys(arm.value, fitted);
    if (!adjusted.success) return adjusted;
    fitted = adjusted.value;
  }
  const poses: IAutoMoviePose[] = [];
  const errors: IAutoMovieMotionError[] = [];
  for (const [index, { pose, misses }] of fitted.entries()) {
    poses.push(pose);
    if (misses.length === 0) continue;
    const { limb: { time }, goals, axes }: IKey = keys[index]!;
    const contact: ReturnType<typeof verify.verify> = verify.verify(
      pose, time, goals, (digit: AutoMovieHumanDigit): string => axes[digit]!, misses,
    );
    warnings.push(...(contact.warnings ?? []));
    if (!contact.success) errors.push(...contact.errors);
  }
  if (errors.length !== 0) return { success: false, value: null, errors, ...(warnings.length === 0 ? {} : { warnings }) };
  const angles = poses.map((pose: IAutoMoviePose): ReadonlyMap<AutoMovieHumanoidBone, IAutoMovieJointPose> =>
    new Map(pose.joints.map((joint: IAutoMovieJointPose): [AutoMovieHumanoidBone, IAutoMovieJointPose] => [joint.bone, joint])),
  );
  const tracks: IAutoMovieMotionHumanPreparedJoint[] = [...joints.keys()].map(
    (bone: AutoMovieHumanoidBone): IAutoMovieMotionHumanPreparedJoint =>
      prepareHumanJointTrack({
        bone,
        start,
        end,
        blend: "replace",
        angles: times.map(
          (time: number, index: number): AutoMovieEngineMotionKeyCurve.IVectorKey => {
            const joint: IAutoMovieJointPose = angles[index]!.get(bone)!;
            return {
              type: "stop",
              time,
              value: {
                x: joint.flexion ?? 0,
                y: joint.abduction ?? 0,
                z: joint.twist ?? 0,
              },
            };
          },
        ),
      }),
  );
  const certified: ReturnType<typeof verify.certify> = verify.certify(tracks, poses, start, end);
  warnings.push(...(certified.warnings ?? []));
  const notes: Pick<typeof certified, "warnings"> = warnings.length === 0 ? {} : { warnings };
  if (!certified.success) return { ...certified, ...notes };
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    tracks: [arm.value, ...tracks],
    defaults: [hover.use, ...verify.defaults],
  });
  return { success: true, value, ...notes };
}

function readGoals(
  strokes: readonly IPreparedStroke[],
  time: number,
  hover: number,
  root: IAutoMovieRigidTransform,
): IAutoMovieResult<IGoal[], IAutoMovieMotionError, null> {
  const chosen = new Map<AutoMovieHumanDigit, IPreparedStroke>();
  for (const item of strokes) {
    const previous: IPreparedStroke | undefined = chosen.get(item.digit);
    if (previous === undefined || time >= (item.attack ?? item.at) || time > (previous.released ?? previous.release))
      chosen.set(item.digit, item);
  }
  const goals: IGoal[] = [];
  const errors: IAutoMovieMotionError[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  for (const stroke of chosen.values()) {
    const placed: ReturnType<IStroke["frame"]> = stroke.frame(time, root);
    if (placed.warnings !== undefined) warnings.push(...placed.warnings);
    if (!placed.success) {
      errors.push(...placed.errors);
      continue;
    }
    const frame: IAutoMovieRigidTransform = placed.value;
    const normal: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(frame.rotation, UP);
    const depth: number = stroke.depth(time);
    let point: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
      frame.position, normal, hover * (stroke.gap?.(time) ?? (1 - depth)) - stroke.travel * depth,
    );
    if (time > stroke.at && stroke.mode === "pluck")
      point = AutoMovieEngineVector3.addScaled(
        point, AutoMovieEngineQuaternion.rotateVector(frame.rotation, ACROSS), hover * (1 - depth),
      );
    goals.push({ stroke, point, normal });
  }
  const notes: Pick<ReturnType<typeof readGoals>, "warnings"> = warnings.length ? { warnings } : {};
  return errors.length ? { success: false, value: null, errors, ...notes } : { success: true, value: goals, ...notes };
}

/**
 * Separate approach, contact and release, as in Pérez-Carrillo 2019,
 * "Finger-String Interaction Analysis in Guitar Playing", section 1.
 * Press strokes use the free time on their own digit for descent and lift.
 */
function prepareStrokes(
  context: IAutoMovieMotionHumanActionContext,
  strokes: readonly IStroke[],
  start: number,
  end: number,
): IAutoMovieResult<readonly IPreparedStroke[], IAutoMovieMotionError, null> {
  const groups = new Map<AutoMovieHumanDigit, IStroke[]>();
  const sites = new Map<string, IStroke[]>();
  for (const item of strokes) {
    const group: IStroke[] = groups.get(item.digit) ?? [];
    group.push(item);
    groups.set(item.digit, group);
    if (item.mode === "hold") {
      const site: IStroke[] = sites.get(item.site) ?? [];
      site.push(item);
      sites.set(item.site, site);
    }
  }
  const windows = new Map<IStroke, IWindow>();
  for (const site of sites.values()) {
    site.sort(compareStrokeStarts);
    site.forEach((item: IStroke, index: number): void => {
      const before: IStroke | undefined = site[index - 1];
      const after: IStroke | undefined = site[index + 1];
      windows.set(item, {
        after: before?.released ?? before?.release ?? start,
        before: after?.attack ?? after?.at ?? end,
      });
    });
  }
  const prepared: IPreparedStroke[] = [];
  for (const group of groups.values()) {
    group.sort(compareStrokeStarts);
    for (const [index, item] of group.entries()) {
      const before: IStroke | undefined = group[index - 1];
      const after: IStroke | undefined = group[index + 1];
      const site: IWindow | undefined = windows.get(item);
      const previous: number = Math.max(
        before?.sweepEnd ?? before?.released ?? before?.release ?? start, site?.after ?? start,
      );
      const next: number = Math.min(
        after?.sweepStart ?? after?.attack ?? after?.at ?? end, site?.before ?? end,
      );
      const contact: number = item.attack ?? item.at;
      const clear: number = item.released ?? item.release;
      const from: number = item.sweepStart ?? previous + (contact - previous) / 2;
      const to: number = item.sweepEnd ?? clear + (next - clear) / 2;
      if (contact <= from && (before?.site !== item.site || item.travel > 0))
        return humanValidationFailure(context, [{
          kind: "parameter", axis: `notes[${item.index}].time`, value: contact,
          reason: "the same digit has no interval to move or re-attack",
          fix: "leave a gap or give the next note another digit",
        }], contact);
      if (item.attack !== undefined && item.released !== undefined) {
        if (!(item.attack < item.at && item.at <= item.release && item.release < item.released))
          return humanValidationFailure(context, [{
            kind: "parameter", axis: `notes[${item.index}].keyTiming`,
            value: [item.attack, item.at, item.release, item.released],
            reason: "placing the key stroke collapsed its ordered times on the action clock",
            fix: "separate the authored attack and release boundaries by more time",
          }], contact);
        prepared.push({ ...item, start: from, end: to,
          ...prepareAuthoredVoiceKeyStroke(from, item.attack, item.at, item.release, item.released, to) });
        continue;
      }
      const keys: AutoMovieEngineMotionKeyCurve.IKey[] = [];
      const approaches: boolean = item.mode !== "sweep" || item.sweepStart !== undefined;
      if (approaches && from < item.at) keys.push({ type: "stop", time: from, value: 0 });
      keys.push({ type: "stop", time: item.at, value: 1 });
      if (item.release > item.at) keys.push({ type: "stop", time: item.release, value: 1 });
      const lifts: boolean = item.mode !== "sweep" || item.finishSweep === true;
      if (lifts && to > item.release) keys.push({ type: "stop", time: to, value: 0 });
      prepared.push({
        ...item,
        start: approaches ? from : item.at,
        end: lifts ? to : item.release,
        keys,
        depth: keys.length === 1
          ? (): number => 1
          : prepareReadPreparedScalar(prepareHumanCurve({ type: "scalar", keys })),
      });
    }
  }
  return { success: true, value: prepared };
}

/** Order strokes by their first physical contact. */
function compareStrokeStarts(a: IStroke, b: IStroke): number {
  return (a.attack ?? a.at) - (b.attack ?? b.at);
}

interface IWindow {
  after: number;
  before: number;
}

function soundFretted(
  context: IAutoMovieMotionHumanActionContext,
  sounding: readonly IStroke[],
  instrument: Extract<IAutoMovieMotionHumanHand.IVoiceInstrument, { type: "fretted" }>,
  digits: readonly Surface[],
  strums: ReadonlyMap<number, IPrepareHumanVoiceStrumHumanVoiceStrum> | undefined,
): IAutoMovieResult<readonly IStroke[], IAutoMovieMotionError, null> {
  const output: IStroke[] = [];
  const order = new Map(
    instrument.strings.map(({ site }, index): [string, number] => [site, index]),
  );
  const pluck: boolean = instrument.sound === "pluck";
  let previous: IPrepareHumanVoiceStrumHumanVoiceStrumTail | undefined;
  for (let i: number = 0; i < sounding.length;) {
    const at: number = sounding[i]!.at;
    let j: number = i + 1;
    while (sounding[j]?.at === at) j++;
    const arranged: ReturnType<typeof arrangeHumanVoiceCrossings<IStroke>> = arrangeHumanVoiceCrossings(sounding.slice(i, j).sort((a: IStroke, b: IStroke): number =>
      order.get(a.site)! - order.get(b.site)!,
    ), instrument.sound === "strum", sounding[j]?.at ?? Infinity);
    if (!arranged.success) return locateHumanFrameFailure(arranged, context.subject, context.offset + at);
    const chord: IStroke[] = arranged.value;
    const stop: number = Math.min(
      sounding[j]?.at ?? Infinity,
      ...chord.map((item: IStroke): number => item.release),
    );
    const firstIndex: number = output.length;
    for (const [index, item] of chord.entries()) {
      const surface: Surface | undefined = pluck && chord.length > 1
        ? digits[index]
        : digits.includes("indexTip")
          ? "indexTip"
          : undefined;
      if (surface === undefined)
        return humanValidationFailure(context, [{
          kind: "reach", axis: `notes[${item.index}]`, value: chord.length,
          reason: "there are more simultaneous plucks than sounding digits",
          fix: "split the pluck or strum the chord",
        }], at);
      // A sweep begins on the beat and crosses the remaining strings in input
      // order, in at most the published pluck interaction's 50 ms upper end.
      const attack: number = item.sound ?? (pluck ? at : at + Math.min(0.05, (stop - at) / 2) * index / chord.length);
      output.push({
        ...item,
        surface,
        digit: `${item.side}${measureHumanHandVoiceDigitName(surface)}` as AutoMovieHumanDigit,
        at: attack,
        release: attack,
        ...(!pluck && index === chord.length - 1 ? { finishSweep: true } : {}),
      });
    }
    if (strums !== undefined) {
      const first: IStroke = output[firstIndex]!;
      const last: IStroke = output.at(-1)!;
      const envelope: IPrepareHumanVoiceStrumHumanVoiceStrum | undefined = strums.get(
        at,
      );
      const checked: ReturnType<typeof checkHumanVoiceStrum> = checkHumanVoiceStrum(envelope, first.at, last.at, previous, context);
      if (!checked.success) return checked;
      previous = checked.value;
      if (envelope !== undefined) {
        first.sweepStart = envelope.start;
        last.sweepEnd = envelope.end;
      }
    }
    i = j;
  }
  return { success: true, value: output };
}

function keyDrives(
  instrument: Extract<IAutoMovieMotionHumanHand.IVoiceInstrument, { type: "keys" }>,
  strokes: readonly IPreparedStroke[],
  affordances: ReadonlyMap<string, IAutoMovieAffordance>,
  rest: Readonly<Record<string, number>> | undefined,
): IAutoMovieMotionHumanPreparedDrive[] {
  const groups = new Map<string, IPreparedStroke[]>();
  for (const item of strokes) {
    const declared: number | undefined = affordances.get(item.site)?.travel;
    if (declared === undefined) continue;
    const group: IPreparedStroke[] = groups.get(item.site) ?? [];
    group.push(item);
    groups.set(item.site, group);
  }
  if (groups.size === 0) return [];
  return [...groups].map(([site, own]: [string, IPreparedStroke[]]): IAutoMovieMotionHumanPreparedDrive => {
    own.sort((a: IPreparedStroke, b: IPreparedStroke): number => a.at - b.at);
    const base: number = rest?.[site] ?? 0;
    const keys = new Map<number, number>();
    for (const item of own)
      for (const key of item.keys)
        keys.set(key.time, Math.max(keys.get(key.time) ?? 0, key.value));
    return {
      prop: instrument.prop, articulation: site,
      travel: prepareHumanCurve({
        type: "scalar",
        keys: [...keys].sort(([a], [b]): number => a - b)
          .map(([time, value]): AutoMovieEngineMotionKeyCurve.IKey => ({
            type: "stop", time, value: base + (instrument.travel - base) * value,
          })),
      }),
    };
  });
}

function offsetFrame(frame: IStroke["frame"], x: number): IStroke["frame"] {
  if (x === 0) return frame;
  const offset: IAutoMovieVector3 = { x, y: 0, z: 0 };
  return (time: number, root: IAutoMovieRigidTransform): ReturnType<IStroke["frame"]> => {
    const placed: ReturnType<IStroke["frame"]> = frame(time, root);
    if (!placed.success) return placed;
    const at: IAutoMovieRigidTransform = placed.value;
    return { ...placed, value: {
      position: AutoMovieEngineRigidTransform.preparePoint(at)(offset),
      rotation: at.rotation,
    } };
  };
}

function stroke(
  index: number,
  voiced: IAutoMovieMotionHumanHandVoicedNote,
  surface: Surface,
  at: number,
  release: number,
  travel: number,
  frame: IStroke["frame"],
  mode: IStroke["mode"],
): IStroke {
  return {
    index,
    side: voiced.side,
    site: voiced.site,
    surface,
    at,
    release,
    travel,
    frame,
    mode,
    digit: `${voiced.side}${measureHumanHandVoiceDigitName(surface)}` as AutoMovieHumanDigit,
  };
}

function mean(points: readonly IAutoMovieVector3[]): IAutoMovieVector3 {
  return AutoMovieEngineVector3.scale(
    points.reduce(
      (sum: IAutoMovieVector3, point: IAutoMovieVector3): IAutoMovieVector3 =>
        AutoMovieEngineVector3.add(sum, point),
      { x: 0, y: 0, z: 0 },
    ),
    1 / points.length,
  );
}
