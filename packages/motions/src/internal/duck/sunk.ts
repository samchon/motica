import {
  AutoMovieEngineBoneIndex,
  type AutoMovieEngineMotionKeyCurve,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMoviePose,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
} from "@automovie/interface";

import { AutoMovieMotionHumanPose } from "../../authoring/AutoMovieMotionHumanPose";
import { humanPostureHeading } from "../body-kinematics/humanPostureHeading";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import type { IHumanLimbKey } from "../prepared-tracks/IHumanLimbKey";
import { prepareHumanLimbTrackResult } from "../prepared-tracks/prepareHumanLimbTrackResult";
import { prepareHumanRootTrack } from "../prepared-tracks/prepareHumanRootTrack";
import type { IKey } from "./IKey";

/**
 * A drop's root and legs over the keys: the root at each key's ducked place
 * and heading, and each foot's ankle and turn where the key's posture,
 * resolved on the entry pose, puts them, its knee fitted at the key.
 */
export function sunk(
  context: IAutoMovieMotionHumanActionContext,
  keys: readonly IKey[],
  window: { start: number; end: number },
): IAutoMovieResult<IAutoMovieMotionHumanPreparedTrack[], IAutoMovieMotionError, null> {
  const resolve: (posture: IAutoMovieMotionHumanPosture) => IAutoMoviePose =
    AutoMovieMotionHumanPose.prepareResolve(context, context.entry.pose);
  const poses: IAutoMoviePose[] = keys.map((key: IKey): IAutoMoviePose =>
    resolve(key.posture),
  );
  const root: IAutoMovieMotionHumanPreparedTrack = prepareHumanRootTrack({
    ...window,
    position: keys.map(
      (key: IKey): AutoMovieEngineMotionKeyCurve.IVectorKey => ({
        type: "stop",
        time: key.time,
        value: key.posture.root,
      }),
    ),
    rotation: keys.map(
      (key: IKey): AutoMovieEngineMotionKeyCurve.IRotationKey => ({
        type: "stop",
        time: key.time,
        value: humanPostureHeading(key.posture),
      }),
    ),
  });
  const tracks: IAutoMovieMotionHumanPreparedTrack[] = [root];
  const errors: IAutoMovieMotionError[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  const sides: readonly AutoMovieHumanSide[] = ["left", "right"];
  for (const side of sides) {
    const left: boolean = side === "left";
    const knee: AutoMovieHumanoidBone = left
      ? "leftLowerLeg"
      : "rightLowerLeg";
    const ankle: AutoMovieHumanoidBone = left ? "leftFoot" : "rightFoot";
    const lower: number = left
      ? AutoMovieEngineBoneIndex.leftLowerLeg
      : AutoMovieEngineBoneIndex.rightLowerLeg;
    const end: number = left
      ? AutoMovieEngineBoneIndex.leftFoot
      : AutoMovieEngineBoneIndex.rightFoot;
    const posed: ReturnType<typeof preparePoseBones> = preparePoseBones(
      context.body,
      [knee, ankle],
    );
    const leg: ReturnType<typeof prepareHumanLimbTrackResult> = prepareHumanLimbTrackResult({
      ...window,
      body: context.body,
      limb: `${side}Leg`,
      command: "AutoMovieMotionHumanDuck.under",
      ...(context.work === undefined ? {} : { work: context.work }),
      keys: keys.map(
        (key: IKey, i: number): IHumanLimbKey => {
          const bones: IAutoMovieResolvedBones = posed(poses[i]!);
          const foot: IAutoMovieResolvedBone = bones[end]!;
          return {
            type: "stop",
            time: key.time,
            pose: poses[i]!,
            goal: {
              point: foot.worldPosition,
              rotation: foot.worldRotation,
              bend: bones[lower]!.worldPosition,
              reach: "exact",
            },
          };
        },
      ),
    });
    if (leg.warnings !== undefined) warnings.push(...leg.warnings);
    if (leg.success) tracks.push(leg.value);
    else errors.push(...leg.errors);
  }
  return errors.length === 0
    ? { success: true, value: tracks, ...(warnings.length === 0 ? {} : { warnings }) }
    : { success: false, value: null, errors, ...(warnings.length === 0 ? {} : { warnings }) };
}
