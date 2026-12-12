import assert from "node:assert/strict";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { test } from "vitest";
import type { IAutoMovieEnvironmentModule, IAutoMovieModel } from "@automovie/interface";

import { createGymKit } from "./createGymKit";
import { requireFurnishingRefusal } from "./requireFurnishingRefusal";
import { measureFurnishRoom } from "./measureFurnishRoom";

const context = (seed: number | undefined): IAutoMovieEnvironmentModule.IContext => ({
  id: "gym",
  seed,
  frame: {
    translation: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
    scale: { x: 1, y: 1, z: 1 },
  },
  anchor: (id: string) => {
    throw new Error(`no anchor ${id}`);
  },
});

test("sets a dumbbell against each side of the bench, left on +X, all on the floor", (): void => {
  for (const seed of [undefined, 7]) {
    const result = requireArchetypeFixture(createGymKit({ room: { width: 8, depth: 6 }, stations: 1 })(context(seed)));
    const models = new Map<string, IAutoMovieModel>((result.models ?? []).map((model) => [model.id, model]));
    const side = (role: string) => {
      const model = models.get(`gym/${role}`);
      const at = result.anchors?.[role]?.translation;
      assert.ok(model && at, role);
      const box = measureFurnishRoom(model);
      return { minX: at.x + box.min.x, maxX: at.x + box.max.x, floor: at.y + box.min.y };
    };
    const bench = side("bench-1");
    const left = side("bench-1/dumbbell-left");
    const right = side("bench-1/dumbbell-right");
    assert.ok(Math.abs(left.minX - bench.maxX) <= 1e-12, `${left.minX} != ${bench.maxX}`);
    assert.ok(Math.abs(right.maxX - bench.minX) <= 1e-12, `${right.maxX} != ${bench.minX}`);
    for (const { floor } of [bench, left, right]) assert.ok(Math.abs(floor) <= 1e-12, `${floor}`);
  }
});

test("refuses more stations than the room holds, with the count that fits", (): void => {
  const finding = requireFurnishingRefusal(createGymKit({ room: { width: 3, depth: 3 }, stations: 50 })(context(undefined)));
  assert.equal(finding.axis, "stations");
  assert.equal(finding.value, 50);
});
