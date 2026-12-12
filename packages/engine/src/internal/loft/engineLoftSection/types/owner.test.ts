import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieLoftChain, IAutoMovieLoftSectionBoundary, IAutoMovieLoftSectionConnect, IAutoMovieLoftSectionSourceBinding, IAutoMovieLoftSectionSourceFamily, IAutoMovieLoftViewRead, IAutoMovieLoftViewSource, IAutoMovieViewOutline } from "@automovie/interface";

import { create as outline } from "../../../curve/engineViewOutline/create";
import { create } from "../../engineLoftSectionBoundary/create";
import { bind } from "../../engineLoftSectionSource/bind";
import { requireGeometryValue as admitted } from "../../../test/engine/geometry/requireGeometryValue";
import { readGeometryRefusal } from "../../../test/engine/geometry/readGeometryRefusal";
import { owner } from "./owner";

const inputs: IAutoMovieLoftViewRead.IJets = {
  extents: [[2, 0, 0], [2, 0, 0], [2, 0, 0], [2, 0, 0]],
  shoulders: [[0.4, 0, 0], [0.4, 0, 0], [0.4, 0, 0], [0.4, 0, 0]],
};
const constant = (v: number): IAutoMovieViewOutline.IOutline => {
  const out: IAutoMovieViewOutline.IResult = outline({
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
const layer = (y: number): IAutoMovieLoftChain.ILayer => ({ y, coefficients: [y, 1], slopes: [0, 0] });
const row = (y: number): IAutoMovieLoftSectionSourceBinding => ({ station: y, value: [y, 1], slope: [0, 0], curvature: null, unavailable: null });
const chain = (extra: Partial<IAutoMovieLoftChain>, layers: IAutoMovieLoftChain.ILayer[] = [layer(0), layer(5), layer(10)]): IAutoMovieLoftChain => ({
  name: "owner",
  basis: "spline",
  order: 1,
  rule: "polar",
  samples: 4,
  layers,
  ...extra,
});
const bridge: IAutoMovieLoftSectionBoundary.IBridge = admitted(create({ station: 0, inputs }, { station: 5, inputs }));
const basis: IAutoMovieLoftSectionSourceFamily = { kind: "basis", order: 1, rows: [[10, 1], [0, 0], [0, 0]] };
const family = chain({}, [layer(0), layer(5), { ...layer(10), sectionSource: bind(layer(10), basis) }]);

describe("owner", () => {
  test("finds no owner on a chain without spans, endpoints or a native source", () => {
    assert.equal(admitted(owner(chain({}), 3)), null);
  });

  test("takes a native span and gives a basis span no owner", () => {
    const native: IAutoMovieLoftSectionConnect.ISpan = { kind: "native", law: bridge };
    const spans: IAutoMovieLoftChain = chain({ sectionSpans: [native, { kind: "basis", from: 5, to: 10 }] });
    assert.deepEqual(admitted(owner(spans, 3)), { kind: "span", span: native });
    assert.equal(admitted(owner(spans, 7)), null);
  });

  test("takes a layer's own endpoint at its station", () => {
    assert.deepEqual(admitted(owner(family, 10)), { kind: "family", field: basis });
  });

  test("refuses a station between layers next to an endpoint without a generating field", () => {
    assert.match(readGeometryRefusal(owner(family, 7)), /An explicit native boundary has no declared adjoining generating field\./);
  });

  test("takes the native source of a station whose bracket rows still match", () => {
    const bound: IAutoMovieLoftChain = chain({ nativeSource: { kind: "view", data, rows: [row(0), row(5), row(10)] } });
    assert.deepEqual(admitted(owner(bound, 3)), { kind: "source", data });
  });

  test("refuses a station outside the chain", () => {
    assert.match(readGeometryRefusal(owner(chain({}), 11)), /Station 11 is outside chain owner/);
  });
});
