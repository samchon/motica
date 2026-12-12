import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieVector3Tuple, IAutoMovieHumanBodyCalibration, IAutoMovieHumanChainRings, IAutoMovieHumanLimbFrame, IAutoMovieLoftChain } from "@automovie/interface";

import { humanLimbFrameLayers } from "../../kinematics/limb-frame/humanLimbFrameLayers";
import { humanBindingInputsRings } from "./humanBindingInputsRings";

function accepted(...args: Parameters<typeof humanBindingInputsRings>): NonNullable<ReturnType<typeof humanBindingInputsRings>["value"]> {
  const result: ReturnType<typeof humanBindingInputsRings> = humanBindingInputsRings(...args);
  assert.ok(result.success);
  return result.value;
}

describe("humanBindingInputsRings", () => {
  const calibration: IAutoMovieHumanBodyCalibration = {
    stature: 1750,
    chains: [column("trunk", [800, 1100]), column("leg.left", [100, 400, 700])],
    events: [],
    poles: [],
    apertures: [],
    eyes: [],
  };

  test("samples every chain at its layer stations and 48 phases, in the calibration's order", () => {
    const rings: IAutoMovieHumanChainRings[] = accepted(calibration, null);
    assert.deepEqual(rings.map((r: IAutoMovieHumanChainRings): string => r.chain), ["trunk", "leg.left"]);
    const [, leg]: IAutoMovieHumanChainRings[] = rings;
    assert.ok(leg !== undefined);
    assert.deepEqual(leg.stations, [100, 400, 700]);
    assert.equal(leg.phases, 48);
    assert.equal(leg.points.length, 3 * 48 * 3);
    // Each ring lies in its horizontal section.
    for (let k: number = 0; k < 3 * 48; ++k)
      assert.ok(Math.abs((leg.points[3 * k + 1] ?? NaN) - 300 * Math.floor(k / 48) - 100) <= 1e-9, `${k}`);
  });

  test("keeps each ring's radius about the axis", () => {
    const [trunk]: IAutoMovieHumanChainRings[] = accepted(calibration, null);
    assert.ok(trunk !== undefined);
    for (let k: number = 0; k < 2 * 48; ++k) {
      const radius: number = Math.hypot(trunk.points[3 * k] ?? NaN, trunk.points[3 * k + 2] ?? NaN);
      assert.ok(Math.abs(radius - 100) <= 2, `${radius}`);
    }
  });

  test("keeps only the chains whose name the pattern matches", () => {
    assert.deepEqual(
      accepted(calibration, /^leg\./).map((r: IAutoMovieHumanChainRings): string => r.chain),
      ["leg.left"],
    );
  });
});

/** A vertical chain of round sections of radius 100 mm about the y axis at the given heights. */
function column(name: string, stations: number[]): IAutoMovieLoftChain {
  const count: number = 16;
  const samples: IAutoMovieHumanLimbFrame.ISample[] = stations.map(
    (station: number): IAutoMovieHumanLimbFrame.ISample => ({
      station,
      frame: { origin: [0, station, 0], u: [1, 0, 0], v: [0, 0, 1] },
      ring: Array.from({ length: count }, (_: unknown, m: number): AutoMovieVector3Tuple => {
        const phase: number = (2 * Math.PI * m) / count;
        return [100 * Math.cos(phase), station, 100 * Math.sin(phase)];
      }),
    }),
  );
  return { name, basis: "spline", order: count, samples: count, rule: "arclength", layers: humanLimbFrameLayers(samples, count) };
}
