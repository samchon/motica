import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { requireMotionValue } from "../../../test/motions/requireMotionValue";
import { trajectory } from "./trajectory";

describe("trajectory", () => {
  const identity = { x: 0, y: 0, z: 0, w: 1 };
  const start = { position: { x: -0.25, y: 0, z: 0 }, rotation: identity };

  test("computes opening ready time, rigid pivot rotation, and walker vs cane swing durations", () => {
    const walkerTraj = requireMotionValue(trajectory(start, {
      prop: "walker",
      kind: "walker",
      origin: { x: 0, y: 0, z: 0 },
      stations: [{ x: 0, z: 0.3, turn: 90, duration: 1.8, pause: 0.4 }],
    }));
    assert.ok(nclose(walkerTraj.ready, 0.45, 1e-12));
    assert.equal(walkerTraj.moves.length, 1);
    const move = walkerTraj.moves[0]!;
    assert.ok(nclose(move.start, 0.45, 1e-12));
    assert.ok(nclose(move.end, 0.45 + 0.6, 1e-12));
    // Rotating start (-0.25, 0, 0) by +90 deg around +Y gives (0, 0, 0.25), plus (0, 0, 0.3) => (0, 0, 0.55).
    assert.ok(vclose(move.to.position, { x: 0, y: 0, z: 0.55 }, 1e-9));
    assert.deepEqual(move.pause, { start: 2.25, end: 2.65 });

    const caneTraj = requireMotionValue(trajectory(start, {
      prop: "cane",
      kind: "cane",
      stations: [{ x: 0, z: 0.3, duration: 1.8 }],
    }));
    // Cane move duration = (1.8 / 2) * (2 / 3) = 0.6
    assert.ok(nclose(caneTraj.moves[0]!.end - caneTraj.moves[0]!.start, 0.6, 1e-12));
    assert.equal(caneTraj.moves[0]!.pause, undefined);
  });

  test("reports invalid stations and retains the admitted route", () => {
    const empty = trajectory(start, { prop: "cane", kind: "cane", stations: [] });
    assert.ok(!empty.success);
    assert.equal(empty.value, null);
    assert.equal(empty.errors[0]?.path, "stations");

    const zero = trajectory(start, {
      prop: "cane",
      kind: "cane",
      stations: [{ x: 0, z: 0.2, duration: 0 }],
    });
    assert.ok(!zero.success);
    assert.equal(zero.value, null);
    assert.deepEqual(
      zero.errors.map(({ kind, path, value }) => [kind, path, value]),
      [["parameter", "stations[0].duration", 0]],
    );
    assert.deepEqual(zero.errors[0]?.feasible, {
      kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum",
    });
    const incomplete: ReturnType<typeof trajectory> = trajectory(start, {
      prop: "cane",
      kind: "cane",
      stations: [
        { x: 0, z: 0.2, duration: 1.8 },
        { x: 0, z: 0.5, duration: 0 },
      ],
    });
    assert.ok(!incomplete.success && incomplete.value !== null);
    assert.deepEqual(
      incomplete.errors.map(({ kind, path }) => [kind, path]),
      [["parameter", "stations[1].duration"]],
    );
    assert.equal(incomplete.value.moves.length, 1);
    assert.equal(incomplete.value.moves[0]?.to.position.z, 0.2);

    const collapsedHold: ReturnType<typeof trajectory> = trajectory(start, {
      prop: "cane",
      kind: "cane",
      stations: [{ x: 0, z: 0.2, duration: 2 ** 54, pause: 1 }],
    });
    assert.ok(!collapsedHold.success);
    assert.deepEqual(
      collapsedHold.errors.map(({ kind, path }) => [kind, path]),
      [["parameter", "stations[0].pause"]],
    );
  });
});
