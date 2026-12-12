import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { STAND_TOE_OUT } from "../../foot-support/STAND_TOE_OUT";
import { prepareHumanFootOffset } from "../../jump/prepareHumanFootOffset";
import { humanFrameTurn } from "../../reference-frames/humanFrameTurn";
import { prepareHumanFramePoint } from "../../reference-frames/prepareHumanFramePoint";
import { HUMAN_MOUNT_HANG } from "./HUMAN_MOUNT_HANG";
import type { IHumanMountPlacePlace } from "./IHumanMountPlacePlace";
import { hipFlexion } from "./hipFlexion";
import { hipRange } from "./hipRange";
import { humanMountSpan } from "./humanMountSpan";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * A foot's end on a high seat.
 * Parameter body: The body.
 * Parameter side: The foot.
 * Parameter hip: The seated hip joint, world metres.
 * Parameter yaw: The seated heading, degrees.
 * Parameter pitch: The seated pelvis's pitch, degrees, forward positive.
 * Parameter astride: Whether the seat is sat astride.
 * Parameter tread: The rest's tread the ball goes on, world metres, if the seat
 * names one for this side.
 * Parameter under: The floor's height, world metres.
 * Returns: The end.
 * When the rest the leg spans asks the hip to flex past
 * its range from the seated pelvis, with that range.
 */
export function HumanMountPlace(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
  hip: IAutoMovieVector3,
  yaw: number,
  pitch: number,
  astride: boolean,
  tread: IAutoMovieVector3 | undefined,
  under: number,
  filmTime: number,
): IAutoMovieResult<IHumanMountPlacePlace, IAutoMovieMotionError, null> {
  const m: IAutoMovieMotionHumanBody["measure"] = body.measure;
  const sign: number = side === "left" ? 1 : -1;
  const heading: number = yaw + sign * STAND_TOE_OUT;
  if (tread !== undefined) {
    const ankle: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      tread,
      AutoMovieEngineQuaternion.rotateVector(
        humanFrameTurn(heading),
        prepareHumanFootOffset(body, side, "ball")(),
      ),
    );
    const span: readonly [number, number] = humanMountSpan(body);
    const d: number = AutoMovieEngineVector3.length(
      AutoMovieEngineVector3.subtract(ankle, hip),
    );
    const bend: IAutoMovieVector3 = prepareHumanFramePoint({
      origin: hip,
      yaw,
    })({ x: sign * (astride ? 0.5 : 0.05), y: 0, z: 1 });
    if (d >= span[0] && d <= span[1]) {
      // The rest is the leg's only where the hip bends to it: the thigh's
      // flexion off the seated pelvis, read off the two-link knee the fit
      // places (`HumanMountPush.knee`), within the hip's range.
      const flexion: number = hipFlexion(body, hip, ankle, bend, yaw, pitch);
      const most: number = hipRange(body, side);
      if (flexion > most)
        return refuseHumanMotion({
          kind: "reach",
          axis: "footrests",
          value: flexion,
          feasible: {
            kind: "range",
            minimum: null,
            maximum: most,
            unit: "deg",
          },
          reason: `the ${side} foot's rest asks the hip ${flexion.toFixed(1)} degrees of flexion from the seated pelvis, past its ${most.toFixed(1)}`,
          fix: 'sit back against the seat\'s backrest (`back: "lean"`), which opens the hip, or use a seat whose rest the leg reaches',
        }, filmTime, tread);
      return {
        success: true,
        value: {
          foot: { ankle, bend, yaw: heading },
          rests: true,
          tread: true,
          height: tread.y,
        },
      };
    }
  }
  const thigh: readonly [number, number, number] =
    astride ? HUMAN_MOUNT_HANG.astride : HUMAN_MOUNT_HANG.ahead;
  const knee: IAutoMovieVector3 = prepareHumanFramePoint({ origin: hip, yaw })({
    x: sign * thigh[0] * m.thigh,
    y: thigh[1] * m.thigh,
    z: thigh[2] * m.thigh,
  });
  return {
    success: true,
    value: {
      foot: {
        ankle: {
          ...knee,
          y: Math.max(under + m.ankleHeight, knee.y - m.shank),
        },
        bend: knee,
        yaw: heading,
      },
      rests: knee.y - m.shank <= under + m.ankleHeight,
      tread: false,
      height: under,
    },
  };
}
