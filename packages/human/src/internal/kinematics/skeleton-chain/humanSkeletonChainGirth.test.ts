import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieVector3Tuple, IAutoMovieHumanLimbFrame, IAutoMovieLoftChain } from "@automovie/interface";

import { humanLimbFrameLayers } from "../limb-frame/humanLimbFrameLayers";
import { humanSkeletonChainGirth } from "./humanSkeletonChainGirth";

function accepted(...args: Parameters<typeof humanSkeletonChainGirth>): NonNullable<ReturnType<typeof humanSkeletonChainGirth>["value"]> {
  const result: ReturnType<typeof humanSkeletonChainGirth> = humanSkeletonChainGirth(...args);
  assert.ok(result.success);
  return result.value;
}

describe("humanSkeletonChainGirth", () => {
  test("gives a round section's radius as its perimeter over two pi", () => {
    // The 96-gon inscribed in a circle loses under 0.1% of its perimeter, and the spline section
    // through 16 points of the circle stays within 2% of it.
    const girth: number = accepted(column(5), 10);
    assert.ok(Math.abs(girth - 5) <= 0.1, `${girth}`);
  });

  test("scales with the section", () => {
    const at: number = 7;
    assert.ok(Math.abs(accepted(column(10), at) - 2 * accepted(column(5), at)) <= 1e-9);
  });

  test("clamps a station before or past the chain to its end sections", () => {
    const chain: IAutoMovieLoftChain = column(5);
    assert.equal(accepted(chain, -3), accepted(chain, 0));
    assert.equal(accepted(chain, 40), accepted(chain, 20));
  });
});

/** A vertical column of round sections of the given radius at stations 0, 10 and 20, its axis on the y axis. */
function column(radius: number): IAutoMovieLoftChain {
  const count: number = 16;
  const samples: IAutoMovieHumanLimbFrame.ISample[] = [0, 10, 20].map(
    (station: number): IAutoMovieHumanLimbFrame.ISample => ({
      station,
      frame: { origin: [0, station, 0], u: [1, 0, 0], v: [0, 0, 1] },
      ring: Array.from({ length: count }, (_: unknown, m: number): AutoMovieVector3Tuple => {
        const phase: number = (2 * Math.PI * m) / count;
        return [radius * Math.cos(phase), station, radius * Math.sin(phase)];
      }),
    }),
  );
  return { name: "column", basis: "spline", order: count, samples: count, rule: "arclength", layers: humanLimbFrameLayers(samples, count) };
}
