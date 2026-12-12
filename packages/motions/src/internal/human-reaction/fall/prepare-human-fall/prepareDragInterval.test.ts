import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineGravity } from "@automovie/engine";

import { prepareDragInterval } from "./prepareDragInterval";

const G: number = AutoMovieEngineGravity.STANDARD;

test("follows the drag-free ballistic arc without drag", () => {
  const integrated: ReturnType<typeof prepareDragInterval> = prepareDragInterval(
    { position: { x: 1, y: 20, z: 2 }, velocity: { x: 3, y: 4, z: -1 } },
    2,
    (): number => 0,
  );
  assert.ok(integrated.success);
  const at: typeof integrated.value.at = integrated.value.at;
  for (const t of [0, 0.5, 1.3, 2]) {
    const state = at(t);
    assert.ok(Math.abs(state.position.x - (1 + 3 * t)) < 1e-4, `x ${t}`);
    assert.ok(Math.abs(state.position.y - (20 + 4 * t - (G * t * t) / 2)) < 1e-4, `y ${t}`);
    assert.ok(Math.abs(state.position.z - (2 - t)) < 1e-4, `z ${t}`);
    assert.ok(Math.abs(state.velocity.y - (4 - G * t)) < 1e-4, `vy ${t}`);
  }
});

test("matches the closed-form vertical fall under constant quadratic drag", () => {
  const k: number = 0.02;
  const s: number = Math.sqrt(G * k);
  const integrated: ReturnType<typeof prepareDragInterval> = prepareDragInterval(
    { position: { x: 0, y: 50, z: 0 }, velocity: { x: 0, y: 0, z: 0 } },
    3,
    (): number => k,
  );
  assert.ok(integrated.success);
  const at: typeof integrated.value.at = integrated.value.at;
  for (const t of [0.5, 1.5, 3]) {
    const state = at(t);
    assert.ok(Math.abs(state.position.y - (50 - Math.log(Math.cosh(s * t)) / k)) < 1e-4, `y ${t}`);
    assert.ok(Math.abs(state.velocity.y + Math.sqrt(G / k) * Math.tanh(s * t)) < 1e-4, `v ${t}`);
    assert.equal(state.position.x, 0);
  }
});

test("slows the horizontal speed monotonically under drag", () => {
  const integrated: ReturnType<typeof prepareDragInterval> = prepareDragInterval(
    { position: { x: 0, y: 0, z: 0 }, velocity: { x: 30, y: 0, z: 0 } },
    2,
    (t: number): number => 0.01 + 0.02 * t,
  );
  assert.ok(integrated.success);
  const at: typeof integrated.value.at = integrated.value.at;
  let previous: number = 30;
  for (let i: number = 1; i <= 8; ++i) {
    const vx: number = at(i / 4).velocity.x;
    assert.ok(vx < previous && vx > 0, `${i}`);
    previous = vx;
  }
});
