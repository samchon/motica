import assert from "node:assert/strict";
import { requireLoftSample } from "../../test/engine/geometry/requireLoftSample";
import { readGeometryRefusal } from "../../test/engine/geometry/readGeometryRefusal";
import { describe, test } from "vitest";
import type { IAutoMovieLoftSectionConnectSpanMixed, IAutoMovieLoftViewSource, IAutoMovieViewOutline } from "@automovie/interface";

import { create as outline } from "../../curve/engineViewOutline/create";
import { extend } from "../engineLoftSectionLegacy/extend";
import { jet as legacyJet } from "../engineLoftSectionLegacy/jet";
import { jet } from "../engineLoftSectionNative/jet";
import { jets } from "../engineLoftViewRead/jets";
import { requireGeometryValue as admitted } from "../../test/engine/geometry/requireGeometryValue";
import { otherJet } from "./otherJet";

const line = (a: number, b: number = a): IAutoMovieViewOutline.IOutline => {
  const out: IAutoMovieViewOutline.IResult = outline({
    knots: [
      { site: "low", station: 0, value: a },
      { site: "high", station: 10, value: b },
    ],
  });
  if (!out.success) throw new Error(out.errors.map(({ reason }) => reason).join("\n"));
  return out.value;
};
const view: IAutoMovieLoftViewSource.ISource = {
  kind: "view",
  extents: [line(2, 4), line(3), line(-1, -3), line(-5)],
  fullness: { kind: "shoulder", owner: line(0.4), departures: null },
  domain: [0, 10],
  caps: [],
};
// An order-1 basis endpoint bound at station 4.
const rows: [number[], number[], number[]] = [
  [2, 0.3],
  [0.5, 0.1],
  [0.1, -0.2],
];
const endpoint = { kind: "endpoint", field: { kind: "basis", order: 1, rows }, binding: { station: 4 } };
const span = (basis: unknown): IAutoMovieLoftSectionConnectSpanMixed => ({ basis }) as unknown as IAutoMovieLoftSectionConnectSpanMixed;

describe("otherJet", () => {
  test("reads a view basis through its station jets", () => {
    for (const phi of [0.3, 2.2, 4.4]) assert.deepEqual(requireLoftSample(otherJet(span(view), 5), phi), requireLoftSample(jet(admitted(jets(view, 5))), phi));
  });

  test("reads a basis endpoint as its second-order extension to the station", () => {
    for (const phi of [0.3, 2.2, 4.4]) {
      assert.deepEqual(requireLoftSample(otherJet(span(endpoint), 7), phi), legacyJet(extend(rows, 1, 3, 2), phi));
      assert.deepEqual(requireLoftSample(otherJet(span(endpoint), 1), phi), legacyJet(extend(rows, 1, -3, 2), phi));
    }
  });

  test("throws a view basis refusal", () => {
    const broken: IAutoMovieLoftViewSource.ISource = { ...view, domain: [10, 0] };
    assert.match(readGeometryRefusal(otherJet(span(broken), 11)), /View source at station 11 mm/);
  });
});
