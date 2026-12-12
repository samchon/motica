import assert from "node:assert/strict";
import { test, describe } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import { AutoMovieArchetypeBow } from "../../weapons/AutoMovieArchetypeBow";
import { createBowArchetype } from "../seeded-parameters/createBowArchetype";
import { BOW_UNITS } from "../stage-prop-geometry/BOW_UNITS";
import { buildCrossbow } from "./buildCrossbow";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

function crossbow(length: number, brace: number) {
  const builder: AutoMovieArchetypeBuilder<AutoMovieArchetypeBow.Affordance, AutoMovieArchetypeBow.Dimension> = new AutoMovieArchetypeBuilder({
    name: "crossbow",
    material: "composite",
    draw: new AutoMovieArchetypeDrawSession<AutoMovieArchetypeBow.Dimension>("bow", BOW_UNITS, undefined),
  });
  return buildCrossbow(builder, { length, brace, depth: 0.06, mass: 7 });
}

test("braces the bow's tips level with the string at rest, its centre a brace height ahead", (): void => {
  const bow = crossbow(0.7, 0.12);
  const nock = bow.affordance("nock").frame.translation;
  const rail = bow.affordance("rail").frame.translation;
  assert.equal(rail.y, nock.y);
  assert.ok(Math.abs(rail.z - nock.z - 0.12) <= 1e-15);
  for (const [id, sign] of [["upperLimb", 1], ["lowerLimb", -1]] satisfies ["upperLimb" | "lowerLimb", number][]) {
    const limb = bow.parts.find((part): boolean => part.id === id);
    if (limb?.geometry.type !== "primitive" || limb.geometry.shape.type === "box" || limb.transform === null) assert.fail(id);
    const axis = AutoMovieEngineQuaternion.rotateVector(limb.transform.rotation, { x: 0, y: 1, z: 0 });
    // The working limb spans from the stock's side face, 0.03 m out, to its tip.
    const tip = { x: limb.transform.translation.x + (axis.x * Math.hypot(0.35 - 0.03, 0.12)) / 2, z: limb.transform.translation.z + (axis.z * Math.hypot(0.35 - 0.03, 0.12)) / 2 };
    assert.ok(Math.abs(tip.x - sign * 0.35) <= 1e-12, id);
    assert.ok(Math.abs(tip.z - nock.z) <= 1e-12, id);
  }
});

test("draws the string its whole travel over the crank's whole turning", (): void => {
  const bow = crossbow(0.7, 0.12);
  const crank = bow.affordance("crank");
  const string = bow.affordance("string");
  if (string.follows?.type !== "ratio") assert.fail("string follows the crank");
  assert.equal(string.follows.id, "crank");
  assert.ok(Math.abs(string.follows.ratio * (crank.travel ?? Number.NaN) - (string.travel ?? Number.NaN)) <= 1e-15);
});

test("swings both bow halves by the same table to their last turn and weighs the whole", (): void => {
  const bow = crossbow(0.7, 0.12);
  const upper = bow.affordance("upperLimb");
  const lower = bow.affordance("lowerLimb");
  if (upper.follows?.type !== "table" || lower.follows?.type !== "table") assert.fail("limbs follow the string");
  assert.deepEqual(upper.follows.table, lower.follows.table);
  assert.equal(upper.travel, upper.follows.table.at(-1)?.follower);
  assert.equal(bow.properties.mass, 7);
});

describe("buildCrossbow cranequin", (): void => {
  /** Payne-Gallwey's cranequin spans 5½ in over thirty turns (The Crossbow, p. 134). */
  const SPAN: number = 5.5 * AutoMovieArchetypeUnits.INCH;
  const FULL: number = 30 * 360;
  const HALVES = ["string-upper", "string-lower"] as const;

  test("spans the string by the crank's ratio, the nock back along the stock and each tip on its arc", (): void => {
    const bow = requireArchetypeFixture(createBowArchetype({ kind: "crossbow" }));
    const braced: IAutoMovieVector3 = bow.affordance("nock").frame.translation;
    // Each half turns about its own hinge at the stock's side face, so its tip
    // keeps its braced distance from that hinge.
    const hinge: Record<(typeof HALVES)[number], IAutoMovieVector3> = {
      "string-upper": bow.affordance("upperLimb").frame.translation,
      "string-lower": bow.affordance("lowerLimb").frame.translation,
    };
    const reach: Record<string, number> = Object.fromEntries(HALVES.map((half) => [
      half, AutoMovieEngineVector3.distance(requireArchetypeFixture(bow.span(half)).from, hinge[half]),
    ]));
    for (let k: number = 0; k <= 10; ++k) {
      const turned: number = (k / 10) * FULL;
      const spanned = requireArchetypeFixture(bow.articulate({ crank: turned }));
      const travel: number = requireArchetypeFixture(spanned.travel("string"));
      assert.ok(Math.abs(travel - (turned * SPAN) / FULL) <= 1e-12, `string at ${turned} degrees`);
      const nock: IAutoMovieVector3 = spanned.affordance("nock").frame.translation;
      assert.ok(Math.hypot(nock.x - braced.x, nock.y - braced.y) <= 1e-4, `nock on the stock at ${turned} degrees`);
      assert.ok(Math.abs(braced.z - nock.z - travel) <= 1e-4, `nock back at ${turned} degrees`);
      for (const half of HALVES) {
        const line: NonNullable<ReturnType<typeof spanned.span>["value"]> = requireArchetypeFixture(spanned.span(half));
        assert.ok(AutoMovieEngineVector3.distance(line.to, nock) <= 1e-9, `${half} on the nock at ${turned} degrees`);
        assert.ok(Math.abs(AutoMovieEngineVector3.distance(line.from, hinge[half]) - reach[half]!) <= 1e-9, `${half} tip on its arc at ${turned} degrees`);
      }
    }
    assert.ok(Math.abs(requireArchetypeFixture(requireArchetypeFixture(bow.articulate({ crank: FULL })).travel("string")) - SPAN) <= 1e-12);
    // The trigger's ⅛ in into the nut (p. 98).
    assert.ok(Math.abs(bow.affordance("trigger").travel! - 0.125 * AutoMovieArchetypeUnits.INCH) <= 1e-12);
  });

  test("keeps each string half its braced length at every whole turn", (): void => {
    const bow = requireArchetypeFixture(createBowArchetype({ kind: "crossbow" }));
    const braced: IAutoMovieVector3 = bow.affordance("nock").frame.translation;
    const length: Record<string, number> = Object.fromEntries(HALVES.map((half) => [
      half, AutoMovieEngineVector3.distance(requireArchetypeFixture(bow.span(half)).from, braced),
    ]));
    for (let k: number = 0; k <= 30; ++k) {
      const spanned = requireArchetypeFixture(bow.articulate({ crank: (k / 30) * FULL }));
      for (const half of HALVES) {
        const line: NonNullable<ReturnType<typeof spanned.span>["value"]> = requireArchetypeFixture(spanned.span(half));
        // Within the string's radius, the tolerance the limbs' table is bisected to.
        assert.ok(Math.abs(AutoMovieEngineVector3.distance(line.from, line.to) - length[half]!) <= AutoMovieArchetypeBow.STRING, `${half} at ${k} turns`);
      }
    }
  });

  test("refuses the string named in a state and the crank turned past either end of its count", (): void => {
    const bow = requireArchetypeFixture(createBowArchetype({ kind: "crossbow" }));
    for (const state of [{ string: 0.01 }, { crank: -1 }, { crank: FULL + 1 }])
      assertArchetypeRefused(bow.articulate(state), {}, JSON.stringify(state));
  });
});
