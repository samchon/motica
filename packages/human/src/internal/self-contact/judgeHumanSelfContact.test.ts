import assert from "node:assert/strict";
import { describe, it } from "vitest";

import { AutoMovieEngineFilmTolerance } from "@automovie/engine";

import type { IHumanSelfContactPair } from "./IHumanSelfContactPair";
import { judgeHumanSelfContact } from "./judgeHumanSelfContact";

describe("judgeHumanSelfContact", (): void => {
  const pair = (
    a: string,
    b: string,
    crossings: number,
    depth: number,
  ): IHumanSelfContactPair => ({
    regions: [a, b],
    crossings,
    crossingArea: crossings * 1e-6,
    depth,
    pockets: a === b ? null : [depth > 0 ? { vertex: 0, depth } : null, null],
    contactArea: 1e-5,
    triangles: [],
  });
  const give: number = AutoMovieEngineFilmTolerance.SELF;

  /**
   * @evidence contracts/development/common.md#meaningful-documentation Presses at and above the limit bracket the allowed depth.
   * @evidence contracts/development/testing.md#behavioral-verification Judge two crossings, one with its declaration in reverse order.
   * @evidence contracts/development/testing.md#independent-expectations The film allows exactly the skin's give. One percent extra exceeds it.
   */
  it("admits a press within the skin's give and no deeper", (): void => {
    const verdicts = judgeHumanSelfContact(
      [pair("a", "b", 3, give), pair("c", "d", 3, give * 1.01)],
      [
        { regions: ["b", "a"], kind: "press" },
        { regions: ["c", "d"], kind: "press" },
      ],
    );
    assert.deepEqual(
      verdicts.map((verdict) => verdict.verdict),
      ["declared", "defect"],
    );
  });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation A declared touch allows no crossing.
   * @evidence contracts/development/testing.md#behavioral-verification Feed the judge a touch and a shallow penetration with the same declaration kind.
   * @evidence contracts/development/testing.md#independent-expectations Even a tenth of a millimetre of penetration violates a touch.
   */
  it("admits a touch without crossing and refuses one that crosses", (): void => {
    const verdicts = judgeHumanSelfContact(
      [pair("a", "b", 0, 0), pair("c", "d", 1, 1e-4)],
      [
        { regions: ["a", "b"], kind: "touch" },
        { regions: ["c", "d"], kind: "touch" },
      ],
    );
    assert.deepEqual(
      verdicts.map((verdict) => verdict.verdict),
      ["declared", "defect"],
    );
  });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation Undeclared contact and self-crossing have different outcomes.
   * @evidence contracts/development/testing.md#behavioral-verification Judge both measurements with no declarations.
   * @evidence contracts/development/testing.md#independent-expectations A crossing requires an allowed press. Proximity alone needs no permission.
   */
  it("calls an undeclared crossing a defect and an undeclared touch contact", (): void => {
    const verdicts = judgeHumanSelfContact(
      [pair("a", "a", 1, 1e-4), pair("a", "b", 0, 0)],
      [],
    );
    assert.deepEqual(
      verdicts.map((verdict) => [verdict.verdict, verdict.declared]),
      [
        ["defect", null],
        ["contact", null],
      ],
    );
  });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation Absent contacts keep one declaration per unordered pair.
   * @evidence contracts/development/testing.md#behavioral-verification Judge an empty measurement with reversed duplicates and a self-pair.
   * @evidence contracts/development/testing.md#independent-expectations Both pairs are apart. The press subsumes the touch and neither has a measured witness.
   */
  it("lists declared pairs that never met as apart, the press kept over a touch", (): void => {
    const verdicts = judgeHumanSelfContact(
      [],
      [
        { regions: ["a", "b"], kind: "touch" },
        { regions: ["b", "a"], kind: "press" },
        { regions: ["c", "c"], kind: "touch" },
      ],
    );
    assert.deepEqual(
      verdicts.map((verdict) => [verdict.regions, verdict.declared, verdict.verdict, verdict.pair]),
      [
        [["b", "a"], "press", "apart", null],
        [["c", "c"], "touch", "apart", null],
      ],
    );
  });
});
