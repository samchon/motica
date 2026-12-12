import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieJointCoupling } from "@automovie/interface";

import { prepareApplyCoupling } from "./prepareApplyCoupling";
import { prepareInvertCoupling } from "./prepareInvertCoupling";

describe("prepareInvertCoupling", () => {
  test("inverts each coupling kind back to its leader", () => {
    const couplings: readonly [IAutoMovieJointCoupling, readonly number[]][] = [
      [{ type: "ratio", leader: "drive", ratio: -2, offset: 5 }, [-10, 0, 7]],
      [{ type: "crankSlider", leader: "drive", crank: 1, rod: 3, dead: 30 }, [40, 90, 200]],
      [{ type: "table", leader: "drive", points: [{ leader: 0, follower: 0 }, { leader: 10, follower: 20 }] }, [0, 2.5, 10]],
      [{ type: "table", leader: "drive", points: [{ leader: 0, follower: 20 }, { leader: 10, follower: 0 }] }, [0, 2.5, 10]],
    ];
    for (const [coupling, leaders] of couplings) {
      const apply: ReturnType<typeof prepareApplyCoupling> = prepareApplyCoupling(coupling);
      const invert: ReturnType<typeof prepareInvertCoupling> = prepareInvertCoupling(coupling);
      for (const leader of leaders) {
        const result: ReturnType<typeof invert> = invert(apply(leader));
        assert.ok(result.success);
        assert.ok(Math.abs(result.value - leader) <= 1e-9, `${coupling.type} ${leader}`);
      }
    }
  });
});
