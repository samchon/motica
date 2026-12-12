import { readGeometryFailureReason } from "../../geometry-result/readGeometryFailureReason";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieLoftViewRead, IAutoMovieLoftViewSource, IAutoMovieViewOutline, IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";

import { create } from "../../curve/engineViewOutline/create";
import { values } from "./values";

const E: number = Math.SQRT2 - 1;

/** A two-knot natural cubic: the line from a at station 0 to b at 10; bounded, on an angle parameter over [-1, 11]. */
const line = (a: number, b: number = a, bounded: boolean = false): IAutoMovieViewOutline.IOutline => {
  const out: IAutoMovieViewOutline.IResult = create({
    knots: [
      { site: "low", station: 0, value: a },
      { site: "high", station: 10, value: b },
    ],
    ...(bounded ? { parameter: { type: "angle" as const, bottom: -1, top: 11 } } : {}),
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
const close = (actual: number[], expected: number[]): void =>
  expected.forEach((v: number, k: number): void =>
    assert.ok(Math.abs(actual[k]! - v) < 1e-12, `${k}: ${actual[k]} vs ${v}`),
  );

describe("values", () => {
  test("reads extents as positive distances and repeats the owner shoulder", () => {
    const out: IAutoMovieResult<IAutoMovieLoftViewRead.IValues, IAutoMovieGeometryError, null> = values(
      source({ kind: "shoulder", owner: line(0.4), departures: null }),
      5,
    );
    assert.ok(out.success);
    if (!out.success) return;
    close(out.value.extents, [3, 3, 2, 5]);
    close(out.value.shoulders, [0.4, 0.4, 0.4, 0.4]);
    assert.equal(out.value.touch, undefined);
  });

  test("adds each quarter's departure to the owner shoulder", () => {
    const out = values(
      source({
        kind: "shoulder",
        owner: line(0.4),
        departures: [line(0), line(0.1), line(-0.1), line(0, 0.2)],
      }),
      5,
    );
    assert.ok(out.success);
    if (out.success) close(out.value.shoulders, [0.4, 0.5, 0.3, 0.5]);
  });

  test("blends four-quarter shoulders toward the ellipse inside a cap", () => {
    // At x = 1/2 of a 4 mm cap the weight is 1/2.
    const out = values(
      source({ kind: "shoulder", owner: line(0.4), departures: null }, [{ pole: 0, near: 4, span: 4 }]),
      2,
    );
    assert.ok(out.success);
    if (out.success) close(out.value.shoulders, Array(4).fill(E + 0.5 * (0.4 - E)));
  });

  test("reads a chain's touch offsets and leaves its shoulders unblended", () => {
    const four = [line(0.3), line(0.4), line(0.5), line(0.6)] as const;
    const out = values(
      source(
        { kind: "top", shoulders: four, touch: [line(1), line(-1), line(0.5), line(0)], splits: null, pieces: null },
        [{ pole: 0, near: 4, span: 4 }],
      ),
      2,
    );
    assert.ok(out.success);
    if (!out.success) return;
    close(out.value.shoulders, [0.3, 0.4, 0.5, 0.6]);
    close(out.value.touch!, [1, -1, 0.5, 0]);
  });

  test("refuses a station off an outline with the station and outline named", () => {
    // Only the bounded outline refuses a station past its parameter domain.
    const out = values({ ...source({ kind: "shoulder", owner: line(0.4), departures: null }), extents: [line(2, 4, true), line(3), line(-1, -3), line(-5)] }, 12);
    assert.equal(out.success, false);
    if (!out.success) assert.match(readGeometryFailureReason(out), /^View source at station 12 mm: extent 0: /);
  });
});
