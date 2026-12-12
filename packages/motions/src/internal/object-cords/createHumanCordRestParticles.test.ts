import assert from "node:assert/strict";
import { test } from "vitest";
import { createHumanCordRestParticles } from "./createHumanCordRestParticles";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

test("projects gravity sideways off the span before placing the sag", () => {
  const rest: number[] = requireMotionValue(createHumanCordRestParticles(
    "strap",
    { from: { x: 1, y: 2, z: 3 }, to: { x: 7, y: 2, z: 3 } },
    10,
    2,
    { x: 100, y: -3, z: -4 },
  ));

  // A 6 m chord gives 4 m of sag in each 3-4-5 triangle. Gravity's
  // perpendicular components split that sag into -2.4 m and -3.2 m.
  const expected = [1, 2, 3, 4, -0.4, -0.2, 7, 2, 3];
  assert.equal(rest.length, expected.length);
  expected.forEach((value, index) =>
    assert.ok(Math.abs(rest[index]! - value) <= 1e-12),
  );
});

test("places the unevenly split links on a repeatable perpendicular to vertical gravity", () => {
  const rest: number[] = requireMotionValue(createHumanCordRestParticles(
    "strap",
    { from: { x: 0, y: 0, z: 0 }, to: { x: 0, y: 6, z: 0 } },
    10,
    3,
    { x: 0, y: -10, z: 0 },
  ));

  // The ordered basis chooses +X. One link reaches the sag and two rise to the end.
  const expected = [0, 0, 0, 4, 3, 0, 2, 4.5, 0, 0, 6, 0];
  assert.equal(rest.length, expected.length);
  expected.forEach((value, index) =>
    assert.ok(Math.abs(rest[index]! - value) <= 1e-12),
  );
});

test("hangs a vee whose arms halve the cord, sagging straight down under vertical gravity", () => {
  const rest: number[] = requireMotionValue(createHumanCordRestParticles(
    "cord",
    { from: { x: 0, y: 1, z: 0 }, to: { x: 0.6, y: 1, z: 0 } },
    1,
    4,
    { x: 0, y: -9.81, z: 0 },
  ));

  // A 1 m cord over a 0.6 m chord: arms of 0.5 m with a 0.3 m run sag 0.4 m
  // (3-4-5), and four links put one point at each arm's middle.
  const expected = [0, 1, 0, 0.15, 0.8, 0, 0.3, 0.6, 0, 0.45, 0.8, 0, 0.6, 1, 0];
  assert.equal(rest.length, expected.length);
  expected.forEach((value, index) =>
    assert.ok(Math.abs(rest[index]! - value) <= 1e-12),
  );
});

test("refuses ends farther apart than the cord and one end on the other", () => {
  for (const to of [{ x: 2, y: 1, z: 0 }, { x: 0, y: 1, z: 0 }])
    assert.equal(readMotionFinding(createHumanCordRestParticles(
      "cord",
      { from: { x: 0, y: 1, z: 0 }, to },
      1,
      4,
      { x: 0, y: -9.81, z: 0 },
    )).axis, "span");
});
