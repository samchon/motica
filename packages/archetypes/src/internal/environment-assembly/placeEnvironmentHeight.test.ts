import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieHeightRule, IAutoMovieTransform } from "@automovie/interface";

import { placeEnvironmentHeight } from "./placeEnvironmentHeight";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function frame(x: number, y: number, z: number, yaw: number): IAutoMovieTransform {
  return {
    translation: { x, y, z },
    rotation: AutoMovieEngineQuaternion.prepareAxisAngle(AutoMovieEngineVector3.create(0, 1, 0))(yaw),
    scale: { x: 1, y: 1, z: 1 },
  };
}

test("raises a constant height by the frame's height", (): void => {
  assert.deepEqual(requireArchetypeFixture(placeEnvironmentHeight({ kind: "constant", value: 0.4 }, frame(3, 1.5, -2, 45), "a")), { kind: "constant", value: 1.9 });
});

test("moves a plane so every placed point keeps its local height plus the lift", (): void => {
  const local: IAutoMovieHeightRule = { kind: "plane", originHeight: 0.2, slopeX: 0.1, slopeZ: -0.05 };
  const placement: IAutoMovieTransform = frame(4, 1, -3, 90);
  const placed = requireArchetypeFixture(placeEnvironmentHeight(local, placement, "ramp"));
  assert.equal(placed.kind, "plane");
  if (placed.kind !== "plane") return;
  for (const [x, z] of [
    [0, 0],
    [2, 1],
    [-1, 3],
  ] satisfies [number, number][]) {
    const world = AutoMovieEngineVector3.add(placement.translation, AutoMovieEngineQuaternion.rotateVector(placement.rotation, { x, y: 0, z }));
    const want: number = local.originHeight + local.slopeX * x + local.slopeZ * z + placement.translation.y;
    const got: number = placed.originHeight + placed.slopeX * world.x + placed.slopeZ * world.z;
    assert.ok(nclose(got, want, 1e-12), `${x},${z}: ${got} != ${want}`);
  }
});

test("shifts an unturned heightfield lattice and lifts its samples", (): void => {
  const local: IAutoMovieHeightRule = {
    kind: "heightfield",
    originX: 1,
    originZ: 2,
    spacingX: 0.5,
    spacingZ: 0.5,
    columns: 2,
    rows: 2,
    samples: [0, 0.1, 0.2, 0.3],
  };
  const placed = requireArchetypeFixture(placeEnvironmentHeight(local, frame(10, 1, -5, 0), "lawn"));
  assert.deepEqual(placed, { ...local, originX: 11, originZ: -3, samples: [1, 1.1, 1.2, 1.3] });
});

test("refuses a turned heightfield, which would need resampling", (): void => {
  const local: IAutoMovieHeightRule = {
    kind: "heightfield",
    originX: 0,
    originZ: 0,
    spacingX: 1,
    spacingZ: 1,
    columns: 2,
    rows: 2,
    samples: [0, 0, 0, 0],
  };
  const result = placeEnvironmentHeight(local, frame(0, 0, 0, 30), "site/lawn");
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.match(result.errors[0]!.reason, /^site\/lawn\.height: place a turned lattice in world coordinates$/);
});
