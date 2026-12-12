import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieSolidSurface } from "@automovie/interface";


import { constructionKnownPortChartPoint } from "./constructionKnownPortChartPoint";

describe("constructionKnownPortChartPoint", () => {
  const field = (domain?: [number, number]): IAutoMovieSolidSurface => ({
    name: "field",
    orientation: 1,
    ...(domain === undefined ? {} : { domain }),
    jet: () => ({ success: true, value: {
      p: [0, 0, 0],
      u: [1, 0, 0],
      v: [0, 1, 0],
      uu: [0, 0, 0],
      uv: [0, 0, 0],
      vv: [0, 0, 0],
    } }),
  });

  test("admits chart points inside the domain, its ends included", () => {
    assert(constructionKnownPortChartPoint(field([0, 10]), [5, 1]).success);
    assert(constructionKnownPortChartPoint(field([0, 10]), [0, 1]).success);
    assert(constructionKnownPortChartPoint(field([0, 10]), [10, 1]).success);
  });

  test("admits every station without a domain", () => {
    assert(constructionKnownPortChartPoint(field(), [1e9, 0]).success);
  });

  test("refuses a station outside the domain", () => {
    assert(!constructionKnownPortChartPoint(field([0, 10]), [11, 0]).success);
    const failure = constructionKnownPortChartPoint(field([0, 10]), [-1, 0]);
    assert(!failure.success);
    assert.match(
      failure.errors[0]!.reason,
      /A known port map leaves its actual neighboring field domain\./,
    );
  });
});
