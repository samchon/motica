import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineMath,
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineRomTolerance,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanHandPinchBox,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { preparePoseHumanJoints } from "../body-kinematics/preparePoseHumanJoints";
import { prepareSolveHumanPinchSeed } from "../body-kinematics/prepareSolveHumanPinchSeed";
import { HUMAN_PINCH_CONTACT } from "../hand-kinematics/HUMAN_PINCH_CONTACT";
import type { IHumanPinchSeed } from "../hand-kinematics/IHumanPinchSeed";
import { prepareAlignHumanHandSurface } from "../hand-kinematics/prepareAlignHumanHandSurface";
import { prepareHumanGripBones } from "../pickup/prepareHumanGripBones";
import { LEFT } from "../reference-frames/LEFT";
import { UP } from "../reference-frames/UP";
import { HUMAN_PINCH_DIGITS } from "./HUMAN_PINCH_DIGITS";
import { HUMAN_PINCH_PARALLEL } from "./HUMAN_PINCH_PARALLEL";
import { HUMAN_PINCH_SCAN } from "./HUMAN_PINCH_SCAN";
import type { HumanPinchShapeSpan } from "./HumanPinchShapeSpan";
import { humanPinchExtent } from "./humanPinchExtent";
import { prepareHumanCollidersPlaced } from "./prepareHumanCollidersPlaced";
import { prepareHumanPinchLowest } from "./prepareHumanPinchLowest";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The precision pinch: the thumb and index pads opposed along one axis, an
 * item's width apart (pad-to-pad opposition, Napier 1956, J. Bone Joint Surg.
 * 38-B:902; Cutkosky 1989, IEEE Trans. Robot. Autom. 5:269, where the two pads
 * press on parallel faces along their common normal), solved on the neutral
 * wrist so every user turns the result onto its own item.
 *
 * `solveHumanPinchSeed` solves the digits; this places a box on the seed: its pinched x faces on the two planes
 * square to the axis through the pads, centred on the pads, turned about the
 * axis so its support face looks away from the hand's bulk, and, on a
 * support, lowered within the pinch by the least that lifts every hand
 * collider `HUMAN_PINCH_CONTACT` above the face the box rests on (closed form from the
 * hand's lowest collider point along that face's normal).
 *
 * A pinch of two faces a width apart, or of a box by its x faces.
 * @param body The body.
 * @param side The hand.
 * @returns The reader of the digit angles, the pads' midpoint and axis, and a
 * box's frame, all relative to the wrist, from what is pinched. Reports
 * `affordance` on `item` where the pads cannot oppose at the
 * width; `parameter` (axis `support`) for a support face not square to the
 * pinched faces; `affordance` (axis `support`) where the hand cannot clear
 * the support with the pads still on the faces.
 */
export function prepareSolveHumanPinch(
  body: IAutoMovieMotionHumanBody,
  side: IAutoMovieMotionHumanHand.IPinch["side"],
): (
  item: IAutoMovieMotionHumanHand.IPinch["item"],
  filmTime?: number,
) => IAutoMovieResult<IAutoMovieMotionHumanHand.IPinched, IAutoMovieMotionError, null> {
  const seed = prepareSolveHumanPinchSeed(body, side);
  const posed = preparePoseBones(body);
  const joined = preparePoseHumanJoints(body);
  const wristIndex: number = AutoMovieEngineBoneIndex[`${side}Hand`];
  const bonesOf: ReturnType<typeof prepareHumanGripBones> =
    prepareHumanGripBones(side);
  const colliders = prepareHumanCollidersPlaced(
    body,
    [`${side}Hand`, ...HUMAN_PINCH_DIGITS.flatMap(bonesOf)],
    (segment): HumanPinchShapeSpan[] =>
      segment.shapes.map(AutoMovieEnginePhysics.preparePhysicalShapeSpan),
  );
  return (
    item: IAutoMovieMotionHumanHand.IPinch["item"],
    filmTime?: number,
  ): IAutoMovieResult<IAutoMovieMotionHumanHand.IPinched, IAutoMovieMotionError, null> => {
    const width: number =
    item.type === "box" ? 2 * item.box.halfExtents.x : item.width;
    const solved: IHumanPinchSeed = seed(width);
    if (!solved.met)
    return refuseHumanMotion({
      kind: "affordance",
      axis: "item",
      value: width,
      reason: `the ${side} thumb and index pads cannot face each other ${(width * 1000).toFixed(1)} mm apart within their joints' ranges`,
      fix: "pinch a narrower pair of faces, or take the item in a grip of the palm",
    }, filmTime);
    if (item.type === "width")
    return {
      success: true,
      value: { joints: solved.joints, contact: solved.contact, axis: solved.axis },
    };
    const box: IAutoMovieMotionHumanHandPinchBox = item;

  // On the neutral wrist, so the result is wrist-relative.
    const bones: IAutoMovieResolvedBones = posed(joined(solved.joints));
    const wrist: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.bone(
      bones[wristIndex]!,
    );
    const axis: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      wrist.rotation,
      solved.axis,
    );
    const middle: IAutoMovieVector3 =
    AutoMovieEngineRigidTransform.prepareCompose(wrist)({
      position: solved.contact,
      rotation: AutoMovieEngineQuaternion.identity(),
    }).position;

    const up: IAutoMovieVector3 = box.support?.normal ?? UP;
    if (Math.abs(AutoMovieEngineVector3.dot(up, LEFT)) > HUMAN_PINCH_PARALLEL)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "support",
      value: AutoMovieEngineVector3.dot(up, LEFT),
      reason: "the face the box rests on is not square to the two x faces the pads pinch",
      fix: "rest the box on a face square to the pinched x faces",
    }, filmTime);

  // The box's face away from the hand's bulk: the direction square to the
  // axis along which the whole hand stands farthest above the pads' line,
  // its lowest collider point read by each placed shape's span. Scanned
  // every `SCAN` degrees about the axis, then located by Brent's method
  // (`bracketedMinimum`) to the engine's angular resolution. The support's
  // outward normal (the box's +Y in the air) is turned onto it, so the hand
  // stays on the free side of what the box rests on.
    const lowest = prepareHumanPinchLowest(colliders(bones), middle);
    const toward: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      wrist.position,
      middle,
    );
    const u: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
      AutoMovieEngineVector3.addScaled(
        toward,
        axis,
        -AutoMovieEngineVector3.dot(toward, axis),
      ),
    );
    const v: IAutoMovieVector3 = AutoMovieEngineVector3.cross(axis, u);
    function direction(degrees: number): IAutoMovieVector3 {
      const radians: number = (degrees * Math.PI) / 180;
      return AutoMovieEngineVector3.add(
        AutoMovieEngineVector3.scale(u, Math.cos(radians)),
        AutoMovieEngineVector3.scale(v, Math.sin(radians)),
      );
    }
    let best: number = 0;
    for (let degrees: number = HUMAN_PINCH_SCAN; degrees < 360; degrees += HUMAN_PINCH_SCAN)
    if (lowest(direction(degrees)) > lowest(direction(best))) best = degrees;
    const turn: number = AutoMovieEngineMath.bracketedMinimum(
      (degrees: number): number => -lowest(direction(degrees)),
      best - HUMAN_PINCH_SCAN,
      best + HUMAN_PINCH_SCAN,
      AutoMovieEngineRomTolerance,
    ).at;
    const across: IAutoMovieVector3 = direction(turn);
    const rotation: IAutoMovieQuaternion = prepareAlignHumanHandSurface({
    normal: LEFT,
    forward: up,
  })({ normal: axis, forward: across });

  // The least lowering of the box within the pinch that lifts every hand
  // collider `HUMAN_PINCH_CONTACT` above the face it rests on: the plane moves with the
  // box, so the gap grows one for one.
    let lowered: number = 0;
    if (box.support !== undefined) {
      const plane: number = AutoMovieEngineVector3.dot(
        AutoMovieEngineQuaternion.rotateVector(rotation, box.support.point),
        across,
      );
      lowered = Math.max(0, HUMAN_PINCH_CONTACT - (lowest(across) - plane));
      const room: number = humanPinchExtent(box.box, up);
      if (lowered > room)
      return refuseHumanMotion({
        kind: "affordance",
        axis: "support",
        value: lowered,
        feasible: { kind: "range", minimum: 0, maximum: room, unit: "m" },
        reason: `the ${side} hand clears the face the box rests on only with the pads ${(lowered * 1000).toFixed(1)} mm up a face ${(room * 1000).toFixed(1)} mm high`,
        fix: "pinch a taller item, or lift the item by another grip first",
      }, filmTime);
    }
    const shape: IAutoMovieRigidTransform = {
      position: AutoMovieEngineVector3.addScaled(middle, across, -lowered),
      rotation,
    };
    const posedBox: IAutoMovieRigidTransform =
    AutoMovieEngineRigidTransform.prepareParent(box.box.transform)(shape);
    const value: IAutoMovieMotionHumanHand.IPinched = {
      joints: solved.joints,
      contact: solved.contact,
      axis: solved.axis,
      item: AutoMovieEngineRigidTransform.prepareRelative(wrist)(posedBox),
    };
    return { success: true, value };
  };
}
