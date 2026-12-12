import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanFormationPath } from "@automovie/interface";


import { lay } from "./lay";
import { normalizeHeading } from "./normalizeHeading";
import { normalizeSpeed } from "./normalizeSpeed";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

describe("formation path", () => {
  const path: IAutoMovieMotionHumanFormationPath = {
    kind: "path",
    via: [
      { x: 0, y: 5, z: 0 },
      { x: 0, y: 5, z: 2 },
      { x: 2, y: 5, z: 2 },
    ],
    start: 3,
    speed: 1,
  };

  test("accelerates and stops on the authored path while turning continuously across the corner", () => {
    const laid = requireMotionValue(lay(path, 1, 1));
    assert.equal(laid.length, 4);
    assert.equal(laid.end, 8);

    // With one second of acceleration and braking, three seconds are spent at 1 m/s.
    assert.deepEqual(laid.at(2), { at: { x: 0, y: 0, z: 0 }, heading: 0 });
    assert.deepEqual(laid.at(5), { at: { x: 0, y: 0, z: 1.5 }, heading: 0 });
    assert.deepEqual(laid.at(5.5), { at: { x: 0, y: 0, z: 2 }, heading: 45 });
    assert.deepEqual(laid.at(6), { at: { x: 0.5, y: 0, z: 2 }, heading: 90 });
    assert.deepEqual(laid.at(10), { at: { x: 2, y: 0, z: 2 }, heading: 90 });
  });

  test("keeps an authored fixed heading through the corner", () => {
    const laid = requireMotionValue(lay({ ...path, heading: -30 }, 1, 1));
    assert.equal(laid.at(5.5).heading, -30);
    assert.equal(laid.at(7).heading, -30);
  });

  test("identifies the failing path input when distance or speed is insufficient", () => {
    const failures = [
      ["frame.via", lay({ ...path, via: [path.via[0]!, path.via[0]!] }, 1, 1)],
      ["frame.speed", lay({ ...path, speed: 0 }, 1, 1)],
      ["frame.speed.marks", lay({ ...path, speed: { marks: [{ time: 3, speed: 4 }] } }, 1, 1)],
    ] as const;
    for (const [axis, failed] of failures) {
      assert.ok(!failed.success && failed.value === null);
      assert.deepEqual([failed.errors[0]?.axis, failed.errors[0]?.kind], [axis, "parameter"]);
    }
  });

  test("normalizes speed and heading shorthands while retaining tagged inputs", () => {
    assert.deepEqual(normalizeSpeed(1), { type: "cruise", speed: 1 });
    const marks = [{ time: 3, speed: 1 }];
    assert.deepEqual(normalizeSpeed({ marks }), { type: "marks", marks });
    const tagged = { type: "marks", marks } as const;
    assert.equal(normalizeSpeed(tagged), tagged);
    assert.deepEqual(normalizeHeading(undefined), { type: "along" });
    assert.deepEqual(normalizeHeading("along"), { type: "along" });
    assert.deepEqual(normalizeHeading(-30), { type: "fixed", heading: -30 });
    const fixed = { type: "fixed", heading: 15 } as const;
    assert.equal(normalizeHeading(fixed), fixed);
  });
});
