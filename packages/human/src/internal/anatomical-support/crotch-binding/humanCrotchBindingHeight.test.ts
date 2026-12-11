import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieVector3Tuple, IAutoMovieHumanBodyCalibration, IAutoMovieHumanLimbFrame, IAutoMovieLoftChain } from "@automovie/interface";

import { humanLimbFrameLayers } from "../../kinematics/limb-frame/humanLimbFrameLayers";
import { humanCrotchBindingHeight } from "./humanCrotchBindingHeight";

function accepted(...args: Parameters<typeof humanCrotchBindingHeight>): NonNullable<ReturnType<typeof humanCrotchBindingHeight>["value"]> {
  const result: ReturnType<typeof humanCrotchBindingHeight> = humanCrotchBindingHeight(...args);
  assert.ok(result.success);
  return result.value;
}

describe("humanCrotchBindingHeight", () => {
  test("reads the trunk's lowest midline skin, scaled to metres", () => {
    // Round horizontal sections at 820, 900 and 1100 mm cross the median plane at their front and back.
    const height: number = accepted(body([column("trunk", [820, 900, 1100])]), 0.001);
    assert.ok(Math.abs(height - 0.82) <= 1e-12, `${height}`);
  });

  test("ignores every chain but the trunk", () => {
    const height: number = accepted(body([column("leg.left", [100, 500]), column("trunk", [820, 1100])]), 1);
    assert.ok(Math.abs(height - 820) <= 1e-9, `${height}`);
  });

  test("gives infinity for a body without a trunk", () => {
    assert.equal(accepted(body([column("leg.left", [100, 500])]), 0.001), Infinity);
  });
});

function body(chains: IAutoMovieLoftChain[]): IAutoMovieHumanBodyCalibration {
  return { stature: 1750, chains, events: [], poles: [], apertures: [], eyes: [] };
}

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
