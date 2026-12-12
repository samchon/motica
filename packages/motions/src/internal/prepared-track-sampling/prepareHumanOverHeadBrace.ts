import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import {
  prepareAlignHumanHandSurface,
} from "../hand-kinematics/prepareAlignHumanHandSurface";
import { prepareOffset as humanHandPrepareOffset } from "../hand-placement/human-hand/prepareOffset";
import { prepareReadPreparedRotation } from "./prepareReadPreparedRotation";
import { prepareReadPreparedVector } from "./prepareReadPreparedVector";

/** Bring the free hand to the exact wrist of its prepared grip at the apex. */
export function prepareHumanOverHeadBrace(
  context: IAutoMovieMotionHumanActionContext,
  side: AutoMovieHumanSide,
  apex: IAutoMovieRigidTransform,
  lifted: number,
  bearing: IAutoMovieMotionHumanPreparedPart,
): ReturnType<typeof AutoMovieMotionHumanReach.arm<string>> {
  const phases: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"approach">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [{ name: "approach", length: lifted, fixed: true, event: false }],
  });
  if (!phases.success) return phases;
  const held: IAutoMovieMotionHumanPreparedLimb = bearing.tracks.find(
    (track: IAutoMovieMotionHumanPreparedTrack): track is IAutoMovieMotionHumanPreparedLimb =>
      track.type === "limb" && track.limb === `${side}Arm`,
  )!;
  const rest: IAutoMovieMotionHumanHand.IFrame = humanHandPrepareOffset(context.body, side, "wrist")();
  const socket: IAutoMovieQuaternion = prepareAlignHumanHandSurface({
    normal: { x: 0, y: 1, z: 0 },
    forward: { x: 0, y: 0, z: 1 },
  })(rest);
  const wrist: IAutoMovieRigidTransform =
    AutoMovieEngineRigidTransform.prepareCompose(apex)({
      position: prepareReadPreparedVector(held.position)(lifted),
      rotation: prepareReadPreparedRotation(held.rotation)(lifted),
    });
  return withContactWarnings(AutoMovieMotionHumanReach.arm(context, {
    phases: phases.value,
    side,
    recourse: [],
    stages: [
      {
        type: "goal",
        start: "end",
        touch: true,
        goal: {
          effector: { type: "hand", side, surface: "wrist" },
          target: {
            type: "world",
            transform: {
              position: wrist.position,
              rotation: AutoMovieEngineQuaternion.multiply(
                wrist.rotation,
                socket,
              ),
            },
          },
        },
      },
    ],
  }), phases);
}
