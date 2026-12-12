import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { AutoMovieEngineRigidTransform } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMoviePose,
  IAutoMovieRigidTransform,
  IAutoMovieSkeletonPoseResolution,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareFrameHumanBone } from "../action-preparation/prepareFrameHumanBone";
import {
  prepareAssembleHumanPosture,
} from "../body-kinematics/prepareAssembleHumanPosture";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import type { IHumanBeneathLimbKey } from "./IHumanBeneathLimbKey";
import type { IHumanBeneathLimbKeys } from "./IHumanBeneathLimbKeys";
import type { IHumanLimbKey } from "./IHumanLimbKey";
import { prepareCarried } from "./prepare-fit-human-beneath-key/prepareCarried";

/**
 * A goal as the key a limb track fits: on the pose the parts beneath show at
 * its second, with the middle joint's place there as its pole unless the goal
 * declares one, and with its input's frame as the evaluator reads it then.
 */
export function prepareFitHumanBeneathKey(
  context: IAutoMovieMotionHumanActionContext,
  props: Pick<IHumanBeneathLimbKeys, "limb" | "input">,
): (key: IHumanBeneathLimbKey) => IAutoMovieResult<IHumanLimbKey, IAutoMovieMotionError, null> {
  const { body }: IAutoMovieMotionHumanActionContext = context;
  const assemble: ReturnType<typeof prepareAssembleHumanPosture> =
    prepareAssembleHumanPosture(body);
  const { input }: Pick<IHumanBeneathLimbKeys, "input"> = props;
  const beneath: ReturnType<typeof prepareHumanBeneathObservation> =
    prepareHumanBeneathObservation(context);
  const lower: (
    bones: IAutoMovieSkeletonPoseResolution.IReading,
  ) => IAutoMovieRigidTransform = prepareFrameHumanBone(
    body,
    body.chains[props.limb]!.chain.lower,
  );
  const carried: ReturnType<typeof prepareCarried> | undefined =
    input === undefined ? undefined : prepareCarried(context, input);
  return (key: IHumanBeneathLimbKey): IAutoMovieResult<IHumanLimbKey, IAutoMovieMotionError, null> => {
    const observed: ReturnType<typeof beneath> = beneath(key.time);
    const placed: ReturnType<NonNullable<typeof carried>> | undefined = carried?.(key.time);
    if (!observed.success || (placed !== undefined && !placed.success))
      return withContactWarnings({
        success: false,
        value: null,
        errors: [
          ...(observed.success ? [] : observed.errors),
          ...(placed === undefined || placed.success ? [] : placed.errors),
        ],
      }, observed, placed);
    const pose: IAutoMoviePose = assemble(observed.value).pose;
    const frame: IAutoMovieRigidTransform | undefined = placed?.value;
    function pole(): IAutoMovieVector3 {
      const middle: IAutoMovieVector3 = lower(body.poseResolution.read(pose)).position;
      return frame === undefined ? middle : AutoMovieEngineRigidTransform.prepareLocalPoint(frame)(middle);
    }
    const fitted: IHumanLimbKey = {
      type: key.type,
      time: key.time,
      goal: {
        point: key.point,
        rotation: key.rotation,
        bend: key.bend ?? pole(),
      },
      pose,
      ...(key.velocity === undefined ? {} : { velocity: key.velocity }),
      ...(key.after === undefined ? {} : { after: key.after }),
      ...(frame === undefined ? {} : { frame }),
    };
    return withContactWarnings({ success: true, value: fitted }, observed, placed);
  };
}
