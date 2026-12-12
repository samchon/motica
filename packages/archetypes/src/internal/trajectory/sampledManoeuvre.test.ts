import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { sampledManoeuvre } from "./sampledManoeuvre";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

/** A path that records the fractions it is read at, and stands at (u, 2u, -u). */
interface IPathObservations {
  fractions: number[];
  at: (u: number) => IAutoMovieVector3;
}

function recorder(): IPathObservations {
  const fractions: number[] = [];
  return {
    fractions,
    at: (u: number): IAutoMovieVector3 => {
      fractions.push(u);
      return { x: u, y: 2 * u, z: -u };
    },
  };
}

test("samples every step from the start and closes on the end, reading the path at its window fraction", (): void => {
  const path = recorder();
  const samples = requireArchetypeFixture(sampledManoeuvre(1, 2, 0.25, path.at));
  assert.deepEqual(samples.map(({ time }) => time), [1, 1.25, 1.5, 1.75, 2]);
  assert.deepEqual(path.fractions, [0, 0.25, 0.5, 0.75, 1]);
  assert.deepEqual(samples[2], { time: 1.5, x: 0.5, y: 1, z: -0.5 });
});

test("closes a step that does not divide the window on the end exactly", (): void => {
  const path = recorder();
  const samples = requireArchetypeFixture(sampledManoeuvre(0, 1, 0.3, path.at));
  assert.equal(samples.length, 5);
  assert.deepEqual(samples.at(-1), { time: 1, x: 1, y: 2, z: -1 });
  assert.equal(path.fractions.at(-1), 1);
  for (const [k, sample] of samples.entries()) if (k > 0) assert.ok(sample.time > (samples[k - 1]?.time ?? Infinity), `${k}`);
});

test("refuses a step that is not positive, which would never reach the end", (): void => {
  for (const step of [0, -0.1])
    assertArchetypeRefused(sampledManoeuvre(0, 1, step, recorder().at), {
      axis: "step",
      value: step,
      feasible: { kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "s" },
    }, `${step}`);
});

test("gives a window no longer than a step its two ends", (): void => {
  const path = recorder();
  assert.deepEqual(requireArchetypeFixture(sampledManoeuvre(3, 3.5, 1, path.at)).map(({ time }) => time), [3, 3.5]);
  assert.deepEqual(path.fractions, [0, 1]);
});
