import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanGrasp,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";
import { createHumanMotionAbort } from "../human-refusal-diagnostics/humanMotionAbort";
import { refuseHumanMissing } from "../human-performance-reading/refuseHumanMissing";
import { prepareHumanGraspTargetModel } from "../grasp-target/HumanGraspTarget";
import type { IHumanGripOnHeld } from "./IHumanGripOnHeld";
import { humanContactFreedom } from "../contact-freedom/humanContactFreedom";
import { prepareHumanGripOnAt } from "./prepareHumanGripOnAt";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { testAffordance } from "../test/motions/testAffordance";

/**
 * `humanGripOnAt` resolves a hand holding a prop's affordance
 * at a second into the arm's goal: the wrist and hand from the grasp, the
 * contact on the grasped part and the contact's freedom from the affordance.
 *
 * Scenarios:
 *
 * 1. Over both hands and two prop poses, the goal's contact carried by its
 *    rotation from its wrist lands exactly on the grasp target's point, the
 *    part's centre, and the elbow hint passes through.
 * 2. A round handle in its own power grip has the cylinder the deriving
 *    helper gives for the same inputs, whose axis carried by the hand is the
 *    target's wrapped axis; its slide spans the declared length.
 * 3. The opening is the target's grasped width.
 * 4. A grip kind given by the law overrides the affordance's: the same handle
 *    in a precision grip holds the whole frame.
 * 5. An affordance the prop does not declare refuses, naming it.
 *
 * @evidence contracts/development/common.md#meaningful-documentation States the goal the entry returns and every case that pins its parts and its refusal.
 * @evidence contracts/development/testing.md#behavioral-verification Reads a recorded body's two hands on an authored prop at two poses, with its own and an overriding grip kind, and an undeclared affordance.
 * @evidence contracts/development/testing.md#independent-expectations The contact is checked by placing it back on the grasp target's own point, the freedom against the deriving helper and the target's axis, the opening against the target's width.
 */
describe("prepareHumanGripOnAt", () => {
  test("turns a hand holding an affordance into the arm's goal, contact and freedom", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const Q: typeof AutoMovieEngineQuaternion = AutoMovieEngineQuaternion;
    const V: typeof AutoMovieEngineVector3 = AutoMovieEngineVector3;
    const rail: IAutoMovieAffordance = testAffordance(
      "rail",
      "handle",
      { x: 0.1, y: 0.2, z: 0 },
      { x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 },
      { grip: "power", aperture: 0.03, symmetry: "round", length: 0.4 },
    );
    const prop: IAutoMovieMotionHumanProp = {
      subject: "carton",
      frame: { position: { x: 0, y: 1, z: 0.4 }, rotation: Q.identity() },
      points: {},
      affordances: [rail],
      shapes: [
        {
          id: "rail",
          kind: "box",
          material: "wood",
          transform: { position: rail.frame.translation, rotation: Q.identity() },
          halfExtents: { x: 0.015, y: 0.2, z: 0.015 },
        },
      ],
    };
    const poses: IAutoMovieRigidTransform[] = [
      prop.frame,
      {
        position: { x: -0.3, y: 1.2, z: 0.5 },
        rotation: Q.prepareAxisAngle(V.normalize({ x: 0.2, y: 1, z: -0.1 }))(40),
      },
    ];
    function context(
      frame: IAutoMovieRigidTransform,
    ): Pick<IAutoMovieMotionHumanActionContext, "prop"> {
      return {
        prop: (): IAutoMovieMotionHumanPropReader =>
          ({ prop, frame: (): IAutoMovieRigidTransform => frame }) as unknown as IAutoMovieMotionHumanPropReader,
      };
    }
    const bend: IAutoMovieVector3 = { x: 0.3, y: 0.8, z: 0.1 };
    const sides: AutoMovieHumanSide[] = ["left", "right"];

    let placed: boolean = true;
    let derived: boolean = true;
    let opened: boolean = true;
    for (const side of sides)
      for (const frame of poses) {
        const held: IHumanGripOnHeld = requireMotionValue(requireMotionValue(prepareHumanGripOnAt(
          context(frame),
          body,
          { subject: "carton", affordance: "rail", side, bend }))(0));
        const target: IAutoMovieMotionHumanGrasp.ITarget =
          requireMotionValue(prepareHumanGraspTargetModel(prop, "rail")).at(frame);
        // 1. The contact lands on the target's point.
        placed &&=
          vclose(
            V.add(held.goal.point, Q.rotateVector(held.goal.rotation!, held.goal.contact!)),
            target.point,
            1e-12,
          ) && vclose(held.goal.bend, bend, 0);
        // 2. The freedom is the helper's, about the wrapped axis.
        const expected = humanContactFreedom({
          body,
          side,
          affordance: rail,
          grip: "power",
          axis: target.axis,
          hand: held.goal.rotation!,
        });
        derived &&=
          JSON.stringify(held.goal.freedom) === JSON.stringify(expected) &&
          held.goal.freedom?.type === "cylinder" &&
          held.goal.freedom.slide !== undefined &&
          vclose(Q.rotateVector(held.goal.rotation!, held.goal.freedom.axis), target.axis, 1e-12);
        // 3. The opening.
        opened &&= nclose(held.aperture, target.width, 0);
      }
    assert.ok(placed, "the contact carried from the wrist lands on the grasp target's point");
    assert.ok(derived, "the freedom is the derived cylinder about the target's wrapped axis");
    assert.ok(opened, "the opening is the grasped width");

    // 4. A law's grip kind overrides the affordance's.
    const pinch: IHumanGripOnHeld = requireMotionValue(requireMotionValue(prepareHumanGripOnAt(
      context(poses[0]!),
      body,
      { subject: "carton", affordance: "rail", side: "right", kind: "precision", bend }))(0));
    assert.ok(pinch.goal.freedom?.type === "fixed", "a precision grip on the same handle holds the whole frame");

    // 5. An undeclared affordance refuses.
    const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(prepareHumanGripOnAt(
      context(poses[0]!),
      body,
      { subject: "carton", affordance: "lid", side: "left", bend },
    ));
    assert.match(finding.reason, /lid/, "an affordance the prop does not declare refuses, naming it");

    const missing: ReturnType<typeof readMotionFinding> = readMotionFinding(
      prepareHumanGripOnAt(
        { prop: (subject: string): never => { throw refuseHumanMissing("prop", subject, ["carton"]); } },
        body,
        { subject: "missing", affordance: "rail", side: "left", bend },
        1.4,
      ),
    );
    assert.equal(missing.value, "missing");
    assert.equal(missing.location?.filmTime, 1.4);
    const delayed: NonNullable<ReturnType<typeof prepareHumanGripOnAt>["value"]> =
      requireMotionValue(prepareHumanGripOnAt(
        {
          prop: (): IAutoMovieMotionHumanPropReader => ({
            prop,
            frame: (t: number): IAutoMovieRigidTransform => {
              if (t !== 2) return prop.frame;
              throw createHumanMotionAbort({
                kind: "reach", axis: "target", value: "rail",
                reason: "the moving rail is out of reach",
                fix: "bring the rail closer",
              });
            },
          }),
        },
        body,
        { subject: "carton", affordance: "rail", side: "left", bend },
        1.4,
      ));
    const refused: ReturnType<typeof readMotionFinding> = readMotionFinding(delayed(2));
    assert.equal(refused.value, "rail");
    assert.equal(refused.location?.filmTime, 2);
    assert.ok(delayed(1.4).success && delayed(3).success);
  });
});
