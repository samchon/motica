import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieViewOutline, IAutoMovieViewPart } from "@automovie/interface";

import { curve } from "./curve";

describe("curve", () => {
  const ends = {} as IAutoMovieViewOutline.IEnds;
  const line: IAutoMovieViewPart.IOutline = {
    knots: [
      { site: "a", station: 0, value: 0 },
      { site: "b", station: 1, value: 2 },
    ],
  } as IAutoMovieViewPart.IOutline;

  test("prepares an admitted outline without a diagnostic", () => {
    const diagnostics: IAutoMovieViewOutline.IError[] = [];
    const made = curve(line, ends, "front 0", diagnostics);
    assert.deepEqual(made?.domain, [0, 1]);
    assert.deepEqual(diagnostics, []);
  });

  test("records a refused outline under its name and reads null", () => {
    const diagnostics: IAutoMovieViewOutline.IError[] = [];
    const single = { knots: [{ site: "a", station: 0, value: 1 }] } as IAutoMovieViewPart.IOutline;
    assert.equal(curve(single, ends, "front 0", diagnostics), null);
    assert.equal(diagnostics.length, 1);
    assert.equal(diagnostics[0]!.contract, "outline");
    assert.match(diagnostics[0]!.reason, /^front 0: /);
  });
});
