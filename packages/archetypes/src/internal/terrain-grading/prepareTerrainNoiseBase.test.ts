import assert from "node:assert/strict";
import { assertArchetypeRefusalReason } from "../test/archetypes/assertArchetypeRefusalReason";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import type { ITerrainBase } from "./ITerrainBase";
import { test } from "vitest";
import type { IAutoMovieEnvironmentModule, IAutoMovieTerrainRecipeReliefNoise, IAutoMovieTransform } from "@automovie/interface";

import { prepareTerrainNoiseBase } from "./prepareTerrainNoiseBase";

function context(seed: number): IAutoMovieEnvironmentModule.IContext {
  const frame: IAutoMovieTransform = { translation: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } };
  return { id: "terrain", seed, frame, anchor: () => ({ success: true, value: frame }) };
}

test("stays within the amplitude about its mean and reproduces from the same seed", (): void => {
  const relief: IAutoMovieTerrainRecipeReliefNoise = { kind: "noise", amplitude: 0.8, wavelength: 32 };
  const noise: ITerrainBase = requireArchetypeFixture(prepareTerrainNoiseBase(context(3), relief, 5));
  const again: ITerrainBase = requireArchetypeFixture(prepareTerrainNoiseBase(context(3), relief, 5));
  for (let k: number = 0; k < 20; ++k) {
    const point = { x: 7.3 * k, z: 11.1 * k };
    const height: number = noise.sample(point);
    assert.ok(Math.abs(height - 5) <= 0.8, `${height}`);
    assert.equal(again.sample(point), height);
  }
  assert.equal(noise.rule, undefined);
});

test("changes with the seed and does not repeat one wavelength along", (): void => {
  // Rolling relief repeats every wavelength; noise of three octaves must not.
  const relief: IAutoMovieTerrainRecipeReliefNoise = { kind: "noise", amplitude: 3, wavelength: 40, octaves: 3 };
  const noise: ITerrainBase = requireArchetypeFixture(prepareTerrainNoiseBase(context(1), relief, 0));
  const other: ITerrainBase = requireArchetypeFixture(prepareTerrainNoiseBase(context(2), relief, 0));
  let shift: number = 0;
  let reseeded: number = 0;
  for (let k: number = 0; k < 64; ++k) {
    const point = { x: 0.3 + 0.3 * k, z: 20 };
    shift += Math.abs(noise.sample({ ...point, x: point.x + 40 }) - noise.sample(point));
    reseeded += Math.abs(other.sample(point) - noise.sample(point));
  }
  assert.ok(shift / 64 > 0.3, `${shift / 64}`);
  assert.ok(reseeded > 0);
});

test("samples its finest octave eight times per wavelength and names it in its advice", (): void => {
  // Four octaves of a 32 m wavelength reach 4 m: a 0.5 m first pitch.
  const four: ITerrainBase = requireArchetypeFixture(prepareTerrainNoiseBase(context(3), { kind: "noise", amplitude: 1, wavelength: 32 }, 0));
  assert.equal(four.pitch, 0.5);
  assert.match(four.advice ?? "", /finest wavelength is 4 m/);
  assert.equal(requireArchetypeFixture(prepareTerrainNoiseBase(context(3), { kind: "noise", amplitude: 1, wavelength: 32, octaves: 1 }, 0)).pitch, 4);
});

test("refuses a nonpositive amplitude or wavelength, octaves outside 1 to 8 and roughness outside (0, 1)", (): void => {
  const cases: [IAutoMovieTerrainRecipeReliefNoise, RegExp][] = [
    [{ kind: "noise", amplitude: 0, wavelength: 32 }, /positive noise amplitude: 0/],
    [{ kind: "noise", amplitude: 1, wavelength: -1 }, /positive noise wavelength: -1/],
    [{ kind: "noise", amplitude: 1, wavelength: 32, octaves: 9 }, /octaves to be an integer from 1 to 8: 9/],
    [{ kind: "noise", amplitude: 1, wavelength: 32, roughness: 1 }, /roughness strictly between 0 and 1: 1/],
  ];
  for (const [relief, message] of cases) assertArchetypeRefusalReason(prepareTerrainNoiseBase(context(3), relief, 0), message);
});
