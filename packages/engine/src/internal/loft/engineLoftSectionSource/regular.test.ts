import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieLoftChain, IAutoMovieLoftSectionSourceBinding, IAutoMovieLoftViewSource, IAutoMovieViewOutline } from "@automovie/interface";

import { create } from "../../curve/engineViewOutline/create";
import { regular } from "./regular";

const constant = (v: number): IAutoMovieViewOutline.IOutline => {
  const out: IAutoMovieViewOutline.IResult = create({
    knots: [
      { site: "low", station: 0, value: v },
      { site: "high", station: 10, value: v },
    ],
  });
  if (!out.success) throw new Error(out.errors.map(({ reason }) => reason).join("\n"));
  return out.value;
};
const data: IAutoMovieLoftViewSource.ISource = {
  kind: "view",
  extents: [constant(2), constant(2), constant(-2), constant(-2)],
  fullness: { kind: "shoulder", owner: constant(0.4), departures: null },
  domain: [0, 10],
  caps: [],
};
const layer = (y: number): IAutoMovieLoftChain.ILayer => ({ y, coefficients: [1, 1], slopes: [0, 0] });
const row = (station: number, unavailable: string | null): IAutoMovieLoftSectionSourceBinding => ({
  station,
  value: [1, 1],
  slope: [0, 0],
  curvature: null,
  unavailable,
});
const chain = (
  layers: IAutoMovieLoftChain.ILayer[],
  rows?: IAutoMovieLoftSectionSourceBinding[],
): IAutoMovieLoftChain => ({
  name: "regular",
  basis: "spline",
  order: 1,
  rule: "polar",
  samples: 4,
  layers,
  ...(rows === undefined ? {} : { nativeSource: { kind: "view", data, rows } }),
});

describe("regular", () => {
  test("reads a chain without a native source as regular", () => {
    assert.equal(regular(chain([layer(0), layer(10)])), true);
  });

  test("reads every layer's available row, by index or by station", () => {
    assert.equal(regular(chain([layer(0), layer(10)], [row(0, null), row(10, null)])), true);
    // A layer inserted after binding finds its row by station.
    assert.equal(regular(chain([layer(0), layer(5), layer(10)], [row(0, null), row(10, null), row(5, null)].sort((a, b) => a.station - b.station))), true);
  });

  test("refuses a layer whose row is unavailable or missing", () => {
    assert.equal(regular(chain([layer(0), layer(10)], [row(0, null), row(10, "no jets")])), false);
    assert.equal(regular(chain([layer(0), layer(7)], [row(0, null), row(10, null)])), false);
  });

  test("accepts a layer with its own section source in place of a row", () => {
    const sourced: IAutoMovieLoftChain.ILayer = {
      ...layer(7),
      sectionSource: {
        kind: "endpoint",
        field: { kind: "basis", order: 1, rows: [[1, 1], [0, 0], [0, 0]] },
        snapshot: { kind: "basis", order: 1, rows: [[1, 1], [0, 0], [0, 0]] },
        binding: row(7, null),
      },
    };
    assert.equal(regular(chain([layer(0), sourced], [row(0, null), row(10, "no jets")])), true);
  });
});
