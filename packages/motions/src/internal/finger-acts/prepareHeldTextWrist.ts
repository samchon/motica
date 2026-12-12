import { AutoMovieEngineRigidTransform } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMoviePose,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { AutoMovieMotionHumanPosture } from "../../posture/AutoMovieMotionHumanPosture";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { IHumanLimbKey } from "../prepared-tracks/IHumanLimbKey";
import { prepareHumanLimbTrackResult } from "../prepared-tracks/prepareHumanLimbTrackResult";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import { prepareLiveHumanFrame } from "../reference-frames/prepareLiveHumanFrame";
import { prepareHumanPostureLinkFrame } from "../reference-frames/prepareHumanPostureLinkFrame";
import { readHeldFrameTarget } from "../reference-frames/readHeldFrameTarget";

/** Keep the wrist in a fixed material frame during the taps, as in Drake's FixedOffsetFrame. */
export function prepareHeldTextWrist(
  context: IAutoMovieMotionHumanActionContext,
  { holding, typing, prop, phases, screen, wrist, heldTimes }: IHeldTextWrist,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const beneath: ReturnType<typeof prepareHumanBeneathObservation> = prepareHumanBeneathObservation(context);
  const display: ReturnType<typeof AutoMovieMotionHumanPosture.prepareDisplay> =
    AutoMovieMotionHumanPosture.prepareDisplay(context.body, context.entry.pose);
  const attached: ReturnType<typeof readHeldFrameTarget> = readHeldFrameTarget(context, prop, holding);
  if (!attached.success) return attached;
  const carrier: typeof attached.value = attached.value;
  const anchor: ReturnType<typeof prepareLiveHumanFrame> = prepareLiveHumanFrame(context, carrier.of);
  const rest: ReturnType<typeof prepareLiveHumanFrame> = prepareLiveHumanFrame(context, { type: "link", link: `${typing}Hand` });
  const elbow: ReturnType<typeof prepareHumanPostureLinkFrame> = prepareHumanPostureLinkFrame(context.body, `${typing}LowerArm`);
  const inScreen: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareCompose(screen)(wrist);
  const held: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareCompose(carrier.transform)(inScreen);
  const keys: IHumanLimbKey[] = [];
  const warnings: IAutoMovieMotionError[] = [...(attached.warnings ?? [])];
  for (const time of [0, ...heldTimes, phases.end]) {
    const observed: ReturnType<typeof beneath> = beneath(time);
    if (!observed.success) return withContactWarnings(observed, { warnings });
    warnings.push(...(observed.warnings ?? []));
    const posture: IAutoMovieMotionHumanPosture = observed.value;
    const before: () => IAutoMovieMotionHumanPosture = (): IAutoMovieMotionHumanPosture => posture;
    const anchored: ReturnType<typeof anchor.at> = anchor.at(before, time);
    if (!anchored.success) return withContactWarnings(anchored, { warnings });
    warnings.push(...(anchored.warnings ?? []));
    const frame: IAutoMovieRigidTransform = anchored.value;
    const active: boolean = time !== 0 && time !== phases.end;
    let goal: IAutoMovieRigidTransform = held;
    if (!active) {
      const resting: ReturnType<typeof rest.at> = rest.at(before, time);
      if (!resting.success) return withContactWarnings(resting, { warnings });
      warnings.push(...(resting.warnings ?? []));
      goal = AutoMovieEngineRigidTransform.prepareRelative(frame)(resting.value);
    }
    const pose: IAutoMoviePose = display(posture);
    keys.push({
      type: "stop", time, frame, pose,
      goal: {
        point: goal.position,
        rotation: goal.rotation,
        bend: AutoMovieEngineRigidTransform.prepareLocalPoint(frame)(elbow(posture).position),
      },
      ...(active ? { fixedWrist: true, placed: [holding] } as const : {}),
    });
  }
  const fitted: ReturnType<typeof prepareHumanLimbTrackResult> = prepareHumanLimbTrackResult({
    body: context.body,
    limb: `${typing}Arm`,
    start: 0,
    end: phases.end,
    keys,
    command: "AutoMovieMotionHumanFingerActs.text",
    ...(context.work === undefined ? {} : { work: context.work }),
  });
  return withContactWarnings(fitted.success
    ? { ...fitted, value: prepareHumanPart({ tracks: [{ ...fitted.value, on: `${holding}Hand` }] }) }
    : fitted, { warnings });
}

interface IHeldTextWrist {
  holding: AutoMovieHumanSide;
  typing: AutoMovieHumanSide;
  prop: string;
  phases: IAutoMovieMotionHumanPhases<string>;
  screen: IAutoMovieRigidTransform;
  wrist: IAutoMovieRigidTransform;
  heldTimes: readonly number[];
}
