import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { archetypeBoxCorners } from "../test/archetypes/archetypeBoxCorners";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { AutoMovieArchetypeFracture } from "../../core/AutoMovieArchetypeFracture";
import { ZERO } from "../world-axes/ZERO";
import { splitFractureArchetype } from "./splitFractureArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { requireArchetypeFinding } from "../test/archetypes/requireArchetypeFinding";

const MOMENTUM: IAutoMovieVector3 = { x: 2, y: -1, z: 1 };

function split<Id extends string, Dimension extends string>(
  rest: AutoMovieArchetype.IProps<Id, Dimension>,
  hit: AutoMovieArchetypeFracture.IHit,
): AutoMovieArchetypeFracture.IBroken<Id, Dimension> | null {
  return requireArchetypeFixture(splitFractureArchetype(rest, hit));
}

test("keeps a subthreshold hit, a still touch and an unbreakable body whole", (): void => {
  assert.equal(split(boxes(), { energy: 0, momentum: ZERO }), null);
  assert.equal(split(boxes(), { energy: 4, momentum: MOMENTUM }), null);
  assert.equal(split(boxes({ breakable: false }), { energy: 1000, momentum: MOMENTUM }), null);
});

test("sends both departing fragments at the hit's momentum over their mass", (): void => {
  // Two 1 kg end boxes depart together: (2, -1, 1) kg m/s over 2 kg.
  const broken: ReturnType<typeof split<never, never>> = split(boxes(), { energy: 5, momentum: MOMENTUM });
  assert.ok(broken !== null);
  assert.equal(broken.fragments.length, 2);
  const carried: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
  for (const fragment of broken.fragments) {
    near(fragment.velocity, { x: 1, y: -0.5, z: 0.5 });
    const mass: number = fragment.props.properties.mass;
    carried.x += mass * fragment.velocity.x;
    carried.y += mass * fragment.velocity.y;
    carried.z += mass * fragment.velocity.z;
  }
  near(carried, MOMENTUM);
  const still: ReturnType<typeof split<never, never>> = split(boxes(), { energy: 5, momentum: ZERO });
  assert.ok(still !== null);
  for (const fragment of still.fragments) assert.deepEqual(fragment.velocity, ZERO);
});

test("returns velocities owned by neither the hit nor another fragment", (): void => {
  const rest = boxes();
  const broken: ReturnType<typeof split<never, never>> = split(rest, { energy: 5, momentum: MOMENTUM });
  const [first, second] = broken?.fragments ?? [];
  assert.ok(first !== undefined && second !== undefined);
  first.velocity.x = 99;
  assert.equal(second.velocity.x, 1);
  assert.equal(MOMENTUM.x, 2);
  const again: ReturnType<typeof split<never, never>> = split(rest, { energy: 5, momentum: MOMENTUM });
  assert.equal(again?.fragments[0]?.velocity.x, 1);
});

test("refuses negative energy, a nonpositive threshold and an overflowing velocity", (): void => {
  for (const rest of [boxes(), boxes({ breakable: false })])
    assert.equal(requireArchetypeFinding(splitFractureArchetype(rest, { energy: -1, momentum: MOMENTUM })).axis, "energy");
  for (const threshold of [0, -1])
    assert.equal(requireArchetypeFinding(splitFractureArchetype(boxes({ threshold }), { energy: 5, momentum: MOMENTUM })).axis, "fracture");
  const overflow: ReturnType<typeof requireArchetypeFinding> = requireArchetypeFinding(
    splitFractureArchetype(boxes({ mass: 0.001 }), { energy: 5, momentum: { x: Number.MAX_VALUE, y: 0, z: 0 } }),
  );
  assert.equal(overflow.axis, "momentum");
});

test("refuses nonpositive, underflowed or overflowing part masses before reducing them", (): void => {
  for (const mass of [0, -1, Number.MIN_VALUE]) {
    const finding: ReturnType<typeof requireArchetypeFinding> = requireArchetypeFinding(
      splitFractureArchetype(boxes({ mass }), { energy: 5, momentum: ZERO }),
    );
    assert.deepEqual([finding.domain, finding.axis], ["archetype", "fractureMass"]);
  }
  // MAX_VALUE's ULP is 2^971, so three 2^969 terms add 3/4 ULP: past the overflow midpoint.
  for (const grouped of [true, false]) {
    const finding: ReturnType<typeof requireArchetypeFinding> = requireArchetypeFinding(
      splitFractureArchetype(units([Number.MAX_VALUE, 2 ** 969, 2 ** 969, 2 ** 969], grouped), { energy: 1, momentum: ZERO }),
    );
    assert.deepEqual([finding.domain, finding.axis], ["archetype", "fractureMass"], grouped ? "one piece" : "departing pieces");
  }
});

test("breaks four 1 kg parts in one or four pieces into still fragments of 4 kg in all", (): void => {
  for (const grouped of [true, false]) {
    const broken: ReturnType<typeof split<never, never>> = split(units([1, 1, 1, 1], grouped), { energy: 1, momentum: ZERO });
    assert.ok(broken !== null);
    assert.equal(broken.remainder, null);
    assert.equal(broken.fragments.length, grouped ? 1 : 4);
    assert.equal(
      broken.fragments.reduce((total: number, fragment): number => total + fragment.props.properties.mass, 0),
      4,
    );
    for (const fragment of broken.fragments) assert.deepEqual(fragment.velocity, ZERO);
  }
});

test("rebuilds pieces from large representable part masses", (): void => {
  // Two unit boxes of 5e299 kg: each piece weighs half and keeps m (1 + 1) / 12.
  const broken: ReturnType<typeof split<never, never>> = split(props(["a", "b"], [5e299, 5e299], 1e300, [{ id: "piece", parts: ["a"] }], 1), {
    energy: 1,
    momentum: ZERO,
  });
  assert.ok(broken !== null && broken.remainder !== null);
  const [piece] = broken.fragments;
  assert.ok(piece !== undefined);
  assert.ok(Math.abs(broken.remainder.properties.mass / 1e300 - 0.5) <= 1e-12);
  assert.ok(Math.abs(piece.props.properties.mass / 1e300 - 0.5) <= 1e-12);
  assert.ok(Math.abs(piece.props.properties.inertia.xx / 1e300 - 1 / 12) <= 1e-12);
});

test("demands the common-velocity energy p^2 / 2M exactly, even at overflow scale", (): void => {
  // 2 kg m/s over the 2 kg departing at a 0.5 J threshold needs exactly 1 J.
  const low = boxes({ threshold: 0.5 });
  const push: IAutoMovieVector3 = { x: 2, y: 0, z: 0 };
  for (const energy of [0.75, 1 - Number.EPSILON / 2]) {
    const finding: ReturnType<typeof requireArchetypeFinding> = requireArchetypeFinding(
      splitFractureArchetype(low, { energy, momentum: push }),
    );
    assert.deepEqual([finding.axis, finding.feasible], ["energy", { kind: "range", minimum: 1, maximum: null, unit: "J" }]);
  }
  assert.ok(split(low, { energy: 1, momentum: push }) !== null);
  const large: IAutoMovieVector3 = { x: 1.5 * Math.sqrt(Number.MAX_VALUE), y: 0, z: 0 };
  assert.ok(split(boxes(), { energy: Number.MAX_VALUE, momentum: large }) !== null);
  const error: ReturnType<typeof requireArchetypeFinding> = requireArchetypeFinding(
      splitFractureArchetype(boxes(), {
        energy: Number.MAX_VALUE,
        momentum: { x: Number.MAX_VALUE / 2, y: 0, z: 0 },
      }),
  );
  assert.deepEqual([error.axis, error.feasible], ["energy", null]);
});

test("keeps each convex wall cell on its own piece with its own mass", (): void => {
  // A 0.25 m and a 0.5 m wall, 2.5 m tall and 1 m deep, 2 m apart: 3 kg and 6 kg of 9.
  const [thin, thick, height, depth] = [0.25, 0.5, 2.5, 1];
  const [left, right] = [-1 - thin / 2, 1 + thick / 2];
  const draw = new AutoMovieArchetypeDrawSession<never>("walls", {}, undefined);
  const made: AutoMovieArchetype<never, never> = new AutoMovieArchetypeBuilder<never, never>({ draw, name: "walls", material: "steel" })
    .convex("left", archetypeBoxCorners({ x: thin, y: height, z: depth }), { x: left, y: 0, z: 0 })
    .convex("right", archetypeBoxCorners({ x: thick, y: height, z: depth }), { x: right, y: 0, z: 0 })
    .build(9);
  const rest: AutoMovieArchetype.IProps<never, never> = {
    ...props(["left", "right"], [3, 6], 9, [{ id: "right-piece", parts: ["right"] }], 1),
    parts: made.parts,
    properties: made.properties,
    cells: made.convexCells,
  };
  const broken: ReturnType<typeof split<never, never>> = split(rest, { energy: 1, momentum: ZERO });
  assert.ok(broken !== null && broken.remainder !== null && broken.fragments.length === 1);
  const [fragment] = broken.fragments;
  assert.ok(fragment !== undefined);
  for (const [name, side, mass, x, width] of [
    ["right", fragment.props, 6, right, thick],
    ["left", broken.remainder, 3, left, thin],
  ] satisfies [string, AutoMovieArchetype.IProps<never, never>, number, number, number][]) {
    assert.deepEqual([...(side.cells ?? new Map()).keys()], [name]);
    const cell = made.convexCells.get(name);
    assert.ok(cell !== undefined);
    assert.equal(side.cells?.get(name), cell);
    assert.equal(side.parts[0]?.geometry, cell.geometry);
    assert.ok(Math.abs(side.properties.mass - mass) <= 1e-12, name);
    near(side.properties.centerOfMass, { x, y: 0, z: 0 });
    for (const [component, sides] of [
      ["xx", height ** 2 + depth ** 2],
      ["yy", width ** 2 + depth ** 2],
      ["zz", width ** 2 + height ** 2],
    ] satisfies ["xx" | "yy" | "zz", number][])
      assert.ok(Math.abs(side.properties.inertia[component] - (mass * sides) / 12) <= 1e-9, `${name} ${component}`);
  }
});

function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3): void {
  assert.ok(
    vclose(actual, expected, 1e-12),
    `Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`,
  );
}

/**
 * Three equal boxes in a row; the end boxes break off as sets `a` and `b`.
 */
function boxes(
  options: { mass?: number; breakable?: boolean; threshold?: number } = {},
): AutoMovieArchetype.IProps<never, never> {
  const { mass = 3, breakable = true, threshold = 5 } = options;
  const ids: readonly string[] = ["left", "middle", "right"];
  return props(
    ids,
    ids.map((): number => mass / 3),
    mass,
    breakable ? [{ id: "a", parts: ["left"] }, { id: "b", parts: ["right"] }] : [],
    breakable ? threshold : null,
  );
}

/**
 * Four coincident unit boxes with the given part masses, breaking at 1 J as one
 * set or as four.
 */
function units(weights: readonly number[], grouped: boolean): AutoMovieArchetype.IProps<never, never> {
  const ids: readonly string[] = ["a", "b", "c", "d"];
  return props(
    ids,
    weights,
    weights[0] === 1 ? 4 : Number.MAX_VALUE,
    grouped ? [{ id: "whole", parts: [...ids] }] : ids.map((id: string) => ({ id, parts: [id] })),
    1,
  );
}

/**
 * Rest data with authored part masses, bypassing the builder's total-mass
 * admission so the split's own admission is reached.
 */
function props(
  ids: readonly string[],
  weights: readonly number[],
  mass: number,
  fractures: AutoMovieArchetypeFracture.ISet[],
  threshold: number | null,
): AutoMovieArchetype.IProps<never, never> {
  const draw = new AutoMovieArchetypeDrawSession<never>("fracture-fixture", {}, undefined);
  const builder = new AutoMovieArchetypeBuilder<never, never>({ draw, name: "fracture fixture", material: "steel" });
  for (const [index, id] of ids.entries())
    builder.box(id, { x: 1, y: 1, z: 1 }, { x: ids.length === 3 ? 2 * index - 2 : 0, y: 0, z: 0 });
  const made: AutoMovieArchetype<never, never> = builder.build(ids.length, { restitution: 0 });
  return {
    archetype: "fracture-fixture",
    id: "fracture-fixture",
    name: "authored fracture masses",
    parts: made.parts,
    affordances: [],
    materials: made.materials,
    properties: { ...made.properties, mass },
    friction: null,
    kineticFriction: null,
    surfaces: {},
    material: "steel",
    restitution: 0,
    drag: null,
    contact: threshold === null ? null : { fracture: threshold },
    fractures,
    masses: Object.fromEntries(ids.map((id: string, i: number): [string, number] => [id, weights[i] ?? NaN])),
    dimensions: {},
    provenance: draw.provenance,
    spans: [],
  };
}
