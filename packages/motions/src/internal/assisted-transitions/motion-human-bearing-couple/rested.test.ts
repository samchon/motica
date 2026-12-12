import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanBearing } from "@automovie/interface";

import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { rested } from "./rested";

describe("rested", () => {
  const place = { region: "sternum", offset: { out: 0, up: 0, forward: 0 } } as const;
  const bare: IAutoMovieMotionHumanBearing.ICoupleKey = { turn: 0, pitch: 0, legs: [0, 0, 0], clings: [null, null], holds: [null, null] };

  test("admits a key that names both resting regions", () => {
    assert.equal(rested({ ...bare, rests: "seat", on: "sternum" }, "key").success, true);
  });

  test("admits a key whose hand locks under the borne body", () => {
    assert.equal(rested({ ...bare, holds: [{ grips: { type: "own", region: "wristRight", at: "seat" }, place }, null] }, "key").success, true);
  });

  test("refuses a key with neither resting regions nor a locked hand", () => {
    for (const [extra, value] of [[{}, null], [{ rests: "seat" }, "seat"], [{ on: "sternum" }, null]] as const) {
      const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(rested({ ...bare, ...extra }, "secondKey"));
      assert.equal(refusal.kind, "parameter");
      assert.equal(refusal.axis, "secondKey.rests");
      assert.equal(refusal.value, value);
    }
  });
});
