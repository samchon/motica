import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieEnvironmentModule } from "@automovie/interface";

import { AutoMovieArchetypeBench } from "../../gym/AutoMovieArchetypeBench";
import { createFurnishedRoom } from "./createFurnishedRoom";
import { measureFurnishRoom } from "./measureFurnishRoom";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const CONTEXT: IAutoMovieEnvironmentModule.IContext = {
  id: "room",
  seed: undefined,
  frame: {
    translation: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
    scale: { x: 1, y: 1, z: 1 },
  },
  anchor: (id: string) => {
    throw new Error(`no anchor ${id}`);
  },
};

test("measures each piece's own rest box, so a wall piece's back and start side meet the walls", (): void => {
  for (const seed of [1, 2]) {
    const model = requireArchetypeFixture(AutoMovieArchetypeBench.create({ kind: "flat" }, seed));
    const box = measureFurnishRoom(model);
    const result = requireArchetypeFixture(createFurnishedRoom({
      room: { width: 6, depth: 4 },
      pieces: { bench: { model, place: { kind: "wall", wall: "-z", offset: 0 } } },
    })(CONTEXT));
    const at = result.anchors?.bench?.translation;
    assert.ok(at);
    assert.ok(Math.abs(at.x + box.min.x + 3) <= 1e-12, `start side at ${at.x + box.min.x}`);
    assert.ok(Math.abs(at.z + box.min.z + 2) <= 1e-12, `back face at ${at.z + box.min.z}`);
    assert.ok(Math.abs(at.y + box.min.y) <= 1e-12, `underside at ${at.y + box.min.y}`);
    assert.deepEqual((result.mounts ?? []).map(({ node, wall }) => [node, wall]), [["room/bench", "room/walls/-z"]]);
  }
});
