import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineFilmTolerance, AutoMovieEngineGravity } from "@automovie/engine";
import type { IAutoMovieMotionHumanFlight } from "@automovie/interface";

import { prepare } from "./prepare";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

const G: number = AutoMovieEngineGravity.STANDARD;
const MASS: number = 60;
const BED: IAutoMovieMotionHumanFlight.IBed = {
  bed: { type: "world", transform: { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } } },
  keep: 0.5,
  push: 0.6,
  apex: 1,
  count: 3,
  stiffness: { linear: 5000, cubic: 0 },
};

test("grows each apex by the kept height plus the push, up to the asked apex", () => {
  // 0.6, then 0.5 · 0.6 + 0.6 = 0.9, then min(1, 0.45 + 0.6) = 1.
  const bounced: IAutoMovieMotionHumanFlight.IBounced =
    requireMotionValue(prepare(MASS, BED));
  assert.deepEqual(bounced.heights.map((h: number): number => Math.round(h * 1e12) / 1e12), [0.6, 0.9, 1]);
  bounced.heights.forEach((h: number, k: number): void => {
    // A projectile rises sqrt(2h/g) to its apex and as long back down.
    const rise: number = Math.sqrt((2 * h) / G);
    assert.ok(Math.abs(bounced.apexes[k]! - bounced.takeoffs[k]! - rise) <= 1e-12);
    assert.ok(Math.abs(bounced.touchdowns[k]! - bounced.takeoffs[k]! - 2 * rise) <= 1e-12);
  });
});

test("sinks a linear bed by the depth whose spring energy takes the fall", () => {
  // One bounce: the bed's (π/2)·depth/speed compression, then the 0.6 s rise
  // and 0.2 s hold follow the touchdown.
  const one: IAutoMovieMotionHumanFlight.IBounced =
    requireMotionValue(prepare(MASS, { ...BED, count: 1 }));
  const speed: number = Math.sqrt(2 * G * 0.6);
  const depth: number = ((one.duration - one.touchdowns[0]! - 0.8) * speed * 2) / Math.PI;
  // k·x²/2 = m·g·(h + x).
  assert.ok(Math.abs((5000 * depth ** 2) / 2 - MASS * G * (0.6 + depth)) <= 1e-6);
});

test("finds the cubic bed's depth within the refinement resolution", () => {
  const stiff: IAutoMovieMotionHumanFlight.IBed = { ...BED, count: 1, stiffness: { linear: 3000, cubic: 4e5 } };
  const one: IAutoMovieMotionHumanFlight.IBounced =
    requireMotionValue(prepare(MASS, stiff));
  const speed: number = Math.sqrt(2 * G * 0.6);
  const depth: number = ((one.duration - one.touchdowns[0]! - 0.8) * speed * 2) / Math.PI;
  const energy = (x: number): number => (3000 * x ** 2) / 2 + (4e5 * x ** 4) / 4 - MASS * G * (0.6 + x);
  const step: number = AutoMovieEngineFilmTolerance.REFINEMENT;
  // The residual changes sign within one refinement step of the depth.
  assert.ok(energy(depth - step) < 0 && energy(depth + step) > 0, `${depth}`);
});

test("refuses an apex beyond the bed's steady ceiling and a bed that keeps nothing", () => {
  // The steady apex is push / (1 − keep) = 1.2 m.
  assert.ok(prepare(MASS, { ...BED, apex: 1.2 }).success);
  assert.equal(readMotionFinding(prepare(MASS, { ...BED, apex: 1.3 })).path, "apex");
  assert.equal(readMotionFinding(prepare(MASS, { ...BED, keep: 0 })).path, "keep");
  assert.equal(readMotionFinding(prepare(MASS, { ...BED, count: 1.5 })).path, "count");
});
