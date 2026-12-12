import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionHumanBody } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { prepareHumanTouchEffectorLocal } from "./prepareHumanTouchEffectorLocal";

test("an invalid facing and tangent retain the wrist-relative contact point", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const read: ReturnType<typeof prepareHumanTouchEffectorLocal> = prepareHumanTouchEffectorLocal(body, "left");
  const result: ReturnType<typeof read> = read({
    surface: "palm",
    shape: "flat",
    facing: { fingers: 0 },
    along: { thumb: 0 },
  });
  assert.equal(result.success, false);
  assert.deepEqual(result.errors.map(({ path }) => path), ["facing", "along"]);
  const plain: ReturnType<typeof read> = read({ surface: "palm", shape: "flat" });
  assert.equal(plain.success, true);
  assert.deepEqual(result.value.point, plain.value.point);
});
