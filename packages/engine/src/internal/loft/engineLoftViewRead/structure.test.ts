import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieLoftViewSource, IAutoMovieViewOutline } from "@automovie/interface";

import { create } from "../../curve/engineViewOutline/create";
import { readMissingGeometryRefusal } from "../../test/engine/geometry/readMissingGeometryRefusal";
import { requireGeometryValue } from "../../test/engine/geometry/requireGeometryValue";
import { structure } from "./structure";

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
const source = (
  caps: IAutoMovieLoftViewSource.ISource["caps"],
  domain: readonly [number, number] = [0, 10],
): IAutoMovieLoftViewSource.ISource => ({
  kind: "view",
  extents: [constant(2), constant(2), constant(-2), constant(-2)],
  fullness: { kind: "shoulder", owner: constant(0.4), departures: null },
  domain,
  caps,
});

describe("structure", () => {
  test("admits a source without caps or with disjoint caps at its ends", () => {
    requireGeometryValue(structure(source([])));
    requireGeometryValue(structure(source([{ pole: 0, near: 4, span: 4 }, { pole: 10, near: 6, span: 4 }])));
    requireGeometryValue(structure(source([{ pole: 10, near: null, span: null }])));
  });

  test("refuses a domain that does not increase or more than two caps", () => {
    assert.match(readMissingGeometryRefusal(structure(source([], [10, 10]))), /view source is malformed/);
    const cap = { pole: 0, near: null, span: null };
    assert.match(readMissingGeometryRefusal(structure(source([cap, cap, cap]))), /view source is malformed/);
  });

  test("refuses a cap off the domain ends or a repeated pole", () => {
    assert.match(readMissingGeometryRefusal(structure(source([{ pole: 5, near: 9, span: 4 }]))), /unique declared domain endpoint/);
    assert.match(
      readMissingGeometryRefusal(structure(source([{ pole: 0, near: 2, span: 2 }, { pole: 0, near: 4, span: 4 }]))),
      /unique declared domain endpoint/,
    );
  });

  test("refuses an inconsistent constant or spanned cap", () => {
    assert.match(readMissingGeometryRefusal(structure(source([{ pole: 0, near: 3, span: null }]))), /constant cap/);
    for (const entry of [
      { pole: 0, near: 4, span: 0 },
      { pole: 0, near: null, span: 4 },
      { pole: 0, near: 4, span: 3 },
      { pole: 10, near: 14, span: 4 },
    ])
      assert.match(readMissingGeometryRefusal(structure(source([entry]))), /consistent positive source-knot span/, `${entry.pole} ${entry.near} ${entry.span}`);
  });

  test("refuses overlapping cap supports", () => {
    assert.match(
      readMissingGeometryRefusal(structure(source([{ pole: 0, near: 7, span: 7 }, { pole: 10, near: 3, span: 7 }]))),
      /overlap/,
    );
  });
});
