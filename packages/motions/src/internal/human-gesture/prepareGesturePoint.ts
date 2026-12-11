import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanGestureStroke,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareRotation } from "../hand-placement/human-hand/prepareRotation";
import { prepareHumanFramePoint } from "../reference-frames/prepareHumanFramePoint";
import { prepareHumanTrunkResolve } from "../trunk-pose/prepareHumanTrunkResolve";
import type { IGestureStrokeInput } from "./IGestureStrokeInput";
import { EYE } from "./gesture-point/EYE";
import { POINT_FRAMES } from "./gesture-point/POINT_FRAMES";
import { SHOULDER } from "./gesture-point/SHOULDER";
import { STEEP } from "./gesture-point/STEEP";
import { pointingReach } from "./gesture-point/pointingReach";

/*
 * The hand goals of a gesture that need the posed trunk: pointing along the
 * eye's line and touching the body's own face.
 *
 * - `point`: the index fingertip on the line from the eye on the pointing side to
 *   the target, as people point (Henriques and Crawford 2002, J Neurophysiol
 *   87:1677, found the fingertip placed on the line from the dominant eye; the
 *   side's eye is the provisional choice), at the distance where the arm
 *   reaches with `0.95` of its length (`POINT_REACH`), the fingers along the
 *   line and the palm down.
 * - `touchFace`: the index fingertip, hand flat, on a face region with the palm
 *   toward the face and the fingers up, held, the elbow out by 0.15 of the
 *   upper arm; `pushGlasses` slides it 12 mm up the nose bridge; `scratchHead`
 *   rubs it 15 mm on the head's side four times a second (provisional).
 */
/**
 * The pointing goal: the fingertip on the eye-to-target line at the arm's
 * reach.
 *
 * @param body The body supplying rig, measure and contact geometry.
 * @param side The hand.
 * @returns For the instant's inputs, the goal.
 * @throws {Error} If the planner violates the admitted pointing target invariant.
 */
export function prepareGesturePoint(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
): (input: IGestureStrokeInput) => IAutoMovieMotionHumanGestureStroke.IHand {
  // A pointing hand's reach and its eye and shoulder reader.
  const reach: number = pointingReach(body, side);
  const resolve: ReturnType<typeof prepareHumanTrunkResolve> =
    prepareHumanTrunkResolve(body, POINT_FRAMES[side]);
  const eyeAt: number = EYE[side];
  const shoulderAt: number = SHOULDER[side];
  const rotation: ReturnType<typeof prepareRotation> =
    prepareRotation(side);
  return (
    input: IGestureStrokeInput,
  ): IAutoMovieMotionHumanGestureStroke.IHand => {
    if (input.target === undefined)
      throw new Error("An admitted pointing stroke must carry its target.");
    const bones: IAutoMovieResolvedBones = resolve(input.base);
    const eye: IAutoMovieVector3 = bones[eyeAt]!.worldPosition;
    const shoulder: IAutoMovieVector3 = bones[shoulderAt]!.worldPosition;
    const line: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
      AutoMovieEngineVector3.subtract(input.target, eye),
    );

    // The point on the line at the reach from the shoulder: |eye + s d - shoulder| = reach.
    const w: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(eye, shoulder);
    const b: number = AutoMovieEngineVector3.dot(w, line);
    const c: number = AutoMovieEngineVector3.dot(w, w) - reach * reach;
    const s: number = -b + Math.sqrt(Math.max(0, b * b - c));
    const distance: number = Math.min(
      s,
      AutoMovieEngineVector3.distance(input.target, eye),
    );
    const palm: IAutoMovieVector3 =
      Math.abs(line.y) > STEEP
        ? prepareHumanFramePoint({
            origin: { x: 0, y: 0, z: 0 },
            yaw: input.base.yaw,
          })({ x: 0, y: 0, z: -Math.sign(line.y) })
        : { x: 0, y: -1, z: 0 };
    return {
      surface: "indexTip",
      shape: "point",
      point: AutoMovieEngineVector3.addScaled(eye, line, distance),
      rotation: rotation({ fingers: line, palm }),
      out: 0,
    };
  };
}
