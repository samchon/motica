import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose, qclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineKinematics,
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionFrameTarget as IFrame,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanFrame,
  IAutoMovieMotionHumanHandExplicitDirection,
  IAutoMovieMotionHumanPosture,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanFrame,
  AutoMovieMotionHumanFrame as Frame,
  AutoMovieMotionHumanHand,
  AutoMovieMotionHumanHandFrame,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanPose,
} from "../index";
import {
  prepareHumanPart,
} from "../internal/action-preparation/prepareHumanPart";
import {
  prepareStandPosture,
} from "../internal/locomotion/prepareStandPosture";
import { ZERO } from "../internal/reference-frames/ZERO";
import { humanFixture } from "../internal/test/human/fixtures/humanFixture";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";

/**
 * The frame owner reads the body-relative hand places from the body's own
 * measures: `behindHead`, `chinOnFists` and `aboveKnee`.
 *
 * Scenarios, on each stored person standing:
 *
 * 1. `behindHead`: a flat hand laid on each palm's place (fingers along its +Z,
 *    palm against its +Y) reaches the midline through the `headBack` region
 *    within 1 mm and no farther, measured from the posed colliders, so the
 *    two hands' fingertips meet there; each place lies
 *    behind the head link on its own side, +Y pointing back (against the body's
 *    heading) and +Z toward the midline and up the head (its link's +Y).
 * 2. `chinOnFists`: the right fist's place is the `chin` region's point with its
 *    normal; the left's lies one hand breadth straight below it, +Y down.
 * 3. `aboveKnee`: the place lies half the body's hand length above the knee along
 *    the thigh, on its front (+Y ahead), +Z running toward the knee; with
 *    `normal` `up` it is the same point with +Y world up.
 * 4. The places ride the body: with the posture so far crouched (hips and knees
 *    flexed), `aboveKnee` follows the bent thigh, still half a hand length
 *    above its knee.
 * 5. A place with no side is refused on `target.side`, and a leg taking a hand's
 *    place on `target.limb`.
 * 6. Reading the places again, in reverse order, gives the same frames.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name each place's frame, its riding of the body and the refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Reads the public frame owner on place targets and compares them with the body's own bones, regions and measures.
 * @evidence contracts/development/testing.md#independent-expectations Each expected value is built from the link and region frames and the measure fields, not from the owner's construction.
 */
describe("frame place body", () => {
  /** Measure the farthest flat-hand collider from the palm along the laid direction. */
  function flatHandReach(
    context: IAutoMovieMotionHumanActionContext,
    side: AutoMovieHumanSide,
    direction: IAutoMovieVector3,
    fingers: IAutoMovieVector3,
    palm: IAutoMovieVector3,
  ): number {
    const { body, entry } = context;
    const phases: NonNullable<ReturnType<typeof AutoMovieMotionHumanPhases.of<never>>["value"]> = requireMotionValue(AutoMovieMotionHumanPhases.of(context, { approach: 1 }));
    const flat: ReturnType<typeof AutoMovieMotionHumanHand.shape> = AutoMovieMotionHumanHand.shape(context, {
      phases,
      side,
      shape: "flat",
      start: "start",
    });
    const flattened = AutoMovieMotionHumanEvaluator.prepareRead(body, {
      ...requireMotionValue(flat),
      end: phases.end,
      interrupts: {},
    })(phases.time("contact"), [], undefined, entry.posture);
    const pose: IAutoMoviePose = AutoMovieMotionHumanPose.prepareResolve(context)(
      {
        ...entry.posture,
        joints: flattened.joints,
      },
    );
    const bones = body.poseResolution.resolveMap(pose);
    const wrist = bones[AutoMovieEngineBoneIndex[`${side}Hand`]]!;
    const point = AutoMovieMotionHumanHandFrame.prepareOf(body, side, "palm", "flat")(
      bones,
    ).point;
    const explicit = (axis: IAutoMovieVector3): IAutoMovieMotionHumanHandExplicitDirection => ({
      type: "explicit",
      explicit: {
        out: side === "left" ? axis.x : -axis.x,
        up: axis.y,
        forward: axis.z,
      },
      source: "provisional: flat hand on the behind-head place",
    });
    const laid: IAutoMovieQuaternion = requireMotionValue(AutoMovieMotionHumanHand.facing({
      side,
      facing: { fingers: explicit(fingers), palm: explicit(palm) },
    }));
    const posedDirection: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      wrist.worldRotation,
      AutoMovieEngineQuaternion.rotateVector(
        AutoMovieEngineQuaternion.inverse(laid),
        direction,
      ),
    );
    const hand = new Set<AutoMovieHumanoidBone>([`${side}Hand`]);
    for (const digit of ["Thumb", "Index", "Middle", "Ring", "Little"] as const)
      for (const bone of AutoMovieEngineKinematics.humanoidDigitBones(`${side}${digit}`))
        hand.add(bone);
    let farthest: number = -Infinity;
    for (const segment of body.colliders.segments) {
      const bone = segment.bone as AutoMovieHumanoidBone;
      if (!hand.has(bone)) continue;
      const { worldPosition, worldRotation } = bones[AutoMovieEngineBoneIndex[bone]]!;
      const frame = AutoMovieEngineRigidTransform.prepareCompose({
        position: worldPosition,
        rotation: worldRotation,
      })({ position: segment.offset, rotation: segment.rotation });
      for (const shape of segment.shapes)
        farthest = Math.max(farthest, AutoMovieEnginePhysics.preparePhysicalShapeSpan(shape)(frame, posedDirection)[1]);
    }
    return farthest - AutoMovieEngineVector3.dot(point, posedDirection);
  }

  test("The frame owner reads the body-relative hand places from the body's own measures: `behindHead`, `chinOnFists` and `aboveKnee`", async () => {
    for (const name of humanFixture.NAMES) {
      const body = await humanFixtureBody(name);
      const rest: IAutoMovieMotionHumanPosture = prepareStandPosture(body)(
        ZERO,
        0,
      );
      const entry: IAutoMovieMotionHumanActionContext<object> =
        motionActionContext(body, {}, { subject: "a", posture: rest });
      const crouched: IAutoMovieMotionHumanPosture = {
        ...rest,
        limbs: {},
        joints: {
          ...rest.joints,
          leftUpperLeg: [70, 0, 0],
          rightUpperLeg: [70, 0, 0],
          leftLowerLeg: [100, 0, 0],
          rightLowerLeg: [100, 0, 0],
        },
      };
      const context: IAutoMovieMotionHumanActionContext<object> = {
        ...entry,
        carrier: {
          name: "stand",
          posture: (t) => (t < 0.5 ? rest : crouched),
          frame: () => ({
            transform: {
              position: rest.root,
              rotation: AutoMovieEngineQuaternion.identity(),
            },
            velocity: ZERO,
            acceleration: ZERO,
            angularVelocity: ZERO,
          }),
        },
        beneath: [
          prepareHumanPart({
            tracks: [
              {
                type: "posture",
                name: "crouch",
                slot: 0,
                over: false,
                channels: ["leftLeg", "rightLeg"],
                driven: ["leftLeg", "rightLeg"],
                start: 0.5,
                end: 2,
                read: () => crouched,
              },
            ],
          }),
        ],
      };
      const m = body.measure;
      const read = (
        target: IFrame,
        time: number = 0,
      ): IAutoMovieRigidTransform =>
        requireMotionValue(Frame.prepareAt(context, { target })(time));
      const axis = (
        frame: IAutoMovieRigidTransform,
        v: IAutoMovieVector3,
      ): IAutoMovieVector3 =>
        AutoMovieEngineQuaternion.rotateVector(frame.rotation, v);
      const X: IAutoMovieVector3 = { x: 1, y: 0, z: 0 };
      const Y: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
      const Z: IAutoMovieVector3 = { x: 0, y: 0, z: 1 };
      const heading: IAutoMovieVector3 = Z;

      // 1. Behind the head.
      const head: IAutoMovieRigidTransform = read({ type: "link", link: "head" });
      const leftHead: IAutoMovieRigidTransform = read({
        type: "place",
        name: "behindHead",
        side: "left",
      });
      const rightHead: IAutoMovieRigidTransform = read({
        type: "place",
        name: "behindHead",
        side: "right",
      });
      const midline: IAutoMovieRigidTransform = read({
        type: "site",
        site: "headBack",
      });
      // How far a flat hand laid on a place reaches past the midline, metres.
      const past = (
        side: AutoMovieHumanSide,
        frame: IAutoMovieRigidTransform,
      ): number => {
        const inward: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
          axis(head, X),
          side === "left" ? -1 : 1,
        );
        return (
          flatHandReach(
            entry,
            side,
            inward,
            axis(frame, Z),
            AutoMovieEngineVector3.scale(axis(frame, Y), -1),
          ) -
          AutoMovieEngineVector3.dot(
            AutoMovieEngineVector3.subtract(frame.position, midline.position),
            AutoMovieEngineVector3.scale(inward, -1),
          )
        );
      };
      const overs: number[] = [past("left", leftHead), past("right", rightHead)];
      assert.ok(overs.every((over: number): boolean => over <= 0.001 && over > -0.001) &&
          [leftHead, rightHead].every(
            (frame: IAutoMovieRigidTransform): boolean =>
              frame.position.z < head.position.z &&
              AutoMovieEngineVector3.dot(axis(frame, Y), heading) < 0 &&
              AutoMovieEngineVector3.dot(axis(frame, Z), axis(head, Y)) > 0,
          ) &&
          AutoMovieEngineVector3.dot(axis(leftHead, Z), axis(head, X)) < 0 &&
          AutoMovieEngineVector3.dot(axis(rightHead, Z), axis(head, X)) > 0 &&
          AutoMovieEngineVector3.dot(
            AutoMovieEngineVector3.subtract(
              leftHead.position,
              rightHead.position,
            ),
            axis(head, X),
          ) > 0, `${name}: each hand behind the head reaches the midline and no farther (${overs.map((over: number): string => (over * 1000).toFixed(2)).join(", ")} mm past it)`);
      // 2. Chin on fists.
      const chin: IAutoMovieRigidTransform = read({ type: "site", site: "chin" });
      const upper: IAutoMovieRigidTransform = read({
        type: "place",
        name: "chinOnFists",
        side: "right",
      });
      const lower: IAutoMovieRigidTransform = read({
        type: "place",
        name: "chinOnFists",
        side: "left",
      });
      assert.ok(vclose(upper.position, chin.position, 1e-12) &&
          vclose(axis(upper, Y), axis(chin, Y), 1e-9) &&
          vclose(
            AutoMovieEngineVector3.subtract(upper.position, lower.position),
            { x: 0, y: m.handBreadth, z: 0 },
            1e-12,
          ) &&
          vclose(axis(lower, Y), { x: 0, y: -1, z: 0 }, 1e-9), `${name}: the fists stack one hand breadth apart under the chin`);

      // 3. and 4. Above the knee, standing and crouched.
      const braced = (
        time: number,
        side: AutoMovieHumanSide,
      ): boolean => {
        const thigh: IAutoMovieRigidTransform = read(
          { type: "link", link: `${side}UpperLeg` },
          time,
        );
        const knee: IAutoMovieVector3 = read(
          { type: "link", link: `${side}LowerLeg` },
          time,
        ).position;
        const toward: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
          AutoMovieEngineVector3.subtract(knee, thigh.position),
        );
        const skin: IAutoMovieRigidTransform = read(
          { type: "place", name: "aboveKnee", side },
          time,
        );
        const pressed: IAutoMovieRigidTransform = read(
          { type: "place", name: "aboveKnee", side, normal: "up" },
          time,
        );
        const facing: IAutoMovieVector3 = axis(thigh, Z);
        // The ray onto the skin runs along the thigh link's own front axis, so
        // the station holds to the link's tilt off the hip-knee line: 2 mm.
        return (
          nclose(
            AutoMovieEngineVector3.dot(
              AutoMovieEngineVector3.subtract(knee, skin.position),
              toward,
            ),
            m.hand / 2,
            2e-3,
          ) &&
          AutoMovieEngineVector3.dot(axis(skin, Y), facing) > 0 &&
          AutoMovieEngineVector3.dot(axis(skin, Z), toward) > 0 &&
          vclose(pressed.position, skin.position, 1e-12) &&
          vclose(axis(pressed, Y), Y, 1e-9) &&
          nclose(AutoMovieEngineVector3.dot(axis(pressed, Z), Y), 0, 1e-9)
        );
      };
      assert.ok(braced(0, "left") && braced(0, "right"), `${name}: the brace lies half a hand above the knee on the thigh's front`);
      assert.ok(braced(1, "left") &&
          braced(1, "right") &&
          !vclose(
            read({ type: "place", name: "aboveKnee", side: "left" }, 1)
              .position,
            read({ type: "place", name: "aboveKnee", side: "left" }).position,
            1e-3,
          ), `${name}: the brace rides the bent thigh`);
      assert.ok([leftHead, rightHead, upper, lower].every((frame) =>
          vclose(
            AutoMovieEngineVector3.cross(axis(frame, X), axis(frame, Y)),
            axis(frame, Z),
            1e-9,
          ),
        ), `${name}: the place frames are right-handed`);

      // 6. Order independence.
      const names = ["aboveKnee", "chinOnFists", "behindHead"] as const;
      const first: string[] = names.map((place) =>
        JSON.stringify(read({ type: "place", name: place, side: "left" }, 1)),
      );
      const reversed: string[] = [...names]
        .reverse()
        .map((place) =>
          JSON.stringify(
            read({ type: "place", name: place, side: "left" }, 1),
          ),
        )
        .reverse();
      assert.deepEqual(reversed, first, `${name}: reads do not depend on order`);

      // 5. Refusals.
      for (const [target, axisName, value] of [
        [{ type: "place", name: "behindHead" }, "target.side", "behindHead"],
        [{ type: "place", name: "chinOnFists" }, "target.side", "chinOnFists"],
        [{ type: "place", name: "aboveKnee" }, "target.side", "aboveKnee"],
        [
          { type: "place", name: "aboveKnee", side: "left", limb: "leg" },
          "target.limb",
          "leg",
        ],
      ] as const) {
        const result: ReturnType<ReturnType<typeof Frame.prepareAt>> =
          Frame.prepareAt(context, { target })(0);
        const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
        assert.equal(result.value, null);
        assert.deepEqual({
            kind: refusal?.kind,
            axis: refusal?.axis,
            value: refusal?.value,
            feasible: refusal?.feasible,
          }, { kind: "parameter", axis: axisName, value, feasible: null }, `${name}: ${target.name} refuses ${axisName}`);
      }
    }
  });
});

/**
 * Read carry places from the displayed hips, chest and neutral carry grips.
 *
 * Scenarios:
 * 1. Both hip seats track known opposite points of a pelvis collider.
 * 2. The box centre tracks the mean of the neutral grips as the trunk tips
 *    and turns, even while the authored arm joints take a different pose.
 * 3. An absent hip side, a sided box and a leg at either place refuse.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios specify the attachment, axes and parameter refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Prepared Frame reads an in-memory carrier at two action seconds through its public entry.
 * @evidence contracts/development/testing.md#independent-expectations A box collider gives the pelvis-local seat points by its extents, and independent link and carry reads fix the chest axes and grip midpoint.
 */
describe("frame place carry", () => {
  const SIDES: readonly AutoMovieHumanSide[] = ["left", "right"];

  const TOLERANCE: number = AutoMovieEngineFilmTolerance.REFINEMENT;

  test("Read carry places from the displayed hips, chest and neutral carry grips", async () => {
    const fixture: IAutoMovieMotionHumanBody = await humanFixtureBody(
      "m-average",
    );
    const body: IAutoMovieMotionHumanBody = {
      ...fixture,
      colliders: {
        ...fixture.colliders,
        segments: [
          ...fixture.colliders.segments.filter((segment) => segment.bone !== "hips"),
          {
            bone: "hips",
            offset: { x: 0, y: 0.03, z: -0.02 },
            rotation: AutoMovieEngineQuaternion.identity(),
            shapes: [
              {
                id: "pelvis",
                material: "skin",
                kind: "box",
                halfExtents: { x: 0.16, y: 0.09, z: 0.1 },
                transform: {
                  position: ZERO,
                  rotation: AutoMovieEngineQuaternion.identity(),
                },
              },
            ],
          },
        ],
      },
    };
    const rest: IAutoMovieMotionHumanPosture = {
      root: ZERO,
      yaw: 0,
      pitch: 0,
      roll: 0,
      joints: {},
      limbs: {},
    };
    const moving: IAutoMovieMotionHumanPosture = {
      ...rest,
      root: { x: 1.2, y: 0.16, z: -0.7 },
      yaw: 57,
      pitch: 11,
      roll: -9,
      joints: {
        hips: [12, 8, -5],
        chest: [18, 7, -13],
        leftUpperArm: [40, 45, 0],
        rightLowerArm: [68, 0, 0],
      },
    };
    const context: IAutoMovieMotionHumanActionContext = {
      ...motionActionContext(body, {}, { posture: rest, offset: 3 }),
      carrier: {
        name: "posed",
        posture: (t) => (t < 0.5 ? rest : moving),
        frame: () => {
          throw new Error("A posed place reads the carrier's posture");
        },
      },
      beneath: [
        prepareHumanPart({
          tracks: [
            {
              type: "posture",
              name: "posed",
              slot: 0,
              over: false,
              channels: ["root", "trunk", "leftArm", "rightArm"],
              driven: ["root", "trunk", "leftArm", "rightArm"],
              start: 0.5,
              end: 1,
              read: () => moving,
            },
          ],
        }),
      ],
    };
    const read = (target: IAutoMovieMotionFrameTarget): (t: number) => IAutoMovieRigidTransform => {
      const prepared: ReturnType<typeof Frame.prepareAt> = Frame.prepareAt(context, { target });
      return (t: number): IAutoMovieRigidTransform => requireMotionValue(prepared(t));
    };
    const hips = read({ type: "link", link: "hips" });
    const chest = read({ type: "link", link: "chest" });
    const box = read({ type: "place", name: "boxCarry" });
    const seats = SIDES.map((side) =>
      read({ type: "place", name: "hipSeat", side }),
    );
    const grips = SIDES.map((side) =>
      read({ type: "place", name: "carry", side }),
    );
    assert.ok(!qclose(chest(0.75).rotation, chest(0).rotation), "the carrier turns the displayed chest");
    for (const t of [0.75, 0]) {
      const pelvis: IAutoMovieRigidTransform = hips(t);
      const trunk: IAutoMovieRigidTransform = chest(t);
      for (const [i, side] of SIDES.entries()) {
        const seat: IAutoMovieRigidTransform = seats[i]!(t);
        const expected: IAutoMovieVector3 = AutoMovieEngineRigidTransform.preparePoint(pelvis)(
          {
            x: side === "left" ? 0.16 : -0.16,
            y: 0.12,
            z: -0.02,
          },
        );
        assert.ok(vclose(seat.position, expected, TOLERANCE) &&
            qclose(seat.rotation, trunk.rotation), `${side} pelvis surface at ${t}`);
      }
      const found: IAutoMovieRigidTransform = box(t);
      const left: IAutoMovieVector3 = grips[0]!(t).position;
      const right: IAutoMovieVector3 = grips[1]!(t).position;
      const midpoint: IAutoMovieVector3 = {
        x: (left.x + right.x) / 2,
        y: (left.y + right.y) / 2,
        z: (left.z + right.z) / 2,
      };
      assert.ok(vclose(found.position, midpoint, TOLERANCE) &&
          qclose(found.rotation, trunk.rotation), `box midpoint and chest axes at ${t}`);
    }
    const invalid: readonly (readonly [IAutoMovieMotionFrameTarget, string])[] = [
      [{ type: "place", name: "hipSeat" }, "target.side"],
      [{ type: "place", name: "boxCarry", side: "left" }, "target.side"],
      [
        { type: "place", name: "hipSeat", side: "right", limb: "leg" },
        "target.limb",
      ],
      [{ type: "place", name: "boxCarry", limb: "leg" }, "target.limb"],
    ];
    for (const [target, axis] of invalid)
      assert.equal(readMotionFinding(Frame.prepareAt(context, { target })(0)).axis, axis, `invalid carry place ${JSON.stringify(target)}`);
  });
});

/**
 * `HumanFrame` converts between a performer's floor frame and the world: `x`
 * left, `y` up, `z` forward, turned about +Y by the heading in degrees and
 * moved to the origin. A quarter turn carries local +Z onto world +X and local
 * +X onto world −Z.
 *
 * Scenarios:
 *
 * 1. At heading 90 from (1, 0, 2), local (0.3, 0.1, 0.5) is world (1.5, 0.1, 1.7);
 *    `local` takes it back.
 * 2. `forward` is (sin yaw, 0, cos yaw): at 90, +X.
 * 3. `heading` reads a turn's yaw back: `turn(30)` reads 30.
 * 4. A prepared frame converts as point does and accepts a different origin when
 *    given one: local (0, 0, 2) about (0, 0, 1) at a quarter turn is (2, 0,
 *    1).
 *
 * @evidence contracts/development/common.md#meaningful-documentation Defines forward and inverse performer-floor transforms from degrees of yaw and world origin.
 * @evidence contracts/development/testing.md#behavioral-verification Tests local-to-world and inverse reads, derives heading from a rotation and compares a prepared transform at two origins.
 * @evidence contracts/development/testing.md#independent-expectations A quarter turn sends +Z to +X and +X to −Z. Applying that rotation and translation to (0.3, 0.1, 0.5) gives (1.5, 0.1, 1.7).
 */
describe("posture frame", () => {
  /** Rounding of one rotation about +Y and one sum, metres or degrees. */
  const ROUNDING: number = 1e-12;

  test("`HumanFrame` converts between a performer's floor frame and the world: `x` left, `y` up, `z` forward, turned about +Y by the heading in degrees and moved to the origin", () => {
    const frame: IAutoMovieMotionHumanFrame.IFloor =
      AutoMovieMotionHumanFrame.floor({ x: 1, y: 0, z: 2 }, 90);
    const local: IAutoMovieVector3 = { x: 0.3, y: 0.1, z: 0.5 };
    const world: IAutoMovieVector3 = frame.point(local);

    // 1. There and back.
    assert.ok(vclose(world, { x: 1.5, y: 0.1, z: 1.7 }, ROUNDING) &&
        vclose(frame.local(world), local, ROUNDING), "a quarter turn and back");

    // 2. Forward.
    assert.ok(vclose(frame.forward, { x: 1, y: 0, z: 0 }, ROUNDING), "forward at a quarter turn is +X");

    // 3. A heading read back.
    assert.ok(nclose(
        AutoMovieMotionHumanFrame.heading(
          AutoMovieMotionHumanFrame.floor(frame.origin, 30).turn,
        ),
        30,
        1e-9,
      ), "a turn's heading");

    // 4. Prepared.
    assert.ok(vclose(
        frame.point({ x: 0, y: 0, z: 2 }, { x: 0, y: 0, z: 1 }),
        { x: 2, y: 0, z: 1 },
        ROUNDING,
      ), "a prepared frame converts the same");
  });
});
