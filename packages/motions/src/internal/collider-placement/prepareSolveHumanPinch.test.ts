import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieHumanoidSurfaces,
  IAutoMovieJointPose,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanHand,
  IAutoMoviePhysicalShapeBox,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";
import { prepareHumanCollidersPlaced } from "./prepareHumanCollidersPlaced";
import { prepareSolveHumanPinch } from "./prepareSolveHumanPinch";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { assertDeepClose } from "../test/motions/assertDeepClose";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

/* Check opposition against the x faces and return the displayed pads. */
function onFaces(
  tag: string,
  body: IAutoMovieMotionHumanBody,
  bones: IAutoMovieResolvedBones,
  side: AutoMovieHumanSide,
  box: IAutoMoviePhysicalShapeBox,
  shape: IAutoMovieRigidTransform,
): readonly [IPad, IPad] {
  const x: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    shape.rotation,
    { x: 1, y: 0, z: 0 },
  );
  const thumb: IPad = padOf(body, bones, side, "thumb");
  const index: IPad = padOf(body, bones, side, "index");
  for (const [digit, pad, sign] of [
    ["thumb", thumb, 1],
    ["index", index, -1],
  ] as const) {
    const outward: IAutoMovieVector3 = AutoMovieEngineVector3.scale(x, sign);
    const height: number =
      AutoMovieEngineVector3.dot(
        AutoMovieEngineVector3.subtract(pad.point, shape.position),
        outward,
      ) - box.halfExtents.x;
    const limit: number = Math.cos(Math.asin(CONTACT / pad.radius));
    assert.ok(nclose(height, 0, CONTACT), `${tag}: the ${digit} pad lies on its face (${(height * 1000).toFixed(3)} mm)`);
    assert.ok(-AutoMovieEngineVector3.dot(pad.normal, outward) >= limit, `${tag}: the ${digit} pad faces against its face`);
  }
  return [thumb, index];
}

interface IPad {
  point: IAutoMovieVector3;
  normal: IAutoMovieVector3;
  radius: number;
}

function padOf(
  body: IAutoMovieMotionHumanBody,
  bones: IAutoMovieResolvedBones,
  side: AutoMovieHumanSide,
  digit: "thumb" | "index",
): IPad {
  const region: IAutoMovieHumanoidSurfaces.IFrame =
    body.surfaces.regions[
      `${digit}Pad${side === "left" ? "Left" : "Right"}`
    ];
  const placed: IAutoMovieHumanoidSurfaces.IPlaceResult =
    AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePlace(
      region,
    )(bones[AutoMovieEngineBoneIndex[region.bone]]!);
  const capsule = body.profile.segments
    .find((segment) => segment.bone === region.bone)
    ?.shapes.find((shape) => shape.kind === "capsule");
  if (capsule === undefined)
    throw new Error(`The fixture has no pad capsule on ${region.bone}`);
  return {
    point: placed.point,
    normal: AutoMovieEngineVector3.normalize(placed.normal),
    radius: capsule.radius,
  };
}

function posedBones(
  body: IAutoMovieMotionHumanBody,
  pinched: IAutoMovieMotionHumanHand.IPinched,
): IAutoMovieResolvedBones {
  return body.poseResolution.resolveMap({
    skeleton: body.skeleton.id,
    root: null,
    joints: (Object.keys(pinched.joints) as AutoMovieHumanoidBone[]).map(
      (bone: AutoMovieHumanoidBone): IAutoMovieJointPose => {
        const [flexion, abduction, twist] = pinched.joints[bone]!;
        return { bone, flexion, abduction, twist };
      },
    ),
  });
}

/* The box's own world frame: the wrist, the item, then the box's placement. */
function boxFrame(
  side: AutoMovieHumanSide,
  bones: IAutoMovieResolvedBones,
  pinched: IAutoMovieMotionHumanHand.IPinched,
  box: IAutoMoviePhysicalShapeBox,
): IAutoMovieRigidTransform {
  const wrist: IAutoMovieResolvedBone =
    bones[AutoMovieEngineBoneIndex[`${side}Hand`]]!;
  const item: IAutoMovieRigidTransform = compose(
    { position: wrist.worldPosition, rotation: wrist.worldRotation },
    pinched.item!,
  );
  return compose(item, box.transform);
}

function compose(
  parent: IAutoMovieRigidTransform,
  local: IAutoMovieRigidTransform,
): IAutoMovieRigidTransform {
  return {
    position: AutoMovieEngineVector3.add(
      parent.position,
      AutoMovieEngineQuaternion.rotateVector(parent.rotation, local.position),
    ),
    rotation: AutoMovieEngineQuaternion.multiply(
      parent.rotation,
      local.rotation,
    ),
  };
}

function handBones(side: AutoMovieHumanSide): readonly AutoMovieHumanoidBone[] {
  return [
    `${side}Hand`,
    ...(["Thumb", "Index", "Middle", "Ring", "Little"] as const).flatMap(
      (digit): AutoMovieHumanoidBone[] =>
        AutoMovieEngineKinematics.humanoidDigitBones(`${side}${digit}`),
    ),
  ];
}

function mirror(v: IAutoMovieVector3): IAutoMovieVector3 {
  return { x: -v.x, y: v.y, z: v.z };
}

/* The refusal's structured feedback to the author. */
function refusal(
  result: ReturnType<ReturnType<typeof prepareSolveHumanPinch>>,
): Pick<
  IAutoMovieMotionError,
  "kind" | "axis" | "value" | "feasible" | "reason" | "fix"
> {
  const { kind, axis, value, feasible, reason, fix } = readMotionFinding(result);
  return { kind, axis, value, feasible, reason, fix };
}

function cube(width: number): IAutoMoviePhysicalShapeBox {
  return {
    id: "item",
    kind: "box",
    material: "wood",
    halfExtents: { x: width / 2, y: 0.008, z: 0.008 },
    transform: {
      position: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    },
  };
}

/* The contact tolerance, metres. */
const CONTACT: number = 0.001;

/* Rounding of the closed-form clearance, metres. */
const EPSILON: number = 1e-9;

/**
 * The prepared pinch solver opposes the thumb and index pads, places a box
 * between them and clears the hand from the box's support.
 *
 * Scenarios:
 *
 * 1. Over two bodies, both hands and four widths (2, 8, 16 and 24 mm), pinch a
 *    box in the air: each pad lies on its x face within the contact tolerance,
 *    faces against that face within the tilt at which the face still touches
 *    the pad itself, and the two hands' results mirror each other.
 * 2. The same call twice gives the same result.
 * 3. Pinch a 16 mm cube resting on its −y face: every hand collider lies the
 *    contact tolerance above that face, the pads stay on the x faces, and the
 *    box is lowered within the pinch by no more than the faces allow.
 * 4. Two faces 3 mm apart give the pads' midpoint and axis and no box.
 * 5. A 70 mm width refuses on `item`; a support face along x refuses on
 *    `support`. Both report the rejected value and a repair.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the pinch's contacts, its mirror and determinism relations and its refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the prepared solver on stored bodies and resolves its joint angles, pad regions and placed hand colliders. A public reader for the box, width-only and support contracts depends on the motions package exposing the solver result.
 * @evidence contracts/development/testing.md#independent-expectations Two pads on parallel faces lie on them and face against their normals; a pad tilted by an angle from its face meets it at the distal radius times the angle's sine from the pad, so the pad itself touches only within the arcsine of the 1 mm contact tolerance over that radius; the mirror of a left pinch is the right one (x negated in the hand's rest frame); a hand above a plane by the tolerance has its lowest collider point that far along the plane's normal.
 */
describe("prepareSolveHumanPinch", () => {
  test("opposes the pads on the box faces, clears the support and refuses an unpinchable box", async () => {
    for (const name of ["m-average", "f-small"] as const) {
      const body: IAutoMovieMotionHumanBody = await humanFixtureBody(name);
      const pinches = {
        left: prepareSolveHumanPinch(body, "left"),
        right: prepareSolveHumanPinch(body, "right"),
      };
      for (const width of [0.002, 0.008, 0.016, 0.024]) {
        const box: IAutoMoviePhysicalShapeBox = cube(width);
        const centers: IAutoMovieVector3[] = [];
        for (const side of ["left", "right"] as const) {
          const pinched: IAutoMovieMotionHumanHand.IPinched = requireMotionValue(pinches[side]({
            type: "box",
            box,
          }));
          const bones: IAutoMovieResolvedBones = posedBones(body, pinched);
          const shape: IAutoMovieRigidTransform = boxFrame(
            side,
            bones,
            pinched,
            box,
          );
          onFaces(
            `${name} ${side} ${width * 1000} mm`,
            body,
            bones,
            side,
            box,
            shape,
          );
          centers.push(shape.position);
        }
        // The rest body is symmetric about x = 0, so the right box's world
        // centre is the left one's mirror.
        assert.ok(vclose(centers[1]!, mirror(centers[0]!), CONTACT), `${name} ${width * 1000} mm: the right pinch mirrors the left`);
      }
      const first: IAutoMovieMotionHumanHand.IPinched = requireMotionValue(pinches.right({
        type: "box",
        box: cube(0.016),
      }));
      const again: IAutoMovieMotionHumanHand.IPinched = requireMotionValue(pinches.right({
        type: "box",
        box: cube(0.016),
      }));
      assert.ok(JSON.stringify(first) === JSON.stringify(again), `${name}: the pinch is deterministic`);

      // Two faces 3 mm apart: the pads' midpoint and line, and no box.
      for (const side of ["left", "right"] as const) {
        const tab: IAutoMovieMotionHumanHand.IPinched = requireMotionValue(pinches[side]({
          type: "width",
          width: 0.003,
        }));
        const bones: IAutoMovieResolvedBones = posedBones(body, tab);
        const wrist: IAutoMovieResolvedBone =
          bones[AutoMovieEngineBoneIndex[`${side}Hand`]]!;
        const thumb: IPad = padOf(body, bones, side, "thumb");
        const index: IPad = padOf(body, bones, side, "index");
        const between: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
          thumb.point,
          index.point,
        );
        assert.ok(tab.item === undefined &&
            nclose(AutoMovieEngineVector3.length(between), 0.003, CONTACT) &&
            vclose(
              AutoMovieEngineQuaternion.rotateVector(
                wrist.worldRotation,
                tab.axis,
              ),
              AutoMovieEngineVector3.normalize(between),
              0.02,
            ) &&
            vclose(
              AutoMovieEngineVector3.add(
                wrist.worldPosition,
                AutoMovieEngineQuaternion.rotateVector(
                  wrist.worldRotation,
                  tab.contact,
                ),
              ),
              AutoMovieEngineVector3.prepareLerp(thumb.point, index.point)(0.5),
              CONTACT,
            ), `${name} ${side} on a 3 mm tab: the pads 3 mm apart along the axis, no box`);
      }

      // A cube resting on its −y face.
      const resting: IAutoMovieMotionHumanHand.IPlane = {
        point: { x: 0, y: -0.008, z: 0 },
        normal: { x: 0, y: 1, z: 0 },
      };
      for (const side of ["left", "right"] as const) {
        const box: IAutoMoviePhysicalShapeBox = cube(0.016);
        const pinched: IAutoMovieMotionHumanHand.IPinched = requireMotionValue(pinches[side]({
          type: "box",
          box,
          support: resting,
        }));
        const tag: string = `${name} ${side} on a support`;
        const bones: IAutoMovieResolvedBones = posedBones(body, pinched);
        const shape: IAutoMovieRigidTransform = boxFrame(
          side,
          bones,
          pinched,
          box,
        );
        const [thumb, index] = onFaces(tag, body, bones, side, box, shape);
        const middle: IAutoMovieVector3 = AutoMovieEngineVector3.prepareLerp(
          thumb.point,
          index.point,
        )(0.5);
        const up: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
          shape.rotation,
          resting.normal,
        );
        const lowered: number = AutoMovieEngineVector3.dot(
          AutoMovieEngineVector3.subtract(middle, shape.position),
          up,
        );
        assert.ok(lowered >= -CONTACT && lowered <= box.halfExtents.y + CONTACT, `${tag}: the box lowers within the pinched faces`);
        const plane: number = AutoMovieEngineVector3.dot(
          AutoMovieEngineVector3.add(
            shape.position,
            AutoMovieEngineQuaternion.rotateVector(shape.rotation, resting.point),
          ),
          up,
        );
        let lowest: number = Infinity;
        for (const placed of prepareHumanCollidersPlaced(
          body,
          handBones(side),
        )(bones))
          for (const solid of placed.shapes)
            lowest = Math.min(
              lowest,
              AutoMovieEnginePhysics.preparePhysicalShapeSpan(solid)(
                placed.pose,
                up,
              )[0],
            );
        assert.ok(lowest - plane >= CONTACT - EPSILON, `${tag}: every hand collider clears the support by the tolerance (${((lowest - plane) * 1000).toFixed(3)} mm)`);
      }

      assertDeepClose(refusal(pinches.right({ type: "box", box: cube(0.07) })), {
          kind: "affordance",
          axis: "item",
          value: 0.07,
          feasible: null,
          reason:
            "the right thumb and index pads cannot face each other 70.0 mm apart within their joints' ranges",
          fix: "pinch a narrower pair of faces, or take the item in a grip of the palm",
        }, `${name}: a 70 mm width refuses on the item`);
      assert.deepStrictEqual(refusal(
          pinches.right({
              type: "box",
              box: cube(0.016),
              support: {
                point: { x: -0.008, y: 0, z: 0 },
                normal: { x: 1, y: 0, z: 0 },
              },
            }),
        ), {
          kind: "parameter",
          axis: "support",
          value: 1,
          feasible: null,
          reason:
            "the face the box rests on is not square to the two x faces the pads pinch",
          fix: "rest the box on a face square to the pinched x faces",
        }, `${name}: a support on a pinched face refuses on the support`);
    }
  });
});
