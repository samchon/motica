import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { atSiteArchetype } from "./atSiteArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const AT: IAutoMovieVector3 = { x: 0, y: 0, z: 1 };
const TREAD: IAutoMovieAffordance = {
  id: "tread",
  kind: "stirrup",
  frame: AutoMovieArchetypeFrame.upright(AT),
  extent: null,
  width: 0.2,
  depth: 0.05,
};

test("spreads a stirrup tread across its width and depth", (): void => {
  for (const { u, v, x, z } of [
    { u: 0.5, v: 0, x: 0, z: 0.975 },
    { u: 0.5, v: 1, x: 0, z: 1.025 },
    { u: 0, v: 0.5, x: -0.1, z: 1 },
    { u: 1, v: 0.5, x: 0.1, z: 1 },
  ])
    near(requireArchetypeFixture(atSiteArchetype("fixture", TREAD, u, v)).translation, { x, y: 0, z });
});

test("keeps a depthless tread on its centreline", (): void => {
  const loop: IAutoMovieAffordance = { ...TREAD, id: "loop", depth: undefined };
  for (const v of [0, 1])
    near(requireArchetypeFixture(atSiteArchetype("fixture", loop, 0.5, v)).translation, AT);
});

test("refuses out-of-range coordinates by their affordance axes", (): void => {
  const result = atSiteArchetype("fixture", TREAD, 1.5, -0.5);
  assert.equal(result.success, false);
  assert.deepEqual(result.errors.map(({ axis }) => axis), ["tread.u", "tread.v"]);
  for (const error of result.errors) {
    assert.equal(error.domain, "archetype");
    assert.equal(error.kind, "site");
    assert.deepEqual(error.feasible, { kind: "range", minimum: 0, maximum: 1, unit: "" });
  }
});

function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3): void {
  assert.ok(
    vclose(actual, expected, 1e-12),
    `Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`,
  );
}
