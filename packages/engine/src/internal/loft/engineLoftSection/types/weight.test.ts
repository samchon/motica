import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieLoftSectionConnectSpanMixed } from "@automovie/interface";

import { readGeometryRefusal } from "../../../test/engine/geometry/readGeometryRefusal";
import { requireGeometryValue as admitted } from "../../../test/engine/geometry/requireGeometryValue";
import { weight } from "./weight";

describe("weight", () => {
  const span = (extra: Partial<IAutoMovieLoftSectionConnectSpanMixed>): IAutoMovieLoftSectionConnectSpanMixed =>
    ({ from: 0, to: 10, ...extra }) as IAutoMovieLoftSectionConnectSpanMixed;
  const near = (actual: readonly number[], expected: readonly number[]): void =>
    actual.forEach((x, i) => assert.ok(Math.abs(x - expected[i]!) < 1e-12, `${i}: ${x} vs ${expected[i]}`));

  test("gives the native top its whole share at the top end and none at the bottom", () => {
    near(admitted(weight(span({ nativeEnd: "top" }), 10)), [1, 0, 0, 0]);
    near(admitted(weight(span({ nativeEnd: "top" }), 0)), [0, 1, 0, 0]);
    // Halfway the quintic share is 1/2 with slope 30/16 per span.
    near(admitted(weight(span({ nativeEnd: "top" }), 5)), [0.5, 0.5, 30 / 16 / 10, 0]);
  });

  test("mirrors the shares for a native bottom", () => {
    near(admitted(weight(span({ nativeEnd: "bottom" }), 0)), [1, 0, -0, -0]);
    near(admitted(weight(span({ nativeEnd: "bottom" }), 5)), [0.5, 0.5, -30 / 16 / 10, -0]);
  });

  test("holds an inside native law whole past its tapers", () => {
    assert.deepEqual(admitted(weight(span({ nativeEnd: "inside", taper: 2 }), 5)), [1, 0, 0, 0]);
    // One taper in from the bottom, halfway: q = 1/2 and q' = (30/16) / 2.
    near(admitted(weight(span({ nativeEnd: "inside", taper: 2 }), 1)), [0.5, 0.5, 30 / 16 / 2, 0]);
    near(admitted(weight(span({ nativeEnd: "inside", taper: 2 }), 9)), [0.5, 0.5, -30 / 16 / 2, 0]);
  });

  test("refuses an inside law without a fitting taper", () => {
    for (const taper of [undefined, 0, 6])
      assert.match(readGeometryRefusal(weight(span({ nativeEnd: "inside", ...(taper === undefined ? {} : { taper }) }), 5)), /positive taper of at most half its span/);
  });
});
