import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionConveyor, IAutoMovieVector3 } from "@automovie/interface";

import { conveyorPrepare } from "./conveyorPrepare";

/**
 * An escalator loop in the YZ plane: a 1 m lower landing, a 3-4-5 incline, a
 * 1 m upper landing, a 3-4-5 descent and a 10 m return, 22 m around.
 */
const PATH: readonly IAutoMovieVector3[] = [
  { x: 0, y: 0, z: 0 },
  { x: 0, y: 0, z: 1 },
  { x: 0, y: 3, z: 5 },
  { x: 0, y: 3, z: 6 },
  { x: 0, y: 0, z: 10 },
];

describe("conveyorPrepare", () => {
  test("reads tangent-turned links in a batch bit for bit as their own frames, both ways round", () => {
    for (const speed of [0.7, -0.7]) {
      const band: IAutoMovieMotionConveyor.IPrepared = prepared(speed);
      assert.equal(band.length, 22);
      const stations: number[] = Array.from({ length: 64 }, (_, i: number) => (band.length * i) / 64);
      const read = band.prepareStations(stations);
      for (const t of [0, 1.3, 9.75, 31.4, -12])
        assert.deepEqual(read(t), stations.map((station: number) => band.frame(station)(t)));
    }
  });

  test("turns a link on the incline to its 3-4-5 grade", () => {
    // At station 3.5, halfway up the incline, the tangent is (0, 3, 4) / 5.
    const [link] = prepared(1).prepareStations([3.5])(0);
    assert.deepEqual(link!.translation, { x: 0, y: 1.5, z: 3 });
    const { x, y, z, w } = link!.rotation;
    // The link's +Z, turned by its quaternion, is the incline's unit tangent.
    const forward: IAutoMovieVector3 = {
      x: 2 * (x * z + w * y),
      y: 2 * (y * z - w * x),
      z: 1 - 2 * (x * x + y * y),
    };
    assert.ok(Math.abs(forward.x) <= 1e-12 && Math.abs(forward.y - 0.6) <= 1e-12 && Math.abs(forward.z - 0.8) <= 1e-12);
  });

  test("refuses a path of one vertex and a path with no length", () => {
    const orientation: IAutoMovieMotionConveyor.IOrientation = { type: "level" };
    const travel = (t: number): number => t;
    const single = conveyorPrepare({ path: [PATH[0]!], travel, orientation });
    const still = conveyorPrepare({ path: [PATH[0]!, { ...PATH[0]! }], travel, orientation });
    assert.deepEqual([single.success, still.success], [false, false]);
    if (single.success || still.success) assert.fail("both paths violate the authored loop contract");
    assert.deepEqual([single, still].map(({ errors }) => {
      const error = errors[0]!;
      return [error.domain, error.path, error.value, error.reason];
    }), [
      ["constraint", "$input.path", 1, "a closed path needs two vertices, not 1"],
      ["constraint", "$input.path", 2, "the closed path has no length"],
    ]);
  });
});

function prepared(speed: number): IAutoMovieMotionConveyor.IPrepared {
  const result = conveyorPrepare({
    path: PATH,
    travel: (t: number): number => speed * t,
    orientation: { type: "tangent", axis: { x: 1, y: 0, z: 0 } },
  });
  if (!result.success) throw new Error(result.errors[0]!.reason);
  return result.value;
}
