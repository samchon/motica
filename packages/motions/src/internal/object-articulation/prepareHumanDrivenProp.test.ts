import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { prepareHumanDrivenProp } from "./prepareHumanDrivenProp";
import { readMotionFinding } from "../test/motions/readMotionFinding";

describe("prepareHumanDrivenProp", () => {
  const identity = { x: 0, y: 0, z: 0, w: 1 };

  test("indexes provisional spans clipped by action end, freezes endpoints on settle, and refuses overlapping spans", () => {
    const driven = prepareHumanDrivenProp("cart");
    const sourceA = { end: 2.0 };
    const sourceB = { end: 5.0 };

    driven.replace(sourceA, [
      {
        start: 0.5,
        end: 3.0,
        frame: (t) => ({ position: { x: 0, y: 0, z: 2 * t }, rotation: identity }),
      },
    ]);
    assert.equal(driven.at(0.2), undefined);
    // Clipped to sourceA.end = 2.0
    assert.equal(driven.at(1.0)?.end, 2.0);

    driven.replace(sourceB, [
      {
        start: 2.0,
        end: 4.0,
        frame: (t) => ({ position: { x: 0, y: 0, z: 4 + (t - 2) }, rotation: identity }),
      },
    ]);
    assert.ok(driven.admit().success);
    assert.ok(driven.settle().success);
    assert.equal(driven.spans().length, 2);
    // Past span end (t = 6.0 >= 4.0), holds the settled endpoint at t = 4.0 => z = 6.
    assert.ok(vclose(driven.at(6.0)!.frame(6.0).position, { x: 0, y: 0, z: 6 }, 1e-12));

    // Overlapping span [1.5, 3.0] collides with [0.5, 2.0].
    driven.replace(sourceB, [
      {
        start: 1.5,
        end: 3.0,
        frame: () => ({ position: { x: 0, y: 0, z: 0 }, rotation: identity }),
      },
    ]);
    const conflict: ReturnType<typeof readMotionFinding> = readMotionFinding(driven.admit());
    assert.equal(conflict.kind, "channel");
    assert.equal(conflict.axis, "props.cart.track");
    assert.equal(conflict.location?.filmTime, 1.5);
    assert.equal(driven.at(1.75)?.start, 0.5);
    assert.equal(readMotionFinding(driven.settle()).axis, conflict.axis);
    assert.equal(driven.spans().length, 1);
    assert.ok(vclose(driven.at(3)!.frame(3).position, { x: 0, y: 0, z: 4 }, 1e-12));
  });
});
