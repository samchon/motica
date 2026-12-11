import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanBody, IAutoMovieVector3 } from "@automovie/interface";

import { delayedHumanInput } from "../test/motions/delayedHumanInput";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";

import { readHumanForceDirection } from "./readHumanForceDirection";

describe("readHumanForceDirection", () => {
  test("names the side a floor impulse pushes from, against a body facing +Z", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context = motionActionContext(body, {});
    for (const [impulse, toward, angle] of [
      [{ x: 0, y: 0, z: 10 }, "front", 0],
      [{ x: 10, y: 0, z: 0 }, "left", 90],
      [{ x: -10, y: 0, z: 0 }, "right", -90],
      [{ x: 0, y: 0, z: -10 }, "back", 180],
      [{ x: 4, y: 0, z: 4 }, "front", 45],
    ] as const) {
      const read = readHumanForceDirection(context, { impulse });
      assert.ok(read.success && read.value !== null, toward);
      assert.equal(read.value.toward, toward);
      assert.ok(nclose(read.value.angle, angle), `${read.value.angle}`);
      assert.ok(nclose(read.value.size, Math.hypot(impulse.x, impulse.z)));
    }
  });

  test("measures against the body's heading: a push along +X is frontal to a body facing +X", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const read = readHumanForceDirection(motionActionContext(body, {}, { yaw: 90 }), { impulse: { x: 3, y: 1, z: 0 } });
    assert.ok(read.success && read.value !== null);
    assert.equal(read.value.toward, "front");
    assert.ok(nclose(read.value.angle, 0));
  });

  test("fails on the impulse when it has no floor component", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const vertical: IAutoMovieVector3 = { x: 0, y: -50, z: 0 };
    const read = readHumanForceDirection(motionActionContext(body, {}), { impulse: vertical });
    assert.ok(!read.success);
    assert.equal(read.errors[0]!.axis, "impulse");
  });
});

test("returns the delayed frame finding before computing a floor heading", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const result: ReturnType<typeof readHumanForceDirection> = readHumanForceDirection(
    delayedHumanInput(motionActionContext(body, {}), 2.25),
    { impulse: { x: 1, y: 0, z: 0 }, time: 0.5 },
  );
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.equal(result.errors[0]!.axis, "carrier.handle");
  assert.equal(result.errors[0]!.location?.filmTime, 2.25);
  assert.equal(result.warnings?.[0]?.axis, "rail.stop");
});
