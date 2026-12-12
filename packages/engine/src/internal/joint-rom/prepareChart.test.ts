import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieJointConstraint, IAutoMovieSwivelArcs } from "@automovie/interface";

import type { IReading } from "./IReading";
import { prepareChart } from "./prepareChart";

const ZERO: IAutoMovieSwivelArcs.ISinusoid = { a: 0, b: 0, c: 0 };
const ONE: IAutoMovieSwivelArcs.ISinusoid = { a: 1, b: 0, c: 0 };
const COS: IAutoMovieSwivelArcs.ISinusoid = { a: 0, b: 1, c: 0 };
const SIN: IAutoMovieSwivelArcs.ISinusoid = { a: 0, b: 0, c: 1 };
const FREE: IAutoMovieJointConstraint = { flexion: null, abduction: null, twist: null };

// The twist reads the swivel itself; flexion and abduction stay at 0.
const READING: IReading = {
  flexion: { type: "outer", y: ZERO, x: ONE, turn: 1 },
  abduction: { type: "middle", sine: ZERO },
  twist: { type: "outer", y: SIN, x: COS, turn: 1 },
};

// Whether a refused set holds the swivel, degrees; the union lists each arc on three turns.
function refuses(arcs: IAutoMovieSwivelArcs.IArc[] | "all", degrees: number): boolean {
  return arcs === "all" || arcs.some(({ from, to }: IAutoMovieSwivelArcs.IArc): boolean => from <= degrees && degrees <= to);
}

describe("prepareChart", () => {
  test("refuses the swivels where a ranged axis leaves its interval", () => {
    const refused = prepareChart({ ...FREE, twist: { min: -30, max: 30 } }, undefined, false)(READING, null);
    for (const degrees of [90, 180, 270]) assert.equal(refuses(refused, degrees), true, `swivel ${degrees}`);
    for (const degrees of [0, 20, 340]) assert.equal(refuses(refused, degrees), false, `swivel ${degrees}`);
  });

  test("refuses every swivel for a reading outside its range throughout", () => {
    // The abduction sine stays at 0.9, past sin 30.
    const reading: IReading = { ...READING, abduction: { type: "middle", sine: { a: 0.9, b: 0, c: 0 } } };
    assert.equal(prepareChart({ ...FREE, abduction: { min: -30, max: 30 } }, undefined, false)(reading, null), "all");
  });

  test("refuses nothing for unranged axes without a cone", () => {
    assert.deepEqual(prepareChart(FREE, undefined, false)(READING, null), []);
  });

  test("refuses the grid pieces past the swing cone", () => {
    // Flexion follows the swivel: the swing past 60 degrees lies between 60 and 300; 2 (1 + cos 60) = 3.
    const cone = { middle: ZERO, outer: COS, held: 3 };
    const refused = prepareChart(FREE, undefined, false)(READING, cone);
    for (const degrees of [90, 180, 270]) assert.equal(refuses(refused, degrees), true, `swivel ${degrees}`);
    for (const degrees of [0, 30, 330]) assert.equal(refuses(refused, degrees), false, `swivel ${degrees}`);
    // The alternate branch reads the middle axis turned by a half turn, past every cone.
    assert.equal(prepareChart(FREE, undefined, true)(READING, cone), "all");
  });

  // #4369: a hip's external rotation rises from 30 degrees straight to 60
  // flexed 90. The twist's sinusoid bounds read the widest interval, 60, at
  // every flexion; the chart reads the ceiling at the flexion the swivel
  // reads, as the clamp does, so a continued fit's arc vanishes where the
  // joint cannot turn.
  test("refuses the swivels past a flexed ceiling at the flexion they read", () => {
    const hip: IAutoMovieJointConstraint = {
      flexion: { min: -30, max: 120 },
      abduction: null,
      twist: { min: -30, max: 30 },
      twistFlexed: { flexion: 90, max: 60 },
    };
    for (const [flexion, admitted, refused] of [
      [0, [20, 340], [40, 90]],
      [45, [40, 340], [50, 90]],
      [90, [50, 340], [70, 90]],
    ] as const) {
      const radians: number = (flexion * Math.PI) / 180;
      const reading: IReading = {
        ...READING,
        flexion: {
          type: "outer",
          y: { a: Math.sin(radians), b: 0, c: 0 },
          x: { a: Math.cos(radians), b: 0, c: 0 },
          turn: 1,
        },
      };
      const arcs = prepareChart(hip, undefined, false)(reading, null);
      for (const degrees of admitted)
        assert.equal(refuses(arcs, degrees), false, `flexed ${flexion}, swivel ${degrees}`);
      for (const degrees of refused)
        assert.equal(refuses(arcs, degrees), true, `flexed ${flexion}, swivel ${degrees}`);
    }
  });

  test("refuses the swivels past a flexed abduction ceiling at the flexion they read", () => {
    const hip: IAutoMovieJointConstraint = {
      flexion: { min: -30, max: 120 },
      abduction: { min: -30, max: 45 },
      abductionFlexed: { flexion: 90, max: 60 },
      twist: null,
    };
    // The abduction reads the swivel itself through its sine.
    const abducted: IReading = { ...READING, abduction: { type: "middle", sine: SIN } };
    const straight = prepareChart(hip, undefined, false)(abducted, null);
    assert.equal(refuses(straight, 40), false);
    assert.equal(refuses(straight, 50), true);
    const flexed = prepareChart(hip, undefined, false)(
      { ...abducted, flexion: { type: "outer", y: ONE, x: ZERO, turn: 1 } },
      null,
    );
    assert.equal(refuses(flexed, 50), false);
    assert.equal(refuses(flexed, 70), true);
  });
});
