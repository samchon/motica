import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineBoneIndex, AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieAffordance, IAutoMoviePhysicalShape } from "@automovie/interface";

import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { humanAidWalkGripFit } from "./humanAidWalkGripFit";

describe("humanAidWalkGripFit", () => {
  const identity = { x: 0, y: 0, z: 0, w: 1 };
  const rodAlongZ = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(90);

  test("fits a sustainable approach and finger closure on a reachable handle rod and refuses missing handles or unreachable rods", async () => {
    const body = await humanFixtureBody("m-average");
    const ctx = motionActionContext(body, {});
    const wrist = preparePoseBones(body, ["rightHand"])(ctx.entry.pose)[
      AutoMovieEngineBoneIndex.rightHand
    ]!.worldPosition;

    const start = {
      position: { x: wrist.x, y: 0, z: wrist.z + 0.14 },
      rotation: identity,
    };
    const handle: IAutoMovieAffordance = {
      id: "grip",
      kind: "handle",
      length: 0.14,
      aperture: 0.03,
      frame: {
        translation: { x: 0, y: wrist.y, z: 0 },
        rotation: identity,
        scale: { x: 1, y: 1, z: 1 },
      },
      extent: null,
    };
    const rod: IAutoMoviePhysicalShape = {
      id: "rod",
      material: "wood",
      kind: "capsule",
      radius: 0.015,
      halfLength: 0.07,
      transform: {
        position: { x: 0, y: wrist.y, z: 0 },
        rotation: rodAlongZ,
      },
    };

    const fitted = requireMotionValue(humanAidWalkGripFit(
      body,
      ctx.entry.posture,
      "cane",
      [rod],
      [handle],
      start,
      "cane",
      ["right"],
      [{ frame: start, body: ctx.entry.posture }],
    ));
    assert.equal(fitted.length, 1);
    assert.equal(fitted[0]!.side, "right");
    assert.ok(Math.abs(fitted[0]!.offset) <= 0.07);
    assert.ok(Object.keys(fitted[0]!.digits).length > 0);

    const missing = humanAidWalkGripFit(
          body,
          ctx.entry.posture,
          "cane",
          [rod],
          [],
          start,
          "cane",
          ["right"],
          [{ frame: start, body: ctx.entry.posture }],
    );
    assert.ok(!missing.success);
    assert.equal(missing.value, null);
    assert.equal(missing.errors[0]?.path, "prop");

    const unreachable = {
      position: { x: 4.0, y: 0, z: 4.0 },
      rotation: identity,
    };
    const missed = humanAidWalkGripFit(
          body,
          ctx.entry.posture,
          "cane",
          [rod],
          [handle],
          unreachable,
          "cane",
          ["right"],
          [{ frame: unreachable, body: ctx.entry.posture }],
    );
    assert.ok(!missed.success);
    assert.equal(missed.value, null);
    assert.equal(missed.errors[0]?.path, "grip");
  });
});
