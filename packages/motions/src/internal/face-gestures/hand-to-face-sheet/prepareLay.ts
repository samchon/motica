import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFrame,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanTarget,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanFrameLocal } from "../../reference-frames/prepareHumanFrameLocal";
import { prepareHumanFramePoint } from "../../reference-frames/prepareHumanFramePoint";
import { WALK_DISTANCE as HAND_TO_FACE_SHEET_DATA_WALK_DISTANCE } from "../hand-to-face-sheet-data/WALK_DISTANCE";
import { WALK_SIGHT as HAND_TO_FACE_SHEET_DATA_WALK_SIGHT } from "../hand-to-face-sheet-data/WALK_SIGHT";
import type { ISight } from "./ISight";
import type { OfContext } from "./OfContext";
import type { OfResult } from "./OfResult";
import { READING as HAND_TO_FACE_SHEET_READING } from "./READING";
import { UPPER_ARM } from "./UPPER_ARM";

/**
 * Where a held sheet is read: where the holding hand, its upper arm hanging
 * from the shoulder and its forearm swung up about the elbow, meets the reading
 * distance from the eyes, in front of its own shoulder, facing back at the
 * eyes. During a walk the preferred point instead follows the calibrated
 * head-relative gaze at the walking viewing distance (Table 1,
 * doi:10.1007/s00221-021-06267-6), provided it lies forward and within the
 * arm's reach. The line from the eyes to that place is the whole line of sight;
 * how it splits between the head and the eyes is `head`'s.
 *
 * @param context The body.
 * @param side The hand.
 * @returns For the posture so far, and the bones and eyes it gives
 * (`prepareSight`), the place.
 */
export function prepareLay(
  context: Pick<IAutoMovieMotionHumanActionContext, OfContext>,
  side: AutoMovieHumanSide,
): (
  posture: IAutoMovieMotionHumanPosture,
  sight: ISight,
) => Pick<IAutoMovieMotionHumanTarget.IPlace, OfResult> {
  const m: IAutoMovieMotionHumanActionContext["body"]["measure"] =
    context.body.measure;
  const walking: boolean = context.carrier?.name === "walk";
  const upperArm: number = UPPER_ARM[side];
  const reach: number = m.upperArm + m.forearm + m.hand / 2;
  const r: number = m.forearm + m.hand / 2;
  return (
    posture: IAutoMovieMotionHumanPosture,
    { bones, eyes }: ISight,
  ): Pick<IAutoMovieMotionHumanTarget.IPlace, OfResult> => {
    if (walking) {
      const sight: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        bones[AutoMovieEngineBoneIndex.head]!.worldRotation,
        HAND_TO_FACE_SHEET_DATA_WALK_SIGHT,
      );
      const viewed: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        eyes,
        AutoMovieEngineVector3.scale(
          sight,
          HAND_TO_FACE_SHEET_DATA_WALK_DISTANCE,
        ),
      );
      const upper: IAutoMovieVector3 = bones[upperArm]!.worldPosition;
      const heading: IAutoMovieVector3 = prepareHumanFrameLocal({
        origin: upper,
        yaw: posture.yaw,
      })(viewed);
      if (
        heading.z > 0 &&
        AutoMovieEngineVector3.distance(upper, viewed) <= reach
      )
        return {
          point: viewed,
          normal: sight,
        };
    }
    const frame: IAutoMovieMotionHumanFrame = {
      origin: { x: 0, y: 0, z: 0 },
      yaw: posture.yaw,
    };
    const inFrame: ReturnType<typeof prepareHumanFrameLocal> =
      prepareHumanFrameLocal(frame);
    const shoulder: IAutoMovieVector3 = inFrame(bones[upperArm]!.worldPosition);
    const e: IAutoMovieVector3 = inFrame(eyes);

    // The hanging elbow, and the circle the hand sweeps about it in the
    // vertical plane along the heading through it.
    const elbow: IAutoMovieVector3 = {
      ...shoulder,
      y: shoulder.y - m.upperArm,
    };

    // The reading distance's sphere about the eyes, cut by that plane.
    const across: number = e.x - elbow.x;
    const R: number = Math.sqrt(
      Math.max(
        0,
        HAND_TO_FACE_SHEET_READING * HAND_TO_FACE_SHEET_READING - across * across,
      ),
    );
    const dy: number = e.y - elbow.y;
    const dz: number = e.z - elbow.z;
    const d: number = Math.hypot(dy, dz);
    let y: number;
    let z: number;
    if (d > 0 && d <= R + r && d >= Math.abs(R - r)) {
      // Two circles' intersection: along the centres' line a, across it h,
      // the forward one of the two.
      const a: number = (r * r - R * R + d * d) / (2 * d);
      const h: number = Math.sqrt(Math.max(0, r * r - a * a));
      const uy: number = dy / d;
      const uz: number = dz / d;
      const ny: number = -uz;
      const nz: number = uy;
      const sign: number = nz >= 0 ? 1 : -1;
      y = elbow.y + a * uy + sign * h * ny;
      z = elbow.z + a * uz + sign * h * nz;
    } else {
      // Out of the arm's reach of the distance: the hand as near the eyes
      // as its circle comes.
      const scale: number = d > 0 ? r / d : 0;
      y = elbow.y + dy * scale;
      z = elbow.z + (d > 0 ? dz * scale : r);
    }
    const point: IAutoMovieVector3 = prepareHumanFramePoint(frame)({
      x: elbow.x,
      y,
      z,
    });
    return {
      point,
      normal: AutoMovieEngineVector3.normalize(
        AutoMovieEngineVector3.subtract(point, eyes),
      ),
    };
  };
}
