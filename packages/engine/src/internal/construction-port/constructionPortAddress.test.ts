import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieConstructionPortLoop } from "@automovie/interface";


import { constructionPortAddress } from "./constructionPortAddress";

describe("constructionPortAddress", () => {
  // Centre 250 mm at phase 1, semi-axes 125 mm and 0.5 rad.
  const loop = (sense: 1 | -1): IAutoMovieConstructionPortLoop => ({
    centre: { station: 0.25, phase: 1 },
    semi: { stationMetres: 0.125, phaseRadians: 0.5 },
    sense,
  });

  const near = (actual: readonly [number, number], expected: readonly [number, number]): void => {
    assert.ok(
      Math.abs(actual[0] - expected[0]) <= 1e-12 &&
        Math.abs(actual[1] - expected[1]) <= 1e-15,
      `${actual} vs ${expected}`,
    );
  };

  test("starts clock zero along the positive station direction", () => {
    near(constructionPortAddress(loop(1), 0, 1), [375, 1]);
  });

  test("follows the sense in phase at clock π/2", () => {
    near(constructionPortAddress(loop(1), Math.PI / 2, 1), [250, 1.5]);
    near(constructionPortAddress(loop(-1), Math.PI / 2, 1), [250, 0.5]);
  });

  test("scales the ray by the share", () => {
    near(constructionPortAddress(loop(1), Math.PI, 0.5), [187.5, 1]);
  });

  test("reads the centre at share zero", () => {
    near(constructionPortAddress(loop(1), 1, 0), [250, 1]);
  });

  test("moves each point along station by the bend at its phase share", () => {
    const bent = (sense: 1 | -1): IAutoMovieConstructionPortLoop => ({
      ...loop(sense),
      bend: [-0.0027, 0, -0.0027],
    });
    near(constructionPortAddress(bent(1), 0, 1), [375, 1]);
    near(constructionPortAddress(bent(1), Math.PI / 2, 1), [247.3, 1.5]);
    near(constructionPortAddress(bent(-1), Math.PI / 2, 1), [247.3, 0.5]);
    near(constructionPortAddress(bent(1), (3 * Math.PI) / 2, 1), [247.3, 0.5]);
  });
});
