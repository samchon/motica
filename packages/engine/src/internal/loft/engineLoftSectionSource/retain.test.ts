import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieLoftChain, IAutoMovieLoftViewSource, IAutoMovieViewOutline } from "@automovie/interface";

import { create } from "../../curve/engineViewOutline/create";
import { retain } from "./retain";

/** A constant outline; bounded, on an angle parameter over [-1, 11], so that it refuses stations past it. */
const constant = (v: number, bounded: boolean = false): IAutoMovieViewOutline.IOutline => {
  const out: IAutoMovieViewOutline.IResult = create({
    knots: [
      { site: "low", station: 0, value: v },
      { site: "high", station: 10, value: v },
    ],
    ...(bounded ? { parameter: { type: "angle" as const, bottom: -1, top: 11 } } : {}),
  });
  if (!out.success) throw new Error(out.errors.map(({ reason }) => reason).join("\n"));
  return out.value;
};
const data: IAutoMovieLoftViewSource.ISource = {
  kind: "view",
  extents: [constant(2, true), constant(2), constant(-2), constant(-2)],
  fullness: { kind: "shoulder", owner: constant(0.4), departures: null },
  domain: [0, 10],
  caps: [],
};
const chain: IAutoMovieLoftChain = {
  name: "retain",
  basis: "spline",
  order: 1,
  rule: "polar",
  samples: 4,
  layers: [0, 5, 12].map((y: number): IAutoMovieLoftChain.ILayer => ({
    y,
    coefficients: [y, -y],
    slopes: [0, 0],
  })),
};

describe("retain", () => {
  test("binds every layer's snapshot and records where the source has no jets", () => {
    const out: IAutoMovieLoftChain = retain(chain, data);
    assert.equal(out.layers, chain.layers);
    const source = out.nativeSource!;
    assert.equal(source.kind, "view");
    assert.equal(source.data, data);
    assert.deepEqual(
      source.rows.map((row) => [row.station, row.value, row.curvature]),
      [
        [0, [0, -0], null],
        [5, [5, -5], null],
        [12, [12, -12], null],
      ],
    );
    assert.equal(source.rows[0]!.unavailable, null);
    assert.equal(source.rows[1]!.unavailable, null);
    assert.match(source.rows[2]!.unavailable ?? "", /^View source at station 12 mm: /);
    assert.equal(chain.nativeSource, undefined);
  });
});
