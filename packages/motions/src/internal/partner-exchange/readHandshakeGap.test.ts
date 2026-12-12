import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanBody } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";

import { readHandshakeGap } from "./readHandshakeGap";
import { readHandshakeOfferShape } from "./readHandshakeOfferShape";

test("opposite forearm turns meet the same point from unequal elbow heights", () => {
  const drop: number = 0.07;
  const forearm: number = 0.3;
  const slope: number = Math.PI / 12;
  const fit = readHandshakeOfferShape(0.32, forearm, forearm, drop, 0);
  assert.equal(fit.lowered, 0);
  const turn: number = (fit.turn * Math.PI) / 180;
  assert.ok(Math.abs(forearm * (Math.sin(slope + turn) - Math.sin(slope - turn)) - drop) < 1e-12);
});

describe("readHandshakeGap", () => {
  test("is the same whichever partner is named first", async () => {
    const tall: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const small: IAutoMovieMotionHumanBody = await humanFixtureBody("f-small");
    for (const side of ["left", "right"] as const)
      assert.ok(Math.abs(readHandshakeGap(tall, small, side) - readHandshakeGap(small, tall, side)) < 1e-12, side);
  });

  test("stands the partners apart by less than their two arms' full reach", async () => {
    const tall: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const small: IAutoMovieMotionHumanBody = await humanFixtureBody("f-small");
    const arms = (body: IAutoMovieMotionHumanBody): number => body.measure.upperArm + body.measure.forearm + body.measure.hand;
    for (const [a, b] of [
      [tall, tall],
      [tall, small],
      [small, small],
    ] as const) {
      const gap: number = readHandshakeGap(a, b);
      assert.ok(gap > 0 && gap < arms(a) + arms(b), `${gap}`);
    }
  });

  test("defaults to the right hand", async () => {
    const tall: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const small: IAutoMovieMotionHumanBody = await humanFixtureBody("f-small");
    assert.equal(readHandshakeGap(tall, small), readHandshakeGap(tall, small, "right"));
  });
});
