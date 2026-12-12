import { readGeometryFailureReason } from "../../geometry-result/readGeometryFailureReason";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieLoftViewRead, IAutoMovieLoftViewSource, IAutoMovieViewOutline, IAutoMovieViewSectionField, IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";

import { create } from "../../curve/engineViewOutline/create";
import { jets } from "./jets";

const E: number = Math.SQRT2 - 1;

/** A two-knot natural cubic: the line from a at station 0 to b at 10. */
const line = (a: number, b: number = a): IAutoMovieViewOutline.IOutline => {
  const out: IAutoMovieViewOutline.IResult = create({
    knots: [
      { site: "low", station: 0, value: a },
      { site: "high", station: 10, value: b },
    ],
  });
  if (!out.success) throw new Error(out.errors.map(({ reason }) => reason).join("\n"));
  return out.value;
};
const source = (
  fullness: IAutoMovieLoftViewSource.ISource["fullness"],
  caps: IAutoMovieLoftViewSource.ISource["caps"] = [],
): IAutoMovieLoftViewSource.ISource => ({
  kind: "view",
  extents: [line(2, 4), line(3), line(-1, -3), line(-5)],
  fullness,
  domain: [0, 10],
  caps,
});
const close = (actual: IAutoMovieViewSectionField.IStationJet[], expected: number[][]): void =>
  expected.forEach((want: number[], q: number): void =>
    want.forEach((v: number, k: number): void =>
      assert.ok(Math.abs(actual[q]![k]! - v) < 1e-12, `${q} ${k}: ${actual[q]![k]} vs ${v}`),
    ),
  );

describe("jets", () => {
  test("reads extent jets as positive distances and repeats the owner shoulder", () => {
    const out: IAutoMovieResult<IAutoMovieLoftViewRead.IJets, IAutoMovieGeometryError, null> = jets(
      source({ kind: "shoulder", owner: line(0.4), departures: null }),
      5,
    );
    assert.ok(out.success);
    if (!out.success) return;
    // The negative quarters' outlines run -1 to -3 and -5: distances 2 and 5.
    close(out.value.extents, [[3, 0.2, 0], [3, 0, 0], [2, 0.2, 0], [5, 0, 0]]);
    close(out.value.shoulders, Array(4).fill([0.4, 0, 0]));
    assert.notEqual(out.value.shoulders[0], out.value.shoulders[1]);
  });

  test("adds each quarter's departure jet to the owner jet", () => {
    const out = jets(
      source({ kind: "shoulder", owner: line(0.4), departures: [line(0), line(0.1), line(-0.1), line(0, 0.2)] }),
      5,
    );
    assert.ok(out.success);
    if (out.success) close(out.value.shoulders, [[0.4, 0, 0], [0.5, 0, 0], [0.3, 0, 0], [0.5, 0.02, 0]]);
  });

  test("blends shoulders toward the ellipse by the cap weight jet", () => {
    // At x = 1/2 of a bottom cap of 4 mm: w = 1/2, w' = -0.46875, w'' = 0, so a
    // constant r reads (E + (r - E) / 2, w' (E - r), 0).
    const out = jets(
      source({ kind: "shoulder", owner: line(0.4), departures: null }, [{ pole: 0, near: 4, span: 4 }]),
      2,
    );
    assert.ok(out.success);
    if (out.success)
      close(out.value.shoulders, Array(4).fill([E + 0.5 * (0.4 - E), -0.46875 * (E - 0.4), 0]));
  });

  test("reads a chain's touch and split jets and leaves its shoulders unblended", () => {
    const four = [line(0.3), line(0.4), line(0.5), line(0.6)] as const;
    const split = [line(1), line(1, 2), line(0.5), line(0.4)] as const;
    const out = jets(
      source(
        {
          kind: "top",
          shoulders: four,
          touch: [line(1), line(-1), line(0.5), line(0)],
          splits: [split, split, split, split],
          pieces: null,
        },
        [{ pole: 0, near: 4, span: 4 }],
      ),
      2,
    );
    assert.ok(out.success);
    if (!out.success) return;
    close(out.value.shoulders, [[0.3, 0, 0], [0.4, 0, 0], [0.5, 0, 0], [0.6, 0, 0]]);
    close(out.value.touch!, [[1, 0, 0], [-1, 0, 0], [0.5, 0, 0], [0, 0, 0]]);
    close(out.value.splits![3]!, [[1, 0, 0], [1.2, 0.1, 0], [0.5, 0, 0], [0.4, 0, 0]]);
    assert.equal(out.value.pieces, undefined);
  });

  test("refuses a broken source with its fault", () => {
    const out = jets({ ...source({ kind: "shoulder", owner: line(0.4), departures: null }), domain: [5, 5] }, 5);
    assert.equal(out.success, false);
    if (!out.success) assert.match(readGeometryFailureReason(out), /^View source at station 5 mm: The present view source is malformed/);
  });
});
