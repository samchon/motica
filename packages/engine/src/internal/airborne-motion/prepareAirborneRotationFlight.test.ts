import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieIntegrateMotionTrajectory } from "@automovie/interface";

import { AutoMovieEngineMotionTrajectory } from "../../motion/AutoMovieEngineMotionTrajectory";
import { prepareAirborneRotationFlight } from "./prepareAirborneRotationFlight";

describe("prepareAirborneRotationFlight", (): void => {
  test("slices packed trajectory state triples into variation vectors and reads trajectory orientation", (): void => {
    const trajectory: IAutoMovieIntegrateMotionTrajectory.ITrajectory =
      AutoMovieEngineMotionTrajectory.integrateMotionTrajectory({
        start: 0,
        end: 1,
        h: 0.25,
        q0: { x: 0, y: 0, z: 0, w: 1 },
        x0: [0, 0, 0, 0, 0, 0],
        f: (): IAutoMovieIntegrateMotionTrajectory.IRate => ({
          w: { x: 0, y: 0, z: Math.PI },
          dx: [1, 2, 3, -4, -5, -6],
        }),
      }).value;

    const flight = prepareAirborneRotationFlight(trajectory, 2);
    assert.equal(flight.start, 0);
    assert.equal(flight.end, 1);

    const qHalf = flight.orientation(0.5);
    assert.ok(Math.abs(qHalf.z - Math.SQRT1_2) <= 1e-9 && Math.abs(qHalf.w - Math.SQRT1_2) <= 1e-9);

    const vars = flight.variations(0.5);
    assert.equal(vars.length, 2);
    assert.ok(Math.abs(vars[0]!.x - 0.5) <= 1e-12 && Math.abs(vars[0]!.y - 1) <= 1e-12 && Math.abs(vars[0]!.z - 1.5) <= 1e-12);
    assert.ok(Math.abs(vars[1]!.x + 2) <= 1e-12 && Math.abs(vars[1]!.y + 2.5) <= 1e-12 && Math.abs(vars[1]!.z + 3) <= 1e-12);
  });
});
