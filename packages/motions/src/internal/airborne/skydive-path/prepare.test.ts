import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineGravity, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieMotionHumanSkydive, IAutoMovieVector3 } from "@automovie/interface";

import { FLARE } from "./FLARE";
import type { IAt } from "./IAt";
import type { IPath } from "./IPath";
import { OPEN } from "./OPEN";
import { prepare } from "./prepare";
import { SINK } from "./SINK";
import { TERMINAL } from "./TERMINAL";
import { TOUCH_FORWARD } from "./TOUCH_FORWARD";
import { TOUCH_SINK } from "./TOUCH_SINK";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

describe("skydive-path/prepare", () => {
  test("satisfies closed-form drag freefall, opening, canopy sink, flare, touchdown, and clamping", () => {
    const g: number = AutoMovieEngineGravity.STANDARD;
    const ground: number = 10;
    const hips: IAutoMovieVector3 = { x: 2, y: 1210, z: -5 };
    const params: IAutoMovieMotionHumanSkydive.IParams = {
      from: "aircraft",
      edge: "door",
      deploy: 400,
    };
    const path: IPath = requireMotionValue(prepare(params, hips, 0, ground));

    const expectedFall: number = 1200 - 400;
    const expectedDeploy: number =
      (TERMINAL / g) *
      Math.acosh(Math.exp((expectedFall * g) / (TERMINAL * TERMINAL)));
    const expectedSpeed: number =
      TERMINAL * Math.tanh((g * expectedDeploy) / TERMINAL);
    const expectedOpening: number = (OPEN * (expectedSpeed + SINK)) / 2;
    const expectedOpen: number = expectedDeploy + OPEN;
    const expectedFlare: number =
      expectedOpen + (400 - expectedOpening - FLARE) / SINK;
    const expectedTouchdown: number =
      expectedFlare + (2 * FLARE) / (SINK + TOUCH_SINK);

    assert.ok(Math.abs(path.deploy - expectedDeploy) < 1e-9);
    assert.ok(Math.abs(path.open - expectedOpen) < 1e-9);
    assert.ok(Math.abs(path.flare - expectedFlare) < 1e-9);
    assert.ok(Math.abs(path.touchdown - expectedTouchdown) < 1e-9);
    assert.ok(Math.abs(AutoMovieEngineVector3.length(path.landing) - TOUCH_FORWARD) < 1e-9);

    const start: IAt = path.at(0);
    assert.equal(start.phase, "freefall");
    assert.equal(start.ratio, 0);
    assert.deepEqual(start.hips, hips);

    const beforeStart: IAt = path.at(-5);
    assert.deepEqual(beforeStart.hips, start.hips);

    const midFreefall: IAt = path.at(path.deploy * 0.5);
    const expectedDrop: number =
      ((TERMINAL * TERMINAL) / g) *
      Math.log(Math.cosh((g * path.deploy * 0.5) / TERMINAL));
    assert.equal(midFreefall.phase, "freefall");
    assert.ok(Math.abs(midFreefall.hips.y - (hips.y - expectedDrop)) < 1e-9);

    const atOpening: IAt = path.at((path.deploy + path.open) * 0.5);
    assert.equal(atOpening.phase, "opening");
    assert.ok(Math.abs(atOpening.ratio - 0.5) < 1e-9);

    const atCanopy: IAt = path.at((path.open + path.flare) * 0.5);
    assert.equal(atCanopy.phase, "canopy");
    assert.ok(Math.abs(atCanopy.ratio - 0.5) < 1e-9);

    const atTouchdown: IAt = path.at(path.touchdown);
    assert.equal(atTouchdown.phase, "flare");
    assert.ok(Math.abs(atTouchdown.ratio - 1) < 1e-9);
    assert.ok(Math.abs(atTouchdown.hips.y - ground) < 1e-6);

    const afterTouchdown: IAt = path.at(path.touchdown + 10);
    assert.deepEqual(afterTouchdown.hips, atTouchdown.hips);
  });

  test("applies freefall turn and opposite-sign canopy toggle turns symmetrically", () => {
    const hips: IAutoMovieVector3 = { x: 0, y: 1000, z: 0 };
    const leftJump: IPath = requireMotionValue(prepare(
      {
        from: "cliff",
        edge: "lip",
        deploy: 300,
        turn: 15,
        toggles: [{ time: 2, side: "left", hold: 3 }],
      },
      hips,
      0,
      0,
    ));
    const rightJump: IPath = requireMotionValue(prepare(
      {
        from: "cliff",
        edge: "lip",
        deploy: 300,
        turn: -15,
        toggles: [{ time: 2, side: "right", hold: 3 }],
      },
      hips,
      0,
      0,
    ));
    const leftEnd: IAt = leftJump.at(leftJump.touchdown);
    const rightEnd: IAt = rightJump.at(rightJump.touchdown);
    assert.ok(Math.abs(leftEnd.heading + rightEnd.heading) < 1e-9);
    assert.ok(Math.abs(leftEnd.hips.x + rightEnd.hips.x) < 1e-6);
    assert.ok(Math.abs(leftEnd.hips.z - rightEnd.hips.z) < 1e-6);
  });

  test("refuses invalid deployment altitudes and overlapping or invalid toggle pulls", () => {
    const hips: IAutoMovieVector3 = { x: 0, y: 500, z: 0 };
    for (const deploy of [0, 600, 20]) {
      const rejected: ReturnType<typeof prepare> =
        prepare({ from: "cliff", edge: "lip", deploy }, hips, 0, 0);
      assert.equal(rejected.value, null);
      assert.equal(readMotionFinding(rejected).path, "deploy");
    }
    const overlap: ReturnType<typeof prepare> = prepare(
      {
        from: "cliff",
        edge: "lip",
        deploy: 300,
        toggles: [
          { time: 1, side: "left", hold: 3 },
          { time: 2.5, side: "right", hold: 2 },
        ],
      },
      hips,
      0,
      0,
    );
    assert.equal(overlap.value, null);
    assert.equal(readMotionFinding(overlap).path, "toggles[1]");
    const early: ReturnType<typeof prepare> = prepare(
      {
        from: "cliff",
        edge: "lip",
        deploy: 300,
        toggles: [{ time: -1, side: "left", hold: 1 }],
      },
      hips,
      0,
      0,
    );
    assert.equal(early.value, null);
    assert.equal(readMotionFinding(early).path, "toggles[0]");
  });
});
