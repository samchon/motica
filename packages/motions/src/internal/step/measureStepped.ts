import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanStep,
  IAutoMovieMotionHumanStepLocomoted,
  IAutoMovieResolvedBones,
  IAutoMovieSkeletonPoseResolution,
} from "@automovie/interface";

import { AutoMovieMotionHumanPosture } from "../../posture/AutoMovieMotionHumanPosture";
import type { IStepLocomotion as IPrepareStepLocomotionStepLocomotion } from "../step-authoring/prepare-step-locomotion/IStepLocomotion";
import { WALK_LANDING_EVENT } from "../walk-step-schedule/WALK_LANDING_EVENT";

/**
 * Read displayed ankles only when the independent footfall measure needs them.
 */
export function measureStepped(
  context: IAutoMovieMotionHumanActionContext,
  stepped: IPrepareStepLocomotionStepLocomotion,
): IAutoMovieMotionHumanStepLocomoted {
  const feet: IAutoMovieSkeletonPoseResolution.IBoneDemand = context.body.poseResolution.prepareBones(
    ["leftFoot", "rightFoot"],
  );
  const display: ReturnType<typeof AutoMovieMotionHumanPosture.prepareDisplay> = AutoMovieMotionHumanPosture.prepareDisplay(
    context.body,
  );
  const footfalls: IAutoMovieMotionHumanStep.ILocomoteFootfall[] = [];
  for (const { start, plan } of stepped.stages)
    for (const event of plan.events) {
      const landing: RegExpExecArray | null = WALK_LANDING_EVENT.exec(event.name);
      if (landing === null) continue;
      const side: AutoMovieHumanSide = landing[1] === "left" ? "left" : "right";
      const bones: IAutoMovieResolvedBones = feet.map(
        display(plan.posture(event.time)),
      );
      footfalls.push({
        side,
        time: start + event.time,
        point: AutoMovieEngineVector3.horizontal(
          bones[AutoMovieEngineBoneIndex[`${side}Foot`]]!.worldPosition,
        ),
      });
    }
  return { duration: stepped.end, footfalls };
}
