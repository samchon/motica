import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieAffordance } from "@automovie/interface";

import { prepareInstrumentStringContact } from "./prepareInstrumentStringContact";

import { testAffordance } from "../test/motions/testAffordance";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

const LENGTH: number = 0.65;
const STRING: IAutoMovieAffordance = testAffordance("string1", "bar", { x: 0, y: 0, z: 0 }, undefined, { length: LENGTH });
const ACROSS = { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 };

function contact(...others: IAutoMovieAffordance[]): ReturnType<typeof prepareInstrumentStringContact> {
  return prepareInstrumentStringContact(
    new Map([STRING, ...others].map((item): [string, IAutoMovieAffordance] => [item.id, item])),
    STRING,
  );
}

function assertRefusal(result: ReturnType<ReturnType<typeof contact>["sound"]>, axisValue: string): void {
  const error: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
  assert.deepEqual([error.kind, error.value], ["affordance", axisValue]);
}

test("stops a bare string midway between equal-tempered frets", () => {
  // Fret n lies L (1 - 2^(-n / 12)) from the nut, and the nut at -L / 2.
  const fret = (n: number): number => LENGTH * (1 - 2 ** (-n / 12));
  const string = contact();
  for (const n of [1, 5, 12]) {
    const expected: number = -LENGTH / 2 + (fret(n - 1) + fret(n)) / 2;
    assert.ok(Math.abs(requireMotionValue(string.stop(n)) - expected) < 1e-12, `fret ${n}`);
  }
});

test("stops a fretted string where the fret bar crosses it", () => {
  const string = contact(testAffordance("fret1", "bar", { x: -0.2, y: 0, z: 0 }, ACROSS, { length: 0.05 }));
  assert.ok(Math.abs(requireMotionValue(string.stop(1)) - -0.2) < 1e-12);
  assertRefusal(string.stop(2), "fret2");
});

test("refuses a fret bar that runs along the string", () => {
  const string = contact(
    testAffordance("fret1", "bar", { x: -0.2, y: 0, z: 0 }, ACROSS, { length: 0.05 }),
    testAffordance("fret2", "bar", { x: -0.1, y: 0, z: 0 }, undefined, { length: 0.05 }),
  );
  assertRefusal(string.stop(2), "fret2");
});

test("sounds a quarter length off centre without a soundboard", () => {
  assert.equal(requireMotionValue(contact().sound()), LENGTH / 4);
});

test("sounds over the soundboard centre's projection, inside the string", () => {
  assert.ok(Math.abs(requireMotionValue(contact(testAffordance("body", "surface", { x: 0.1, y: 0.05, z: 0 })).sound()) - 0.1) < 1e-12);
  assertRefusal(contact(testAffordance("body", "surface", { x: 0.4, y: 0, z: 0 })).sound(), "body");
});
