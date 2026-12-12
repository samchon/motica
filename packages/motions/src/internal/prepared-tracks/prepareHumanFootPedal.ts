import { AutoMovieEngineMotionSampling } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { prepareHumanFootPedalTiming } from "../instrument-performance/prepareHumanFootPedalTiming";
import { prepareHumanFootPedalTransfer } from "../instrument-performance/prepareHumanFootPedalTransfer";
import { prepareLayPreparedLimb } from "../prepared-track-sampling/prepareLayPreparedLimb";
import { preparePlacePreparedBone } from "../prepared-track-sampling/preparePlacePreparedBone";
import { prepareReadPreparedScalar } from "../prepared-track-sampling/prepareReadPreparedScalar";
import { humanBeneathPosed } from "../reference-frames/humanBeneathPosed";
import type { IHumanFootPedalStroke } from "../instrument-performance/IHumanFootPedalStroke";
import { groupHumanKeyIndices } from "./groupHumanKeyIndices";
import type { IPlacement } from "./prepare-human-foot-pedal/IPlacement";
import type { IPlate } from "./prepare-human-foot-pedal/IPlate";
import type { IPlateFrame } from "./prepare-human-foot-pedal/IPlateFrame";
import type { IRocker } from "./prepare-human-foot-pedal/IRocker";
import type { IStop } from "./prepare-human-foot-pedal/IStop";
import type { ITimePlacement } from "./prepare-human-foot-pedal/ITimePlacement";
import type { ITimeTravel } from "./prepare-human-foot-pedal/ITimeTravel";
import type { ITravelStation } from "./prepare-human-foot-pedal/ITravelStation";
import { midpoint } from "./prepare-human-foot-pedal/midpoint";
import { preparePedalLeg } from "./prepare-human-foot-pedal/preparePedalLeg";
import { preparePlate } from "./prepare-human-foot-pedal/preparePlate";
import { prepareRocker } from "./prepare-human-foot-pedal/prepareRocker";
import { prepareHumanCurve } from "./prepareHumanCurve";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/** Plan the pedal coordinate and the corresponding foot rocker on one clock. */
export function prepareHumanFootPedal<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanFoot.IPedal<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const { side, staging, phases }: typeof props = props;
  const end: number = phases.end;
  const warnings: IAutoMovieMotionError[] = [];
  const timed: ReturnType<typeof prepareHumanFootPedalTiming> = read(prepareHumanFootPedalTiming(props.presses, end, staging, context));
  if (!timed.success) return declined(timed);
  const timing: typeof timed.value = timed.value;
  const plated: ReturnType<typeof preparePlate> = read(preparePlate(context, props.target, props.articulation));
  if (!plated.success) return declined(plated);
  const plate: IPlate = plated.value;
  const pivot: "heel" | "ankle" = props.pivot ?? "heel";
  const released: ReturnType<IPlate["at"]> = read(plate.at(0, context.offset));
  if (!released.success) return declined(released);
  const resting: IPlateFrame = released.value;
  const toes: number = context.entry.pose.joints.find((joint) => joint.bone === `${side}Toes`)?.flexion ?? 0;
  const transferred: ReturnType<typeof prepareHumanFootPedalTransfer> | undefined = staging === undefined
    ? undefined
    : read(prepareHumanFootPedalTransfer(
        context,
        side,
        pivot,
        staging,
        { position: resting.point, rotation: resting.rotation },
        plate.halfDepth,
        toes,
      ));
  if (transferred?.success === false) return declined(transferred);
  const transfer: NonNullable<typeof transferred>["value"] | undefined = transferred?.value;
  const rocked: ReturnType<typeof prepareRocker> = read(prepareRocker(
    context,
    side,
    pivot,
    plate,
    resting,
    transfer?.rest ?? context.entry.feet[side],
    toes,
  ));
  if (!rocked.success) return declined(rocked);
  const rocker: IRocker = rocked.value;
  const { share }: AutoMovieEngineMotionSampling.IMinimumJerk =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const times: ITimeTravel[] = [];
  const stops: IStop[] = [];
  const peaks: ReadonlyMap<number, readonly number[]> = groupHumanKeyIndices(
    timing.strokes.map((press: IHumanFootPedalStroke): number => plate.travel * press.share),
  );
  const positions: Map<number, IPlacement> = new Map([[0, rocker.rest]]);
  const strokes: Map<number, readonly ITravelStation[]> = new Map();
  function position(travel: number, time: number): ReturnType<IRocker["at"]> {
    const frame: ReturnType<IPlate["at"]> = read(plate.at(travel, context.offset + time));
    if (!frame.success) return frame;
    return read(rocker.at(frame.value, time));
  }
  // The peak pitch determines how finely to divide each distinct stroke.
  for (const [motion, indices] of peaks) {
    if (motion === 0) {
      strokes.set(motion, []);
      continue;
    }
    const peak: ReturnType<typeof position> = position(motion, timing.strokes[indices[0]!]!.peak);
    if (!peak.success) return declined(peak);
    positions.set(motion, peak.value);
    strokes.set(motion, prepareStroke(motion, peak.value.pitch));
  }
  stop(timing.contactStart, 0);
  for (const press of timing.strokes) {
    const motion: number = plate.travel * press.share;
    const stations: readonly ITravelStation[] = strokes.get(motion)!;
    stop(press.start, 0);
    for (const { ratio, travel } of stations)
      times.push({ type: "pass", time: press.start + (press.peak - press.start) * ratio, value: travel });
    stop(press.peak, motion);
    stop(press.release, motion);
    for (let j: number = stations.length - 1; j >= 0; --j) {
      const { ratio, travel }: ITravelStation = stations[j]!;
      times.push({
        type: "pass",
        time: press.end - (press.end - press.release) * ratio,
        value: travel,
      });
    }
    stop(press.end, 0);
  }
  stop(timing.contactEnd, 0);

  // A partial stroke can peak at an interior station of another stroke.
  const interior: number[] = [];
  for (const [index, key] of times.entries())
    if (key.type === "pass" && key.value !== 0 && !peaks.has(key.value)) interior.push(index);
  const stations: ReadonlyMap<number, readonly number[]> = groupHumanKeyIndices(
    interior.map((index: number): number => times[index]!.value),
  );
  for (const [travel, indices] of stations) {
    const placed: ReturnType<typeof position> = position(travel, times[interior[indices[0]!]!]!.time);
    if (!placed.success) return declined(placed);
    positions.set(travel, placed.value);
  }
  const keys: ITimePlacement[] = times.map(
    ({ type, time, value }: ITimeTravel): ITimePlacement => ({
      type, time, placement: positions.get(value)!,
    }),
  );
  if (staging !== undefined && transfer !== undefined && transfer !== null) {
    keys.unshift(
      { type: "stop", time: staging.start, placement: transfer.entry },
      {
        type: "pass",
        time: midpoint(staging.start, timing.contactStart),
        placement: transfer.apex,
      },
    );
    keys.push(
      {
        type: "pass",
        time: midpoint(timing.contactEnd, staging.end),
        placement: transfer.apex,
      },
      { type: "stop", time: staging.end, placement: transfer.entry },
    );
  }
  const duplicate: number = keys.findIndex(
    ({ time }, index): boolean => index > 0 && time <= keys[index - 1]!.time,
  );
  if (duplicate !== -1)
    return declined(humanValidationFailure(context, [{
      kind: "parameter", axis: "presses", value: keys[duplicate]!.time,
      reason: "the pedal's key seconds must strictly increase at the supplied time resolution",
      fix: "separate the ramp and transfer boundaries by more time",
    }], keys[duplicate]!.time));
  const fitted: ReturnType<typeof preparePedalLeg> = read(preparePedalLeg(context, side, plate.site, keys));
  if (!fitted.success) return declined(fitted);
  const track: IAutoMovieMotionHumanPreparedLimb = fitted.value;
  const travel: ReturnType<typeof prepareHumanCurve> = prepareHumanCurve({ type: "scalar", keys: stops });
  const lay: ReturnType<typeof prepareLayPreparedLimb> =
    prepareLayPreparedLimb(context.body, track);
  const foot: ReturnType<typeof preparePlacePreparedBone> =
    preparePlacePreparedBone(context.body, `${props.side}Foot`);
  const neutral: IAutoMovieMotionHumanPosture =
    humanBeneathPosed(context.entry.pose, context.entry.posture);
  const travelAt: (t: number) => number = prepareReadPreparedScalar(travel);
  // Check the displayed rocker after the evaluator clamps its joints.
  // Check between neighboring keys as well as at the keys.
  for (const { time, value } of times) {
    const admitted: ReturnType<typeof admit> = admit(time, positions.get(value)!.plate);
    if (!admitted.success) return declined(admitted);
  }
  for (let i: number = 1; i < times.length; ++i) {
    const from: ITimeTravel = times[i - 1]!;
    const to: ITimeTravel = times[i]!;
    if (from.value === to.value) continue;
    const middle: number = midpoint(from.time, to.time);
    const frame: ReturnType<IPlate["at"]> = read(plate.at(travelAt(middle), context.offset + middle));
    if (!frame.success) return declined(frame);
    const admitted: ReturnType<typeof admit> = admit(middle, frame.value);
    if (!admitted.success) return declined(admitted);
  }
  const contacts: IAutoMovieMotionHumanPreparedContact[] = [
    {
      part: `${side}Foot`,
      kind: "bear",
      socket: "ball",
      support: { kind: "prop", subject: plate.prop, point: plate.site },
      start: timing.contactStart / end,
      end: timing.contactEnd / end,
    },
  ];
  if (staging !== undefined && transfer !== undefined && transfer !== null) {
    if (pivot === "heel") contacts.push({
      part: `${side}Foot`, kind: "pivot", socket: "heel", support: transfer.support,
      start: timing.contactStart / end, end: timing.contactEnd / end,
    });
    if (staging.start === 0) contacts.push({ ...transfer.plant, start: 0, end: 0 });
    if (staging.end === end) contacts.push({ ...transfer.plant, start: 1, end: 1 });
    for (const [start, finish] of [
      [staging.start, timing.contactStart],
      [timing.contactEnd, staging.end],
    ] as const) {
      const middle: number = midpoint(start, finish);
      for (const [time, target] of [
        [middle, transfer.apex],
        [midpoint(start, middle), undefined],
        [midpoint(middle, finish), undefined],
      ] as const) {
        const admitted: ReturnType<typeof transfer.admit> = read(transfer.admit(foot(lay(time, [], neutral)), target, context.offset + time));
        if (!admitted.success) return declined(admitted);
      }
    }
    for (const time of [staging.start, staging.end]) {
      const admitted: ReturnType<typeof transfer.admit> = read(transfer.admit(foot(lay(time, [], neutral)), transfer.entry, context.offset + time));
      if (!admitted.success) return declined(admitted);
    }
  }

  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    tracks: [track],
    events: timing.events,
    contacts,
    drives: [{ prop: plate.prop, articulation: props.articulation, travel }],
  });
  return { success: true, value, ...notices() };

  function admit(time: number, frame: IPlateFrame): ReturnType<IRocker["admit"]> {
    const displayed: IAutoMovieRigidTransform = foot(lay(time, [], neutral));
    return read(rocker.admit(displayed.position, displayed.rotation, frame, time));
  }

  function read<T extends Pick<ReturnType<typeof prepareHumanFootPedal<Instant>>, "warnings">>(result: T): T {
    warnings.push(...(result.warnings ?? []));
    return result;
  }

  function notices(): Pick<ReturnType<typeof prepareHumanFootPedal<Instant>>, "warnings"> {
    return warnings.length === 0 ? {} : { warnings };
  }

  function declined(result: IAutoMovieResult.IFailure<null, IAutoMovieMotionError>): typeof result {
    return { ...result, ...notices() };
  }

  function stop(time: number, value: number): void {
    if (stops.at(-1)?.time === time) return;
    const key: IStop = { type: "stop", time, value };
    stops.push(key);
    times.push(key);
  }

  function prepareStroke(motion: number, pitch: number): readonly ITravelStation[] {
    // A circular chord's sagitta is r * (1 - cos(angle / 2)).
    // The maximum slope of the minimum-jerk share is 15/8.
    const segments: number = Math.max(4, Math.ceil((15 / 8) * Math.abs(pitch) / rocker.step));
    const stations: ITravelStation[] = [];
    for (let i: number = 1; i < segments; ++i) {
      const ratio: number = i / segments;
      stations.push({ ratio, travel: motion * share(ratio) });
    }
    return stations;
  }
}
