import {
  AutoMovieEngineMotionSampling,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedInput,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieMotionHumanReach,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareAssembleHumanPosture } from "../body-kinematics/prepareAssembleHumanPosture";
import { observeHumanReach } from "../reach-placement/observeHumanReach";
import { humanOutgoingTrackSecond } from "../prepared-track-sampling/humanOutgoingTrackSecond";
import type { IHumanLimbKey } from "../prepared-tracks/IHumanLimbKey";
import type { IHumanLimbTrackKeys } from "../prepared-tracks/IHumanLimbTrackKeys";
import { prepareHumanCurve } from "../prepared-tracks/prepareHumanCurve";
import { prepareHumanLimbTrackResult } from "../prepared-tracks/prepareHumanLimbTrackResult";
import { placeHumanPathSamples } from "../prepared-tracks/placeHumanPathSamples";
import { prepareCheckHumanReach } from "../reach-placement/prepareCheckHumanReach";
import { prepareHumanReachTrajectoryBlend } from "../reach-placement/prepareHumanReachTrajectoryBlend";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import type { IKeyedLimb } from "./IKeyedLimb";
import type { IObservedReachFit } from "./IObservedReachFit";
import type { IReachObservation } from "./IReachObservation";
import type { ITrajectory } from "./ITrajectory";
import type { ITrajectoryKey } from "./ITrajectoryKey";
import { goalAtEntry } from "./goalAtEntry";
import { prepareRidden } from "./prepareRidden";

/**
 * A limb keyed along its trajectory: at rest on its entry goal at the
 * trajectory's start, on the trajectory's goal at each of its keys, read on the
 * body beneath at the key's second, and back on its entry goal at its end, each key
 * fitted once (`prepareHumanLimbTrackResult`). A goal that leaves the hand's turn
 * free keeps the entry's. A goal on a limb's own bone or on one independently
 * moving prop site is held in that frame and carried by the live input.
 */
export function keyedLimb(
  context: IAutoMovieMotionHumanActionContext,
  props: {
    limb: IAutoMovieMotionHumanReach.Limb;
    side: AutoMovieHumanSide;
    trajectory: ITrajectory;
    end: number;
    command: string;
    position?: IHumanLimbTrackKeys["position"];
    entry?: IHumanLimbKey["goal"];
    on?: AutoMovieHumanoidBone;
    movingSite?: IAutoMovieMotionFrameTargetSite;
    observation?: IReachObservation;
    wristAngles?: true;
  },
): IAutoMovieResult<IKeyedLimb, IAutoMovieMotionError, null> {
  const entry: IHumanLimbKey["goal"] =
    props.entry ?? goalAtEntry(context, props.limb, props.side);
  const trajectory: ITrajectory = props.trajectory;
  const keys: ITrajectoryKey[] = [
    { time: trajectory.start, type: "stop" as const },
    ...trajectory.keys,
    ...(trajectory.end === undefined
      ? []
      : [{ time: trajectory.end, type: "stop" as const }]),
  ].filter(
    (key: ITrajectoryKey, i: number, all: ITrajectoryKey[]): boolean =>
      i === 0 || key.time > all[i - 1]!.time,
  );
  const target: IAutoMovieMotionFrameTarget | undefined =
    props.on === undefined
      ? props.movingSite
      : { type: "link", link: props.on };
  const input: IAutoMovieMotionHumanPreparedInput | undefined =
    target === undefined
      ? undefined
      : {
          name: props.side === "left" ? "reach.left.on" : "reach.right.on",
          target,
        };
  const ridden: ReturnType<typeof prepareRidden> | undefined =
    input === undefined ? undefined : prepareRidden(context, input);
  const observedFit: IObservedReachFit | undefined = props.observation?.fit;
  const check: ReturnType<typeof prepareCheckHumanReach> | undefined =
    observedFit === undefined
      ? undefined
      : prepareCheckHumanReach(context.body, props.limb);
  const under: ReturnType<typeof prepareHumanBeneathObservation> =
    prepareHumanBeneathObservation(context);
  const assemble: ReturnType<typeof prepareAssembleHumanPosture> =
    prepareAssembleHumanPosture(context.body);
  const { share }: ReturnType<typeof AutoMovieEngineMotionSampling.prepareMinimumJerk> =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const blend: ReturnType<typeof prepareHumanReachTrajectoryBlend> =
    prepareHumanReachTrajectoryBlend();
  const rise: (ratio: number) => number = trajectory.rise ?? share;
  type IGoalRead = IAutoMovieResult<IHumanLimbKey["goal"], IAutoMovieMotionError, null>;
  function goalAt(posture: IAutoMovieMotionHumanPosture, time: number): IGoalRead {
    if (time === trajectory.start || time === trajectory.end) return { success: true, value: entry };
    const retreat: boolean = trajectory.end !== undefined && time > trajectory.relax;
    const requested: number = time < trajectory.ready ? trajectory.ready : retreat ? trajectory.relax : time;
    const observed: ReturnType<typeof observeHumanReach<IAutoMovieHumanLimbGoal>> =
      observeHumanReach(trajectory.read, posture, requested);
    if (!observed.success) return observed;
    const goal: IAutoMovieHumanLimbGoal = time < trajectory.ready
      ? blend(entry, observed.value, rise((time - trajectory.start) / (trajectory.ready - trajectory.start)))
      : retreat
        ? blend(observed.value, entry, share((time - trajectory.relax) / (trajectory.end! - trajectory.relax)))
        : observed.value;
    return { ...observed, value: { ...goal, rotation: goal.rotation ?? entry.rotation } };
  }
  interface ISample {
    posture: IAutoMovieMotionHumanPosture;
    goal: IHumanLimbKey["goal"];
    frame?: IAutoMovieRigidTransform;
  }
  type ISampleRead = IAutoMovieResult<ISample, IAutoMovieMotionError, null>;
  function sample(time: number): ISampleRead {
    const observed: ReturnType<typeof under> = under(humanOutgoingTrackSecond(time, props.end));
    if (!observed.success) return observed;
    const posture: IAutoMovieMotionHumanPosture = observed.value;
    const aimed: IGoalRead = goalAt(posture, time);
    if (!aimed.success) return withContactWarnings(aimed, observed);
    if (ridden === undefined)
      return withContactWarnings({ ...aimed, value: { posture, goal: aimed.value } }, observed);
    const frame: ReturnType<typeof ridden.frame> = ridden.frame(posture, time);
    return withContactWarnings(frame.success
      ? { ...frame, value: { posture, goal: ridden.local(aimed.value, frame.value), frame: frame.value } }
      : frame, observed, aimed);
  }
  type IKeyRead = IAutoMovieResult<IHumanLimbKey, IAutoMovieMotionError, null>;
  function keyAt(key: ITrajectoryKey, read: ISample): IKeyRead {
    const { posture, goal }: ISample = read;
    const placed: IHumanLimbKey = {
      ...key,
      goal,
      ...(goal.bendPlaced === true ? { freeAnkle: true as const } : {}),
      ...(read.frame === undefined ? {} : { frame: read.frame }),
      pose: context.beneath?.length ? assemble(posture).pose : context.entry.pose,
      ...(trajectory.fixedWristKeys?.has(key.time) === true
        ? { fixedWrist: true }
        : {}),
      ...(props.observation === undefined &&
      goal.contact !== undefined &&
      trajectory.contactKeys?.has(key.time) === true
        ? { retainFittedWrist: true }
        : {}),
    };
    // The track keeps its nominal wrist curve for live input following.
    // Fit the swivel and twist of a played stroke key on its displaced goal.
    if (
      read.frame !== undefined ||
      observedFit === undefined ||
      check === undefined ||
      key.time <= trajectory.ready ||
      key.time > trajectory.relax ||
      key.time > observedFit.last
    )
      return { success: true, value: placed };
    const displacement: ReturnType<typeof observedFit.delta> = observedFit.delta(
      posture,
      key.time,
    );
    if (!displacement.success) return displacement;
    const frame: IAutoMovieRigidTransform | undefined = displacement.value;
    if (frame === undefined) return { ...displacement, value: placed };
    const point: IAutoMovieVector3 =
      AutoMovieEngineRigidTransform.preparePoint(frame)(placed.goal.point);
    // Leave a site past the arm's reach for settled contact verification.
    return {
      ...displacement,
      value: check(posture, point).shortfall > 0 ? placed : { ...placed, frame },
    };
  }
  const preparedKeys: IHumanLimbKey[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  if (trajectory.followsPath === true) {
    const stops: ReadonlySet<number> = new Set(
      keys.filter((key: ITrajectoryKey): boolean => key.type === "stop")
        .map((key: ITrajectoryKey): number => key.time),
    );
    const timed: ReturnType<typeof placeHumanPathSamples<ISample>> = placeHumanPathSamples(
      sample,
      ({ goal }: ISample): IAutoMovieRigidTransform => ({ position: goal.point, rotation: goal.rotation }),
      stops,
      keys.map((key: ITrajectoryKey): number => key.time),
    );
    if (!timed.success) return { ...timed, value: null };
    warnings.push(...(timed.warnings ?? []));
    for (const [index, time] of timed.value.times.entries()) {
      const prepared: IKeyRead = keyAt({
        type: index === 0 || index === timed.value.times.length - 1 || stops.has(time) ? "stop" : "pass",
        time,
      }, timed.value.keys[index]!);
      if (!prepared.success) return withContactWarnings(prepared, { warnings });
      warnings.push(...(prepared.warnings ?? []));
      preparedKeys.push(prepared.value);
    }
  } else {
    for (const key of keys) {
      const observed: ISampleRead = sample(key.time);
      if (!observed.success) return withContactWarnings(observed, { warnings });
      warnings.push(...(observed.warnings ?? []));
      const prepared: IKeyRead = keyAt(key, observed.value);
      if (!prepared.success) return withContactWarnings(prepared, { warnings });
      warnings.push(...(prepared.warnings ?? []));
      preparedKeys.push(prepared.value);
    }
  }
  const fitted: ReturnType<typeof prepareHumanLimbTrackResult> = prepareHumanLimbTrackResult({
    start: trajectory.start,
    end: trajectory.end ?? props.end,
    body: context.body,
    limb: props.limb,
    ...(input === undefined ? {} : { input: input.name }),
    keys: preparedKeys,
    ...(props.position === undefined ? {} : { position: props.position }),
    ...(props.wristAngles === undefined ? {} : { wristAngles: props.wristAngles }),
    command: props.command,
    ...(context.work === undefined ? {} : { work: context.work }),
  });
  warnings.push(...(fitted.warnings ?? []));
  const metadata: Pick<IAutoMovieResult<IKeyedLimb, IAutoMovieMotionError, null>, "warnings"> = warnings.length === 0 ? {} : { warnings };
  if (!fitted.success) return { ...fitted, ...metadata };
  const track: IAutoMovieMotionHumanPreparedLimb = fitted.value;
  const observation: IReachObservation | undefined = props.observation;
  if (observation === undefined)
    return { success: true, ...metadata, value: { track, inputs: input === undefined ? [] : [input] } };
  const observed: IAutoMovieMotionHumanPreparedInput = {
    name: props.side === "left" ? "reach.left.observed" : "reach.right.observed",
    target: observation.target,
  };
  return {
    success: true,
    ...metadata,
    value: {
      track: {
        ...track,
        input: observed.name,
        inputFollow: {
        reference: observation.reference,
        weight: prepareHumanCurve({
          type: "scalar",
          keys: [
            { type: "stop", time: trajectory.start, value: 0 },
            { type: "stop", time: trajectory.ready, value: 1 },
            ...(trajectory.relax > trajectory.ready
              ? [{ type: "stop" as const, time: trajectory.relax, value: 1 }]
              : []),
            ...(trajectory.end === undefined
              ? []
              : [{ type: "stop" as const, time: trajectory.end, value: 0 }]),
          ],
        }),
        },
      },
      inputs: [observed],
    },
  };
}
