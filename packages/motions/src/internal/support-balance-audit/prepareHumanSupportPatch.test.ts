import { requireMotionValue } from "../test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieMotionHumanContactWindowGround, IAutoMovieMotionHumanPrepared } from "@automovie/interface";
import { AutoMovieMotionHumanEveryday } from "../../everyday/AutoMovieMotionHumanEveryday";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { prepareReadHumanFoot } from "../foot-support/prepareReadHumanFoot";
import { prepareHumanGroundFrame } from "../floor-contact-audit/prepareHumanGroundFrame";
import { prepareHumanGroundClearance } from "../law/prepareHumanGroundClearance";
import { prepareHumanSupportPatchPoint } from "../seeded-variation/prepareHumanSupportPatchPoint";
import { prepareHumanSupportPatch } from "./prepareHumanSupportPatch";

describe("prepareHumanSupportPatch", async () => {
  const body = await humanFixtureBody("m-average");
  const posture = motionActionContext(body, {}).entry.posture;
  const bones = preparePoseBones(body)(prepareResolveHumanPosture(body)(posture).pose);

  test("returns the planted sole bearing outline for an unregioned ground foot contact", () => {
    const read = prepareHumanSupportPatch(body, {
      part: "leftFoot",
      kind: "plant",
      start: 0,
      end: 1,
      support: { kind: "ground" },
    });
    assert.deepEqual(read(bones), prepareReadHumanFoot(body)(bones).base(["left"]));
  });

  test("publishing a stood foot's receiver keeps the displayed sole bearing outline", () => {
    const incline: IAutoMovieMotionHumanContactWindowGround = {
      kind: "ground",
      frame: {
        position: { x: 0, y: 0, z: 0 },
        rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(10),
      },
    };
    for (const support of [{ kind: "ground" } as const, incline]) {
      const ready = motionActionContext(body, { hold: 1, sway: 0 }, {
        supports: (["leftFoot", "rightFoot"] as const).map((part) => ({
          part, kind: "plant", support,
        })),
      });
      const stand: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanEveryday.stand(ready));
      const displayed = body.poseResolution.resolveMap(ready.entry.pose);
      const left = stand.contacts.find(({ part }) => part === "leftFoot")!;
      const clearance = prepareHumanGroundClearance(prepareHumanGroundFrame(support));
      const outline = prepareReadHumanFoot(body)(displayed).base(["left"], clearance);
      assert.ok(outline.length > 1);
      assert.deepEqual(prepareHumanSupportPatch(body, left)(displayed), outline);
    }
  });

  test("transforms material patch points by the dynamic support transform when present", () => {
    const read = prepareHumanSupportPatch(body, {
      part: "leftHand",
      kind: "bear",
      start: 0,
      end: 1,
      support: { kind: "prop", subject: "bench" },
      material: {
        bone: "leftHand",
        point: { x: 0, y: 0.5, z: 0 },
        patch: [
          { x: -0.1, y: 0.5, z: 0 },
          { x: 0.1, y: 0.5, z: 0 },
        ],
        normal: { x: 0, y: 1, z: 0 },
        clearance: 0,
      },
    });
    const moved = read(bones, {
      position: { x: 2, y: 0, z: 3 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    });
    assert.deepEqual(moved, [
      { x: 1.9, y: 0.5, z: 3 },
      { x: 2.1, y: 0.5, z: 3 },
    ]);
  });

  test("falls back to the single touching surface point when no support transform is supplied", () => {
    const contact = {
      part: "rightHand" as const,
      kind: "bear" as const,
      start: 0,
      end: 1,
      support: { kind: "ground" as const },
    };
    const read = prepareHumanSupportPatch(body, contact);
    const points = read(bones);
    assert.equal(points.length, 1);
    assert.deepEqual(points[0], prepareHumanSupportPatchPoint(body, contact)(bones));
  });
});
