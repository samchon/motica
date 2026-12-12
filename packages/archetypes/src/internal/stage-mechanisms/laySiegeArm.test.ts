import assert from "node:assert/strict";
import { test } from "vitest";
import { laySiegeArm } from "./laySiegeArm";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { AutoMovieArchetypeSiegeEngine } from "../../weapons/AutoMovieArchetypeSiegeEngine";
import { createSiegeEngineArchetype } from "./createSiegeEngineArchetype";
import { SIEGE_ENGINE_UNITS } from "./SIEGE_ENGINE_UNITS";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

type Drawn = Readonly<Partial<Record<AutoMovieArchetypeSiegeEngine.Dimension, number>>>;

function builder(): AutoMovieArchetypeBuilder<AutoMovieArchetypeSiegeEngine.Affordance, AutoMovieArchetypeSiegeEngine.Dimension> {
  return new AutoMovieArchetypeBuilder({
    name: "siege engine",
    material: "wood",
    draw: new AutoMovieArchetypeDrawSession<AutoMovieArchetypeSiegeEngine.Dimension>("siegeEngine", SIEGE_ENGINE_UNITS, undefined),
  });
}

function drawn(kind: AutoMovieArchetypeSiegeEngine.Kind, seed: number): Drawn {
  return requireArchetypeFixture(createSiegeEngineArchetype({ kind }, seed)).dimensions;
}

function figure(d: Drawn, key: AutoMovieArchetypeSiegeEngine.Dimension): number {
  const value: number | undefined = d[key];
  assert.ok(value !== undefined, key);
  return value;
}

function arm(d: Drawn, counterweight: boolean) {
  const made = builder();
  laySiegeArm(made, d, counterweight);
  return made.build(1000);
}

test("swings the arm from its cocked angle to its reach, and the counterweight against it to hang level", (): void => {
  const d: Drawn = drawn("trebuchet", 1);
  const engine = arm(d, true);
  const hinge = engine.affordance("arm");
  assert.equal(hinge.travel, figure(d, "reach"));
  assert.equal(hinge.reverse, figure(d, "cocked"));
  const box = engine.affordance("counterweight");
  if (box.follows?.type !== "ratio") assert.fail("counterweight follows the arm");
  assert.equal(box.follows.ratio, -1);
  assert.equal(box.rides, "arm");
  assert.equal(box.frame.translation.z, -figure(d, "shortArm"));
});

test("hangs no counterweight on a traction arm and seats the pouch on the long arm's top end", (): void => {
  const d: Drawn = drawn("mangonel", 2);
  const engine = arm(d, false);
  assert.equal(engine.parts.some((part): boolean => part.id === "counterweight"), false);
  assert.equal(engine.affordances.some((affordance): boolean => affordance.id === "counterweight"), false);
  const beam = engine.parts.find((part): boolean => part.id === "arm");
  if (beam?.geometry.type !== "primitive" || beam.geometry.shape.type === "box" || beam.geometry.shape.type === "plane" || beam.geometry.shape.type === "sphere") assert.fail("arm");
  assert.deepEqual(engine.affordance("pouch").frame.translation, { x: 0, y: figure(d, "axleHeight") + beam.geometry.shape.radius, z: figure(d, "armLength") });
});

test("turns the windlass crank backward by the winch ratio of the arm's turn", (): void => {
  const d: Drawn = drawn("trebuchet", 3);
  const winch = arm(d, true).affordance("winch");
  if (winch.follows?.type !== "ratio") assert.fail("winch follows the arm");
  assert.equal(winch.follows.ratio, -figure(d, "winchRatio"));
  assert.equal(winch.radius, figure(d, "winchRadius"));
});

test("refuses an arm whose short end would swing through the floor", (): void => {
  const d: Drawn = { ...drawn("trebuchet", 4), axleHeight: 0.5 };
  assert.throws((): unknown => arm(d, true), RangeError);
});
