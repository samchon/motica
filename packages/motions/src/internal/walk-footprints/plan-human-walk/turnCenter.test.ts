import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineFilmTolerance } from "@automovie/engine";

import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";
import type { IWalkPath } from "../IWalkPath";
import { ankleMiddle } from "./ankleMiddle";
import { turnCenter } from "./turnCenter";

describe("turnCenter", async () => {
  const body = await humanFixtureBody("m-average");
  const context = motionActionContext(body, {});
  const middle = ankleMiddle(context.entry.feet.left.ankle, context.entry.feet.right.ankle);

  const pathOf = (length: number): IWalkPath => ({
    length,
    knots: [0, length],
    at: () => ({ x: 0, y: 0, z: 0 }),
    nearest: () => 0,
    prepareHeading: () => () => 0,
  });

  test("returns undefined when face is absent or facing overrides path", () => {
    assert.equal(turnCenter(context, { mode: "walk" }, pathOf(0)), undefined);
    assert.equal(turnCenter(context, { mode: "walk", face: 90, facing: { type: "yaw", yaw: 45 } }, pathOf(0)), undefined);
  });

  test("returns ankle middle for a zero-length path or a single waypoint within SITE tolerance", () => {
    assert.deepEqual(turnCenter(context, { mode: "walk", face: 90 }, pathOf(0)), middle);
    assert.deepEqual(
      turnCenter(
        context,
        {
          mode: "walk",
          face: 90,
          path: [{ x: middle.x + AutoMovieEngineFilmTolerance.SITE * 0.5, y: 0, z: middle.z }],
        },
        pathOf(0.5),
      ),
      middle,
    );
  });

  test("returns undefined for multi-point paths or waypoints outside SITE tolerance", () => {
    assert.equal(
      turnCenter(
        context,
        {
          mode: "walk",
          face: 90,
          path: [{ x: middle.x + 0.5, y: 0, z: middle.z }],
        },
        pathOf(0.5),
      ),
      undefined,
    );
    assert.equal(
      turnCenter(
        context,
        {
          mode: "walk",
          face: 90,
          path: [middle, { x: middle.x, y: 0, z: middle.z + 0.5 }],
        },
        pathOf(0.5),
      ),
      undefined,
    );
  });
});
