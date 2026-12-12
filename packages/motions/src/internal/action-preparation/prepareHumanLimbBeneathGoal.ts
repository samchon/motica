import { AutoMovieEngineRigidTransform } from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { prepareReadPreparedLimbFrame } from "../prepared-track-sampling/prepareReadPreparedLimbFrame";
import type { IHumanLimbBeneath } from "../reach-placement/IHumanLimbBeneath";
import { prepareAssembleHumanPosture } from "../body-kinematics/prepareAssembleHumanPosture";
import { prepareHumanFrame } from "../reference-frames/prepareHumanFrame";
import { prepareFrameHumanBone } from "./prepareFrameHumanBone";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";

/**
 * The goal a part beneath holds a limb at: a limb track's curves read at the
 * second, and its input's frame read as the evaluator reads it, its delay
 * behind; for a posture's goal, where the parts beneath place the limb's end.
 */
export function prepareHumanLimbBeneathGoal(
  context: IAutoMovieMotionHumanActionContext,
  beneath: Omit<IHumanLimbBeneath, "goal">,
): IHumanLimbBeneath["goal"] {
  type Goal = ReturnType<IHumanLimbBeneath["goal"]>;
  const track: IAutoMovieMotionHumanPreparedLimb | undefined = beneath.track;
  if (track === undefined) {
    const effector: AutoMovieHumanoidBone =
      context.body.chains[beneath.limb]!.chain.effector;
    const observe: ReturnType<typeof prepareHumanBeneathObservation> = prepareHumanBeneathObservation(context);
    const assemble: ReturnType<typeof prepareAssembleHumanPosture> = prepareAssembleHumanPosture(context.body);
    const frame: ReturnType<typeof prepareFrameHumanBone> =
      prepareFrameHumanBone(context.body, effector);
    return (t: number): Goal => {
      const observed: ReturnType<typeof observe> = observe(t);
      if (!observed.success) return observed;
      const end: IAutoMovieRigidTransform =
        frame(context.body.poseResolution.read(assemble(observed.value).pose));
      return { ...observed, value: {
        point: end.position,
        rotation: end.rotation,
        world: end.position,
      } };
    };
  }
  const read: (t: number) => IAutoMovieRigidTransform =
    prepareReadPreparedLimbFrame(track);
  if (beneath.input === undefined)
    return (t: number): Goal => {
      const { position: point, rotation }: IAutoMovieRigidTransform = read(t);
      return { success: true, value: { point, rotation, world: point } };
    };
  const at: ReturnType<ReturnType<typeof prepareHumanFrame>>["at"] = prepareHumanFrame(
    context,
    beneath.input.target,
  )().at;
  const delay: number = beneath.input.delay ?? 0;
  return (t: number): Goal => {
    const { position: point, rotation }: IAutoMovieRigidTransform = read(t);
    const observed: ReturnType<typeof at> = at(t - delay);
    if (!observed.success) return observed;
    const frame: IAutoMovieRigidTransform = observed.value;
    return { ...observed, value: {
      point,
      rotation,
      frame,
      world: AutoMovieEngineRigidTransform.preparePoint(frame)(point),
    } };
  };
}
