import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanEvaluator } from "../../../perform/AutoMovieMotionHumanEvaluator";
import { AutoMovieMotionHumanPosture } from "../../../posture/AutoMovieMotionHumanPosture";
import { motionHumanChannel } from "../../action-channels/motionHumanChannel";
import { prepareHumanPart } from "../../action-preparation/prepareHumanPart";
import { humanPostureHeading } from "../../body-kinematics/humanPostureHeading";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";
import { prepareAdmitHumanLimbReach } from "../../limb-chain-placement/prepareAdmitHumanLimbReach";
import { SIDES as PREPARE_STEP_FOOTWORK_SIDES } from "../../reference-frames/SIDES";
import type { IHumanLimbKey } from "../IHumanLimbKey";
import { placeHumanKeys } from "../placeHumanKeys";
import { prepareHumanJointTrack } from "../prepareHumanJointTrack";
import { prepareHumanLimbTrackResult } from "../prepareHumanLimbTrackResult";
import { prepareHumanRootTrack } from "../prepareHumanRootTrack";
import type { IStepFootwork as IPrepareStepFootworkStepFootwork } from "./IStepFootwork";
import type { IStepKey as IPrepareStepFootworkStepKey } from "./IStepKey";
import type { ReadTrack as PrepareStepFootworkReadTrack } from "./ReadTrack";
import type { ReadVector as PrepareStepFootworkReadVector } from "./ReadVector";
import { goal as prepareStepFootworkGoal } from "./goal";
import { prepareVector as prepareStepFootworkPrepareVector } from "./prepareVector";
import { vectorKeys as prepareStepFootworkVectorKeys } from "./vectorKeys";

/**
 * Encode the authored floor posture in root and leg tracks. Admit the stop
 * poses before refining the root and swing. Check the displayed feet once
 * the evaluator's closed-form leg reads have been prepared.
 */
export function prepare(
  context: IAutoMovieMotionHumanActionContext,
  props: IPrepareStepFootworkStepFootwork,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const { end, required, side, read, axis, value, events, swings }: IPrepareStepFootworkStepFootwork =
    props;
  const stops: readonly number[] = required.filter(
    (time: number, index: number): boolean => index === 0 || time !== required[index - 1],
  );
  const root: PrepareStepFootworkReadVector = (posture): IAutoMovieVector3 => posture.root;
  const ankle: PrepareStepFootworkReadVector = (posture): IAutoMovieVector3 => prepareStepFootworkGoal(
    posture,
    side,
  ).point;
  const display: ReturnType<typeof AutoMovieMotionHumanPosture.prepareDisplay> =
    AutoMovieMotionHumanPosture.prepareDisplay(
      context.body,
      context.entry.pose,
    );
  const landmarks: readonly IPrepareStepFootworkStepKey[] = stops.map(
    (time): IPrepareStepFootworkStepKey => {
      const posture: IAutoMovieMotionHumanPosture = read(time);
      return {
        type: "stop",
        time,
        posture,
        pose: display({ ...posture, limbs: {} }),
      };
    },
  );
  const warnings: IAutoMovieMotionError[] = [];
  const errors: IAutoMovieMotionError[] = [];
  for (const leg of PREPARE_STEP_FOOTWORK_SIDES) {
    const admit: ReturnType<typeof prepareAdmitHumanLimbReach> =
      prepareAdmitHumanLimbReach(context.body, `${leg}Leg`);
    for (const { pose, posture, time } of landmarks) {
      const reach: ReturnType<typeof admit> = admit(
        pose!, prepareStepFootworkGoal(posture, leg), context.offset + time,
      );
      warnings.push(...(reach.warnings ?? []));
      if (!reach.success) errors.push(...reach.errors);
    }
  }
  if (errors.length !== 0) return { success: false, value: null, errors, warnings };
  const placed: ReturnType<typeof placeHumanKeys> = placeHumanKeys({
    times: stops,
    error: (times: readonly number[]) => {
      const keys: readonly IPrepareStepFootworkStepKey[] = readKeys(times);
      const rootAt: PrepareStepFootworkReadTrack = prepareStepFootworkPrepareVector(keys, root);
      const ankleAt: PrepareStepFootworkReadTrack = prepareStepFootworkPrepareVector(keys, ankle);
      return (t: number): number => {
        const posture: IAutoMovieMotionHumanPosture = read(t);
        return (
          Math.max(
            AutoMovieEngineVector3.distance(rootAt(t), root(posture)),
            AutoMovieEngineVector3.distance(ankleAt(t), ankle(posture)),
          ) / AutoMovieEngineFilmTolerance.REFINEMENT
        );
      };
    },
  });
  warnings.push(...(placed.warnings ?? []));
  if (!placed.success) return { ...placed, value: null, warnings };
  const times: readonly number[] = placed.value;
  const keys: readonly IPrepareStepFootworkStepKey[] = readKeys(times);
  const poses: readonly IAutoMoviePose[] = keys.map(
    ({ pose, posture }: IPrepareStepFootworkStepKey): IAutoMoviePose =>
      pose ?? display({ ...posture, limbs: {} }),
  );
  const heading: IAutoMovieQuaternion = humanPostureHeading(
    context.entry.posture,
  );
  const command: string = axis === "by"
    ? "AutoMovieMotionHumanStep.cross"
    : "AutoMovieMotionHumanStep.lunge";
  const tracks: IAutoMovieMotionHumanPreparedTrack[] = [
    prepareHumanRootTrack({
      start: 0,
      end,
      position: prepareStepFootworkVectorKeys(keys, root),
      rotation: [{ type: "stop", time: 0, value: heading }],
    }),
  ];
  // Playback starts from the tracks. Give the channels the step does not
  // drive their displayed entry pose, under any tracks the caller adds.
  for (const joint of context.entry.pose.joints) {
    const channel = motionHumanChannel(joint.bone);
    if (channel === "leftLeg" || channel === "rightLeg") continue;
    tracks.push({
      ...prepareHumanJointTrack({
        start: 0,
        end,
        bone: joint.bone,
        blend: "replace",
        angles: [
          {
            type: "stop",
            time: 0,
            value: {
              x: joint.flexion ?? 0,
              y: joint.abduction ?? 0,
              z: joint.twist ?? 0,
            },
          },
        ],
      }),
      entered: true,
    });
  }
  for (const leg of PREPARE_STEP_FOOTWORK_SIDES) {
    const track: ReturnType<typeof prepareHumanLimbTrackResult> = prepareHumanLimbTrackResult({
          start: 0,
          end,
          body: context.body,
          limb: `${leg}Leg`,
          command,
          ...(context.work === undefined ? {} : { work: context.work }),
          keys: keys.map(
            ({ type, time, posture }: IPrepareStepFootworkStepKey, index: number): IHumanLimbKey => ({
              type,
              time,
              goal: prepareStepFootworkGoal(posture, leg),
              pose: poses[index]!,
            }),
          ),
    });
    warnings.push(...(track.warnings ?? []));
    if (!track.success) errors.push(...track.errors);
    else tracks.push(track.value);
  }
  if (errors.length !== 0) return { success: false, value: null, errors, warnings };

  const support: AutoMovieHumanSide = side === "left" ? "right" : "left";
  const contacts: IAutoMovieMotionHumanPreparedContact[] = [
    plant(support, 0, end),
  ];
  let settled: number = 0;
  for (const { start, end: land } of swings) {
    if (settled < start) contacts.push(plant(side, settled, start));
    settled = land;
  }
  // A terminal landing also describes which foot supports the next action.
  contacts.push(plant(side, settled, end));
  const part: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    tracks,
    events,
    contacts,
    ends: { kind: "standing" },
  });
  const sample: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
    AutoMovieMotionHumanEvaluator.prepareRead(context.body, {
      ...part,
      end,
      interrupts: {},
    });
  const feet = context.body.poseResolution.prepareBones([
    "leftFoot",
    "rightFoot",
  ]);
  for (const { time, posture } of keys) {
    // The exact end of a track is excluded by the evaluator.
    const t: number = time === end ? end - end * Number.EPSILON : time;
    const shown: IAutoMovieResolvedBones = feet.map(
      display(sample(t, [], undefined, context.entry.posture)),
    );
    for (const leg of PREPARE_STEP_FOOTWORK_SIDES) {
      const actual: IAutoMovieVector3 = shown[AutoMovieEngineBoneIndex[`${leg}Foot`]]!.worldPosition;
      const miss: number = AutoMovieEngineVector3.distance(
        actual,
        prepareStepFootworkGoal(posture, leg).point,
      );
      if (miss > AutoMovieEngineFilmTolerance.SITE)
        return withContactWarnings(refuseHumanMotion({
          kind: "reach",
          axis,
          value,
          reason: `the displayed ${leg} ankle misses its target by ${(1000 * miss).toFixed(1)} mm at ${time.toFixed(3)} s`,
          fix: "shorten the step or start from a stance closer to the landing",
        }, context.offset + time, actual), { warnings });
    }
  }
  return withContactWarnings({ success: true, value: part }, { warnings });

  function readKeys(times: readonly number[]): IPrepareStepFootworkStepKey[] {
    return times.map((time: number): IPrepareStepFootworkStepKey =>
      landmarks.find((key): boolean => key.time === time) ??
      { type: "pass", time, posture: read(time) },
    );
  }

  function plant(
    side: AutoMovieHumanSide,
    start: number,
    until: number,
  ): IAutoMovieMotionHumanPreparedContact {
    return {
      part: `${side}Foot`,
      kind: "plant",
      start: start / end,
      end: until / end,
      support: { kind: "ground" },
    };
  }
}
