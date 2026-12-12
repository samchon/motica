import assert from "node:assert/strict";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineTransform, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieEnvironmentModule, IAutoMovieTransform } from "@automovie/interface";

import { passageLanding } from "./passageLanding";

const TURN = AutoMovieEngineQuaternion.prepareAxisAngle(AutoMovieEngineVector3.create(0, 1, 0))(90);

function at(x: number, y: number, z: number): IAutoMovieTransform {
  return { ...AutoMovieEngineTransform.identity(), translation: AutoMovieEngineVector3.create(x, y, z), rotation: TURN };
}

const ANCHORS: Record<string, IAutoMovieTransform> = {
  "plaza/east": at(5, 0, 1),
  "hall/door/clear/left": at(2, 0.5, -1),
  "hall/door/clear/right": at(2, 0.5, 1),
  "hall/door/clear/head": at(2, 2.6, -1),
};

const CONTEXT: IAutoMovieEnvironmentModule.IContext = {
  id: "street/bridge",
  seed: undefined,
  frame: AutoMovieEngineTransform.identity(),
  anchor: (name: string) => {
    const anchor: IAutoMovieTransform | undefined = ANCHORS[name];
    if (anchor === undefined) throw new Error(`no anchor ${name}`);
    return { success: true, value: anchor };
  },
};

test("lands a bare endpoint on its anchor", (): void => {
  assert.deepEqual(requireArchetypeFixture(passageLanding(CONTEXT, "plaza/east", 1, undefined)), ANCHORS["plaza/east"]);
});

test("lands an opening endpoint at its clear section's sill midpoint, keeping the left frame's rotation", (): void => {
  const landing: IAutoMovieTransform = requireArchetypeFixture(passageLanding(CONTEXT, { opening: "hall/door" }, 2, 2.1));
  assert.deepEqual(landing.translation, { x: 2, y: 0.5, z: 0 });
  assert.deepEqual(landing.rotation, TURN);
});

test("refuses a passage wider or taller than the clear section", (): void => {
  const wide = passageLanding(CONTEXT, { opening: "hall/door" }, 2.01, undefined);
  assert.ok(!wide.success);
  assert.equal(wide.value, null);
  assert.match(wide.errors[0]!.reason, /^passage "street\/bridge" does not fit the clear section of opening "hall\/door"$/);
  const high = passageLanding(CONTEXT, { opening: "hall/door" }, 1, 2.2);
  assert.ok(!high.success);
  assert.equal(high.value, null);
  assert.match(high.errors[0]!.reason, /does not fit the clear section/);
});
