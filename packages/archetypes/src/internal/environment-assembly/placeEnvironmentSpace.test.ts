import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieHeightRule, IAutoMovieSpace, IAutoMovieTransform, IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { placeEnvironmentSpace } from "./placeEnvironmentSpace";

const SQUARE: IAutoMovieVector3[] = [
  { x: 0, y: 0, z: 0 },
  { x: 2, y: 0, z: 0 },
  { x: 2, y: 0, z: 2 },
  { x: 0, y: 0, z: 2 },
];
const space = (height: IAutoMovieHeightRule): IAutoMovieSpace => ({
  id: "deck",
  surfaces: [{ id: "top", kind: "platform", polygon: SQUARE, height }],
  walkable: ["top"],
});
/** Raised 0.3 m at (5, 0.3, -2), turned 30 degrees about +Y. */
const FRAME: IAutoMovieTransform = {
  translation: { x: 5, y: 0.3, z: -2 },
  rotation: { x: 0, y: Math.sin(Math.PI / 12), z: 0, w: Math.cos(Math.PI / 12) },
  scale: { x: 1, y: 1, z: 1 },
};

const plane = (rule: IAutoMovieHeightRule, x: number, z: number): number => {
  assert.equal(rule.kind, "plane");
  return rule.kind === "plane" ? rule.originHeight + rule.slopeX * x + rule.slopeZ * z : NaN;
};

test("keeps a plane's height at every point it carries, raised by the frame", (): void => {
  const local: IAutoMovieHeightRule = { kind: "plane", originHeight: 0.1, slopeX: 0.05, slopeZ: -0.02 };
  const [placed] = requireArchetypeFixture(placeEnvironmentSpace("set", space(local), FRAME)).surfaces;
  assert.ok(placed?.height);
  for (const p of [...SQUARE, { x: 0.7, y: 0, z: 1.3 }]) {
    const at: IAutoMovieVector3 = AutoMovieArchetypeFrame.point(FRAME, p);
    const expected: number = plane(local, p.x, p.z) + 0.3;
    assert.ok(Math.abs(plane(placed.height, at.x, at.z) - expected) <= 1e-12, `${JSON.stringify(p)}`);
  }
});

test("carries the polygon flat on the floor and the anchor in full, under scoped ids", (): void => {
  const placed = requireArchetypeFixture(placeEnvironmentSpace("set", space({ kind: "constant", value: 0.5 }), FRAME));
  assert.equal(placed.id, "set/deck");
  assert.deepEqual(placed.walkable, ["set/deck/top"]);
  const [top] = placed.surfaces;
  assert.ok(top);
  assert.equal(top.id, "set/deck/top");
  assert.deepEqual(top.height, { kind: "constant", value: 0.8 });
  top.polygon.forEach((vertex, i): void => {
    const local = SQUARE[i];
    assert.ok(local);
    const at = AutoMovieArchetypeFrame.point(FRAME, local);
    assert.deepEqual(vertex, { x: at.x, y: 0, z: at.z });
  });
});

test("carries each hole through the frame with its surface", (): void => {
  const hole: IAutoMovieVector3[] = [
    { x: 0.75, y: 0, z: 0.75 },
    { x: 1.25, y: 0, z: 0.75 },
    { x: 1.25, y: 0, z: 1.25 },
    { x: 0.75, y: 0, z: 1.25 },
  ];
  const holed: IAutoMovieSpace = { ...space({ kind: "constant", value: 0 }), surfaces: [{ id: "top", kind: "platform", polygon: SQUARE, holes: [hole], height: { kind: "constant", value: 0 } }] };
  const [top] = requireArchetypeFixture(placeEnvironmentSpace("set", holed, FRAME)).surfaces;
  assert.equal(top?.holes?.length, 1);
  top!.holes![0]!.forEach((vertex, i): void => {
    const at = AutoMovieArchetypeFrame.point(FRAME, hole[i]!);
    assert.ok(Math.hypot(vertex.x - at.x, vertex.z - at.z) <= 1e-12 && vertex.y === 0, JSON.stringify(vertex));
  });
});

test("carries a ramp's anchor and far end in full", (): void => {
  const ramp: IAutoMovieSpace = {
    id: "ramp",
    surfaces: [{ id: "slope", kind: "ramp", polygon: SQUARE, anchor: { x: 0, y: 0, z: 1 }, rampTo: { x: 2, y: 0.4, z: 1 } }],
    walkable: ["slope"],
  };
  const [slope] = requireArchetypeFixture(placeEnvironmentSpace("set", ramp, FRAME)).surfaces;
  assert.deepEqual(slope?.anchor, AutoMovieArchetypeFrame.point(FRAME, { x: 0, y: 0, z: 1 }));
  assert.deepEqual(slope?.rampTo, AutoMovieArchetypeFrame.point(FRAME, { x: 2, y: 0.4, z: 1 }));
  assert.equal(slope && "height" in slope, false);
});

test("shifts an unturned heightfield's origin and samples by the frame", (): void => {
  const field: IAutoMovieHeightRule = { kind: "heightfield", originX: 0, originZ: 0, spacingX: 2, spacingZ: 2, columns: 2, rows: 2, samples: [0, 0.1, 0.2, 0.3] };
  const shifted: IAutoMovieTransform = { ...FRAME, rotation: { x: 0, y: 0, z: 0, w: 1 } };
  const [top] = requireArchetypeFixture(placeEnvironmentSpace("set", space(field), shifted)).surfaces;
  assert.deepEqual(top?.height, { ...field, originX: 5, originZ: -2, samples: [0.3, 0.1 + 0.3, 0.2 + 0.3, 0.3 + 0.3] });
});

test("refuses a turned heightfield, a tilted frame and an invalid space", (): void => {
  const field: IAutoMovieHeightRule = { kind: "heightfield", originX: 0, originZ: 0, spacingX: 2, spacingZ: 2, columns: 2, rows: 2, samples: [0, 0, 0, 0] };
  const turned = placeEnvironmentSpace("set", space(field), FRAME);
  assert.ok(!turned.success);
  assert.equal(turned.value, null);
  assert.match(turned.errors[0]!.reason, /^set\/deck\/top\.height: place a turned lattice in world coordinates$/);
  const tilted: IAutoMovieTransform = { ...FRAME, rotation: { x: Math.sin(0.1), y: 0, z: 0, w: Math.cos(0.1) } };
  const sloped = placeEnvironmentSpace("set", space({ kind: "constant", value: 0 }), tilted);
  assert.ok(!sloped.success);
  assert.equal(sloped.value, null);
  assert.match(sloped.errors[0]!.reason, /^set\.space: local support requires an upright frame$/);
  const broken: IAutoMovieSpace = { ...space({ kind: "constant", value: 0 }), walkable: ["missing"] };
  const invalid = placeEnvironmentSpace("set", broken, FRAME);
  assert.ok(!invalid.success);
  assert.equal(invalid.value, null);
  assert.match(invalid.errors[0]!.path, /^set\.space /);
});
