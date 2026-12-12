import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEnginePhysics } from "@automovie/engine";

import type { IAutoMovieMotionHumanBody, IAutoMovieMotionHumanContactWindow } from "@automovie/interface";
import { requireMotionValue } from "../../test/motions/requireMotionValue";
import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";

import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { HUMAN_MATERIAL_CONTACT_NORMAL } from "./HUMAN_MATERIAL_CONTACT_NORMAL";
import { prepareHumanMaterialContactBody } from "./prepareHumanMaterialContactBody";

describe("prepareHumanMaterialContactBody", () => {
  const identity = { x: 0, y: 0, z: 0, w: 1 };
  const contact = AutoMovieEnginePhysics.preparePhysicalShapeFaceContact(
    { position: { x: 0, y: 0, z: 0 }, rotation: identity },
    [
      { x: -1, y: 0, z: -1 },
      { x: 1, y: 0, z: -1 },
      { x: 1, y: 0, z: 1 },
      { x: -1, y: 0, z: 1 },
    ],
  );

  test("reports a self-crossing material outline with its original geometry finding", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const crossed: ReturnType<typeof AutoMovieEnginePhysics.preparePhysicalShapeFaceContact> =
      AutoMovieEnginePhysics.preparePhysicalShapeFaceContact(
        { position: { x: 0, y: 0, z: 0 }, rotation: identity },
        [
          { x: -1, y: 0, z: -1 },
          { x: 1, y: 0, z: 1 },
          { x: 1, y: 0, z: -1 },
          // Unequal lobes leave nonzero signed area, exposing the crossing.
          { x: -1, y: 0, z: 2 },
        ],
      );
    assert.ok(!crossed.success);
    const result: ReturnType<typeof prepareHumanMaterialContactBody> =
      prepareHumanMaterialContactBody(body, ["leftFoot"], crossed);
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.equal(result.errors.length, crossed.errors.length);
    assert.equal(result.errors[0]!.source, crossed.errors[0]);
    assert.equal(result.errors[0]!.path, crossed.errors[0]!.path);
    assert.match(result.errors[0]!.reason, /crosses itself/);
  });

  test("selects the minimum-clearance shape in the receiving face frame and returns undefined for empty bone lists", async () => {
    const body = await humanFixtureBody("m-average");
    const ctx = motionActionContext(body, {});
    const bones = preparePoseBones(body)(ctx.entry.pose);

    assert.equal(
      requireMotionValue(prepareHumanMaterialContactBody(body, [], contact))(bones, {
        position: { x: 0, y: 0, z: 0 },
        rotation: identity,
      }),
      undefined,
    );

    const readFoot: NonNullable<ReturnType<typeof prepareHumanMaterialContactBody>["value"]> =
      requireMotionValue(prepareHumanMaterialContactBody(
        body,
        ["leftFoot", "leftToes"],
        contact,
      ));
    const atGround: IAutoMovieMotionHumanContactWindow.IMaterial = readFoot(bones, {
      position: { x: 0, y: 0, z: 0 },
      rotation: identity,
    })!;
    const raisedFace: IAutoMovieMotionHumanContactWindow.IMaterial = readFoot(bones, {
      position: { x: 0, y: 0.15, z: 0 },
      rotation: identity,
    })!;

    assert.deepEqual(atGround.normal, HUMAN_MATERIAL_CONTACT_NORMAL);
    assert.ok(nclose(atGround.clearance - raisedFace.clearance, 0.15, 1e-6));
  });
});
