import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanExerciseKey,
  IAutoMovieMotionHumanFoot,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBalance } from "../../authoring/AutoMovieMotionHumanBalance";
import { AutoMovieMotionHumanFoot } from "../../authoring/AutoMovieMotionHumanFoot";

/**
 * The standing key with the hips over one foot: the pelvis level and the trunk
 * upright, the hip over that foot adducted and the other abducted by the angle
 * that carries the hips, pivoting on the ankles, across the entry's lateral
 * distance from the centre of mass to the middle of that foot's heel and ball.
 *
 * @param context The standing entry.
 * @param standing The standing key.
 * @param side The foot that takes the weight.
 * @returns The shifted key.
 */
export function prepareStretchStandingShift(
  context: IAutoMovieMotionHumanActionContext,
  standing: IAutoMovieMotionHumanExerciseKey.IKey,
  side: AutoMovieHumanSide,
): IAutoMovieMotionHumanExerciseKey.IKey {
  const away: AutoMovieHumanSide = side === "right" ? "left" : "right";
  function middle(foot: AutoMovieHumanSide): IAutoMovieVector3 {
    return AutoMovieEngineVector3.mean(
      AutoMovieMotionHumanFoot.prepareSockets(context, { side: foot })()
        .filter((socket: IAutoMovieMotionHumanFoot.ISocket): boolean => socket.socket !== "toe")
        .map((socket: IAutoMovieMotionHumanFoot.ISocket): IAutoMovieVector3 => socket.point),
    );
  }
  const under: IAutoMovieVector3 = middle(side);
  const across: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(under, middle(away));
  const centre: IAutoMovieVector3 = AutoMovieMotionHumanBalance.prepareCentre(context)({
    posture: context.entry.posture,
  }).centre;
  const offset: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(under, centre);
  const distance: number = Math.max(
    0,
    AutoMovieEngineVector3.dot(
      { x: offset.x, y: 0, z: offset.z },
      AutoMovieEngineVector3.normalize({ x: across.x, y: 0, z: across.z }),
    ),
  );
  const { thigh, shank } = context.body.measure;
  const angle: number = (Math.asin(Math.min(1, distance / (thigh + shank))) * 180) / Math.PI;
  const lean = (
    bone: `${AutoMovieHumanSide}UpperLeg`,
    by: number,
  ): readonly [number, number, number] => {
    const [flexion, abduction, twist] = standing.joints[bone] ?? [0, 0, 0];
    return [flexion, abduction + by, twist];
  };
  return {
    ...standing,
    joints: {
      ...standing.joints,
      [`${side}UpperLeg`]: lean(`${side}UpperLeg`, -angle),
      [`${away}UpperLeg`]: lean(`${away}UpperLeg`, angle),
    },
  };
}

