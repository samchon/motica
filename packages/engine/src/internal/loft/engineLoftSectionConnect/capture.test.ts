import { readGeometryFailureReason } from "../../geometry-result/readGeometryFailureReason";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieFamily, IAutoMovieLoftChain, IAutoMovieLoftSectionConnect, IAutoMovieLoftViewRead, IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";

import { create } from "../engineLoftSectionBoundary/create";
import { bind } from "../engineLoftSectionSource/bind";
import { capture } from "./capture";

// Constant controls 1 at y = 0 and 3 at y = 10 at rest: 2, 0.3 and 0 at y = 5.
const layer = (y: number, v: number): IAutoMovieLoftChain.ILayer => ({
  y,
  coefficients: [v, v, -v, -v],
  slopes: [0, 0, 0, 0],
});
const chain = (
  layers: IAutoMovieLoftChain.ILayer[] = [layer(0, 1), layer(10, 3)],
  sectionSpans?: IAutoMovieLoftSectionConnect.ISpan[],
): IAutoMovieLoftChain => ({
  name: "neck",
  basis: "spline",
  order: 2,
  rule: "polar",
  samples: 4,
  layers,
  ...(sectionSpans === undefined ? {} : { sectionSpans }),
});
const jets = (r: number): IAutoMovieLoftViewRead.IJets => ({
  extents: [[r, 0, 0], [r, 0, 0], [r, 0, 0], [r, 0, 0]],
  shoulders: [[0.4, 0, 0], [0.4, 0, 0], [0.4, 0, 0], [0.4, 0, 0]],
});
const success = (out: IAutoMovieResult<IAutoMovieFamily, IAutoMovieGeometryError, null>): IAutoMovieFamily => {
  if (!out.success) throw new Error(readGeometryFailureReason(out));
  return out.value;
};

describe("capture", () => {
  test("captures basis rows where no source owns the station", () => {
    // The cubic Hermite from 1 to 3 over 10 mm with flat ends bends at 6 (3 - 1) / 10^2 at its start.
    const out: IAutoMovieFamily = success(capture(chain(), 0));
    assert.ok(out.kind === "basis");
    if (out.kind !== "basis") return;
    assert.equal(out.order, 2);
    const expected: number[][] = [[1, 1, -1, -1], [0, 0, 0, 0], [0.12, 0.12, -0.12, -0.12]];
    out.rows.forEach((row: number[], derivative: number): void =>
      row.forEach((x: number, q: number): void =>
        assert.ok(Math.abs(x - expected[derivative]![q]!) < 1e-15, `${derivative}/${q}: ${x}`),
      ),
    );
  });

  test("orients the captured family by the given direction", () => {
    // Order 2 keeps the u controls and negates z; the slope row flips once more.
    const out: IAutoMovieFamily = success(capture(chain(), 0, -1));
    assert.deepEqual(out.kind === "basis" ? out.rows[0] : null, [1, 1, 1, 1]);
  });

  test("captures a layer's own bound endpoint family", () => {
    const field: IAutoMovieFamily = { kind: "native", inputs: jets(2) };
    const top: IAutoMovieLoftChain.ILayer = layer(10, 3);
    const out = success(capture(chain([layer(0, 1), { ...top, sectionSource: bind(top, field) }]), 10));
    assert.deepEqual(out, field);
  });

  test("reads a native span's bridge inside it", () => {
    const law = create({ station: 0, inputs: jets(2) }, { station: 10, inputs: jets(2) });
    assert.ok(law.success);
    if (!law.success) return;
    const out = success(capture(chain(undefined, [{ kind: "native", law: law.value }]), 10));
    assert.deepEqual(out, { kind: "native", inputs: jets(2) });
  });

  test("refuses a mixed span's interior", () => {
    const law = create({ station: 0, inputs: jets(2) }, { station: 10, inputs: jets(2) });
    assert.ok(law.success);
    if (!law.success) return;
    const span: IAutoMovieLoftSectionConnect.ISpan = {
      kind: "mixed",
      from: 0,
      to: 10,
      native: law.value,
      nativeEnd: "bottom",
      basis: bind(layer(10, 3), { kind: "basis", order: 2, rows: [[3, 3, -3, -3], [0, 0, 0, 0], [0, 0, 0, 0]] }),
    };
    const at: IAutoMovieLoftChain = chain([layer(0, 1), layer(5, 2), layer(10, 3)], [span]);
    const out = capture(at, 5);
    assert.equal(out.success, false);
    if (!out.success) assert.match(readGeometryFailureReason(out), /mixed generating-field interior/);
    // Its native end reads the bridge; its opposite end reads the bound basis.
    assert.deepEqual(success(capture(at, 0)), { kind: "native", inputs: jets(2) });
    assert.equal(success(capture(at, 10)).kind, "basis");
  });

  test("names the chain and station in a refusal", () => {
    const out = capture(chain(), 12);
    assert.equal(out.success, false);
    if (!out.success) assert.match(readGeometryFailureReason(out), /^Boundary of neck at 12 mm: /);
  });
});
