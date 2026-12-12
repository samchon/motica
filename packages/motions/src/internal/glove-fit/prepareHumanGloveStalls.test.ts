import assert from "node:assert/strict";
import { test } from "vitest";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { prepareHumanGloveStalls } from "./prepareHumanGloveStalls";

test("reports each invalid digit seam at the displayed clear cue", async () => {
  const result: ReturnType<typeof prepareHumanGloveStalls> = prepareHumanGloveStalls({
    stalls: {
      thumb: [0, 1, 2],
      index: [0, 1, 2],
      middle: [0, 1, 2],
      ring: [0, 1, 2],
      little: [0, 1, 2],
    },
    side: "right",
    body: await humanFixtureBody("m-average"),
    indices: [],
    clearance: [],
    samples: [],
    probes: [],
    place: () => {
      throw new Error("Invalid seams cannot reach posture placement.");
    },
    palm: { x: 0, y: 0, z: 0 },
    axis: { x: 0, y: 0, z: 1 },
    offset: 2,
    clear: 0.5,
  });
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  assert.deepEqual(
    result.errors.map(({ axis, value, location }) => [axis, value, location?.filmTime]),
    ["thumb", "index", "middle", "ring", "little"].map((digit) => ["opening", digit, 2.5]),
  );
});
