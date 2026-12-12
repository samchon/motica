import {
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionEvent,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPosture,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { prepareLiveHumanFrame } from "../reference-frames/prepareLiveHumanFrame";
import type { IObservedReachFit } from "./IObservedReachFit";

/** Prepare the change of frame at the stroke keys that the action plays. */
export function prepareObservedReachFit(
  context: IAutoMovieMotionHumanActionContext,
  target: IAutoMovieMotionFrameTarget,
  reference: IAutoMovieRigidTransform,
  phases: IAutoMovieMotionHumanPhases<string>,
): IObservedReachFit | undefined {
  const cut: IAutoMovieMotionHumanActionContext.ICut | undefined = context.cut;
  const last: number | undefined =
    cut?.event !== undefined
      ? phases.events().find(
          ({ name }: IAutoMovieMotionEvent): boolean => name === cut.event,
        )?.time
      : phases.end * (cut?.ratio ?? 1);
  if (last === undefined) return undefined;
  const live: ReturnType<typeof prepareLiveHumanFrame> =
    prepareLiveHumanFrame(context, target);
  const inverse: IAutoMovieRigidTransform =
    AutoMovieEngineRigidTransform.inverse(reference);
  return {
    last,
    delta(posture: IAutoMovieMotionHumanPosture, time: number): ReturnType<IObservedReachFit["delta"]> {
      const observed: ReturnType<typeof live.at> = live.at(
        (): IAutoMovieMotionHumanPosture => posture,
        time,
      );
      if (!observed.success) return observed;
      const current: IAutoMovieRigidTransform = observed.value;
      const a: IAutoMovieQuaternion = current.rotation;
      const b: IAutoMovieQuaternion = reference.rotation;
      const value: IAutoMovieRigidTransform | undefined = a.x === b.x &&
        a.y === b.y &&
        a.z === b.z &&
        a.w === b.w &&
        AutoMovieEngineVector3.equals(current.position, reference.position)
        ? undefined
        : AutoMovieEngineRigidTransform.prepareCompose(current)(inverse);
      return { ...observed, value };
    },
  };
}
