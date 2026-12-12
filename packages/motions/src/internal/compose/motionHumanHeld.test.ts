import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type { IAutoMovieMotionHumanBody, IAutoMovieRigidTransform } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { frameBones as humanHandFrameBones } from "../hand-placement/human-hand/frameBones";
import { prepareFrame as humanHandPrepareFrame } from "../hand-placement/human-hand/prepareFrame";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { readMotionHumanHeld } from "./motionHumanHeld";

const BODY: Promise<IAutoMovieMotionHumanBody> = humanFixtureBody("m-average");

describe("motionHumanHeld", () => {
  test("expresses the held prop's world frame in the hand's grip frame and round-trips back to world", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const base = motionActionContext(body, {}, { holds: { right: "bottle" } });
    const propWorld: IAutoMovieRigidTransform = {
      position: { x: -0.25, y: 0.95, z: 0.22 },
      rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(45),
    };
    const context = {
      ...base,
      entry: {
        ...base.entry,
        holdSites: { right: { site: "neck", grip: "power" as const, axialRoll: true } },
      },
      prop: () => ({
        prop: {
          subject: "bottle",
          frame: propWorld,
          points: {},
          affordances: [],
          shapes: [],
        },
        frame: (): IAutoMovieRigidTransform => propWorld,
      }),
    };

    const held: NonNullable<ReturnType<typeof readMotionHumanHeld>["value"]> =
      requireMotionValue(readMotionHumanHeld(context, "right", "bottle"));
    assert.equal(held.prop, "bottle");
    assert.equal(held.side, "right");
    assert.equal(held.site, "neck");
    assert.equal(held.grip, "power");
    assert.equal(held.axialRoll, true);

    // Round-trip: hand grip world origin + R_hand * held.frame.position === propWorld.position.
    const bones = preparePoseBones(
      body,
      humanHandFrameBones(body, "right", "grip"),
    )(base.entry.pose);
    const handFrame = humanHandPrepareFrame(body, "right", "grip")(bones);
    const handRot = bones[AutoMovieEngineBoneIndex.rightHand]!.worldRotation;
    const reconstructed = AutoMovieEngineVector3.add(
      handFrame.point,
      AutoMovieEngineQuaternion.rotateVector(handRot, held.frame.position),
    );
    assert.ok(vclose(reconstructed, propWorld.position, 1e-9));
  });

  test("refuses when the hand holds nothing or holds a different prop", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const empty = motionActionContext(body, {});
    const absent: ReturnType<typeof readMotionHumanHeld> = readMotionHumanHeld(empty, "left", "cup");
    assert.equal(absent.value, null);
    const missing: ReturnType<typeof readMotionFinding> = readMotionFinding(absent);
    assert.equal(missing.kind, "affordance");
    assert.equal(missing.axis, "prop");
    assert.equal(missing.value, "cup");
    const other = motionActionContext(body, {}, { holds: { left: "book" } });
    const mismatch: ReturnType<typeof readMotionHumanHeld> = readMotionHumanHeld(other, "left", "cup");
    assert.equal(mismatch.value, null);
    const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(mismatch);
    assert.equal(finding.kind, "affordance");
    assert.equal(finding.axis, "prop");
    assert.equal(finding.value, "cup");
    assert.deepEqual(finding.feasible, { kind: "alternatives", values: ["book"] });
  });
});
