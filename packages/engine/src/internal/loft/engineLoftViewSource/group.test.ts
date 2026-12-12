import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieViewOutline, IAutoMovieViewPart } from "@automovie/interface";

import { group } from "./group";

describe("group", () => {
  const ends = {} as IAutoMovieViewOutline.IEnds;
  const line = (value: number): IAutoMovieViewPart.IOutline =>
    ({
      knots: [
        { site: "a", station: 0, value },
        { site: "b", station: 1, value: value + 1 },
      ],
    }) as IAutoMovieViewPart.IOutline;
  const single = { knots: [{ site: "a", station: 0, value: 1 }] } as IAutoMovieViewPart.IOutline;

  test("prepares all four quarter outlines in order", () => {
    const diagnostics: IAutoMovieViewOutline.IError[] = [];
    const made = group([line(0), line(1), line(2), line(3)], ends, "extent", diagnostics);
    assert.deepEqual(
      made?.map((outline) => outline.spline.ys),
      [
        [0, 1],
        [1, 2],
        [2, 3],
        [3, 4],
      ],
    );
    assert.deepEqual(diagnostics, []);
  });

  test("reads null for any refused quarter, recording every refusal under its ordinal", () => {
    const diagnostics: IAutoMovieViewOutline.IError[] = [];
    assert.equal(group([line(0), single, line(2), single], ends, "extent", diagnostics), null);
    assert.deepEqual(
      diagnostics.map((d) => d.reason.split(":")[0]),
      ["extent 1", "extent 3"],
    );
  });

  test("reads null for other than four quarters", () => {
    const diagnostics: IAutoMovieViewOutline.IError[] = [];
    assert.equal(group([line(0), line(1), line(2)], ends, "extent", diagnostics), null);
    assert.equal(diagnostics[0]?.value, 3);
  });
});
