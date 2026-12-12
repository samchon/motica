
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { prepareFormationTrajectoryFrame } from "./prepareFormationTrajectoryFrame";

describe("prepareFormationTrajectoryFrame", () => {
  test("interpolates between keys and holds the ends on out-of-order reads", () => {
    const read = requireMotionValue(prepareFormationTrajectoryFrame({
      kind: "trajectory",
      samples: [
        { time: 2, x: 1, y: 2, z: 3 },
        { time: 4, x: 5, y: 4, z: 3 },
        { time: 5, x: 5, y: 4, z: 7 },
      ],
    }));

    assert.deepEqual(read(6), { at: { x: 5, y: 4, z: 7 }, heading: 0 });
    assert.deepEqual(read(3), { at: { x: 3, y: 3, z: 3 }, heading: 90 });
    assert.deepEqual(read(1), { at: { x: 1, y: 2, z: 3 }, heading: 90 });
    assert.deepEqual(read(4), { at: { x: 5, y: 4, z: 3 }, heading: 0 });
    assert.deepEqual(read(3), { at: { x: 3, y: 3, z: 3 }, heading: 90 });
  });

  test("faces the first movement before departure and keeps the previous heading at a stop", () => {
    const read = requireMotionValue(prepareFormationTrajectoryFrame({
      kind: "trajectory",
      samples: [
        { time: 0, x: 0, y: 0, z: 0 },
        { time: 1, x: 0, y: 0, z: 0 },
        { time: 2, x: -1, y: 0, z: 0 },
        { time: 3, x: -1, y: 0, z: 0 },
        { time: 4, x: -1, y: 0, z: 1 },
      ],
    }));

    assert.equal(read(0.5).heading, -90);
    assert.equal(read(2.5).heading, -90);
    assert.equal(read(3).heading, 0);
  });

  test("turns through 180 degrees on the short arc between authored headings", () => {
    const read = requireMotionValue(prepareFormationTrajectoryFrame({
      kind: "trajectory",
      samples: [
        { time: 0, x: 0, y: 0, z: 0, heading: 175 },
        { time: 2, x: 0, y: 0, z: 2, heading: -175 },
      ],
    }));

    assert.deepEqual(read(1), { at: { x: 0, y: 0, z: 1 }, heading: 180 });
    assert.equal(read(0.5).heading, 177.5);
  });

  test("rejects a trajectory without samples and holds a single authored key", () => {
    assert.equal(readMotionFinding(prepareFormationTrajectoryFrame({ kind: "trajectory", samples: [] })).path, "frame.samples");
    const read = requireMotionValue(prepareFormationTrajectoryFrame({
      kind: "trajectory",
      samples: [{ time: 2, x: 1, y: 2, z: 3, heading: 30 }],
    }));
    assert.deepEqual(read(5), { at: { x: 1, y: 2, z: 3 }, heading: 30 });
  });
});
