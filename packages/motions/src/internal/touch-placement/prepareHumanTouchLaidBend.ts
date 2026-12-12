import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanTarget,
  IAutoMovieMotionHumanTouch,
  IAutoMovieMotionHumanTouchEffector,
  IAutoMovieMotionHumanTouchForm,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBend } from "../../authoring/AutoMovieMotionHumanBend";
import { prepareHumanTouchEffectorGoal } from "./prepareHumanTouchEffectorGoal";
import { prepareHumanTouchFormTangent } from "./prepareHumanTouchFormTangent";
import { prepareHumanTouchLaidLie } from "./prepareHumanTouchLaidLie";

/*
 * An effector laid on a region at rest, before any stroke moves it: the arm
 * goal that lays it, what its two directions lie on by the touch's lay, the
 * elbow's hint for that goal, the arm solved there as the reference every
 * second of a stroke is held to, and the elbow settled with a hand that meets
 * its place end on. The touch stroke (`AutoMovieMotionHumanTouch`) and every
 * law that plans one read these once, on the entry posture.
 */

/**
 * The elbow hint of a touch, solved once on the entry posture for the
 * effector laid on the region there.
 * Parameter body: The body.
 * Parameter side: The hand.
 * Parameter effector: The effector.
 * Parameter tangent: Which tangent.
 * Parameter along: What the effector's along axis lies on; the tangent when
 * absent.
 * Parameter elbow: Where the elbow lies: the place of least strain, or `level`
 * with the shoulder; least strain when absent.
 * Returns: The solve of the hint, world, from the entry posture, the region at
 * the entry, what the effector faces, when the lay needs it, and, with
 * `upright`, how far the vessel leans toward the region, degrees (`lie`;
 * upright when absent).
 */
export function prepareHumanTouchLaidBend(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
  effector: IAutoMovieMotionHumanTouchEffector.IEffector,
  tangent: IAutoMovieMotionHumanTouchForm.Tangent,
  along: IAutoMovieMotionHumanTouch.ITouch["lay"] = "tangent",
  elbow: "natural" | "level" = "natural",
): (
  posture: IAutoMovieMotionHumanPosture,
  place: Pick<IAutoMovieMotionHumanTarget.IPlace, "point" | "normal">,
  facing?: IAutoMovieVector3,
  lean?: number,
) => IAutoMovieVector3 {
  const travelOf: ReturnType<typeof prepareHumanTouchFormTangent> =
    prepareHumanTouchFormTangent(tangent, side);
  const goal: ReturnType<typeof prepareHumanTouchEffectorGoal> =
    prepareHumanTouchEffectorGoal(body, side, effector, along === "reach");
  const lie: ReturnType<typeof prepareHumanTouchLaidLie> =
    prepareHumanTouchLaidLie(body, side, along, elbow);
  const bend: AutoMovieMotionHumanBend.PresetReader = (
    elbow === "level"
      ? AutoMovieMotionHumanBend.prepareLevel
      : AutoMovieMotionHumanBend.prepareSolve
  )({ body, side, fallback: "hang" });
  const hang: ReturnType<typeof AutoMovieMotionHumanBend.prepareHang> =
    AutoMovieMotionHumanBend.prepareHang(body, side);
  return (
    posture: IAutoMovieMotionHumanPosture,
    place: Pick<IAutoMovieMotionHumanTarget.IPlace, "point" | "normal">,
    facing?: IAutoMovieVector3,
    lean?: number,
  ): IAutoMovieVector3 => {
    const normal: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
      place.normal,
    );
    const [faced, lying]: [IAutoMovieVector3, IAutoMovieVector3] = lie(
      posture,
      place.point,
      normal,
      travelOf(normal, posture.yaw),
      facing,
      undefined,
      lean,
    );
    const g: IAutoMovieHumanLimbGoal = goal(
      place.point,
      faced,
      lying,
      hang(posture),
    );
    return bend({ posture, point: g.point, rotation: g.rotation! }).value;
  };
}
