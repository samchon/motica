import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanSeated } from "@automovie/interface";

import { check } from "./check";
import { readMotionFinding } from "../../test/motions/readMotionFinding";

describe("check", () => {
  // Popliteal height 0.43 m; the band starts at 0.8 of it, 0.344 m.
  const body = { measure: { ankleHeight: 0.08, shank: 0.42, thighRadius: 0.07 } };
  const seat = (y: number, workingSeat?: boolean): IAutoMovieMotionHumanSeated.ISeat =>
    ({
      at: { x: 0, y, z: 0 },
      ...(workingSeat === undefined ? {} : { workingSeat }),
    }) as IAutoMovieMotionHumanSeated.ISeat;
  function refusedAt(result: ReturnType<typeof check>, minimum: number): void {
    const error: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
    assert.equal(result.value, null);
    assert.equal(error.kind, "reach");
    assert.equal(error.axis, "seat");
    assert.ok(error.feasible?.kind === "range" && error.feasible.minimum !== null);
    assert.ok(Math.abs(error.feasible.minimum - minimum) < 1e-12);
    assert.equal(error.feasible.maximum, null);
  }

  test("admits an ordinary seat from 0.8 popliteal heights and refuses below, naming that height", () => {
    assert.ok(check(body, seat(0.344 + 1e-9)).success);
    assert.ok(check(body, seat(0.6)).success);
    refusedAt(check(body, seat(0.3)), 0.344);
  });

  test("raises the least height by the floor under the feet", () => {
    refusedAt(check(body, seat(0.5), 0.2), 0.544);
    assert.ok(check(body, seat(0.55), 0.2).success);
  });

  test("admits a working seat anywhere above its floor and refuses one on it", () => {
    assert.ok(check(body, seat(0.05, true)).success);
    refusedAt(check(body, seat(0.1, true), 0.1), 0.1);
  });
});
