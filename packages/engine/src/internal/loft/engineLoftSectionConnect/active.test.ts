import { readGeometryFailureReason } from "../../geometry-result/readGeometryFailureReason";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieLoftChain, IAutoMovieLoftSectionConnect, IAutoMovieLoftSectionSourceFamily, IAutoMovieLoftViewRead } from "@automovie/interface";

import { create } from "../engineLoftSectionBoundary/create";
import { bind } from "../engineLoftSectionSource/bind";
import { requireGeometryValue } from "../../test/engine/geometry/requireGeometryValue";
import { readGeometryRefusal } from "../../test/engine/geometry/readGeometryRefusal";
import { active } from "./active";

const inputs: IAutoMovieLoftViewRead.IJets = {
  extents: [[2, 0, 0], [2, 0, 0], [2, 0, 0], [2, 0, 0]],
  shoulders: [[0.4, 0, 0], [0.4, 0, 0], [0.4, 0, 0], [0.4, 0, 0]],
};
const layer = (y: number): IAutoMovieLoftChain.ILayer => ({ y, coefficients: [1, 1], slopes: [0, 0] });
const chain = (sectionSpans?: IAutoMovieLoftSectionConnect.ISpan[]): IAutoMovieLoftChain => ({
  name: "active",
  basis: "spline",
  order: 1,
  rule: "polar",
  samples: 4,
  layers: [layer(0), layer(5), layer(10)],
  ...(sectionSpans === undefined ? {} : { sectionSpans }),
});
const bridge = (() => {
  const out = create({ station: 0, inputs }, { station: 5, inputs });
  if (!out.success) throw new Error(readGeometryFailureReason(out));
  return out.value;
})();
const mixed = (field: IAutoMovieLoftSectionSourceFamily, at: IAutoMovieLoftChain.ILayer): IAutoMovieLoftSectionConnect.ISpan => ({
  kind: "mixed",
  from: 5,
  to: 10,
  native: bridge,
  nativeEnd: "bottom",
  basis: bind(at, field),
});
const basis: IAutoMovieLoftSectionSourceFamily = { kind: "basis", order: 1, rows: [[1, 1], [0, 0], [0, 0]] };

describe("active", () => {
  test("finds no span without spans", () => {
    assert.equal(requireGeometryValue(active(chain(), 3)), null);
  });

  test("finds the first span holding the station, ends included", () => {
    const low: IAutoMovieLoftSectionConnect.ISpan = { kind: "native", law: bridge };
    const high: IAutoMovieLoftSectionConnect.ISpan = { kind: "basis", from: 5, to: 10 };
    const at: IAutoMovieLoftChain = chain([low, high]);
    assert.equal(requireGeometryValue(active(at, 0)), low);
    assert.equal(requireGeometryValue(active(at, 5)), low);
    assert.equal(requireGeometryValue(active(at, 7)), high);
    assert.equal(requireGeometryValue(active(at, 11)), null);
  });

  test("refuses a span with inverted bounds", () => {
    assert.match(readGeometryRefusal(active(chain([{ kind: "basis", from: 4, to: 4 }]), 4)), /invalid physical bounds/);
  });

  test("checks a mixed law's basis endpoint against its bound layer", () => {
    assert.equal(requireGeometryValue(active(chain([mixed(basis, layer(10))]), 7))?.kind, "mixed");
    assert.match(readGeometryRefusal(active(chain([mixed({ kind: "native", inputs }, layer(10))]), 7)), /no complete basis endpoint/);
    // Bound when the layer read 3, 3: the chain's layer at 10 now reads 1, 1.
    const stale = mixed(basis, { ...layer(10), coefficients: [3, 3] });
    assert.match(readGeometryRefusal(active(chain([stale]), 7)), /stale or malformed/);
  });
});
