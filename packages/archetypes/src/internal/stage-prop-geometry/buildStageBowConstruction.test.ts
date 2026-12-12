import assert from "node:assert/strict";
import { test } from "vitest";
import { buildStageBowConstruction } from "./buildStageBowConstruction";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = 0.0254;
const POUND_FORCE: number = 0.45359237 * 9.80665;

function bow(kind: "longbow" | "recurve" | "horseBow", params: Parameters<typeof buildStageBowConstruction>[1], seed: number) {
  let drawn: Readonly<Record<string, number | undefined>> = {};
  requireArchetypeFixture(buildStageBowConstruction(kind, params, seed, (builder, d) => {
    drawn = d;
    builder.ball("stave", 0.01, { x: 0, y: 0.01, z: 0 });
    return builder.build(1);
  }));
  return drawn;
}

test("draws a recurve's brace in its own model's band and takes the model's length", (): void => {
  for (const seed of [0, 1, 2, 3]) {
    const short = bow("recurve", { model: "hoyt68" }, seed);
    const long = bow("recurve", { model: "hoyt70" }, seed);
    assert.equal(short.length, 68 * INCH);
    assert.equal(long.length, 70 * INCH);
    const low: number = short.brace ?? Number.NaN;
    const high: number = long.brace ?? Number.NaN;
    assert.ok(low >= 8.5 * INCH && low <= 9 * INCH, `${seed}`);
    assert.ok(high >= 8.75 * INCH && high <= 9.5 * INCH, `${seed}`);
  }
});

test("takes a longbow's mass and draw whole and a horse bow's draw from the chosen weight", (): void => {
  const longbow = bow("longbow", { model: "s3" }, 1);
  assert.equal(longbow.mass, 0.785);
  assert.ok(Math.abs((longbow.draw ?? Number.NaN) - 141 * POUND_FORCE) <= 1e-12);
  const horse = bow("horseBow", { model: "zenith", weight: "lb30" }, 1);
  assert.ok(Math.abs((horse.draw ?? Number.NaN) - 30 * POUND_FORCE) <= 1e-12);
  assert.equal(horse.mass, 0.315);
});
