import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieSolidSurface } from "@automovie/interface";

import { refuseGeometry } from "../geometry-result/refuseGeometry";
import { solidDomainJet } from "./solidDomainJet";

const JET: IAutoMovieSolidSurface.IJet = { p: [1, 2, 3], u: [1, 0, 0], v: [0, 1, 0], uu: [0, 0, 0], uv: [0, 0, 0], vv: [0, 0, 1] };

describe("solidDomainJet", () => {
  test("copies an admitted jet so the surface's own vectors stay unshared", () => {
    const surface: IAutoMovieSolidSurface = { name: "s", orientation: 1, domain: [0, 1], jet: () => ({ success: true, value: JET }) };
    const result = solidDomainJet(surface, 0.5, 9);
    assert(result.success);
    const jet = result.value;
    assert(jet !== null);
    assert.deepEqual(jet, JET);
    assert.notEqual(jet.p, JET.p);
  });

  test("refuses a trial outside the chart before evaluating it", () => {
    let reads: number = 0;
    const surface: IAutoMovieSolidSurface = { name: "s", orientation: 1, domain: [0, 1], jet: () => (reads++, { success: true, value: JET }) };
    assert.deepEqual(solidDomainJet(surface, 1.5, 0), { success: true, value: null });
    assert.equal(reads, 0);
  });

  test("reads a jet with a short row or an admission refusal as unavailable, and rethrows other errors", () => {
    const short: IAutoMovieSolidSurface = { name: "s", orientation: 1, jet: () => ({ success: true, value: { ...JET, uv: [0, 0] as never } }) };
    const invalid = solidDomainJet(short, 0, 0);
    assert(!invalid.success);
    assert.equal(invalid.value, null);
    const refusal = refuseGeometry("surface", "outside", { path: "$input.v", value: 0 });
    const refused: IAutoMovieSolidSurface = { name: "s", orientation: 1, jet: () => refusal };
    assert.equal(solidDomainJet(refused, 0, 0), refusal);
    const broken: IAutoMovieSolidSurface = { name: "s", orientation: 1, jet: () => { throw new RangeError("bug"); } };
    assert.throws(() => solidDomainJet(broken, 0, 0), RangeError);
  });
});
