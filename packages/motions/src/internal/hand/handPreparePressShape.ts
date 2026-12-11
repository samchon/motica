import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanDigit,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanGrip,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPosture,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HumanHandShape } from "../hand-kinematics/presets/HumanHandShape";
import { prepareOffset as humanHandPrepareOffset } from "../hand-placement/human-hand/prepareOffset";
import type { IClearance } from "./IClearance";
import type { IPressFinger } from "./IPressFinger";
import type { IPressedShape } from "./IPressedShape";
import { PRESS_FINGERS } from "./PRESS_FINGERS";
import { PRESS_SHAPES } from "./PRESS_SHAPES";
import { digitJoints } from "./digitJoints";
import { surfaceOf } from "./surfaceOf";

/**
 * Prepares the hand's shape while one digit presses: that digit straight, as the flat
 * hand holds it, and every other digit in the first of relaxed, flat and
 * curled that clears the pressed plane by the hover height.
 */
export function handPreparePressShape(
  body: IAutoMovieMotionHumanBody,
  props: IAutoMovieMotionHumanHand.IPressShape,
): (
  press: IAutoMovieMotionHumanHand.IShapedPress,
) => IAutoMovieMotionHumanHand.IPressShaped {
  const hand: "leftHand" | "rightHand" =
    props.side === "left" ? "leftHand" : "rightHand";
  const flat: IAutoMovieMotionHumanPosture["joints"] = HumanHandShape(
    props.side,
    "flat",
  );
  const shapes: readonly IPressedShape[] = PRESS_SHAPES.map(
    (shape: IAutoMovieMotionHumanHand.Shape): IPressedShape => ({
      shape,
      joints: HumanHandShape(props.side, shape),
    }),
  );
  const fingers: readonly IPressFinger[] = PRESS_FINGERS.map(
    ({ digit, tip }: (typeof PRESS_FINGERS)[number]): IPressFinger => {
      const goal: AutoMovieHumanDigit = `${props.side}${digit}`;
      return {
        digit,
        goal,
        flat: digitJoints(goal, flat),
        shapes: shapes.map(({ shape, joints }: IPressedShape): Omit<IClearance, "height"> => ({
            joints: digitJoints(goal, joints),
            tip: humanHandPrepareOffset(body, props.side, tip, shape)().point,
          })),
      };
    },
  );
  return (
    press: IAutoMovieMotionHumanHand.IShapedPress,
  ): IAutoMovieMotionHumanHand.IPressShaped => {
    const up: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      AutoMovieEngineQuaternion.inverse(press.wrist.rotation),
      press.normal,
    );
    const clearance: number = AutoMovieEngineVector3.dot(
      AutoMovieEngineVector3.subtract(press.wrist.point, press.point),
      press.normal,
    );
    const pressing: IAutoMovieMotionHumanGrip.Digit = surfaceOf(
      press.digit,
    ).digit;
    const joints: IAutoMovieMotionHumanPosture["joints"] = {};
    const lifted: NonNullable<IAutoMovieMotionHumanPosture["digits"]> = {};
    for (const finger of fingers) {
      if (finger.digit === pressing) {
        Object.assign(joints, finger.flat);
        continue;
      }
      const heights: readonly IClearance[] = finger.shapes.map(
        (shaped: Omit<IClearance, "height">): IClearance => ({
          joints: shaped.joints,
          tip: shaped.tip,
          height: clearance + AutoMovieEngineVector3.dot(shaped.tip, up),
        }),
      );
      const clearest: IClearance =
        heights.find(
          (read: IClearance): boolean => read.height >= props.hover,
        ) ??
        heights.reduce(
          (best: IClearance, read: IClearance): IClearance =>
            read.height > best.height ? read : best,
        );
      Object.assign(joints, clearest.joints);
      if (clearest.height < props.hover)
        lifted[finger.goal] = {
          on: hand,
          surface: "tip",
          point: AutoMovieEngineVector3.addScaled(
            clearest.tip,
            up,
            props.hover - clearest.height,
          ),
        };
    }
    return { joints, lifted };
  };
}
